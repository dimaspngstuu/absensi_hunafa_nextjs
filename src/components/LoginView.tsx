"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import {
  ArrowRight,
  Camera,
  Clock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Lock,
  MapPin,
  User,
} from "lucide-react";
import { getJakartaClockText } from "@/lib/geo";
import { SessionUser } from "@/lib/types";
import {
  BTN_PRIMARY_CLASS,
  FeedbackBanner,
  INPUT_FIELD_CLASS,
  LABEL_CLASS,
} from "./ui";

interface LoginViewProps {
  officeName: string;
  officeAddress: string;
  supabaseConfigured: boolean;
  onSuccess: (user: SessionUser) => void;
}

const PORTAL_HIGHLIGHTS = [
  {
    title: "Validasi Radius Lokasi GPS",
    desc: "Pencatatan kehadiran terverifikasi otomatis sesuai titik koordinat kantor.",
    icon: MapPin,
  },
  {
    title: "Swafoto Kamera Langsung",
    desc: "Dokumentasi foto hadir dan pulang tersimpan rapi pada catatan harian.",
    icon: Camera,
  },
  {
    title: "Pengajuan Izin & Rekap Excel",
    desc: "Ajukan izin, sakit, cuti, atau lembur dan unduh laporan dalam satu tempat.",
    icon: FileSpreadsheet,
  },
];

