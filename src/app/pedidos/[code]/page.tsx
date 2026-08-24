import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDateLong, formatDateTime, publicName } from "@/lib/format";
import {
  DELIVERY_METHODS,
  DISPUTE_STATUS_LABEL,
  ORDER_STATUS_HINT,
  ORDER_STATUS_LABEL,
  ORDER_STATUS_TONE,
  TICKET_TYPES,
  type DisputeStatus,
  type OrderStatus,
} from "@/lib/domain";
import { Badge, Card } from "@/components/ui/primitives";
import {
  CancelButton,
  ConfirmPanel,
  DeliveryPanel,
  DisputePanel,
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
      buyer: { select: { id: true, name: true } },
      seller: { select: { id: true, name: true } },
      dispute: true,
      timeline: { orderBy: { createdAt: "asc" } },
    },
  });

  if (!order) notFound();

  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  if (!isBuyer && !isSeller && user.role !== "ADMIN") notFound();

  const status = order.status as OrderStatus;
  const currentStep = STEPS.findIndex((step) => step.key === status);
  const ticketLabel =
    TICKET_TYPES.find((type) => type.value === order.listing.ticketType)?.label ??
    order.listing.ticketType;
  const delivery = DELIVERY_METHODS.find(
    (method) => method.value === order.listing.deliveryMethod,
  );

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

      {/* Trilha da custódia */}
      {!["CANCELADO", "REEMBOLSADO", "EM_DISPUTA"].includes(status) && (
        <ol className="mt-8 grid grid-cols-4 gap-2">
          {STEPS.map((step, index) => {
            const done = index <= currentStep;
            return (
              <li key={step.key}>
                <div
                  className={`h-1 rounded-full ${done ? "gradient-brand" : "bg-border"}`}
                  aria-hidden
                />
                <p
                  className={`mt-2 text-xs ${done ? "font-medium text-fg" : "text-fg-subtle"}`}
                >
                  {step.label}
                </p>
              </li>
            );
          })}
        </ol>
      )}

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="font-medium text-fg">Detalhes do ingresso</h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-4">
                <dt className="text-fg-muted">Evento</dt>
                <dd className="text-right text-fg">
                  <Link
                    href={`/eventos/${order.event.slug}`}
                    className="hover:underline"
                  >
                    {order.event.title}
                  </Link>
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="flex items-center gap-1.5 text-fg-muted">
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden /> Data
                </dt>
                <dd className="text-right text-fg">
                  {formatDateLong(order.event.date)}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="flex items-center gap-1.5 text-fg-muted">
                  <MapPin className="h-3.5 w-3.5" aria-hidden /> Local
                </dt>
                <dd className="text-right text-fg">
                  {order.event.venue?.name ?? order.event.city}, {order.event.state}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-fg-muted">Tipo</dt>
                <dd className="text-right text-fg">
                  {ticketLabel}
                  {order.listing.sector ? ` · ${order.listing.sector}` : ""}
                </dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-fg-muted">Quantidade</dt>
                <dd className="text-right text-fg">{order.quantity}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-fg-muted">Forma de entrega</dt>
                <dd className="text-right text-fg">{delivery?.label}</dd>
              </div>
              <div className="flex justify-between gap-4">
                <dt className="text-fg-muted">
                  {isBuyer ? "Vendedor" : "Comprador"}
                </dt>
                <dd className="text-right text-fg">
                  {publicName(isBuyer ? order.seller.name : order.buyer.name)}
                </dd>
              </div>
            </dl>
          </Card>

          {order.deliveryNote && (
            <Card className="p-5">
              <h2 className="font-medium text-fg">Entrega registrada</h2>
              <p className="mt-2 whitespace-pre-wrap text-sm text-fg-muted">
                {order.deliveryNote}
              </p>
              {order.deliveryFileUrl && (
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

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card className="p-5">
            <h2 className="font-medium text-fg">Resumo</h2>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between">
                <dt className="text-fg-muted">
                  {order.quantity}× {formatBRL(order.unitPriceCents)}
                </dt>
                <dd className="text-fg">{formatBRL(order.subtotalCents)}</dd>
              </div>
              {isSeller && (
                <div className="flex justify-between">
                  <dt className="text-fg-muted">Taxa Zayora (3%)</dt>
                  <dd className="text-fg">−{formatBRL(order.feeCents)}</dd>
                </div>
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
              {isSeller
                ? "O valor é liberado na sua carteira assim que o comprador confirmar."
                : "Seu dinheiro fica retido pelo Zayora até você confirmar o recebimento."}
            </p>
          </Card>

          {isBuyer && status === "AGUARDANDO_PAGAMENTO" && (
            <Card className="p-5">
              <h2 className="mb-4 font-medium text-fg">Pagamento</h2>
              <PaymentPanel
                orderId={order.id}
                total={formatBRL(order.totalCents)}
              />
            </Card>
          )}

          {isSeller && status === "EM_CUSTODIA" && (
            <Card className="p-5">
              <h2 className="mb-4 font-medium text-fg">Enviar ingresso</h2>
              <DeliveryPanel orderId={order.id} />
            </Card>
          )}

          {isBuyer && (status === "ENTREGUE" || status === "EM_CUSTODIA") && (
            <Card className="p-5">
              <h2 className="mb-4 font-medium text-fg">Confirmar recebimento</h2>
              <ConfirmPanel orderId={order.id} />
            </Card>
          )}

          {["AGUARDANDO_PAGAMENTO", "EM_CUSTODIA"].includes(status) && (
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
