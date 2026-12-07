"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Cookie, Settings2, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export type CookieConsentValue = "all" | "essential";

const COOKIE_NAME = "zayora_cookies";
const OPEN_EVENT = "zayora:open-cookies";

function writeConsentCookie(value: CookieConsentValue) {
  const secure =
    typeof window !== "undefined" && window.location.protocol === "https:"
      ? ";secure"
      : "";
  document.cookie = `${COOKIE_NAME}=${value};path=/;max-age=${60 * 60 * 24 * 365};samesite=lax${secure}`;
}

/** Gatilho usado no rodapé para reabrir as preferências a qualquer momento (Art. 8º §5º LGPD). */
export function CookiePreferencesButton() {
  return (
    <button
      type="button"
      onClick={() => window.dispatchEvent(new CustomEvent(OPEN_EVENT))}
      className="text-left text-sm text-fg-muted transition hover:text-fg"
    >
      Preferências de cookies
    </button>
  );
}

export function CookieBanner({
  initialConsent,
}: {
  initialConsent?: CookieConsentValue;
}) {
  const [visible, setVisible] = useState(!initialConsent);
  const [showDetails, setShowDetails] = useState(false);
  const [analytics, setAnalytics] = useState(initialConsent === "all");

  useEffect(() => {
    function handleOpen() {
      setVisible(true);
      setShowDetails(true);
    }
    window.addEventListener(OPEN_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_EVENT, handleOpen);
  }, []);

  function save(choice: CookieConsentValue) {
    writeConsentCookie(choice);
    setAnalytics(choice === "all");
    setVisible(false);
    setShowDetails(false);
  }

  if (!visible) return null;

  return (
    <aside
      aria-label="Aviso e preferências de cookies"
      className="fixed inset-x-3 bottom-[4.5rem] z-50 mx-auto max-w-3xl sm:inset-x-4 lg:bottom-5"
    >
      <div className="ring-gradient max-h-[calc(100dvh-6.5rem)] overflow-y-auto rounded-card border border-border-strong bg-bg-elevated/95 p-4 shadow-soft backdrop-blur-xl sm:p-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-surface text-[color:var(--brand)]">
              <Cookie className="h-4.5 w-4.5" aria-hidden />
            </span>
            <div>
              <p className="font-display text-sm font-semibold text-fg sm:text-base">
                Sua privacidade e uso de cookies (LGPD)
              </p>
              <p className="mt-1 text-xs leading-relaxed text-fg-muted sm:text-sm">
                Usamos cookies estritamente necessários para manter sua sessão
                segura, lembrar o tema visual e proteger pagamentos em custódia.
                Cookies opcionais de métricas só são ativados se você autorizar.
                Saiba mais na{" "}
                <Link
                  href="/privacidade#cookies"
                  className="font-medium text-[color:var(--brand)] hover:underline"
                >
                  Política de Privacidade
                </Link>
                .
              </p>
            </div>
          </div>

          {initialConsent && (
            <button
              type="button"
              onClick={() => setVisible(false)}
              aria-label="Fechar preferências de cookies"
              className="rounded-full p-1 text-fg-subtle transition hover:bg-surface-hover hover:text-fg"
            >
              <X className="h-4 w-4" aria-hidden />
            </button>
          )}
        </div>

        {showDetails && (
          <div className="mt-4 space-y-2.5 rounded-xl border border-border bg-bg p-3.5 text-xs">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="font-semibold text-fg">
                  Cookies estritamente necessários
                </p>
                <p className="text-fg-subtle">
                  Autenticação (`zayora_session`), segurança OAuth, preferência
                  de tema (`zayora-theme`) e registro deste consentimento.
                </p>
              </div>
              <span className="shrink-0 rounded-pill bg-surface px-2.5 py-1 font-medium text-fg-muted">
                Sempre ativos
              </span>
            </div>

            <label className="flex cursor-pointer items-center justify-between gap-3 border-t border-border pt-2.5">
              <div>
                <p className="font-semibold text-fg">
                  Cookies analíticos e de melhoria (opcionais)
                </p>
                <p className="text-fg-subtle">
                  Ajudam a entender desempenho de páginas de forma agregada, sem
                  venda de dados a terceiros.
                </p>
              </div>
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="h-4 w-4 shrink-0 accent-[color:var(--brand)]"
              />
            </label>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {!showDetails ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setShowDetails(true)}
            >
              <Settings2 className="h-3.5 w-3.5" aria-hidden />
              Personalizar
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => save(analytics ? "all" : "essential")}
            >
              Salvar preferências
            </Button>
          )}

          <Button
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => save("essential")}
          >
            Apenas essenciais
          </Button>
          <Button type="button" size="sm" onClick={() => save("all")}>
            Aceitar todos
          </Button>
        </div>
      </div>
    </aside>
  );
}
