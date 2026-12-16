"use client";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/primitives";
import { BRAZIL_STATES } from "@/lib/brazil-locations";
import {
  login,
  register,
  requestPasswordReset,
  resetPassword,
  type AuthState,
} from "./actions";

function Alert({ message }: { message: string }) {
  return (
    <p
      role="alert"
      className="flex items-start gap-2 rounded-xl border border-[color-mix(in_srgb,var(--danger)_35%,transparent)] bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] px-3 py-2.5 text-sm text-[color:var(--danger)]"
    >
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
      {message}
    </p>
  );
}

function GoogleButton({ next }: { next?: string }) {
  const href = next
    ? `/api/auth/google?next=${encodeURIComponent(next)}`
    : "/api/auth/google";
  return (
    <>
      <a
        href={href}
        className="inline-flex h-11 w-full items-center justify-center gap-2.5 rounded-pill border border-border-strong bg-surface px-5 text-sm font-medium text-fg transition hover:bg-surface-hover"
      >
        <svg className="h-4 w-4" viewBox="0 0 24 24" aria-hidden>
          <path
            fill="currentColor"
            d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81Z"
          />
        </svg>
        Continuar com Google
      </a>
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-border" />
        <span className="mx-3 shrink text-xs text-fg-subtle">ou com e-mail</span>
        <div className="flex-grow border-t border-border" />
      </div>
    </>
  );
}

export function LoginForm({
  next,
  googleEnabled,
}: {
  next?: string;
  googleEnabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    login,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {googleEnabled && <GoogleButton next={next} />}
      {next && <input type="hidden" name="next" value={next} />}
      {state?.error && <Alert message={state.error} />}

      <Field label="E-mail" required>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@email.com"
        />
      </Field>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-sm font-medium text-fg">
            Senha<span className="ml-0.5 text-[color:var(--danger)]">*</span>
          </label>
          <Link
            href="/esqueci-senha"
            className="text-xs font-medium text-[color:var(--brand)] hover:underline"
          >
            Esqueceu a senha?
          </Link>
        </div>
        <Input
          name="password"
          type="password"
          autoComplete="current-password"
          required
          placeholder="••••••••"
        />
      </div>

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Entrando..." : "Entrar"}
      </Button>

      <p className="text-center text-sm text-fg-muted">
        Ainda não tem conta?{" "}
        <Link href="/cadastro" className="font-medium text-[color:var(--brand)]">
          Criar conta grátis
        </Link>
      </p>
    </form>
  );
}

