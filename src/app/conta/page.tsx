import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { ProfileForm } from "./profile-form";
import { Card } from "@/components/ui/primitives";
import { logout } from "@/app/(auth)/actions";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Perfil" };

export default async function ProfilePage() {
  const user = await requireUser();

  return (
    <div className="space-y-8">
      <ProfileForm
        user={{
          name: user.name,
          email: user.email,
          phone: user.phone,
          pixKey: user.pixKey,
          bio: user.bio,
        }}
      />

      <Card className="max-w-lg p-5">
        <p className="font-medium text-fg">Seu link de indicação</p>
        <p className="mt-1 text-sm text-fg-muted">
          Compartilhe e ganhe comissão sobre as transações de quem você indicar.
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

      <form action={logout} className="max-w-lg">
        <Button type="submit" variant="secondary">
          Sair da conta
        </Button>
      </form>
    </div>
  );
}
