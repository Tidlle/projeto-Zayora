"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  destroySession,
  generateReferralCode,
  hashPassword,
  verifyPassword,
} from "@/lib/auth";
import { notify } from "@/lib/notifications";
import type { Role } from "@/lib/domain";

export type AuthState = { error?: string } | undefined;

const emailSchema = z.string().trim().toLowerCase().email("E-mail inválido.");

const registerSchema = z.object({
  name: z.string().trim().min(3, "Informe seu nome completo."),
  email: emailSchema,
  password: z.string().min(8, "A senha precisa de no mínimo 8 caracteres."),
  referral: z.string().trim().toUpperCase().optional(),
  accepted: z.literal("on", {
    message: "É necessário aceitar os termos de uso.",
  }),
});

export async function register(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    referral: formData.get("referral") || undefined,
    accepted: formData.get("accepted"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const { name, email, password, referral } = parsed.data;

  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "Já existe uma conta com este e-mail." };
  }

  const referrer = referral
    ? await prisma.user.findUnique({ where: { referralCode: referral } })
    : null;

  // Colisão de código é rara, mas o campo é único: tentamos algumas vezes.
  let user = null;
  for (let attempt = 0; attempt < 5 && !user; attempt++) {
    const code = generateReferralCode(name);
    if (await prisma.user.findUnique({ where: { referralCode: code } })) continue;
    user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        referralCode: code,
        referredById: referrer?.id ?? null,
      },
    });
  }

  if (!user) {
    return { error: "Não foi possível criar sua conta. Tente novamente." };
  }

  if (referrer) {
    await notify({
      userId: referrer.id,
      type: "REFERRAL",
      title: "Novo indicado no Zayora",
      body: `${name.split(" ")[0]} criou uma conta pelo seu link. Você ganha comissão nas transações dessa pessoa.`,
      link: "/indique",
    });
  }

  await createSession({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
  });

  redirect("/conta/compras");
}

export async function login(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = z
    .object({ email: emailSchema, password: z.string().min(1, "Informe a senha.") })
    .safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const user = await prisma.user.findUnique({
    where: { email: parsed.data.email },
  });

  // Mensagem genérica de propósito: não revela se o e-mail existe.
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "E-mail ou senha incorretos." };
  }

  await createSession({
    userId: user.id,
    email: user.email,
    name: user.name,
    role: user.role as Role,
  });

  const next = String(formData.get("next") || "");
  redirect(next.startsWith("/") ? next : "/conta/compras");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