export function LoginView({
  officeName,
  officeAddress,
  supabaseConfigured,
  onSuccess,
}: LoginViewProps) {
  const [identifier, setIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [clock, setClock] = useState<{
    dateLabel: string;
    timeLabel: string;
  } | null>(null);

  useEffect(() => {
    const updateClock = () => setClock(getJakartaClockText());
    const initial = setTimeout(updateClock, 0);
    const timer = setInterval(updateClock, 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!identifier.trim() || !pin.trim()) {
      setErrorMsg("Masukkan NIP atau username beserta PIN Anda.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), pin: pin.trim() }),
      });

      const data = (await res.json()) as {
        success?: boolean;
        user?: SessionUser;
        message?: string;
      };

      if (!res.ok || !data.success || !data.user) {
        setErrorMsg(
          data.message || "Gagal masuk. Periksa kembali NIP dan PIN."
        );
        return;
      }

      onSuccess(data.user);
    } catch {
      setErrorMsg("Tidak dapat menghubungi server. Periksa koneksi Anda.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] lg:grid lg:grid-cols-12">
      {/* Panel Kiri Desktop: Identitas Resmi, Ringkasan Portal & Jam Server WIB */}
      <aside className="hidden lg:flex lg:col-span-6 lg:flex-col lg:justify-between border-r border-[#E2E8F0] bg-[#F1F5F9]/75 bg-dot-grid p-12 xl:p-16">
        <div className="flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.05)]">
            <Image
              src="/favicon.png"
              alt="Logo Al Hunafa"
              width={32}
              height={32}
              className="h-8 w-8 object-contain"
              priority
            />
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wider text-[#059669] uppercase">
              Sistem Kehadiran Pegawai
            </p>
            <p className="text-sm font-semibold text-[#0F172A]">{officeName}</p>
          </div>
        </div>

        <div className="max-w-lg space-y-6 my-8">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#A7F3D0] bg-[#ECFDF5] px-3 py-1 text-xs font-medium text-[#047857]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#10B981]" />
            <span>Portal Presensi Harian & Rekapitulasi</span>
          </div>

          <div>
            <h1 className="text-3xl font-bold tracking-tight text-[#0F172A] xl:text-4xl leading-[1.15]">
              {officeName}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#475569]">
              {officeAddress}
            </p>
          </div>

          <div className="space-y-3 pt-2">
            {PORTAL_HIGHLIGHTS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="flex items-start gap-3.5 rounded-xl border border-[#E2E8F0]/90 bg-white/90 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
                >
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#A7F3D0]/70 bg-[#ECFDF5] text-[#059669]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#64748B]">
                      {item.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-white px-4 py-3 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <div className="flex items-center gap-2.5 text-xs text-[#475569]">
            <Clock className="h-4 w-4 text-[#059669]" />
            <span>{clock ? clock.dateLabel : "Zona Waktu Indonesia Barat"}</span>
          </div>
          <span className="font-mono text-sm font-semibold text-[#0F172A] tabular-nums">
            {clock ? `${clock.timeLabel} WIB` : "--:--:-- WIB"}
          </span>
        </div>
      </aside>

      {/* Panel Kanan: Formulir Masuk Bersih & Responsif */}
      <main className="flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6 lg:col-span-6 lg:min-h-0">
        <div className="w-full max-w-[420px] space-y-6">
          {/* Header Ringkas Layar Ponsel / Tablet */}
          <div className="flex flex-col items-center text-center lg:hidden">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[#E2E8F0] bg-white p-2.5 shadow-[0_4px_14px_-4px_rgba(15,23,42,0.08)]">
              <Image
                src="/favicon.png"
                alt="Logo Al Hunafa"
                width={44}
                height={44}
                className="h-11 w-11 object-contain"
                priority
              />
            </div>
            <h1 className="mt-4 text-xl font-bold tracking-tight text-[#0F172A]">
              {officeName}
            </h1>
            <p className="mt-1 max-w-xs text-xs leading-relaxed text-[#64748B]">
              {officeAddress}
            </p>
          </div>

          {!supabaseConfigured ? (
            <FeedbackBanner
              tone="info"
              message="Koneksi Supabase belum terisi. Salin .env.example menjadi .env.local, lengkapi kunci Supabase Anda, lalu jalankan skrip supabase_schema.sql."
            />
          ) : null}

          <div className="rounded-2xl border border-[#E2E8F0] bg-white p-6 sm:p-8 shadow-[0_12px_32px_-8px_rgba(15,23,42,0.08)]">
            <div className="mb-6">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-0.5 text-[11px] font-medium text-[#475569]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />
                <span>Akses Pegawai & Admin</span>
              </span>
              <h2 className="mt-3 text-xl font-bold tracking-tight text-[#0F172A]">
                Masuk ke Portal Presensi
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                Gunakan NIP atau username terdaftar beserta PIN pribadi Anda.
              </p>
            </div>

            {errorMsg ? (
              <div className="mb-5">
                <FeedbackBanner
                  tone="error"
                  message={errorMsg}
                  onClose={() => setErrorMsg("")}
                />
              </div>
            ) : null}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-identifier" className={LABEL_CLASS}>
                  NIP atau Username
                </label>
                <div className="relative">
                  <User className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="login-identifier"
                    type="text"
                    autoComplete="username"
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="Contoh: 19850101 atau admin"
                    className={`${INPUT_FIELD_CLASS} pl-10`}
                  />
                </div>
              </div>

              <div>
                <label htmlFor="login-pin" className={LABEL_CLASS}>
                  PIN Akses
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
                  <input
                    id="login-pin"
                    type={showPin ? "text" : "password"}
                    inputMode="numeric"
                    autoComplete="current-password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Masukkan PIN"
                    className={`${INPUT_FIELD_CLASS} pr-10 pl-10`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((prev) => !prev)}
                    aria-label={showPin ? "Sembunyikan PIN" : "Lihat PIN"}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
                  >
                    {showPin ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={`${BTN_PRIMARY_CLASS} mt-2 w-full py-3`}
              >
                <span>{submitting ? "Memeriksa Akun..." : "Masuk"}</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          <div className="flex flex-col items-center gap-1.5 text-center text-xs text-[#64748B]">
            <span className="font-mono font-medium text-[#475569] tabular-nums lg:hidden">
              {clock ? `${clock.timeLabel} WIB` : "--:--:-- WIB"}
            </span>
            <p>Sistem Presensi Pegawai &bull; Zona Waktu WIB (Asia/Jakarta)</p>
          </div>
        </div>
      </main>
    </div>
  );
}
