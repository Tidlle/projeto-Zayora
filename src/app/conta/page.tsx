import type { Metadata } from "next";
import Link from "next/link";
import { AlertTriangle, BadgeCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ProfileForm } from "./profile-form";
import { PrivacyControls } from "./privacy-controls";
import { Badge, Card } from "@/components/ui/primitives";
import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Perfil" };

export default async function ProfilePage(props: PageProps<"/conta">) {
  const [user, params] = await Promise.all([
    requireUser(),
    props.searchParams,
  ]);

  const missingSecurityKyc =
    !user.selfieUrl || !user.zipCode || !user.street || !user.city || !user.state;
  const forceCompleteNotice = params.completar === "1" || missingSecurityKyc;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3 max-w-lg">
        <div className="flex items-center gap-2">
          {user.verified ? (
            <Badge tone="success">
              <BadgeCheck className="h-3.5 w-3.5" aria-hidden /> Identidade
              verificada
            </Badge>
          ) : (
            <Badge tone="warn">
              Preencha CPF e WhatsApp para verificar sua conta
            </Badge>
          )}
        </div>
      </div>

      {forceCompleteNotice && (
        <div className="flex max-w-lg items-start gap-2.5 rounded-xl border border-[color-mix(in_srgb,var(--warning)_40%,transparent)] bg-[color-mix(in_srgb,var(--warning)_10%,transparent)] px-4 py-3 text-sm text-fg">
          <AlertTriangle
            className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--warning)]"
            aria-hidden
          />
          <div>
            <p className="font-medium">Complete seu cadastro de segurança</p>
            <p className="mt-0.5 text-xs text-fg-muted">
              Preencha seu endereço completo e envie sua verificação facial abaixo para manter sua conta regularizada.
            </p>
          </div>
        </div>
      )}

      <ProfileForm
        user={{
          name: user.name,
          email: user.email,
          document: user.document,
          phone: user.phone,
          pixKey: user.pixKey,
          bio: user.bio,
          selfieUrl: user.selfieUrl,
          zipCode: user.zipCode,
          street: user.street,
          number: user.number,
          complement: user.complement,
          neighborhood: user.neighborhood,
          city: user.city,
          state: user.state,
        }}
      />

      <Card className="max-w-lg p-5">
        <p className="font-medium text-fg">Seu link de indicação</p>
        <p className="mt-1 text-sm text-fg-muted">
          Compartilhe e ganhe comissão em cada compra concluída pelos seus
          indicados.
        </p>
        <code className="mt-3 block truncate rounded-xl bg-bg px-3 py-2.5 text-sm text-fg">
          /cadastro?ref={user.referralCode}
        </code>
        <Link
          href="/indique"
          className="mt-3 inline-block text-sm font-medium text-[color:var(--brand)] hover:underline"
        >
          Ver o programa completo
        </Link>
      </Card>

      <PrivacyControls />

      <form action={logout} className="max-w-lg">
        <Button type="submit" variant="secondary">
          Sair da conta
        </Button>
      </form>
    </div>
  );
}
