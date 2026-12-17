/**
 * Template HTML institucional da Zayora para e-mails transacionais (Resend).
 * Usa layout em tabela e estilos inline para compatibilidade com Gmail, Outlook e Apple Mail.
 */

function escapeHtml(raw: string): string {
  return raw
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function safeHref(raw: string): string {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.toString()
      : "https://zayorapass.com.br";
  } catch {
    return "https://zayorapass.com.br";
  }
}

export function buildZayoraEmailHtml(params: {
  title: string;
  body: string;
  ctaUrl: string;
  ctaLabel?: string;
  baseUrl?: string;
}): string {
  const title = escapeHtml(params.title);
  const bodyHtml = escapeHtml(params.body).replaceAll("\n", "<br />");
  const ctaUrl = escapeHtml(safeHref(params.ctaUrl));
  const ctaLabel = escapeHtml(params.ctaLabel ?? "Acessar na Zayora");
  const baseUrl = escapeHtml(
    safeHref(params.baseUrl ?? "https://zayorapass.com.br"),
  );

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title} — Zayora</title>
</head>
<body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f8fafc;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
          <!-- Faixa de gradiente da marca -->
          <tr>
            <td style="height:5px;background:linear-gradient(100deg,#e8459b 0%,#a855f7 38%,#3b82f6 72%,#34d399 100%);background-color:#9333ea;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Cabeçalho -->
          <tr>
            <td style="padding:26px 32px 18px 32px;border-bottom:1px solid #f1f5f9;">
              <a href="${baseUrl}" style="text-decoration:none;color:#0f172a;font-size:19px;font-weight:700;letter-spacing:0.18em;">
                ZAYORA
              </a>
              <span style="display:block;margin-top:4px;font-size:12px;color:#64748b;">
                Ingressos com pagamento protegido em custódia
              </span>
            </td>
          </tr>

          <!-- Conteúdo -->
          <tr>
            <td style="padding:28px 32px;">
              <h1 style="margin:0 0 14px 0;font-size:20px;line-height:1.35;font-weight:700;color:#0f172a;">
                ${title}
              </h1>
              <p style="margin:0 0 24px 0;font-size:15px;line-height:1.65;color:#475569;">
                ${bodyHtml}
              </p>

              <table role="presentation" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="center" style="border-radius:999px;background-color:#9333ea;background:linear-gradient(100deg,#c026d3 0%,#7c3aed 55%,#2563eb 100%);">
                    <a href="${ctaUrl}" target="_blank" rel="noreferrer" style="display:inline-block;padding:12px 26px;font-size:14px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:999px;">
                      ${ctaLabel}
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin:22px 0 0 0;font-size:12px;line-height:1.5;color:#94a3b8;word-break:break-all;">
                Se o botão não abrir, copie e cole este link no navegador:<br />
                <a href="${ctaUrl}" style="color:#7c3aed;text-decoration:underline;">${ctaUrl}</a>
              </p>
            </td>
          </tr>

          <!-- Rodapé -->
          <tr>
            <td style="padding:18px 32px 24px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.55;color:#64748b;">
              <strong style="color:#334155;">Zayora Pass</strong> · Compra e revenda segura de ingressos.<br />
              Dúvidas ou privacidade (LGPD): <a href="mailto:privacidade@zayorapass.com.br" style="color:#7c3aed;text-decoration:none;">privacidade@zayorapass.com.br</a>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
