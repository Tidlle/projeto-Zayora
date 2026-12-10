import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { prisma } from "@/lib/prisma";
import type { Role } from "@/lib/domain";

const COOKIE_NAME = "zayora_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

function secret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 16) {
    throw new Error(
      "AUTH_SECRET ausente ou muito curto. Defina uma string longa no .env.",
    );
  }
  return new TextEncoder().encode(value);
}

export type SessionPayload = {
  userId: string;
  email: string;
  name: string;
  role: Role;
};

export async function hashPassword(plain: string) {
  return bcrypt.hash(plain, 10);
}

export async function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

export async function createSession(payload: SessionPayload) {
  const token = await new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.userId)
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(secret());

  const store = await cookies();
  store.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
  });
}

export async function destroySession() {
  const store = await cookies();
  store.delete(COOKIE_NAME);
}

export const getSession = cache(
  async (): Promise<SessionPayload | null> => {
    const store = await cookies();
    const token = store.get(COOKIE_NAME)?.value;
    if (!token) return null;
    try {
      const { payload } = await jwtVerify(token, secret());
      return {
        userId: String(payload.userId),
        email: String(payload.email),
        name: String(payload.name),
        role: payload.role === "ADMIN" ? "ADMIN" : "USER",
      };
    } catch {
      return null;
    }
  },
);

/** Usuário completo do banco, deduplicado por requisição via React.cache(). */
export const getCurrentUser = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const user = await prisma.user.findUnique({ where: { id: session.userId } });
  if (!user) return null;

  // Atualiza "último acesso" no máximo a cada 5 minutos para não pesar em leitura.
  const fiveMinAgo = Date.now() - 5 * 60 * 1000;
  if (!user.lastSeenAt || user.lastSeenAt.getTime() < fiveMinAgo) {
    prisma.user
      .update({
        where: { id: user.id },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => undefined);
  }

  return user;
});

/**
 * Consulta enxuta em 1 única ida ao banco para o Header (usuário + contagem de
 * notificações não lidas), evitando 2 queries sequenciais em toda navegação.
 */
export const getHeaderState = cache(async () => {
  const session = await getSession();
  if (!session) return null;

  const row = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      lastSeenAt: true,
      _count: {
        select: {
          notifications: { where: { readAt: null } },
        },
      },
    },
  });

  if (!row) return null;

  const fiveMinAgo = Date.now() - 5 * 60 * 1000;
  if (!row.lastSeenAt || row.lastSeenAt.getTime() < fiveMinAgo) {
    prisma.user
      .update({
        where: { id: row.id },
        data: { lastSeenAt: new Date() },
      })
      .catch(() => undefined);
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    unreadCount: row._count.notifications,
  };
});

export async function requireUser(redirectTo = "/entrar") {
  const user = await getCurrentUser();
  if (!user) redirect(redirectTo);
  return user;
}

export async function requireAdmin() {
  const user = await requireUser();
  if (user.role !== "ADMIN") redirect("/");
  return user;
}

/** Código curto e legível para o link "indique e ganhe". */
export function generateReferralCode(name: string) {
  const base = name
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/[^a-zA-Z]/g, "")
    .slice(0, 6)
    .toUpperCase();
  const suffix = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${base || "ZAYORA"}${suffix}`;
}
