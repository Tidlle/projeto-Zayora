"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, MapPin, RefreshCw, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/primitives";
import { BRAZIL_STATES } from "@/lib/brazil-locations";

export type AddressInitialValues = {
  zipCode?: string | null;
  street?: string | null;
  number?: string | null;
  complement?: string | null;
  neighborhood?: string | null;
  city?: string | null;
  state?: string | null;
};

function formatCep(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  return digits.length > 5 ? `${digits.slice(0, 5)}-${digits.slice(5)}` : digits;
}

export function AddressAndSelfieFields({
  initialAddress,
  existingSelfieUrl,
  requireSelfie = false,
}: {
  initialAddress?: AddressInitialValues;
  existingSelfieUrl?: string | null;
  requireSelfie?: boolean;
}) {
  const [zipCode, setZipCode] = useState(
    formatCep(initialAddress?.zipCode ?? ""),
  );
  const [street, setStreet] = useState(initialAddress?.street ?? "");
  const [number, setNumber] = useState(initialAddress?.number ?? "");
  const [complement, setComplement] = useState(
    initialAddress?.complement ?? "",
  );
  const [neighborhood, setNeighborhood] = useState(
    initialAddress?.neighborhood ?? "",
  );
  const [city, setCity] = useState(initialAddress?.city ?? "");
  const [uf, setUf] = useState(initialAddress?.state || "SP");
  const [cepLoading, setCepLoading] = useState(false);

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
    setZipCode(formatCep(digits));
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

  const displayedPreview = selfiePreview || existingSelfieUrl || null;

  return (
    <>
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

      <div className="space-y-3 rounded-xl border border-border bg-bg-elevated p-4">
        <div>
          <p className="flex items-center gap-1.5 text-sm font-medium text-fg">
            <Camera className="h-4 w-4 text-[color:var(--brand)]" aria-hidden />
            Verificação facial (selfie){" "}
            {(requireSelfie || !existingSelfieUrl) && (
              <span className="text-[color:var(--danger)]">*</span>
            )}
          </p>
          <p className="mt-0.5 text-xs text-fg-muted">
            Foto nítida do seu rosto em local iluminado para segurança da conta. Visível apenas para a moderação.
          </p>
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
                className="aspect-square max-h-64 w-full -scale-x-100 object-cover"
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

        {displayedPreview && !cameraOpen && (
          <div className="flex items-center gap-3 rounded-xl border border-border bg-surface p-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={displayedPreview}
              alt="Foto facial"
              className="h-16 w-16 rounded-lg object-cover"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-medium text-[color:var(--success)]">
                {selfiePreview ? "Nova foto facial capturada" : "Foto facial cadastrada"}
              </p>
              <p className="text-[11px] text-fg-subtle">
                {selfiePreview
                  ? "Pronta para envio ao salvar."
                  : "Você pode atualizar sua facial a qualquer momento."}
              </p>
            </div>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => void openCamera()}
            >
              <RefreshCw className="h-3.5 w-3.5" aria-hidden />
              Atualizar
            </Button>
          </div>
        )}

        {!cameraOpen && !displayedPreview && (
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
    </>
  );
}
