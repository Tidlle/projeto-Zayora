import type { Metadata } from "next";
import { ShieldCheck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireUser } from "@/lib/auth";
import { formatDateShort } from "@/lib/format";
import { AnnounceTabs } from "./announce-form";
import type { EventOption } from "./event-picker";

export const metadata: Metadata = {
  title: "Anunciar ingresso",
  description:
    "Venda seu ingresso com pagamento garantido pela plataforma ou crie um alerta de compra.",
};

export default async function AnnouncePage(props: PageProps<"/anunciar">) {
  await requireUser("/entrar?next=/anunciar");

  const { evento } = await props.searchParams;
  const slug = typeof evento === "string" ? evento : undefined;

  let initialEvent: EventOption | null = null;
  if (slug) {
    const event = await prisma.event.findUnique({
      where: { slug },
      select: {
        id: true,
        slug: true,
        title: true,
        date: true,
        city: true,
        state: true,
        venue: { select: { name: true } },
      },
    });
    if (event) {
      initialEvent = {
        id: event.id,
        slug: event.slug,
        title: event.title,
        subtitle: `${formatDateShort(event.date)} · ${event.venue ? `${event.venue.name}, ` : ""}${event.city}/${event.state}`,
      };
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
        Anuncie seu <span className="text-gradient-brand">ingresso</span>
      </h1>
      <p className="mt-2 flex items-center gap-2 text-sm text-fg-muted">
        <ShieldCheck className="h-4 w-4 text-[color:var(--success)]" aria-hidden />
        Venda com segurança — o pagamento é garantido pela plataforma.
      </p>

      <div className="mt-8">
        <AnnounceTabs initialEvent={initialEvent} />
      </div>
    </div>
  );
}
