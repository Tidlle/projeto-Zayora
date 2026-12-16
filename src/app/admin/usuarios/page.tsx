import type { Metadata } from "next";
import { Camera, MapPin, ShieldCheck, UserCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { formatDateTime } from "@/lib/format";
import { Badge, Card } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { toggleEarlyPayout } from "../actions";

export const metadata: Metadata = { title: "Usuários e confiança" };

export default async function AdminUsersPage() {
  const users = await prisma.user.findMany({
    orderBy: [{ earlyPayoutEnabled: "desc" }, { createdAt: "desc" }],
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      document: true,
      role: true,
      verified: true,
      earlyPayoutEnabled: true,
      selfieUrl: true,
      zipCode: true,
      street: true,
      number: true,
      complement: true,
      neighborhood: true,
      city: true,
      state: true,
      createdAt: true,
      _count: {
        select: {
          sales: { where: { status: "CONCLUIDO" } },
          purchases: { where: { status: "CONCLUIDO" } },
        },
      },
    },
  });

  const trustedCount = users.filter((u) => u.earlyPayoutEnabled).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-border bg-bg-elevated px-4 py-3">
        <p className="text-sm text-fg-muted">
          <strong className="font-semibold text-fg">{users.length}</strong>{" "}
          usuário(s) cadastrado(s) ·{" "}
          <strong className="font-semibold text-fg">{trustedCount}</strong> com
          recebimento antecipado liberado
        </p>
        <span className="text-xs text-fg-subtle">
          Por padrão, vendedores recebem somente após o evento
        </span>
      </div>

      <ul className="space-y-4">
        {users.map((u) => {
          const hasAddress = Boolean(u.street && u.city && u.state);
          const addressLine = hasAddress
            ? `${u.street}, ${u.number ?? "s/n"}${u.complement ? ` (${u.complement})` : ""} — ${u.neighborhood ?? ""}, ${u.city}/${u.state}${u.zipCode ? ` · CEP ${u.zipCode}` : ""}`
            : "Endereço não informado";

          return (
            <li key={u.id}>
              <Card className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex min-w-0 items-start gap-3.5">
                    {u.selfieUrl ? (
                      <a
                        href={u.selfieUrl}
                        target="_blank"
                        rel="noreferrer"
                        title="Abrir foto facial em nova aba"
                        className="shrink-0 overflow-hidden rounded-xl border border-border bg-bg-elevated"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={u.selfieUrl}
                          alt={`Facial de ${u.name}`}
                          className="h-16 w-16 object-cover"
                        />
                      </a>
                    ) : (
                      <span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-border bg-bg-elevated text-fg-subtle">
                        <Camera className="h-5 w-5" aria-hidden />
                      </span>
                    )}

                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-medium text-fg">{u.name}</p>
                        {u.role === "ADMIN" && <Badge tone="brand">Admin</Badge>}
                        {u.verified && (
                          <Badge tone="info">
                            <ShieldCheck className="h-3 w-3" aria-hidden />
                            Verificado
                          </Badge>
                        )}
                        {u.earlyPayoutEnabled && (
                          <Badge tone="success">
                            <UserCheck className="h-3 w-3" aria-hidden />
                            Recebe antes do evento
                          </Badge>
                        )}
                      </div>

                      <p className="text-xs text-fg-muted">
                        {u.email}
                        {u.phone ? ` · ${u.phone}` : ""}
                        {u.document ? ` · CPF ${u.document}` : ""}
                      </p>

                      <p className="flex items-start gap-1.5 text-xs text-fg-subtle">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
                        <span>{addressLine}</span>
                      </p>

                      <p className="text-[11px] text-fg-subtle">
                        {u._count.sales} venda(s) · {u._count.purchases} compra(s) ·
                        cadastro em {formatDateTime(u.createdAt)}
                      </p>
                    </div>
                  </div>

                  {u.role !== "ADMIN" && (
                    <form action={toggleEarlyPayout}>
                      <input type="hidden" name="userId" value={u.id} />
                      <input
                        type="hidden"
                        name="enabled"
                        value={u.earlyPayoutEnabled ? "0" : "1"}
                      />
                      <Button
                        type="submit"
                        size="sm"
                        variant={u.earlyPayoutEnabled ? "outline" : "secondary"}
                        className={
                          u.earlyPayoutEnabled
                            ? "border-[color-mix(in_srgb,var(--danger)_35%,transparent)] text-[color:var(--danger)] hover:bg-[color-mix(in_srgb,var(--danger)_10%,transparent)]"
                            : ""
                        }
                      >
                        {u.earlyPayoutEnabled
                          ? "Remover recebimento antecipado"
                          : "Liberar recebimento antes do evento"}
                      </Button>
                    </form>
                  )}
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
