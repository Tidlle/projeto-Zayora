import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  BookOpen,
  CalendarDays,
  Clock,
  ExternalLink,
  Lock,
  MapPin,
  ShieldCheck,
  Ticket,
  Zap,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { paymentsIsLive } from "@/lib/payments";
import { findBoxOfficeGuide } from "@/lib/box-offices";
import { decryptVaultLinks } from "@/lib/vault";
import { formatBRL, formatDateLong, formatDateTime } from "@/lib/format";
import {
  BUYER_FEE_RATE,
  DELIVERY_METHODS,
  DISPUTE_STATUS_LABEL,
  ORDER_STATUS_HINT,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  SELLER_FEE_RATE,
  calcBuyerServiceFeeCents,
  calcSellerServiceFeeCents,
  formatTicketCategory,
  autoReleaseAt,
  deliveryDeadlineAt,
  isSafeFileUrl,
  unpaidOrderExpiresAt,
  type DisputeStatus,
  type OrderStatus,
} from "@/lib/domain";
import { Badge, Card } from "@/components/ui/primitives";
import { HorizontalStepper } from "@/components/ui/interactive";
import {
  CancelButton,
  ConfirmPanel,
  DeliveryPanel,
  DisputePanel,
  OrderChat,
  PaymentPanel,
} from "./order-actions";

export const metadata: Metadata = { title: "Pedido" };

const STEPS = [
  { key: "AGUARDANDO_PAGAMENTO", label: "Pagamento" },
  { key: "EM_CUSTODIA", label: "Custódia" },
  { key: "ENTREGUE", label: "Entrega" },
  { key: "CONCLUIDO", label: "Concluído" },
] as const;

