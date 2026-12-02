"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  CalendarCheck2,
  CheckCircle2,
  Clock,
  FileText,
  LocateFixed,
  MapPin,
  Search,
} from "lucide-react";
import { calculateHaversineMeters, getJakartaClockText } from "@/lib/geo";
import { DashboardResponse, SessionUser } from "@/lib/types";
import { OfficeMap } from "./OfficeMap";
import { SelfieCamera } from "./SelfieCamera";
import {
  BTN_DARK_CLASS,
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  COMPACT_INPUT_CLASS,
  EmptyState,
  FeedbackBanner,
  MetricCard,
  PaginationBar,
  PaginationMeta,
  SectionHeader,
  StatusBadge,
  SURFACE_CARD_CLASS,
} from "./ui";

export interface DashboardCachePayload extends DashboardResponse {
  historyPagination?: PaginationMeta;
  serverDate?: string;
}

interface AttendanceTabProps {
  user: SessionUser;
  cachedData: DashboardCachePayload | null;
  onDataLoaded: (data: DashboardCachePayload) => void;
}

export function AttendanceTab({
  user,
  cachedData,
  onDataLoaded,
}: AttendanceTabProps) {
  const [data, setData] = useState<DashboardCachePayload | null>(cachedData);
  const [loading, setLoading] = useState(!cachedData);
  const [page, setPage] = useState(cachedData?.historyPagination?.page ?? 1);
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");

  const [clock, setClock] = useState<{
    dateLabel: string;
    timeLabel: string;
  } | null>(null);

  // GPS state
  const [userCoords, setUserCoords] = useState<{
    lat: number;
    lng: number;
    accuracy: number;
  } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState("");

  // Selfie & submit state
  const [photoDataUrl, setPhotoDataUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);

  useEffect(() => {
    const syncClock = () => setClock(getJakartaClockText());
    const initial = setTimeout(syncClock, 0);
    const timer = setInterval(syncClock, 1000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, []);

  const fetchDashboard = useCallback(
    async (targetPage: number, searchTerm: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: "8",
        });
        if (searchTerm.trim()) {
          params.set("search", searchTerm.trim());
        }
        const res = await fetch(`/api/dashboard?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as DashboardCachePayload;
        if (res.ok && json.success) {
          setData(json);
          onDataLoaded(json);
        } else {
          setFeedback({
            tone: "error",
            message: json.message || "Gagal memuat data presensi.",
          });
        }
      } catch {
        setFeedback({
          tone: "error",
          message: "Gagal menghubungi server untuk memuat dashboard.",
        });
      } finally {
        setLoading(false);
      }
    },
    [onDataLoaded]
  );

  useEffect(() => {
    if (cachedData) return;
    const timer = setTimeout(() => {
      void fetchDashboard(1, "");
    }, 0);
    return () => clearTimeout(timer);
  }, [cachedData, fetchDashboard]);

  const requestGps = useCallback(() => {
    setGpsError("");
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("Perangkat atau browser ini tidak mendukung GPS.");
      return;
    }

    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
          accuracy: Math.round(pos.coords.accuracy || 0),
        });
        setGpsLoading(false);
      },
      (err) => {
        const msg =
          err.code === 1
            ? "Izin lokasi ditolak. Mohon aktifkan izin GPS pada browser."
            : err.code === 3
            ? "Waktu pencarian sinyal GPS habis. Coba perbarui lokasi di ruang terbuka."
            : "Lokasi GPS belum terbaca. Pastikan GPS perangkat aktif.";
        setGpsError(msg);
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
    );
  }, []);

  useEffect(() => {
    const t = setTimeout(() => {
      requestGps();
    }, 0);
    return () => clearTimeout(t);
  }, [requestGps]);

  const config = data?.config;
  const todayRecord = data?.todayRecord ?? null;

  const distanceMeters =
    config && userCoords
      ? Math.round(
          calculateHaversineMeters(
            userCoords.lat,
            userCoords.lng,
            config.LATITUDE_KANTOR,
            config.LONGITUDE_KANTOR
          )
        )
      : null;

  const withinRadius =
    config && distanceMeters !== null
      ? distanceMeters <= config.RADIUS_MAKSIMAL_METER
      : false;

  const hasCheckedIn = Boolean(
    todayRecord && todayRecord.checkInTime && todayRecord.checkInTime !== "-"
  );
  const hasCheckedOut = Boolean(
    todayRecord && todayRecord.checkOutTime && todayRecord.checkOutTime !== "-"
  );

  const handleSubmitPresensi = async (action: "checkin" | "checkout") => {
    setFeedback(null);
    if (!userCoords) {
      setFeedback({
        tone: "error",
        message: "Posisi GPS belum terdeteksi. Klik Perbarui Lokasi terlebih dahulu.",
      });
      return;
    }
    if (!photoDataUrl) {
      setFeedback({
        tone: "error",
        message: "Ambil swafoto terlebih dahulu sebelum mencatat presensi.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/presensi", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          latitude: userCoords.lat,
          longitude: userCoords.lng,
          photoDataUrl,
        }),
      });
      const result = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !result.success) {
        setFeedback({
          tone: "error",
          message: result.message || "Presensi gagal dikirim.",
        });
        return;
      }

      setPhotoDataUrl("");
      setFeedback({
        tone: "success",
        message: result.message || "Presensi berhasil dicatat.",
      });
      await fetchDashboard(1, appliedSearch);
      setPage(1);
    } catch {
      setFeedback({
        tone: "error",
        message: "Gagal mengirim presensi ke server.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const todaySummaryValue = !todayRecord
    ? "Belum Masuk"
    : hasCheckedOut
    ? "Selesai"
    : "Sudah Masuk";

  const todaySummaryHint = !todayRecord
    ? `Jadwal masuk ${config?.JAM_MASUK_STANDAR ?? "08:00"} WIB`
    : hasCheckedOut
    ? `Masuk ${todayRecord.checkInTime} • Pulang ${todayRecord.checkOutTime}`
    : `Check-In pukul ${todayRecord.checkInTime} (${todayRecord.checkInStatus})`;

  const dailySteps = [
    {
      label: "Check-In Masuk",
      value: hasCheckedIn && todayRecord ? todayRecord.checkInTime : "Menunggu",
      done: hasCheckedIn,
    },
    {
      label: "Jam Kerja Standar",
      value: `${config?.JAM_MASUK_STANDAR ?? "08:00"} – ${
        config?.JAM_PULANG_STANDAR ?? "17:00"
      } WIB`,
      done: hasCheckedIn,
    },
    {
      label: "Check-Out Pulang",
      value:
        hasCheckedOut && todayRecord
          ? `${todayRecord.checkOutTime} (${todayRecord.totalHours})`
          : hasCheckedIn
          ? "Berjalan"
          : "Belum Mulai",
      done: hasCheckedOut,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header sambutan modern + jam WIB real-time + strip progres hari ini */}
      <div className={`${SURFACE_CARD_CLASS} p-5 sm:p-6 space-y-4`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-[11px] font-semibold tracking-wider text-[#059669] uppercase">
              {config?.NAMA_KANTOR ?? "Al Hunafa Attendance"}
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-bold tracking-tight text-[#0F172A]">
              {user.nama}
            </h1>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {user.jabatan} &bull; NIP {user.nip}
            </p>
          </div>

          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-4 py-3 sm:text-right">
            <p className="text-xs font-medium text-[#64748B]">
              {clock ? clock.dateLabel : "Waktu Indonesia Barat"}
            </p>
            <p className="mt-0.5 font-mono text-xl font-bold text-[#0F172A] tabular-nums">
              {clock ? `${clock.timeLabel} WIB` : "--:--:-- WIB"}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-t border-[#F1F5F9] pt-4 sm:grid-cols-3">
          {dailySteps.map((step) => (
            <div
              key={step.label}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2.5 text-xs ${
                step.done
                  ? "border-[#A7F3D0] bg-[#ECFDF5]/60"
                  : "border-[#E2E8F0] bg-[#F8FAFC]"
              }`}
            >
              <span className="font-medium text-[#475569]">{step.label}</span>
              <span
                className={`font-mono font-semibold tabular-nums ${
                  step.done ? "text-[#047857]" : "text-[#0F172A]"
                }`}
              >
                {step.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {feedback ? (
        <FeedbackBanner
          tone={feedback.tone}
          message={feedback.message}
          onClose={() => setFeedback(null)}
        />
      ) : null}

      {/* Grid ringkasan 3 kolom proporsional */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Status Hari Ini"
          value={todaySummaryValue}
          hint={todaySummaryHint}
          icon={<Clock className="h-4.5 w-4.5" />}
        />
        <MetricCard
          label="Kehadiran Bulan Ini"
          value={`${data?.stats.totalAttended ?? 0} Hari`}
          hint="Tercatat check-in pada bulan berjalan"
          icon={<CalendarCheck2 className="h-4.5 w-4.5" />}
        />
        <MetricCard
          label="Izin Disetujui"
          value={`${data?.stats.totalAbsence ?? 0} Pengajuan`}
          hint="Izin, sakit, cuti, atau lembur disetujui"
          icon={<FileText className="h-4.5 w-4.5" />}
        />
      </div>

      {/* Area Presensi Hari Ini: Langkah 1 (Peta GPS) + Langkah 2 (Swafoto & Kirim) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Kiri: Peta & Status GPS */}
        <div className={`${SURFACE_CARD_CLASS} p-5 lg:col-span-6 space-y-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] font-mono text-[11px] font-bold text-[#047857]">
                01
              </span>
              <div>
                <h2 className="text-sm font-semibold text-[#0F172A]">
                  Titik Lokasi & Radius Kantor
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Batas maksimal radius {config?.RADIUS_MAKSIMAL_METER ?? 100}{" "}
                  meter
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={requestGps}
              disabled={gpsLoading}
              className={BTN_SECONDARY_CLASS}
            >
              <LocateFixed
                className={`h-3.5 w-3.5 text-[#059669] ${
                  gpsLoading ? "animate-pulse" : ""
                }`}
              />
              <span>{gpsLoading ? "Mencari GPS..." : "Perbarui Lokasi"}</span>
            </button>
          </div>

          {config ? (
            <OfficeMap
              officeLat={config.LATITUDE_KANTOR}
              officeLng={config.LONGITUDE_KANTOR}
              radiusMeters={config.RADIUS_MAKSIMAL_METER}
              userLat={userCoords?.lat}
              userLng={userCoords?.lng}
              withinRadius={withinRadius}
              heightClass="h-56 sm:h-64"
            />
          ) : (
            <div className="h-56 animate-pulse rounded-xl bg-[#F1F5F9]" />
          )}

          {gpsError ? (
            <p className="rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-xs text-[#B91C1C]">
              {gpsError}
            </p>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2 text-[#475569]">
                <MapPin className="h-4 w-4 shrink-0 text-[#059669]" />
                {distanceMeters !== null ? (
                  <span className="tabular-nums">
                    Jarak ke kantor:{" "}
                    <strong className="font-semibold text-[#0F172A]">
                      {distanceMeters} meter
                    </strong>{" "}
                    (akurasi &plusmn;{userCoords?.accuracy ?? 0} m)
                  </span>
                ) : (
                  <span>Menunggu koordinat GPS perangkat...</span>
                )}
              </div>
              {distanceMeters !== null ? (
                <StatusBadge
                  label={withinRadius ? "Dalam Radius" : "Di Luar Radius"}
                />
              ) : null}
            </div>
          )}
        </div>

        {/* Kanan: Kamera Swafoto & Tombol Aksi */}
        <div
          className={`${SURFACE_CARD_CLASS} p-5 lg:col-span-6 flex flex-col justify-between space-y-4`}
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-start gap-2.5">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#ECFDF5] font-mono text-[11px] font-bold text-[#047857]">
                  02
                </span>
                <div>
                  <h2 className="text-sm font-semibold text-[#0F172A]">
                    {hasCheckedOut
                      ? "Presensi Hari Ini Selesai"
                      : hasCheckedIn
                      ? "Rekam Check-Out Pulang"
                      : "Rekam Check-In Masuk"}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Jam kerja standar {config?.JAM_MASUK_STANDAR ?? "08:00"} –{" "}
                    {config?.JAM_PULANG_STANDAR ?? "17:00"} WIB
                  </p>
                </div>
              </div>
              {todayRecord ? (
                <StatusBadge
                  label={
                    hasCheckedOut
                      ? todayRecord.checkOutStatus
                      : todayRecord.checkInStatus
                  }
                />
              ) : null}
            </div>

            {hasCheckedOut && todayRecord ? (
              <div className="space-y-4 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5]/60 p-4">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-[#047857]">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669]" />
                  <span>
                    Seluruh catatan presensi hari ini telah lengkap (
                    {todayRecord.totalHours} jam kerja).
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                    <p className="text-[#64748B]">Masuk (Check-In)</p>
                    <p className="mt-1 font-mono text-base font-bold text-[#0F172A] tabular-nums">
                      {todayRecord.checkInTime}
                    </p>
                    <p className="mt-0.5 font-medium text-[#475569]">
                      {todayRecord.checkInStatus}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                    <p className="text-[#64748B]">Pulang (Check-Out)</p>
                    <p className="mt-1 font-mono text-base font-bold text-[#0F172A] tabular-nums">
                      {todayRecord.checkOutTime}
                    </p>
                    <p className="mt-0.5 font-medium text-[#475569]">
                      {todayRecord.checkOutStatus}
                    </p>
                  </div>
                </div>
              </div>
            ) : (
              <SelfieCamera
                capturedDataUrl={photoDataUrl}
                onCapture={setPhotoDataUrl}
                disabled={submitting}
              />
            )}
          </div>

          {!hasCheckedOut ? (
            <div className="pt-1">
              {!hasCheckedIn ? (
                <button
                  type="button"
                  disabled={
                    submitting ||
                    !photoDataUrl ||
                    !userCoords ||
                    !withinRadius
                  }
                  onClick={() => handleSubmitPresensi("checkin")}
                  className={`${BTN_PRIMARY_CLASS} w-full py-3`}
                >
                  {submitting ? "Mengirim Check-In..." : "Catat Check-In Masuk"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={
                    submitting ||
                    !photoDataUrl ||
                    !userCoords ||
                    !withinRadius
                  }
                  onClick={() => handleSubmitPresensi("checkout")}
                  className={`${BTN_DARK_CLASS} w-full py-3`}
                >
                  {submitting
                    ? "Mengirim Check-Out..."
                    : "Catat Check-Out Pulang"}
                </button>
              )}
              {!withinRadius && distanceMeters !== null ? (
                <p className="mt-2 text-center text-xs font-medium text-[#B91C1C]">
                  Anda berada di luar radius kantor. Dekati area kantor lalu
                  klik Perbarui Lokasi.
                </p>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>

      {/* Riwayat Presensi Pribadi */}
      <div className={`${SURFACE_CARD_CLASS} p-5 space-y-4`}>
        <SectionHeader
          title="Riwayat Presensi Pribadi"
          subtitle="Rekaman kehadiran harian Anda dari server"
          loading={loading}
          onRefresh={() => fetchDashboard(page, appliedSearch)}
          rightSlot={
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setPage(1);
                setAppliedSearch(searchInput);
                fetchDashboard(1, searchInput);
              }}
              className="flex items-center gap-1.5"
            >
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="Cari kode / lokasi..."
                  className={`${COMPACT_INPUT_CLASS} w-40 pl-8 sm:w-52`}
                />
              </div>
              <button type="submit" className={BTN_SECONDARY_CLASS}>
                Cari
              </button>
            </form>
          }
        />

        {loading && (!data || data.history.length === 0) ? (
          <div className="space-y-2 py-4">
            <div className="h-11 animate-pulse rounded-xl bg-[#F1F5F9]" />
            <div className="h-11 animate-pulse rounded-xl bg-[#F1F5F9]" />
          </div>
        ) : !data || data.history.length === 0 ? (
          <EmptyState
            icon={<CalendarCheck2 className="h-5 w-5" />}
            title="Belum Ada Riwayat Presensi"
            description="Catatan presensi harian Anda akan muncul di sini setelah melakukan Check-In pertama."
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#475569] uppercase">
                    <th className="px-3.5 py-3">Tanggal</th>
                    <th className="px-3.5 py-3">Kode</th>
                    <th className="px-3.5 py-3">Masuk</th>
                    <th className="px-3.5 py-3">Pulang</th>
                    <th className="px-3.5 py-3">Durasi</th>
                    <th className="px-3.5 py-3">Titik GPS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {data.history.map((item) => (
                    <tr
                      key={item.idPresensi}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="px-3.5 py-3.5 align-top">
                        <div className="font-semibold text-[#0F172A]">
                          {item.formattedDate}
                        </div>
                        <div className="text-[11px] text-[#64748B]">
                          {item.dayName}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-top font-mono text-xs text-[#475569] whitespace-nowrap">
                        {item.idPresensi}
                      </td>
                      <td className="px-3.5 py-3.5 align-top font-mono text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                        {item.checkInTime}
                      </td>
                      <td className="px-3.5 py-3.5 align-top font-mono text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                        {item.checkOutTime}
                      </td>
                      <td className="px-3.5 py-3.5 align-top font-mono text-xs font-semibold text-[#059669] tabular-nums whitespace-nowrap">
                        {item.totalHours}
                      </td>
                      <td className="px-3.5 py-3.5 align-top text-xs text-[#475569] leading-relaxed break-words min-w-[160px]">
                        {item.lokasi}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {data.historyPagination ? (
              <PaginationBar
                pagination={data.historyPagination}
                disabled={loading}
                onPageChange={(nextPage) => {
                  setPage(nextPage);
                  fetchDashboard(nextPage, appliedSearch);
                }}
              />
            ) : null}
          </>
        )}
      </div>
    </div>
  );
}
