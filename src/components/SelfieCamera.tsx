"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RotateCcw, Upload } from "lucide-react";
import { BTN_DARK_CLASS, BTN_SECONDARY_CLASS } from "./ui";

interface SelfieCameraProps {
  capturedDataUrl: string;
  onCapture: (dataUrl: string) => void;
  disabled?: boolean;
}

/**
 * Komponen pengambilan foto swafoto langsung dari kamera depan (atau unggah berkas kamera
 * bawaan ponsel sebagai cadangan apabila akses stream browser ditolak).
 */
export function SelfieCamera({
  capturedDataUrl,
  onCapture,
  disabled,
}: SelfieCameraProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setCameraError("");
    if (
      typeof navigator === "undefined" ||
      !navigator.mediaDevices ||
      !navigator.mediaDevices.getUserMedia
    ) {
      setCameraError(
        "Browser ini belum mendukung kamera langsung. Gunakan tombol Ambil Foto HP."
      );
      return;
    }

    try {
      stopStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 540 } },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);
    } catch {
      setCameraError(
        "Izin kamera tidak aktif atau sedang dipakai aplikasi lain. Anda tetap bisa memakai tombol Ambil Foto HP."
      );
      stopStream();
    }
  }, [stopStream]);

  useEffect(() => {
    return () => {
      stopStream();
    };
  }, [stopStream]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const maxWidth = 720;
    const scale = Math.min(1, maxWidth / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);

    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
    stopStream();
    onCapture(dataUrl);
  };

  const handleFallbackFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 800;
        const scale = Math.min(1, maxWidth / img.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        onCapture(canvas.toDataURL("image/jpeg", 0.82));
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
    event.target.value = "";
  };

  return (
    <div className="space-y-3">
      <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-[#E2E8F0] bg-[#F1F5F9]">
        {capturedDataUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={capturedDataUrl}
            alt="Hasil swafoto presensi"
            className="h-full w-full object-cover"
          />
        ) : (
          <>
            <video
              ref={videoRef}
              playsInline
              muted
              className={`h-full w-full object-cover ${
                cameraActive ? "block" : "hidden"
              }`}
            />
            {!cameraActive ? (
              <div className="flex h-full flex-col items-center justify-center px-4 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white text-[#059669] shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
                  <Camera className="h-5 w-5" />
                </div>
                <p className="mt-3 text-xs font-semibold text-[#0F172A]">
                  Swafoto Diperlukan Sebelum Kirim
                </p>
                <p className="mt-1 max-w-xs text-xs text-[#64748B] leading-relaxed">
                  Nyalakan kamera atau gunakan kamera ponsel untuk mengambil bukti
                  kehadiran.
                </p>
              </div>
            ) : null}

            {/* Penanda bingkai sudut minimalis agar posisi wajah mudah disejajarkan */}
            <span className="pointer-events-none absolute top-3 left-3 h-4 w-4 rounded-tl-md border-t-2 border-l-2 border-[#059669]/45" />
            <span className="pointer-events-none absolute top-3 right-3 h-4 w-4 rounded-tr-md border-t-2 border-r-2 border-[#059669]/45" />
            <span className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 rounded-bl-md border-b-2 border-l-2 border-[#059669]/45" />
            <span className="pointer-events-none absolute right-3 bottom-3 h-4 w-4 rounded-br-md border-r-2 border-b-2 border-[#059669]/45" />
          </>
        )}
      </div>

      {cameraError ? (
        <p className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-xs text-[#B45309]">
          {cameraError}
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        {capturedDataUrl ? (
          <button
            type="button"
            disabled={disabled}
            onClick={() => {
              onCapture("");
              startCamera();
            }}
            className={BTN_SECONDARY_CLASS}
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#475569]" />
            <span>Ulangi Foto</span>
          </button>
        ) : cameraActive ? (
          <button
            type="button"
            disabled={disabled}
            onClick={handleSnap}
            className={`${BTN_DARK_CLASS} px-3.5 py-2 text-xs`}
          >
            <Camera className="h-3.5 w-3.5" />
            <span>Ambil Jepretan</span>
          </button>
        ) : (
          <button
            type="button"
            disabled={disabled}
            onClick={startCamera}
            className={BTN_SECONDARY_CLASS}
          >
            <Camera className="h-3.5 w-3.5 text-[#059669]" />
            <span>Nyalakan Kamera</span>
          </button>
        )}

        {!capturedDataUrl ? (
          <label className={BTN_SECONDARY_CLASS}>
            <Upload className="h-3.5 w-3.5 text-[#64748B]" />
            <span>Ambil Foto HP</span>
            <input
              type="file"
              accept="image/*"
              capture="user"
              disabled={disabled}
              onChange={handleFallbackFile}
              className="hidden"
            />
          </label>
        ) : null}
      </div>
    </div>
  );
}
