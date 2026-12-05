import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ProfileForm } from "./profile-form";
import { PrivacyControls } from "./privacy-controls";
import { Badge, Card } from "@/components/ui/primitives";
import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const user = await requireUser();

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
        <Link
          href={`/u/${user.id}`}
          className="inline-flex items-center gap-1 text-xs font-medium text-[color:var(--brand)] hover:underline"
        >
          Ver meu perfil público <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </Link>
      </div>

      <ProfileForm
        user={{
          name: user.name,
          email: user.email,
          document: user.document,
          phone: user.phone,
          pixKey: user.pixKey,
          bio: user.bio,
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
