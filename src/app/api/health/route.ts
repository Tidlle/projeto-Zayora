import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { paymentsIsLive } from "@/lib/payments";
import { storageIsRemote } from "@/lib/uploads";
import { aiIsLive } from "@/lib/ai";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({
      status: "ok",
      db: "connected",
      storage: storageIsRemote() ? "r2/s3" : "local",
      payments: paymentsIsLive() ? "asaas" : "simulado",
      ai: aiIsLive() ? "claude" : "heuristico",
    });
  } catch {
    return NextResponse.json(
      { status: "error", db: "disconnected" },
      { status: 503 },
    );
  }
}
