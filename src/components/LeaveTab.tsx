"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Check, FileText, Paperclip, Send, X } from "lucide-react";
import { getJakartaDateString } from "@/lib/geo";
import { LeaveRequestItem, SessionUser } from "@/lib/types";
import {
  BTN_PRIMARY_CLASS,
  COMPACT_INPUT_CLASS,
  EmptyState,
  FeedbackBanner,
  INPUT_FIELD_CLASS,
  LABEL_CLASS,
  PaginationBar,
  PaginationMeta,
  SectionHeader,
  StatusBadge,
  SURFACE_CARD_CLASS,
} from "./ui";

export interface LeaveCachePayload {
  items: LeaveRequestItem[];
  pagination: PaginationMeta;
  scope: "mine" | "all";
  statusFilter: string;
}

interface LeaveTabProps {
  user: SessionUser;
  cachedData: LeaveCachePayload | null;
  onDataLoaded: (data: LeaveCachePayload) => void;
}

export function LeaveTab({ user, cachedData, onDataLoaded }: LeaveTabProps) {
  const isAdmin = user.role === "Admin";
  const [scope, setScope] = useState<"mine" | "all">(
    cachedData?.scope ?? (isAdmin ? "all" : "mine")
  );
  const [statusFilter, setStatusFilter] = useState<string>(
    cachedData?.statusFilter ?? ""
  );
  const [page, setPage] = useState<number>(cachedData?.pagination.page ?? 1);
  const [items, setItems] = useState<LeaveRequestItem[]>(
    cachedData?.items ?? []
  );
  const [pagination, setPagination] = useState<PaginationMeta>(
    cachedData?.pagination ?? { page: 1, limit: 10, total: 0, totalPages: 1 }
  );
  const [loading, setLoading] = useState(!cachedData);

  // Form pengajuan
  const defaultToday = getJakartaDateString();
  const [jenis, setJenis] = useState<"Izin" | "Sakit" | "Cuti" | "Lembur">(
    "Izin"
  );
  const [tglMulai, setTglMulai] = useState(defaultToday);
  const [tglSelesai, setTglSelesai] = useState(defaultToday);
  const [alasan, setAlasan] = useState("");
  const [buktiDataUrl, setBuktiDataUrl] = useState("");
  const [buktiName, setBuktiName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [actionId, setActionId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const loadLeaveList = useCallback(
    async (
      targetScope: "mine" | "all",
      targetStatus: string,
      targetPage: number
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          scope: targetScope,
          page: String(targetPage),
          limit: "10",
        });
        if (targetStatus) {
          params.set("status", targetStatus);
        }

        const res = await fetch(`/api/izin?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          success?: boolean;
          items?: LeaveRequestItem[];
          pagination?: PaginationMeta;
          message?: string;
        };

        if (res.ok && json.success && json.items && json.pagination) {
          setItems(json.items);
          setPagination(json.pagination);
          onDataLoaded({
            items: json.items,
            pagination: json.pagination,
            scope: targetScope,
            statusFilter: targetStatus,
          });
        } else {
          setFeedback({
            tone: "error",
            message: json.message || "Gagal memuat data pengajuan.",
          });
        }
      } catch {
        setFeedback({
          tone: "error",
          message: "Gagal menghubungi server saat memuat pengajuan.",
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
      void loadLeaveList(scope, statusFilter, 1);
    }, 0);
    return () => clearTimeout(timer);
  }, [cachedData, loadLeaveList, scope, statusFilter]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2_000_000) {
      setFeedback({
        tone: "error",
        message: "Ukuran file bukti maksimal 2 MB.",
      });
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setBuktiDataUrl(String(reader.result || ""));
      setBuktiName(file.name);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitLeave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (alasan.trim().length < 5) {
      setFeedback({
        tone: "error",
        message: "Tuliskan alasan pengajuan minimal 5 karakter.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/izin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jenis,
          tglMulai,
          tglSelesai,
          alasan: alasan.trim(),
          buktiDataUrl,
        }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        setFeedback({
          tone: "error",
          message: json.message || "Pengajuan gagal dikirim.",
        });
        return;
      }

      setAlasan("");
      setBuktiDataUrl("");
      setBuktiName("");
      setFeedback({
        tone: "success",
        message: json.message || "Pengajuan berhasil dikirim.",
      });
      setPage(1);
      await loadLeaveList(scope, statusFilter, 1);
    } catch {
      setFeedback({
        tone: "error",
        message: "Gagal mengirim pengajuan ke server.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDecision = async (
    idPengajuan: string,
    status: "Disetujui" | "Ditolak"
  ) => {
    setActionId(idPengajuan);
    setFeedback(null);
    try {
      const res = await fetch("/api/izin", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idPengajuan, status }),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        setFeedback({
          tone: "error",
          message: json.message || "Gagal memperbarui status.",
        });
        return;
      }
      setFeedback({
        tone: "success",
        message: json.message || "Status pengajuan diperbarui.",
      });
      await loadLeaveList(scope, statusFilter, page);
    } catch {
      setFeedback({
        tone: "error",
        message: "Terjadi kendala saat memproses keputusan.",
      });
    } finally {
      setActionId(null);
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
        {/* Form Pengajuan */}
        <div className={`${SURFACE_CARD_CLASS} p-5 lg:col-span-5 h-fit`}>
          <h2 className="text-base font-semibold text-[#0F172A]">
            Ajukan Izin, Sakit, Cuti, atau Lembur
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Isi rincian tanggal dan keterangan agar tercatat di rekap kehadiran.
          </p>

          <form onSubmit={handleSubmitLeave} className="mt-4 space-y-3.5">
            <div>
              <label htmlFor="leave-jenis" className={LABEL_CLASS}>
                Jenis Pengajuan
              </label>
              <select
                id="leave-jenis"
                value={jenis}
                onChange={(e) =>
                  setJenis(
                    e.target.value as "Izin" | "Sakit" | "Cuti" | "Lembur"
                  )
                }
                className={INPUT_FIELD_CLASS}
              >
                <option value="Izin">Izin</option>
                <option value="Sakit">Sakit</option>
                <option value="Cuti">Cuti</option>
                <option value="Lembur">Lembur</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="leave-start" className={LABEL_CLASS}>
                  Tanggal Mulai
                </label>
                <input
                  id="leave-start"
                  type="date"
                  value={tglMulai}
                  onChange={(e) => setTglMulai(e.target.value)}
                  className={`${INPUT_FIELD_CLASS} tabular-nums`}
                />
              </div>
              <div>
                <label htmlFor="leave-end" className={LABEL_CLASS}>
                  Tanggal Selesai
                </label>
                <input
                  id="leave-end"
                  type="date"
                  value={tglSelesai}
                  onChange={(e) => setTglSelesai(e.target.value)}
                  className={`${INPUT_FIELD_CLASS} tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="leave-alasan" className={LABEL_CLASS}>
                Alasan / Keterangan
              </label>
              <textarea
                id="leave-alasan"
                rows={3}
                value={alasan}
                onChange={(e) => setAlasan(e.target.value)}
                placeholder="Tuliskan keterangan singkat dan jelas..."
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div>
              <span className={LABEL_CLASS}>
                Lampiran Bukti (Opsional, JPG/PNG/PDF maks 2 MB)
              </span>
              <label className="flex items-center justify-between gap-2 rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3.5 py-2.5 text-xs text-[#475569] transition-colors hover:border-[#059669] hover:bg-white cursor-pointer">
                <span className="flex items-center gap-2 truncate">
                  <Paperclip className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                  <span>{buktiName || "Pilih foto surat atau berkas..."}</span>
                </span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`${BTN_PRIMARY_CLASS} w-full`}
            >
              <Send className="h-4 w-4" />
              <span>{submitting ? "Mengirim..." : "Kirim Pengajuan"}</span>
            </button>
          </form>
        </div>

        {/* Daftar Pengajuan */}
        <div className={`${SURFACE_CARD_CLASS} p-5 lg:col-span-7 space-y-4`}>
          <SectionHeader
            title={
              scope === "all" && isAdmin
                ? "Semua Pengajuan Pegawai"
                : "Riwayat Pengajuan Saya"
            }
            subtitle="Daftar pengajuan izin, sakit, cuti, dan lembur"
            loading={loading}
            onRefresh={() => loadLeaveList(scope, statusFilter, page)}
            rightSlot={
              <div className="flex flex-wrap items-center gap-2">
                {isAdmin ? (
                  <div className="inline-flex rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] p-0.5 text-xs">
                    <button
                      type="button"
                      onClick={() => {
                        setScope("all");
                        setPage(1);
                        loadLeaveList("all", statusFilter, 1);
                      }}
                      className={`rounded-lg px-2.5 py-1 font-medium transition-all cursor-pointer ${
                        scope === "all"
                          ? "bg-white text-[#0F172A] shadow-2xs"
                          : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      Semua Pegawai
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setScope("mine");
                        setPage(1);
                        loadLeaveList("mine", statusFilter, 1);
                      }}
                      className={`rounded-lg px-2.5 py-1 font-medium transition-all cursor-pointer ${
                        scope === "mine"
                          ? "bg-white text-[#0F172A] shadow-2xs"
                          : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      Milik Saya
                    </button>
                  </div>
                ) : null}

                <select
                  aria-label="Filter status pengajuan"
                  value={statusFilter}
                  onChange={(e) => {
                    const next = e.target.value;
                    setStatusFilter(next);
                    setPage(1);
                    loadLeaveList(scope, next, 1);
                  }}
                  className={COMPACT_INPUT_CLASS}
                >
                  <option value="">Semua Status</option>
                  <option value="Menunggu">Menunggu</option>
                  <option value="Disetujui">Disetujui</option>
                  <option value="Ditolak">Ditolak</option>
                </select>
              </div>
            }
          />

          {loading && items.length === 0 ? (
            <div className="space-y-2.5 py-4">
              <div className="h-16 animate-pulse rounded-xl bg-[#F1F5F9]" />
              <div className="h-16 animate-pulse rounded-xl bg-[#F1F5F9]" />
            </div>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<FileText className="h-5 w-5" />}
              title="Belum Ada Pengajuan"
              description="Pengajuan izin, sakit, cuti, atau lembur yang dikirim akan tampil di sini."
            />
          ) : (
            <div className="space-y-3">
              {items.map((item) => (
                <div
                  key={item.idPengajuan}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-4 transition-colors hover:border-[#CBD5E1] hover:bg-white"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs text-[#64748B]">
                          {item.idPengajuan}
                        </span>
                        <span className="text-sm font-semibold text-[#0F172A]">
                          {item.nama}
                        </span>
                        <span className="rounded-md border border-[#E2E8F0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#475569]">
                          {item.jenis}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#64748B] tabular-nums">
                        Periode: {item.tglMulai} s/d {item.tglSelesai}
                      </p>
                    </div>
                    <StatusBadge label={item.status} />
                  </div>

                  <p className="mt-2.5 text-xs leading-relaxed text-[#0F172A]">
                    {item.alasan}
                  </p>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0]/70 pt-2.5">
                    <div>
                      {item.bukti && item.bukti !== "-" ? (
                        <a
                          href={item.bukti}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#059669] underline underline-offset-2 hover:text-[#047857]"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          <span>Lihat Lampiran</span>
                        </a>
                      ) : (
                        <span className="text-[11px] text-[#64748B]">
                          Tanpa lampiran
                        </span>
                      )}
                    </div>

                    {isAdmin && item.status === "Menunggu" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={actionId === item.idPengajuan}
                          onClick={() =>
                            handleDecision(item.idPengajuan, "Ditolak")
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-[#FECACA] bg-white px-2.5 py-1 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] disabled:opacity-50 cursor-pointer"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Tolak</span>
                        </button>
                        <button
                          type="button"
                          disabled={actionId === item.idPengajuan}
                          onClick={() =>
                            handleDecision(item.idPengajuan, "Disetujui")
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-[#059669] px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-[#047857] disabled:opacity-50 cursor-pointer"
                        >
                          <Check className="h-3.5 w-3.5" />
                          <span>Setujui</span>
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}

              <PaginationBar
                pagination={pagination}
                disabled={loading}
                onPageChange={(nextPage) => {
                  setPage(nextPage);
                  loadLeaveList(scope, statusFilter, nextPage);
                }}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