export function RegisterForm({
  referral,
  googleEnabled,
}: {
  referral?: string;
  googleEnabled?: boolean;
}) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    register,
    undefined,
  );

  // Endereço completo com autopreenchimento por CEP
  const [zipCode, setZipCode] = useState("");
  const [street, setStreet] = useState("");
  const [number, setNumber] = useState("");
  const [complement, setComplement] = useState("");
  const [neighborhood, setNeighborhood] = useState("");
  const [city, setCity] = useState("");
  const [uf, setUf] = useState("SP");
  const [cepLoading, setCepLoading] = useState(false);

  // Captura facial de segurança
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);

  function stopCamera() {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (selfiePreview) URL.revokeObjectURL(selfiePreview);
    };
  }, [selfiePreview]);

  async function handleZipChange(raw: string) {
    const digits = raw.replace(/\D/g, "").slice(0, 8);
    const formatted =
      digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
    setZipCode(formatted);
    if (digits.length === 8) {
      setCepLoading(true);
      try {
        const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
        if (res.ok) {
          const data = (await res.json()) as {
            erro?: boolean;
            logradouro?: string;
            bairro?: string;
            localidade?: string;
            uf?: string;
          };
          if (!data.erro) {
            if (data.logradouro) setStreet(data.logradouro);
            if (data.bairro) setNeighborhood(data.bairro);
            if (data.localidade) setCity(data.localidade);
            if (data.uf) setUf(data.uf.toUpperCase());
          }
        }
      } catch {
        // Preenchimento manual continua disponível
      } finally {
        setCepLoading(false);
      }
    }
  }

  async function openCamera() {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Câmera não disponível neste navegador. Use a opção de enviar foto.",
      );
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 720 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });
    } catch {
      setCameraError(
        "Não foi possível acessar a câmera. Libere a permissão ou envie uma selfie da galeria.",
      );
    }
  }

  function setSelfieFile(file: File) {
    const dt = new DataTransfer();
    dt.items.add(file);
    if (fileInputRef.current) {
      fileInputRef.current.files = dt.files;
    }
    setSelfiePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const file = new File([blob], "facial.jpg", { type: "image/jpeg" });
        setSelfieFile(file);
        stopCamera();
      },
      "image/jpeg",
      0.9,
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      {googleEnabled && <GoogleButton />}
      {state?.error && <Alert message={state.error} />}

      {referral && (
        <p className="flex items-center gap-2 rounded-xl border border-[color-mix(in_srgb,var(--success)_35%,transparent)] bg-[color-mix(in_srgb,var(--success)_12%,transparent)] px-3 py-2.5 text-sm text-[color:var(--success)]">
          <ShieldCheck className="h-4 w-4 shrink-0" aria-hidden />
          Você foi indicado por alguém — o código {referral} será aplicado.
        </p>
      )}
      {referral && <input type="hidden" name="referral" value={referral} />}

      <Field label="Nome completo" required>
        <Input name="name" autoComplete="name" required placeholder="Seu nome" />
      </Field>

      <Field label="E-mail" required>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@email.com"
        />
      </Field>

      <Field label="Senha" required hint="Mínimo de 8 caracteres.">
        <Input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          placeholder="••••••••"
        />
      </Field>

      {/* Endereço completo */}
      <div className="space-y-3 rounded-xl border border-border bg-bg-elevated p-4">
        <p className="flex items-center gap-1.5 text-sm font-medium text-fg">
          <MapPin className="h-4 w-4 text-[color:var(--brand)]" aria-hidden />
          Endereço completo
        </p>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field
            label="CEP"
            required
            hint={cepLoading ? "Buscando endereço..." : undefined}
          >
            <Input
              name="zipCode"
              value={zipCode}
              onChange={(e) => void handleZipChange(e.target.value)}
              inputMode="numeric"
              maxLength={9}
              required
              placeholder="00000-000"
            />
          </Field>
          <Field label="Número" required>
            <Input
              name="number"
              value={number}
              onChange={(e) => setNumber(e.target.value)}
              required
              placeholder="123"
            />
          </Field>
        </div>

        <Field label="Logradouro (Rua / Avenida)" required>
          <Input
            name="street"
            value={street}
            onChange={(e) => setStreet(e.target.value)}
            required
            placeholder="Rua das Flores"
          />
        </Field>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Bairro" required>
            <Input
              name="neighborhood"
              value={neighborhood}
              onChange={(e) => setNeighborhood(e.target.value)}
              required
              placeholder="Centro"
            />
          </Field>
          <Field label="Complemento">
            <Input
              name="complement"
              value={complement}
              onChange={(e) => setComplement(e.target.value)}
              placeholder="Apto, bloco..."
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-[1fr_100px]">
          <Field label="Cidade" required>
            <Input
              name="city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              required
              placeholder="São Paulo"
            />
          </Field>
          <Field label="UF" required>
            <Select
              name="state"
              value={uf}
              onChange={(e) => setUf(e.target.value)}
            >
              {BRAZIL_STATES.map((st) => (
                <option key={st.uf} value={st.uf}>
                  {st.uf}
                </option>
              ))}
            </Select>
          </Field>
        </div>
      </div>

      {/* Verificação facial de segurança */}
      <div className="space-y-3 rounded-xl border border-border bg-bg-elevated p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="flex items-center gap-1.5 text-sm font-medium text-fg">
              <Camera className="h-4 w-4 text-[color:var(--brand)]" aria-hidden />
              Verificação facial (selfie) <span className="text-[color:var(--danger)]">*</span>
            </p>
            <p className="mt-0.5 text-xs text-fg-muted">
              Foto nítida do seu rosto em local iluminado para segurança da conta. Visível apenas para a moderação.
            </p>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          name="selfie"
          accept="image/png,image/jpeg,image/webp"
          className="sr-only"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) setSelfieFile(file);
          }}
        />

        {cameraOpen && (
          <div className="space-y-2">
            <div className="overflow-hidden rounded-xl border border-border bg-black">
              <video
                ref={videoRef}
                playsInline
                muted
                className="aspect-square w-full max-h-64 object-cover -scale-x-100"
              />
            </div>
            <div className="flex gap-2">
              <Button type="button" size="sm" onClick={capturePhoto} className="flex-1">
                <Camera className="h-4 w-4" aria-hidden />
                Capturar foto
              </Button>
              <Button type="button" size="sm" variant="secondary" onClick={stopCamera}>
                Cancelar
              </Button>
            </div>
          </div>
        )}

        {selfiePreview && !cameraOpen && (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={selfiePreview}
              alt="Prévia da facial"
              className="h-16 w-16 rounded-lg object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[color:var(--success)]">
                Foto facial capturada
              </p>
              <p className="text-[11px] text-fg-subtle">
                Pronta para envio com o cadastro.
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => void openCamera()}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              Refazer
            </Button>
          </div>
        )}

        {!cameraOpen && !selfiePreview && (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => void openCamera()}
            >
              <Camera className="h-4 w-4" aria-hidden />
              Abrir câmera para facial
            </Button>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => fileInputRef.current?.click()}
            >
              <Upload className="h-4 w-4" aria-hidden />
              Enviar foto da galeria
            </Button>
          </div>
        )}

        {cameraError && (
          <p className="text-xs text-[color:var(--warning)]">{cameraError}</p>
        )}
      </div>

      <label className="flex items-start gap-2.5 text-sm text-fg-muted">
        <input
          type="checkbox"
          name="accepted"
          required
          className="mt-0.5 h-4 w-4 accent-[color:var(--brand)]"
        />
        <span>
          Declaro ter 18 anos ou mais e aceito os{" "}
          <Link href="/termos" className="text-[color:var(--brand)] hover:underline">
            Termos de Serviço
          </Link>
          , a{" "}
          <Link href="/privacidade" className="text-[color:var(--brand)] hover:underline">
            Política de Privacidade
          </Link>{" "}
          e a{" "}
          <Link href="/reembolso" className="text-[color:var(--brand)] hover:underline">
            Política de Reembolso
          </Link>
          .
        </span>
      </label>

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Criando conta..." : "Criar conta"}
      </Button>

      <p className="text-center text-sm text-fg-muted">
        Já tem conta?{" "}
        <Link href="/entrar" className="font-medium text-[color:var(--brand)]">
          Faça login
        </Link>
      </p>
    </form>
  );
}

