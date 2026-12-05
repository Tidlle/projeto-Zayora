"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Download, Shield, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, Input } from "@/components/ui/primitives";
import { ConfirmModal } from "@/components/ui/interactive";
import { deleteMyAccount, type AccountState } from "./actions";

export function PrivacyControls() {
  const [modalOpen, setModalOpen] = useState(false);
  const [state, action, pending] = useActionState<AccountState, FormData>(
    deleteMyAccount,
    undefined,
  );

  return (
    <Card className="max-w-lg space-y-4 p-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-bg-elevated text-[color:var(--brand)]">
          <Shield className="h-4.5 w-4.5" aria-hidden />
        </span>
        <div>
          <p className="font-medium text-fg">Seus dados e privacidade (LGPD)</p>
          <p className="mt-1 text-xs leading-relaxed text-fg-muted">
            Em conformidade com o Art. 18 da Lei nº 13.709/2018, você pode
            baixar uma cópia integral dos seus dados pessoais ou solicitar a
            eliminação/anonimização da sua conta. Veja detalhes na{" "}
            <Link
              href="/privacidade"
              className="font-medium text-[color:var(--brand)] hover:underline"
            >
              Política de Privacidade
            </Link>
            .
          </p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2.5 pt-1">
        <a
          href="/api/conta/dados"
          download
          className="inline-flex h-9 items-center justify-center gap-2 rounded-pill border border-border bg-surface px-4 text-xs font-medium text-fg transition hover:border-border-strong hover:bg-surface-hover"
        >
          <Download className="h-3.5 w-3.5" aria-hidden />
          Baixar meus dados (JSON)
        </a>

        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => setModalOpen(true)}
          className="text-xs text-[color:var(--danger)] hover:text-[color:var(--danger)]"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden />
          Excluir minha conta
        </Button>
      </div>

      <ConfirmModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Excluir e anonimizar sua conta?"
        description="Seus dados pessoais (nome, e-mail, CPF, WhatsApp, chave Pix, alertas e comentários) serão permanentemente removidos ou anonimizados. Registros contábeis de pedidos concluídos são mantidos de forma anonimizada conforme o Art. 16, I, da LGPD."
      >
        <form action={action} className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-fg-muted">
              Digite <strong>EXCLUIR</strong> para confirmar:
            </label>
            <Input
              name="confirmation"
              required
              placeholder="EXCLUIR"
              autoComplete="off"
            />
          </div>

          {state?.error && (
            <p className="text-xs text-[color:var(--danger)]">{state.error}</p>
          )}

          <div className="flex gap-2">
            <Button
              type="submit"
              variant="danger"
              size="sm"
              className="flex-1"
              disabled={pending}
            >
              {pending ? "Excluindo..." : "Confirmar exclusão definitiva"}
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setModalOpen(false)}
            >
              Cancelar
            </Button>
          </div>
        </form>
      </ConfirmModal>
    </Card>
  );
}
