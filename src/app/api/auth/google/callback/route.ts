import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  generateReferralCode,
  hashPassword,
} from "@/lib/auth";
import type { Role } from "@/lib/domain";

function appBaseUrl(request: Request) {
  if (process.env.APP_URL) {
    return process.env.APP_URL.replace(/\/$/, "");
  }
  const forwardedHost =
    request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (forwardedHost && !forwardedHost.startsWith("0.0.0.0")) {
    const proto = request.headers.get("x-forwarded-proto") ?? "https";
    return `${proto}://${forwardedHost}`.replace(/\/$/, "");
  }
  return new URL(request.url).origin.replace(/\/$/, "");
}

export async function GET(request: Request) {
  const base = appBaseUrl(request);
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const loginRedirect = `${base}/entrar`;

  if (!clientId || !clientSecret) {
    return NextResponse.redirect(loginRedirect);
  }

  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");

  const store = await cookies();
  const savedRaw = store.get("zayora_oauth_state")?.value;
  store.delete("zayora_oauth_state");

  if (!code || !state || !savedRaw) {
    return NextResponse.redirect(loginRedirect);
  }

  let saved: { state?: string; next?: string } = {};
  try {
    saved = JSON.parse(savedRaw);
  } catch {
    return NextResponse.redirect(loginRedirect);
  }

  if (saved.state !== state) {
    return NextResponse.redirect(loginRedirect);
  }

  const redirectUri = `${base}/api/auth/google/callback`;

  try {
    const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }),
    });
    if (!tokenRes.ok) return NextResponse.redirect(loginRedirect);
    const tokenData = (await tokenRes.json()) as { access_token?: string };
    if (!tokenData.access_token) return NextResponse.redirect(loginRedirect);

    const profileRes = await fetch(
      "https://openidconnect.googleapis.com/v1/userinfo",
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      },
    );
    if (!profileRes.ok) return NextResponse.redirect(loginRedirect);

    const profile = (await profileRes.json()) as {
      sub?: string;
      email?: string;
      email_verified?: boolean;
      name?: string;
      picture?: string;
    };

    if (!profile.sub || !profile.email || !profile.email_verified) {
      return NextResponse.redirect(loginRedirect);
    }

    const email = profile.email.toLowerCase();
    let user = await prisma.user.findFirst({
      where: { OR: [{ googleId: profile.sub }, { email }] },
    });

    if (user) {
      if (!user.googleId) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            googleId: profile.sub,
            avatarUrl: user.avatarUrl ?? profile.picture ?? null,
          },
        });
      }
    } else {
      const displayName = profile.name?.trim() || email.split("@")[0];
      const randomPass = await hashPassword(randomBytes(24).toString("hex"));
      for (let attempt = 0; attempt < 5 && !user; attempt++) {
        const refCode = generateReferralCode(displayName);
        if (await prisma.user.findUnique({ where: { referralCode: refCode } })) {
          continue;
        }
        user = await prisma.user.create({
          data: {
            name: displayName,
            email,
            googleId: profile.sub,
            avatarUrl: profile.picture ?? null,
            passwordHash: randomPass,
            referralCode: refCode,
          },
        });
      }
    }

    if (!user) return NextResponse.redirect(loginRedirect);

    await createSession({
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role as Role,
    });

    const needsProfileCompletion =
      !user.selfieUrl ||
      !user.zipCode ||
      !user.street ||
      !user.city ||
      !user.state;

    const target = needsProfileCompletion
      ? "/conta?completar=1"
      : saved.next && saved.next.startsWith("/") && !saved.next.startsWith("//")
        ? saved.next
        : "/conta/compras";
    return NextResponse.redirect(`${base}${target}`);
  } catch {
    return NextResponse.redirect(loginRedirect);
  }
}
