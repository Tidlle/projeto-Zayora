"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";

/** A URL absoluta é montada no servidor e chega pronta como prop. */
export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap gap-2">
      <code className="min-w-0 flex-1 truncate rounded-xl border border-border bg-bg px-3.5 py-3 text-sm text-fg">
        {url}
      </code>
      <Button type="button" onClick={copy} variant="secondary">
        {copied ? (
          <>
            <Check className="h-4 w-4" aria-hidden /> Copiado
          </>
        ) : (
          <>
            <Copy className="h-4 w-4" aria-hidden /> Copiar
          </>
        )}
      </Button>
    </div>
  );
}
