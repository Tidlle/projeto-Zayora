import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, ExternalLink, Store } from "lucide-react";
import { BOX_OFFICE_GUIDES, findBoxOfficeGuide } from "@/lib/box-offices";
import { Badge, Card } from "@/components/ui/primitives";
import { GuideRoleTabs } from "./guide-tabs";

export function generateStaticParams() {
  return BOX_OFFICE_GUIDES.map((guide) => ({ slug: guide.slug }));
}

export async function generateMetadata(
  props: PageProps<"/bilheterias/[slug]">,
): Promise<Metadata> {
  const { slug } = await props.params;
  const guide = findBoxOfficeGuide(slug);
  if (!guide) return { title: "Bilheteria não encontrada" };
  return {
    title: `Como transferir ingresso na ${guide.name}`,
    description: guide.summary,
  };
}

export default async function BoxOfficeGuidePage(
  props: PageProps<"/bilheterias/[slug]">,
) {
  const { slug } = await props.params;
  const guide = findBoxOfficeGuide(slug);
  if (!guide) notFound();

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 space-y-8">
      <Link
        href="/bilheterias"
        className="inline-flex items-center gap-1.5 text-sm text-fg-muted transition hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden /> Todas as bilheterias
      </Link>

      <div>
        <Badge tone="brand">
          <Store className="h-3.5 w-3.5" aria-hidden /> {guide.transferType}
        </Badge>
        <h1 className="mt-3 font-display text-3xl font-semibold tracking-tight text-fg sm:text-4xl">
          Transferência na {guide.name}
        </h1>
        <p className="mt-3 text-fg-muted">{guide.summary}</p>
        <a
          href={guide.website}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-[color:var(--brand)] hover:underline"
        >
          Site oficial da {guide.name}{" "}
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      </div>

      <GuideRoleTabs
        sellerSteps={guide.sellerSteps}
        buyerSteps={guide.buyerSteps}
      />

      <Card className="p-5 space-y-2.5">
        <p className="flex items-center gap-2 text-sm font-medium text-fg">
          <AlertTriangle
            className="h-4 w-4 text-[color:var(--warning)]"
            aria-hidden
          />
          Cuidados importantes
        </p>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-fg-muted">
          {guide.tips.map((tip) => (
            <li key={tip}>{tip}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