export function ForgotPasswordForm() {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    requestPasswordReset,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      {state?.error && <Alert message={state.error} />}
      {state?.success && (
        <div className="space-y-2 rounded-xl border border-[color-mix(in_srgb,var(--success)_35%,transparent)] bg-[color-mix(in_srgb,var(--success)_12%,transparent)] px-3 py-2.5 text-sm text-[color:var(--success)]">
          <p className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
            {state.success}
          </p>
          {state.devResetUrl && (
            <p className="text-xs text-fg">
              Modo dev:{" "}
              <Link
                href={state.devResetUrl}
                className="font-medium text-[color:var(--brand)] underline"
              >
                Abrir link de redefinição agora
              </Link>
            </p>
          )}
        </div>
      )}

      <Field label="E-mail da sua conta" required>
        <Input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@email.com"
        />
      </Field>

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Enviando..." : "Enviar link de recuperação"}
      </Button>

      <p className="text-center text-sm text-fg-muted">
        Lembrou a senha?{" "}
        <Link href="/entrar" className="font-medium text-[color:var(--brand)]">
          Voltar para o login
        </Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState<AuthState, FormData>(
    resetPassword,
    undefined,
  );

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state?.error && <Alert message={state.error} />}

      <Field label="Nova senha" required hint="Mínimo de 8 caracteres.">
        <Input
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
          placeholder="••••••••"
        />
      </Field>

      <Button type="submit" disabled={pending} className="w-full" size="lg">
        {pending ? "Salvando..." : "Salvar nova senha"}
      </Button>
    </form>
  );
}