export default async function OrderPage(props: PageProps<"/pedidos/[code]">) {
  const { code } = await props.params;
  const user = await requireUser(`/entrar?next=/pedidos/${code}`);

  const order = await prisma.order.findUnique({
    where: { code },
    include: {
      event: { include: { venue: true } },
      listing: true,
      buyer: { select: { id: true, name: true, verified: true } },
      seller: { select: { id: true, name: true, verified: true } },
      dispute: true,
      timeline: { orderBy: { createdAt: "asc" } },
      messages: {
        orderBy: { createdAt: "asc" },
        include: { sender: { select: { id: true, name: true } } },
      },
    },
  });

  if (!order) notFound();

  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  if (!isBuyer && !isSeller && user.role !== "ADMIN") notFound();

  const status = order.status as OrderStatus;
  const currentStep = STEPS.findIndex((step) => step.key === status);
  const ticketLabel = formatTicketCategory(order.listing.ticketType);
  const delivery = DELIVERY_METHODS.find(
    (method) => method.value === order.listing.deliveryMethod,
  );
  const boxOfficeGuide = findBoxOfficeGuide(order.event.boxOffice);
  const counterpart = isBuyer ? order.seller : order.buyer;
  const isActiveOrder = !["CANCELADO", "REEMBOLSADO", "AGUARDANDO_PAGAMENTO"].includes(
    status,
  );
  const canViewVaultSecrets = (isBuyer && isActiveOrder) || user.role === "ADMIN";
  const vaultClaimLinks =
    canViewVaultSecrets && order.deliveryLinksEncrypted
      ? decryptVaultLinks(order.deliveryLinksEncrypted).filter((url) =>
          isSafeFileUrl(url),
        )
      : [];

  // Cada parte precisa ver o prazo que corre contra ela — a rotina automática
  // não pode ser uma surpresa.
  const deadline = (() => {
    if (status === "AGUARDANDO_PAGAMENTO") {
      return {
        at: unpaidOrderExpiresAt(order.createdAt, order.reservedUntil),
        text: isBuyer
          ? "Se o pagamento não for feito até lá, cancelamos o pedido automaticamente."
          : "Se o comprador não pagar até lá, o pedido é cancelado automaticamente.",
      };
    }
    if (status === "EM_CUSTODIA" && order.paidAt) {
      return {
        at: deliveryDeadlineAt(order.paidAt, order.event.date),
        text: isBuyer
          ? "O vendedor tem até lá para enviar. Passado o prazo, devolvemos seu dinheiro automaticamente."
          : "Registre a entrega até lá. Passado o prazo, o valor volta automaticamente para o comprador.",
      };
    }
    if (status === "ENTREGUE" && order.deliveredAt) {
      return {
        at: autoReleaseAt(order.deliveredAt, order.event.date),
        text: isBuyer
          ? "Se você não confirmar até lá, liberamos o pagamento ao vendedor automaticamente."
          : "Se o comprador não confirmar até lá, o pagamento é liberado automaticamente.",
      };
    }
    return null;
  })();

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-fg-subtle">
            Pedido {order.code}
          </p>
          <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-fg sm:text-3xl">
            {order.event.title}
          </h1>
        </div>
        <Badge tone={ORDER_STATUS_TONE[status]}>
          {ORDER_STATUS_LABEL[status]}
        </Badge>
      </div>

      <p className="mt-3 text-sm text-fg-muted">{ORDER_STATUS_HINT[status]}</p>

      {deadline && (
        <p className="mt-4 flex items-start gap-2.5 rounded-xl border border-border bg-bg-elevated px-4 py-3 text-sm text-fg-muted">
          <Clock className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--brand)]" aria-hidden />
          <span>
            Prazo:{" "}
            <strong className="font-medium text-fg">
              {formatDateTime(deadline.at)}
            </strong>
            . {deadline.text}
          </span>
        </p>
      )}

      {/* Trilha da custódia (Etapas Horizontais) */}
      {!["CANCELADO", "REEMBOLSADO", "EM_DISPUTA"].includes(status) && (
        <HorizontalStepper steps={STEPS} currentIndex={currentStep} />
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="min-w-0 space-y-6">
          {/* Card de Ingresso com recorte lateral */}
          <Card className="relative overflow-hidden p-0">
            <div className="flex items-center justify-between gap-3 bg-bg-elevated px-4 py-3.5 sm:px-5">
              <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[color:var(--brand)]">
                <Ticket className="h-4 w-4 shrink-0" aria-hidden />
                Ingresso custodiado
              </span>
              <span className="shrink-0 font-mono text-xs font-semibold tracking-widest text-fg-muted">
                {order.code}
              </span>
            </div>

            <div className="relative flex items-center">
              <span
                aria-hidden
                className=" -ml-3 h-6 w-6 shrink-0 rounded-full border border-border bg-bg"
              />
              <div className="w-full border-t border-dashed border-border-strong" />
              <span
                aria-hidden
                className="-mr-3 h-6 w-6 shrink-0 rounded-full border border-border bg-bg"
              />
            </div>

            <div className="px-4 pb-5 pt-3 sm:px-5">
              <dl className="space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-fg-muted">Evento</dt>
                <dd className="min-w-0 break-words text-right text-fg">
                  <Link
                    href={`/eventos/${order.event.slug}`}
                    className="hover:underline"
                  >
                    {order.event.title}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="flex shrink-0 items-center gap-1.5 text-fg-muted">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden /> Data
                </dt>
                <dd className="min-w-0 break-words text-right text-fg">
                  {formatDateLong(order.event.date)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="flex shrink-0 items-center gap-1.5 text-fg-muted">
                  <MapPin className="h-3.5 w-3.5" aria-hidden /> Local
                </dt>
                <dd className="min-w-0 break-words text-right text-fg">
                  {order.event.venue?.name ?? order.event.city}, {order.event.state}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-fg-muted">Tipo</dt>
                <dd className="min-w-0 break-words text-right text-fg">
                  {ticketLabel}
                  {order.listing.sector ? ` · ${order.listing.sector}` : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-fg-muted">Quantidade</dt>
                <dd className="text-right text-fg">{order.quantity}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-fg-muted">Forma de entrega</dt>
                <dd className="min-w-0 break-words text-right text-fg">
                  {delivery?.label ?? "Transferência digital"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="shrink-0 text-fg-muted">
                  {isBuyer ? "Vendedor" : "Comprador"}
                </dt>
                <dd className="min-w-0 text-right text-fg">
                  <span className="inline-flex items-center gap-1 font-medium">
                    {isBuyer ? "Vendedor protegido" : "Comprador protegido"}
                    {counterpart.verified && (
                      <BadgeCheck
                        className="h-4 w-4 shrink-0 text-[color:var(--success)]"
                        aria-label="Identidade verificada"
                      />
                    )}
                  </span>
                </dd>
              </div>
              {boxOfficeGuide && (
                <div className="flex justify-between gap-3 border-t border-border pt-2.5">
                  <dt className="flex shrink-0 items-center gap-1.5 text-fg-muted">
                    <BookOpen className="h-3.5 w-3.5" aria-hidden /> Bilheteria
                  </dt>
                  <dd className="min-w-0 break-words text-right">
                    <Link
                      href={`/bilheterias/${boxOfficeGuide.slug}`}
                      className="text-xs font-medium text-[color:var(--brand)] hover:underline"
                    >
                      Como transferir na {boxOfficeGuide.name} →
                    </Link>
                  </dd>
                </div>
              )}
            </dl>
            </div>
          </Card>

          {order.autoDelivered ? (
            <Card className="ring-gradient space-y-4 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="flex items-center gap-2 font-medium text-fg">
                  <Lock
                    className="h-4 w-4 text-[color:var(--brand)]"
                    aria-hidden
                  />
                  Cofre Zayora · Entrega Instantânea
                </h2>
                <Badge tone="success">
                  <Zap className="h-3 w-3" aria-hidden /> Liberado automaticamente
                </Badge>
              </div>

              {canViewVaultSecrets ? (
                <>
                  <p className="text-sm text-fg-muted">
                    Seu pagamento foi confirmado e o Cofre Zayora liberou
                    automaticamente o acesso oficial abaixo.
                  </p>

                  {vaultClaimLinks.length > 0 && (
                    <div className="space-y-2">
                      {vaultClaimLinks.map((claimUrl, idx) => (
                        <a
                          key={idx}
                          href={claimUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="gradient-brand inline-flex h-11 w-full items-center justify-center gap-2 rounded-pill px-5 text-sm font-semibold text-white shadow-soft transition hover:brightness-110"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden />
                          {vaultClaimLinks.length === 1
                            ? `Resgatar ingresso oficial${order.event.boxOffice ? ` na ${order.event.boxOffice}` : ""}`
                            : `Resgatar ingresso ${idx + 1} de ${vaultClaimLinks.length}${order.event.boxOffice ? ` na ${order.event.boxOffice}` : ""}`}
                        </a>
                      ))}
                      <p className="text-xs text-fg-subtle">
                        Importante: aceite o ingresso dentro da sua conta oficial
                        {order.event.boxOffice
                          ? ` da ${order.event.boxOffice}`
                          : ""}{" "}
                        antes de clicar em “Confirmar recebimento”.
                      </p>
                    </div>
                  )}

                  {order.deliveryFileUrl &&
                    isSafeFileUrl(order.deliveryFileUrl) && (
                      <div>
                        <a
                          href={order.deliveryFileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="gradient-brand inline-flex h-11 w-full items-center justify-center gap-2 rounded-pill px-5 text-sm font-semibold text-white shadow-soft transition hover:brightness-110"
                        >
                          <ExternalLink className="h-4 w-4" aria-hidden />
                          Abrir ingresso oficial do Cofre
                        </a>
                      </div>
                    )}
                </>
              ) : (
                <p className="text-sm text-fg-muted">
                  O Cofre Zayora já entregou automaticamente o(s) ingresso(s)
                  deste pedido ao comprador. Nenhuma ação manual de envio é
                  necessária — aguarde a confirmação do comprador (ou a
                  liberação automática após o evento) para receber seu saldo na
                  carteira.
                </p>
              )}
            </Card>
          ) : (
            order.deliveryNote && (
              <Card className="p-5">
                <h2 className="font-medium text-fg">Entrega registrada</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm text-fg-muted">
                  {order.deliveryNote}
                </p>
                {order.deliveryFileUrl &&
                  isSafeFileUrl(order.deliveryFileUrl) &&
                  (isActiveOrder || isSeller || user.role === "ADMIN") && (
                    <a
                      href={order.deliveryFileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="mt-3 inline-block text-sm font-medium text-[color:var(--brand)] hover:underline"
                    >
                      Abrir ingresso enviado
                    </a>
                  )}
              </Card>
            )
          )}

          {order.dispute && (
            <Card className="border-[color-mix(in_srgb,var(--danger)_35%,transparent)] p-5">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-medium text-fg">Disputa</h2>
                <Badge tone="danger">
                  {DISPUTE_STATUS_LABEL[order.dispute.status as DisputeStatus]}
                </Badge>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm text-fg-muted">
                {order.dispute.description}
              </p>
              {order.dispute.resolution && (
                <p className="mt-3 rounded-xl bg-bg px-3 py-2.5 text-sm text-fg">
                  <strong>Resolução:</strong> {order.dispute.resolution}
                </p>
              )}
            </Card>
          )}

          <Card className="p-5">
            <h2 className="mb-4 font-medium text-fg">
              Mensagens entre comprador e vendedor
            </h2>
            <OrderChat
              orderId={order.id}
              currentUserId={user.id}
              closed={["CANCELADO", "REEMBOLSADO"].includes(status)}
              messages={order.messages.map((msg) => ({
                id: msg.id,
                senderId: msg.senderId,
                senderName:
                  msg.senderId === user.id
                    ? "Você"
                    : msg.senderId === order.sellerId
                      ? "Vendedor"
                      : "Comprador",
                body: msg.body,
                attachmentUrl:
                  msg.attachmentUrl && isSafeFileUrl(msg.attachmentUrl)
                    ? msg.attachmentUrl
                    : null,
                createdAtLabel: formatDateTime(msg.createdAt),
              }))}
            />
          </Card>

          <Card className="p-5">
            <h2 className="font-medium text-fg">Histórico</h2>
            <ol className="mt-4 space-y-4">
              {order.timeline.map((item) => (
                <li key={item.id} className="flex gap-3">
                  <span
                    className="gradient-brand mt-1.5 h-2 w-2 shrink-0 rounded-full"
                    aria-hidden
                  />
                  <div>
                    <p className="text-sm text-fg">{item.message}</p>
                    <p className="text-xs text-fg-subtle">
                      {formatDateTime(item.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <aside className="min-w-0 space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <h2 className="font-medium text-fg">Resumo</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-fg-muted">
                  {order.quantity}× {formatBRL(order.unitPriceCents)}
                </dt>
                <dd className="text-fg">{formatBRL(order.subtotalCents)}</dd>
              </div>
              {isSeller ? (
                <div className="flex justify-between">
                  <dt className="text-fg-muted">
                    Taxa Zayora ({Math.round(SELLER_FEE_RATE * 100)}%)
                  </dt>
                  <dd className="text-fg">
                    −{formatBRL(calcSellerServiceFeeCents(order.subtotalCents))}
                  </dd>
                </div>
              ) : (
                <>
                  <div className="flex justify-between">
                    <dt className="text-fg-muted">
                      Taxa de serviço Zayora ({Math.round(BUYER_FEE_RATE * 100)}%)
                    </dt>
                    <dd className="text-fg">
                      {formatBRL(calcBuyerServiceFeeCents(order.subtotalCents))}
                    </dd>
                  </div>
                  {order.paymentFeeCents > 0 && (
                    <div className="flex justify-between">
                      <dt className="text-fg-muted">Taxa de processamento</dt>
                      <dd className="text-fg">
                        {formatBRL(order.paymentFeeCents)}
                      </dd>
                    </div>
                  )}
                </>
              )}
              <div className="mt-3 flex justify-between border-t border-border pt-3">
                <dt className="font-medium text-fg">
                  {isSeller ? "Você recebe" : "Total"}
                </dt>
                <dd className="font-display text-xl font-semibold text-fg">
                  {formatBRL(
                    isSeller ? order.sellerPayoutCents : order.totalCents,
                  )}
                </dd>
              </div>
            </dl>

            <p className="mt-4 flex items-start gap-2 text-xs text-fg-subtle">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--success)]" aria-hidden />
              <span>
                {isSeller
                  ? "O valor é liberado na sua carteira assim que o comprador confirmar (ou após o evento)."
                  : "Seu dinheiro fica retido pelo Zayora até você confirmar o recebimento."}{" "}
                <Link
                  href="/reembolso"
                  className="font-medium text-[color:var(--brand)] hover:underline"
                >
                  Ver política de reembolso
                </Link>
                .
              </span>
            </p>
          </Card>

          {isBuyer && status === "AGUARDANDO_PAGAMENTO" && (
            <Card className="p-5">
              <h2 className="mb-4 font-medium text-fg">Pagamento</h2>
              {order.listing.vaultEnabled && (
                <p className="mb-4 flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--success)_35%,transparent)] bg-[color-mix(in_srgb,var(--success)_10%,transparent)] px-3 py-2.5 text-xs text-fg">
                  <Zap
                    className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[color:var(--success)]"
                    aria-hidden
                  />
                  <span>
                    <strong>Entrega instantânea:</strong> ingresso já depositado
                    no Cofre Zayora. Assim que o pagamento confirmar, o acesso é
                    liberado na hora nesta tela.
                  </span>
                </p>
              )}
              <PaymentPanel
                orderId={order.id}
                subtotalCents={order.subtotalCents}
                absorbsBuyerFee={order.listing.absorbsBuyerFee}
                isLiveGateway={paymentsIsLive()}
                existingCharge={{
                  method: order.paymentMethod,
                  pixQrCode: order.pixQrCode,
                  pixCopyPaste: order.pixCopyPaste,
                  paymentUrl: order.paymentUrl,
                }}
              />
            </Card>
          )}

          {isSeller && status === "EM_CUSTODIA" && (
            <Card className="p-5">
              <h2 className="mb-1.5 font-medium text-fg">Transferir ingresso</h2>
              <p className="mb-4 text-xs text-fg-muted">
                O pagamento foi confirmado para a plataforma. Transfira o ingresso e clique em “Enviado”.
              </p>
              <DeliveryPanel orderId={order.id} />
            </Card>
          )}

          {isBuyer && status === "ENTREGUE" && !order.confirmedAt && (
            <Card className="p-5">
              <h2 className="mb-4 font-medium text-fg">Confirmar recebimento</h2>
              <ConfirmPanel orderId={order.id} />
            </Card>
          )}

          {order.confirmedAt && status === "ENTREGUE" && (
            <Card className="p-5">
              <h2 className="font-medium text-fg">Recebimento confirmado</h2>
              <p className="mt-1.5 text-xs text-fg-muted">
                O comprador já marcou este ingresso como recebido. O valor permanece retido com segurança e será liberado ao vendedor após o evento.
              </p>
            </Card>
          )}

          {(status === "AGUARDANDO_PAGAMENTO" ||
            (status === "EM_CUSTODIA" && (isBuyer || user.role === "ADMIN"))) && (
            <Card className="p-4">
              <CancelButton orderId={order.id} />
            </Card>
          )}

          {["EM_CUSTODIA", "ENTREGUE"].includes(status) && !order.dispute && (
            <Card className="p-4">
              <DisputePanel orderId={order.id} />
            </Card>
          )}
        </aside>
      </div>
    </div>
  );
}
