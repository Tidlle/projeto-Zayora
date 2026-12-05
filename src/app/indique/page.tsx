import type { Metadata } from "next";
import { headers } from "next/headers";
import { Gift, Share2, Wallet } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { formatBRL, publicName, relativeTime } from "@/lib/format";
import { PLATFORM_FEE_RATE, REFERRAL_SHARE_RATE } from "@/lib/domain";
import { Card, EmptyState, SectionTitle } from "@/components/ui/primitives";
import { ButtonLink } from "@/components/ui/button";
import { CopyLink } from "./copy-link";

export const metadata: Metadata = {
  title: "Indique e ganhe",
  description:
    "Compartilhe seu link do Zayora e ganhe comissão em cada compra concluída por quem você indicar.",
};

const steps = [
  {
    icon: Share2,
    title: "Compartilhe seu link",
    text: "Cada conta tem um código único. Mande para quem compra ou vende ingressos.",
  },
  {
    icon: Gift,
    title: "A pessoa se cadastra",
    text: "Quem entrar pelo seu link fica vinculado a você para sempre.",
  },
  {
    icon: Wallet,
    title: "Você ganha em cada compra",
    text: `Você recebe ${Math.round(REFERRAL_SHARE_RATE * 100)}% da nossa taxa de ${Math.round(PLATFORM_FEE_RATE * 100)}% toda vez que um pedido do seu indicado é concluído.`,
  },
];

export default async function ReferralPage() {
  const user = await getCurrentUser();

  if (!user) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <SectionTitle
          title="Indique e ganhe"
          description="Compartilhe o Zayora e receba parte da nossa taxa em cada compra concluída pelos seus indicados."
        />
        <div className="grid gap-4 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, text }) => (
            <Card key={title} className="p-5">
              <Icon className="mb-3 h-5 w-5 text-[color:var(--brand)]" aria-hidden />
              <p className="font-medium text-fg">{title}</p>
              <p className="mt-1 text-sm text-fg-muted">{text}</p>
            </Card>
          ))}
        </div>
        <ButtonLink href="/cadastro" size="lg" className="mt-8">
          Criar conta e pegar meu link
        </ButtonLink>
      </div>
    );
  }

  const headerList = await headers();
  const host = headerList.get("host") ?? "localhost:3000";
  const protocol = host.startsWith("localhost") ? "http" : "https";
  const referralUrl = `${protocol}://${host}/cadastro?ref=${user.referralCode}`;

  const [referrals, commissions] = await Promise.all([
    prisma.user.findMany({
      where: { referredById: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, createdAt: true },
    }),
    prisma.commission.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { order: { include: { event: { select: { title: true } } } } },
    }),
  ]);

  const total = commissions.reduce(
    (sum, commission) => sum + commission.amountCents,
    0,
  );

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <SectionTitle
        title="Indique e ganhe"
        description={`Você recebe ${Math.round(REFERRAL_SHARE_RATE * 100)}% da taxa do Zayora em cada pedido concluído por quem entrar pelo seu link.`}
      />

      <Card className="ring-gradient p-6">
        <p className="text-sm text-fg-muted">Seu link de indicação</p>
        <div className="mt-3">
          <CopyLink url={referralUrl} />
        </div>
      </Card>

      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <Card className="p-6">
          <p className="text-sm text-fg-muted">Pessoas indicadas</p>
          <p className="mt-1 font-display text-4xl font-semibold text-fg">
            {referrals.length}
          </p>
        </Card>
        <Card className="p-6">
          <p className="text-sm text-fg-muted">Total ganho</p>
          <p className="mt-1 font-display text-4xl font-semibold text-[color:var(--success)]">
            {formatBRL(total)}
          </p>
        </Card>
      </div>

      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {steps.map(({ icon: Icon, title, text }) => (
          <Card key={title} className="p-5">
            <Icon className="mb-3 h-5 w-5 text-[color:var(--brand)]" aria-hidden />
            <p className="font-medium text-fg">{title}</p>
            <p className="mt-1 text-sm text-fg-muted">{text}</p>
          </Card>
        ))}
      </div>

      <section className="mt-12">
        <h2 className="mb-4 font-display text-xl font-semibold text-fg">
          Suas indicações
        </h2>
        {referrals.length ? (
          <ul className="space-y-3">
            {referrals.map((referral) => (
              <li key={referral.id}>
                <Card className="flex items-center justify-between gap-4 p-4">
                  <p className="text-sm font-medium text-fg">
                    {publicName(referral.name)}
                  </p>
                  <span className="text-xs text-fg-subtle">
                    entrou {relativeTime(referral.createdAt)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            icon={<Gift className="h-8 w-8" />}
            title="Nenhuma indicação ainda"
            description="Compartilhe seu link com quem compra ou vende ingressos."
          />
        )}
      </section>

      {commissions.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-xl font-semibold text-fg">
            Comissões
          </h2>
          <ul className="space-y-3">
            {commissions.map((commission) => (
              <li key={commission.id}>
                <Card className="flex items-center justify-between gap-4 p-4">
                  <div className="min-w-0">
                    <p className="truncate text-sm text-fg">
                      {commission.order.event.title}
                    </p>
                    <p className="text-xs text-fg-subtle">
                      {relativeTime(commission.createdAt)}
                    </p>
                  </div>
                  <span className="shrink-0 font-medium text-[color:var(--success)]">
                    + {formatBRL(commission.amountCents)}
                  </span>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
