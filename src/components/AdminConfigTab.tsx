"use client";

import React, { useEffect, useState } from "react";
import { LocateFixed, Save } from "lucide-react";
import { AppConfig, DEFAULT_APP_CONFIG } from "@/lib/types";
import { OfficeMap } from "./OfficeMap";
import {
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  FeedbackBanner,
  INPUT_FIELD_CLASS,
  LABEL_CLASS,
  SectionHeader,
  SURFACE_CARD_CLASS,
} from "./ui";

interface AdminConfigTabProps {
  initialConfig: AppConfig | null;
  onConfigSaved: (nextConfig: AppConfig) => void;
}

export function AdminConfigTab({
  initialConfig,
  onConfigSaved,
}: AdminConfigTabProps) {
  const [form, setForm] = useState<AppConfig>(
    initialConfig ?? { ...DEFAULT_APP_CONFIG }
  );
  const [loading, setLoading] = useState(!initialConfig);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const loadConfig = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/config", { cache: "no-store" });
      const json = (await res.json()) as {
        success?: boolean;
        config?: AppConfig;
        message?: string;
      };
      if (res.ok && json.success && json.config) {
        setForm(json.config);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialConfig) return;
    const timer = setTimeout(() => {
      void loadConfig();
    }, 0);
    return () => clearTimeout(timer);
  }, [initialConfig]);

  const handleUseCurrentGps = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setFeedback({
        tone: "error",
        message: "Browser tidak mendukung GPS.",
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((prev) => ({
          ...prev,
          LATITUDE_KANTOR: Number(pos.coords.latitude.toFixed(6)),
          LONGITUDE_KANTOR: Number(pos.coords.longitude.toFixed(6)),
        }));
        setFeedback({
          tone: "info",
          message:
            "Titik koordinat diisi dari posisi GPS saat ini. Klik Simpan Pengaturan untuk memberlakukan.",
        });
      },
      () => {
        setFeedback({
          tone: "error",
          message: "Gagal membaca GPS perangkat.",
        });
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/admin/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as {
        success?: boolean;
        config?: AppConfig;
        message?: string;
      };
      if (!res.ok || !json.success || !json.config) {
        setFeedback({
          tone: "error",
          message: json.message || "Gagal menyimpan pengaturan.",
        });
        return;
      }

      setForm(json.config);
      onConfigSaved(json.config);
      setFeedback({
        tone: "success",
        message: json.message || "Pengaturan kantor disimpan.",
      });
    } catch {
      setFeedback({
        tone: "error",
        message: "Terjadi kesalahan saat menyimpan pengaturan.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {feedback ? (
        <FeedbackBanner
          tone={feedback.tone}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className={`${SURFACE_CARD_CLASS} p-5 lg:col-span-6 space-y-4`}>
          <SectionHeader
            title="Pengaturan Kantor & Jam Kerja"
            subtitle="Atur identitas lembaga, radius jarak presensi, dan batas jam masuk/pulang"
            loading={loading}
            onRefresh={loadConfig}
          />

          <form onSubmit={handleSave} className="space-y-3.5">
            <div>
              <label className={LABEL_CLASS}>Nama Resmi Kantor / Sekolah</label>
              <input
                type="text"
                required
                value={form.NAMA_KANTOR}
                onChange={(e) =>
                  setForm({ ...form, NAMA_KANTOR: e.target.value })
                }
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div>
              <label className={LABEL_CLASS}>Alamat Lengkap</label>
              <textarea
                rows={2}
                required
                value={form.ALAMAT_KANTOR}
                onChange={(e) =>
                  setForm({ ...form, ALAMAT_KANTOR: e.target.value })
                }
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>Latitude Kantor</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.LATITUDE_KANTOR}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      LATITUDE_KANTOR: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_FIELD_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Longitude Kantor</label>
                <input
                  type="number"
                  step="any"
                  required
                  value={form.LONGITUDE_KANTOR}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      LONGITUDE_KANTOR: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_FIELD_CLASS} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className={LABEL_CLASS}>Radius (meter)</label>
                <input
                  type="number"
                  min={10}
                  max={50000}
                  required
                  value={form.RADIUS_MAKSIMAL_METER}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      RADIUS_MAKSIMAL_METER: Number(e.target.value),
                    })
                  }
                  className={`${INPUT_FIELD_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Jam Masuk</label>
                <input
                  type="time"
                  required
                  value={form.JAM_MASUK_STANDAR}
                  onChange={(e) =>
                    setForm({ ...form, JAM_MASUK_STANDAR: e.target.value })
                  }
                  className={`${INPUT_FIELD_CLASS} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Jam Pulang</label>
                <input
                  type="time"
                  required
                  value={form.JAM_PULANG_STANDAR}
                  onChange={(e) =>
                    setForm({ ...form, JAM_PULANG_STANDAR: e.target.value })
                  }
                  className={`${INPUT_FIELD_CLASS} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleUseCurrentGps}
                className={`${BTN_SECONDARY_CLASS} py-2.5`}
              >
                <LocateFixed className="h-3.5 w-3.5 text-[#059669]" />
                <span>Pakai Lokasi Saya Sekarang</span>
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`${BTN_PRIMARY_CLASS} flex-1 text-xs`}
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? "Menyimpan..." : "Simpan Pengaturan"}</span>
              </button>
            </div>
          </form>
        </div>

        <div className={`${SURFACE_CARD_CLASS} p-5 lg:col-span-6 space-y-3`}>
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">
              Pilih Titik Kantor di Peta
            </h3>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Klik langsung area pada peta untuk memindahkan pusat lingkaran
              geofencing ({form.RADIUS_MAKSIMAL_METER} m).
            </p>
          </div>

          <OfficeMap
            officeLat={
              Number.isFinite(form.LATITUDE_KANTOR)
                ? form.LATITUDE_KANTOR
                : DEFAULT_APP_CONFIG.LATITUDE_KANTOR
            }
            officeLng={
              Number.isFinite(form.LONGITUDE_KANTOR)
                ? form.LONGITUDE_KANTOR
                : DEFAULT_APP_CONFIG.LONGITUDE_KANTOR
            }
            radiusMeters={form.RADIUS_MAKSIMAL_METER || 100}
            heightClass="h-72 sm:h-80"
            onPickLocation={(lat, lng) =>
              setForm((prev) => ({
                ...prev,
                LATITUDE_KANTOR: lat,
                LONGITUDE_KANTOR: lng,
              }))
            }
          />
        </div>
      </div>
    </div>
  );
}
