"use server";

import { createHash, randomBytes } from "node:crypto";
import { headers } from "next/headers";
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
import { notify, sendExternalAlert } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/rate-limit";
import { logger } from "@/lib/logger";
import { isImage, saveUpload } from "@/lib/uploads";
import type { Role } from "@/lib/domain";

export type AuthState =
  | { error?: string; success?: string; devResetUrl?: string }
  | undefined;

const emailSchema = z.string().trim().toLowerCase().email("E-mail inválido.");

async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
}

const registerSchema = z.object({
  name: z.string().trim().min(3, "Informe seu nome completo."),
  email: emailSchema,
  password: z.string().min(8, "A senha precisa de no mínimo 8 caracteres."),
  zipCode: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .refine((v) => v.length === 8, "Informe um CEP válido com 8 dígitos."),
  street: z.string().trim().min(3, "Informe o endereço (rua/avenida)."),
  number: z.string().trim().min(1, "Informe o número do endereço."),
  complement: z.string().trim().optional(),
  neighborhood: z.string().trim().min(2, "Informe o bairro."),
  city: z.string().trim().min(2, "Informe a cidade."),
  state: z
    .string()
    .trim()
    .toUpperCase()
    .length(2, "Informe a UF com 2 letras."),
  referral: z.string().trim().toUpperCase().optional(),
  accepted: z.literal("on", {
    message:
      "É necessário aceitar os Termos de Serviço e a Política de Privacidade.",
  }),
});

export async function register(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const ip = await clientIp();
  const rl = checkRateLimit(`register:${ip}`, 8, 15 * 60 * 1000);
  if (!rl.allowed) {
    return { error: "Muitas tentativas. Aguarde alguns minutos." };
  }

  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    zipCode: formData.get("zipCode"),
    street: formData.get("street"),
    number: formData.get("number"),
    complement: formData.get("complement") || undefined,
    neighborhood: formData.get("neighborhood"),
    city: formData.get("city"),
    state: formData.get("state"),
    referral: formData.get("referral") || undefined,
    accepted: formData.get("accepted"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const selfieFile = formData.get("selfie");
  if (!(selfieFile instanceof File) || selfieFile.size === 0) {
    return {
      error: "Envie ou capture sua foto facial para segurança do cadastro.",
    };
  }
  if (!isImage(selfieFile)) {
    return { error: "A foto facial precisa ser PNG, JPG ou WebP." };
  }

  const {
    name,
    email,
    password,
    zipCode,
    street,
    number,
    complement,
    neighborhood,
    city,
    state,
    referral,
  } = parsed.data;

  const livenessVerified = formData.get("livenessVerified") === "1";
  const livenessChallenge = String(formData.get("livenessChallenge") ?? "");

  if (await prisma.user.findUnique({ where: { email } })) {
    return { error: "Já existe uma conta com este e-mail." };
  }

  const selfieUpload = await saveUpload(selfieFile, "selfies");
  if (!selfieUpload.ok) {
    return { error: selfieUpload.error };
  }

  logger.info("auth.register.selfie_captured", {
    component: "auth",
    operation: "register",
    livenessVerified,
    livenessChallenge: livenessChallenge || "none",
  });

  const referrer = referral
    ? await prisma.user.findUnique({ where: { referralCode: referral } })
    : null;

  let user = null;
  for (let attempt = 0; attempt < 5 && !user; attempt++) {
    const code = generateReferralCode(name);
    if (await prisma.user.findUnique({ where: { referralCode: code } })) continue;
    user = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash: await hashPassword(password),
        zipCode,
        street,
        number,
        complement: complement || null,
        neighborhood,
        city,
        state,
        selfieUrl: selfieUpload.url,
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
      body: `${name.split(" ")[0]} criou uma conta pelo seu link. Você ganha comissão em cada compra concluída por essa pessoa.`,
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
  const ip = await clientIp();
  const rl = checkRateLimit(`login:${ip}`, 12, 10 * 60 * 1000);
  if (!rl.allowed) {
    return { error: "Muitas tentativas de login. Aguarde alguns minutos." };
  }

  const parsed = z
    .object({
      email: emailSchema,
      password: z.string().min(1, "Informe a senha."),
    })
    .safeParse({
      email: formData.get("email"),
      password: formData.get("password"),
    });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  try {
    const user = await prisma.user.findUnique({
      where: { email: parsed.data.email },
    });

    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      return { error: "E-mail ou senha incorretos." };
    }

    await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as Role,
    });
  } catch {
    return {
      error:
        "Não foi possível concluir o login agora. Tente novamente em instantes.",
    };
  }

  const next = String(formData.get("next") || "");
  redirect(
    next.startsWith("/") && !next.startsWith("//") ? next : "/conta/compras",
  );
}

export async function requestPasswordReset(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const ip = await clientIp();
  const rl = checkRateLimit(`reset:${ip}`, 5, 15 * 60 * 1000);
  if (!rl.allowed) {
    return { error: "Muitas solicitações. Tente novamente em alguns minutos." };
  }

  const parsed = emailSchema.safeParse(formData.get("email"));
  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const user = await prisma.user.findUnique({ where: { email: parsed.data } });
  let devResetUrl: string | undefined;

  if (user) {
    const rawToken = randomBytes(32).toString("hex");
    const tokenHash = createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + 60 * 60 * 1000);

    await prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        tokenHash,
        expiresAt,
      },
    });

    const resetPath = `/redefinir-senha?token=${rawToken}`;
    await sendExternalAlert({
      email: user.email,
      phone: user.phone,
      title: "Redefinição de senha",
      body: "Recebemos um pedido para redefinir sua senha no Zayora. Este link vale por 1 hora.",
      link: resetPath,
    });

    if (process.env.NODE_ENV !== "production" && !process.env.RESEND_API_KEY) {
      devResetUrl = resetPath;
    }
  }

  return {
    success:
      "Se o e-mail estiver cadastrado, enviamos o link de recuperação (válido por 1 hora).",
    devResetUrl,
  };
}

export async function resetPassword(
  _state: AuthState,
  formData: FormData,
): Promise<AuthState> {
  const parsed = z
    .object({
      token: z.string().min(20, "Link de redefinição inválido."),
      password: z
        .string()
        .min(8, "A nova senha precisa de no mínimo 8 caracteres."),
    })
    .safeParse({
      token: formData.get("token"),
      password: formData.get("password"),
    });

  if (!parsed.success) {
    return { error: parsed.error.issues[0].message };
  }

  const tokenHash = createHash("sha256")
    .update(parsed.data.token)
    .digest("hex");

  const record = await prisma.passwordResetToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!record || record.usedAt || record.expiresAt < new Date()) {
    return {
      error: "Este link expirou ou já foi usado. Solicite um novo link.",
    };
  }

  const passwordHash = await hashPassword(parsed.data.password);

  await prisma.$transaction([
    prisma.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    }),
    prisma.passwordResetToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
  ]);

  await createSession({
    userId: record.user.id,
    email: record.user.email,
    name: record.user.name,
    role: record.user.role as Role,
  });

  redirect("/conta/compras");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
