import "server-only";

import { prisma } from "@/lib/prisma";

type NotificationInput = {
  userId: string;
  type: string;
  title: string;
  body: string;
  link?: string;
};

export async function notify(input: NotificationInput) {
  return prisma.notification.create({ data: input });
}

export async function notifyMany(inputs: NotificationInput[]) {
  if (!inputs.length) return;
  await prisma.$transaction(
    inputs.map((data) => prisma.notification.create({ data })),
  );
}
