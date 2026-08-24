import type { Metadata } from "next";
import Link from "next/link";
import { Bell } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { relativeTime } from "@/lib/format";
import { Card, EmptyState } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { markAllRead } from "../actions";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Notificações" };

export default async function NotificationsPage() {
  const user = await requireUser();

  const notifications = await prisma.notification.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  const unread = notifications.filter((item) => !item.readAt).length;

  if (!notifications.length) {
    return (
      <EmptyState
        icon={<Bell className="h-8 w-8" />}
        title="Nenhuma notificação no momento"
        description="Avisos sobre pedidos, propostas e alertas de preço aparecem aqui."
      />
    );
  }

  return (
    <div>
      {unread > 0 && (
        <form action={markAllRead} className="mb-5 flex justify-end">
          <Button type="submit" variant="ghost" size="sm">
            Marcar todas como lidas ({unread})
          </Button>
        </form>
      )}

      <ul className="space-y-3">
        {notifications.map((notification) => {
          const content = (
            <Card
              className={cn(
                "p-4 transition",
                notification.readAt
                  ? "opacity-70"
                  : "border-[color-mix(in_srgb,var(--brand)_35%,transparent)]",
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium text-fg">{notification.title}</p>
                <span className="shrink-0 text-xs text-fg-subtle">
                  {relativeTime(notification.createdAt)}
                </span>
              </div>
              <p className="mt-1 text-sm text-fg-muted">{notification.body}</p>
            </Card>
          );

          return (
            <li key={notification.id}>
              {notification.link ? (
                <Link href={notification.link}>{content}</Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
