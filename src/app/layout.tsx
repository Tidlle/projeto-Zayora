import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { Manrope, Syne } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { BottomNav } from "@/components/layout/bottom-nav";
import {
  CookieBanner,
  type CookieConsentValue,
} from "@/components/layout/cookie-banner";
import { ToastProvider } from "@/components/ui/interactive";
import { getSession } from "@/lib/auth";

const sans = Manrope({
  variable: "--font-sans-stack",
  subsets: ["latin"],
  display: "swap",
});

const display = Syne({
  variable: "--font-display-stack",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.APP_URL?.trim() || "https://zayorapass.com.br",
  ),
  title: {
    default: "Zayora — ingressos com pagamento protegido",
    template: "%s | Zayora",
  },
  description:
    "Compre e venda ingressos para shows, festivais e festas com pagamento retido em custódia até a confirmação da entrega.",
  openGraph: {
    type: "website",
    locale: "pt_BR",
    siteName: "Zayora",
    title: "Zayora — ingressos com pagamento protegido",
    description:
      "Compre e venda ingressos para shows, festivais e festas com pagamento retido em custódia até a confirmação da entrega.",
  },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [session, cookieStore] = await Promise.all([getSession(), cookies()]);

  const savedConsent = cookieStore.get("zayora_cookies")?.value;
  const cookieConsent: CookieConsentValue | undefined =
    savedConsent === "all" || savedConsent === "essential"
      ? savedConsent
      : undefined;

  return (
    <html
      lang="pt-BR"
      className={`${sans.variable} ${display.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col pb-16 lg:pb-0">
        <ToastProvider>
          <Header />
          <main className="flex-1">{children}</main>
          <Footer />
          <CookieBanner initialConsent={cookieConsent} />
          <BottomNav loggedIn={Boolean(session)} />
        </ToastProvider>
      </body>
    </html>
  );
}
