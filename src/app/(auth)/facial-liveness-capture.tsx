"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Loader2, RefreshCw, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";

type ChallengeKind = "BLINK" | "SMILE" | "TURN";

const CHALLENGE_LABEL: Record<ChallengeKind, string> = {
  BLINK: "Pisque os olhos devagar",
  SMILE: "Dê um sorriso natural",
  TURN: "Vire o rosto levemente para o lado e volte",
};

const CHALLENGES: ChallengeKind[] = ["BLINK", "SMILE", "TURN"];

const MEDIAPIPE_WASM_URL =
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm";
const FACE_LANDMARKER_MODEL_URL =
  "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";

function pickRandomChallenge(): ChallengeKind {
  return CHALLENGES[Math.floor(Math.random() * CHALLENGES.length)] ?? "BLINK";
}

function getBlendshapeScore(
  categories: { categoryName: string; score: number }[],
  name: string,
): number {
  return categories.find((c) => c.categoryName === name)?.score ?? 0;
}

export function FacialLivenessCapture() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const landmarkerRef = useRef<{
    detectForVideo: (
      video: HTMLVideoElement,
      timestampMs: number,
    ) => {
      faceLandmarks: { x: number; y: number }[][];
      faceBlendshapes?: { categories: { categoryName: string; score: number }[] }[];
    };
    close?: () => void;
  } | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [modelLoading, setModelLoading] = useState(false);
  const [fallbackManual, setFallbackManual] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  const [challenge, setChallenge] = useState<ChallengeKind>("BLINK");
  const [livenessVerified, setLivenessVerified] = useState(false);
  const [instruction, setInstruction] = useState(
    "Posicione seu rosto no centro da câmera.",
  );

  function stopDetectionLoop() {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }

  function stopCamera() {
    stopDetectionLoop();
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOpen(false);
  }

  useEffect(() => {
    return () => {
      stopDetectionLoop();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
      if (landmarkerRef.current?.close) {
        landmarkerRef.current.close();
      }
      if (selfiePreview) URL.revokeObjectURL(selfiePreview);
    };
  }, [selfiePreview]);

  function assignSelfieFile(file: File, verifiedByLiveness: boolean) {
    const dt = new DataTransfer();
    dt.items.add(file);
    if (fileInputRef.current) {
      fileInputRef.current.files = dt.files;
    }
    setLivenessVerified(verifiedByLiveness);
    setSelfiePreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
  }

  function captureFrame(verifiedByLiveness: boolean) {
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
        assignSelfieFile(file, verifiedByLiveness);
        stopCamera();
      },
      "image/jpeg",
      0.9,
    );
  }

  function startLivenessLoop(activeChallenge: ChallengeKind) {
    let alignedFrames = 0;
    let lastTimestamp = -1;

    const tick = () => {
      const video = videoRef.current;
      const landmarker = landmarkerRef.current;
      if (!video || !landmarker || !streamRef.current) return;

      if (video.readyState >= 2 && video.currentTime !== lastTimestamp) {
        lastTimestamp = video.currentTime;
        const result = landmarker.detectForVideo(video, performance.now());
        const faces = result.faceLandmarks;

        if (!faces || faces.length === 0) {
          alignedFrames = 0;
          setInstruction("Nenhum rosto detectado. Olhe para a câmera.");
        } else if (faces.length > 1) {
          alignedFrames = 0;
          setInstruction("Apenas uma pessoa deve aparecer na câmera.");
        } else {
          const lm = faces[0];
          const nose = lm[1];
          const leftCheek = lm[234];
          const rightCheek = lm[454];
          const centered =
            nose &&
            nose.x > 0.25 &&
            nose.x < 0.75 &&
            nose.y > 0.2 &&
            nose.y < 0.8;

          if (!centered) {
            alignedFrames = 0;
            setInstruction("Centralize seu rosto na moldura.");
          } else {
            alignedFrames += 1;
            if (alignedFrames < 8) {
              setInstruction("Rosto alinhado! Aguarde o desafio...");
            } else {
              setInstruction(`Desafio: ${CHALLENGE_LABEL[activeChallenge]}`);
              const blendshapes = result.faceBlendshapes?.[0]?.categories ?? [];
              let passed = false;

              if (activeChallenge === "BLINK") {
                const leftBlink = getBlendshapeScore(blendshapes, "eyeBlinkLeft");
                const rightBlink = getBlendshapeScore(blendshapes, "eyeBlinkRight");
                passed = leftBlink > 0.42 && rightBlink > 0.42;
              } else if (activeChallenge === "SMILE") {
                const leftSmile = getBlendshapeScore(blendshapes, "mouthSmileLeft");
                const rightSmile = getBlendshapeScore(blendshapes, "mouthSmileRight");
                passed = leftSmile > 0.42 && rightSmile > 0.42;
              } else if (activeChallenge === "TURN" && nose && leftCheek && rightCheek) {
                const span = Math.abs(rightCheek.x - leftCheek.x) || 1;
                const offsetRatio =
                  Math.abs(nose.x - (leftCheek.x + rightCheek.x) / 2) / span;
                passed = offsetRatio > 0.16;
              }

              if (passed) {
                setInstruction("Prova de vida confirmada! Capturando...");
                captureFrame(true);
                return;
              }
            }
          }
        }
      }

      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
  }

  async function openCamera() {
    setCameraError(null);
    setFallbackManual(false);
    setLivenessVerified(false);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Câmera não disponível neste navegador. Use um dispositivo com câmera frontal.",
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

      const nextChallenge = pickRandomChallenge();
      setChallenge(nextChallenge);
      setInstruction("Carregando verificação facial...");

      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          void videoRef.current.play();
        }
      });

      setModelLoading(true);
      try {
        if (!landmarkerRef.current) {
          const vision = await import("@mediapipe/tasks-vision");
          const fileset = await vision.FilesetResolver.forVisionTasks(
            MEDIAPIPE_WASM_URL,
          );
          landmarkerRef.current = await vision.FaceLandmarker.createFromOptions(
            fileset,
            {
              baseOptions: {
                modelAssetPath: FACE_LANDMARKER_MODEL_URL,
                delegate: "GPU",
              },
              runningMode: "VIDEO",
              numFaces: 2,
              outputFaceBlendshapes: true,
            },
          );
        }
        setModelLoading(false);
        setInstruction("Posicione seu rosto no centro da câmera.");
        startLivenessLoop(nextChallenge);
      } catch {
        setModelLoading(false);
        setFallbackManual(true);
        setInstruction(
          "Centralize seu rosto e clique em Capturar foto para concluir.",
        );
      }
    } catch {
      setCameraError(
        "Não foi possível acessar a câmera. Libere a permissão do navegador para concluir a verificação facial.",
      );
    }
  }

  return (
    <div className="space-y-2.5 rounded-xl border border-border bg-bg p-3.5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-fg">
            Verificação facial (prova de vida)
            <span className="ml-0.5 text-[color:var(--danger)]">*</span>
          </p>
          <p className="text-xs text-fg-muted">
            Captura ao vivo pela câmera com desafio automático contra fotos falsas.
          </p>
        </div>
        <ShieldCheck className="h-4 w-4 shrink-0 text-[color:var(--success)]" aria-hidden />
      </div>

      <input
        ref={fileInputRef}
        type="file"
        name="selfie"
        accept="image/png,image/jpeg,image/webp"
        className="sr-only"
        tabIndex={-1}
      />
      <input
        type="hidden"
        name="livenessVerified"
        value={livenessVerified ? "1" : "0"}
      />
      <input type="hidden" name="livenessChallenge" value={challenge} />

      {cameraOpen && (
        <div className="space-y-2.5">
          <div className="relative overflow-hidden rounded-xl border border-border bg-black">
            <video
              ref={videoRef}
              playsInline
              muted
              className="aspect-square max-h-64 w-full object-cover -scale-x-100"
            />
            <div className="pointer-events-none absolute inset-x-3 bottom-3 rounded-lg bg-black/75 px-3 py-2 text-center text-xs font-medium text-white backdrop-blur-sm">
              {modelLoading ? (
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  {instruction}
                </span>
              ) : (
                instruction
              )}
            </div>
          </div>

          <div className="flex gap-2">
            {fallbackManual && (
              <Button
                type="button"
                size="sm"
                onClick={() => captureFrame(false)}
                className="flex-1"
              >
                <Camera className="h-4 w-4" aria-hidden />
                Capturar foto
              </Button>
            )}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={stopCamera}
              className={fallbackManual ? "" : "w-full"}
            >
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
            <p className="flex items-center gap-1 text-xs font-medium text-[color:var(--success)]">
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {livenessVerified
                ? "Prova de vida confirmada"
                : "Foto facial capturada"}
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
        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={() => void openCamera()}
          className="w-full"
        >
          <Camera className="h-4 w-4" aria-hidden />
          Iniciar verificação facial ao vivo
        </Button>
      )}

      {cameraError && (
        <p className="text-xs text-[color:var(--warning)]">{cameraError}</p>
      )}
    </div>
  );
}
