"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, FileSpreadsheet, Image as ImageIcon, Search } from "lucide-react";
import { getJakartaDateString } from "@/lib/geo";
import { ReportRow } from "@/lib/types";
import {
  BTN_DARK_CLASS,
  BTN_PRIMARY_CLASS,
  COMPACT_INPUT_CLASS,
  EmptyState,
  FeedbackBanner,
  ModalShell,
  PaginationBar,
  PaginationMeta,
  SectionHeader,
  SURFACE_CARD_CLASS,
} from "./ui";

export interface ReportsCachePayload {
  rows: ReportRow[];
  pagination: PaginationMeta;
  startDate: string;
  endDate: string;
  search: string;
}

interface AdminReportsTabProps {
  cachedData: ReportsCachePayload | null;
  onDataLoaded: (data: ReportsCachePayload) => void;
}

export function AdminReportsTab({
  cachedData,
  onDataLoaded,
}: AdminReportsTabProps) {
  const today = getJakartaDateString();
  const defaultStart = `${today.slice(0, 7)}-01`;

  const [startDate, setStartDate] = useState(
    cachedData?.startDate ?? defaultStart
  );
  const [endDate, setEndDate] = useState(cachedData?.endDate ?? today);
  const [searchInput, setSearchInput] = useState(cachedData?.search ?? "");
  const [appliedSearch, setAppliedSearch] = useState(cachedData?.search ?? "");
  const [page, setPage] = useState(cachedData?.pagination.page ?? 1);
  const [rows, setRows] = useState<ReportRow[]>(cachedData?.rows ?? []);
  const [pagination, setPagination] = useState<PaginationMeta>(
    cachedData?.pagination ?? { page: 1, limit: 15, total: 0, totalPages: 1 }
  );
  const [loading, setLoading] = useState(!cachedData);
  const [exporting, setExporting] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{
    title: string;
    url: string;
  } | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const loadReports = useCallback(
    async (
      targetPage: number,
      fromDate: string,
      toDate: string,
      searchTerm: string
    ) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          startDate: fromDate,
          endDate: toDate,
          page: String(targetPage),
          limit: "15",
        });
        if (searchTerm.trim()) params.set("search", searchTerm.trim());

        const res = await fetch(`/api/admin/reports?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          success?: boolean;
          rows?: ReportRow[];
          pagination?: PaginationMeta;
          message?: string;
        };

        if (res.ok && json.success && json.rows && json.pagination) {
          setRows(json.rows);
          setPagination(json.pagination);
          onDataLoaded({
            rows: json.rows,
            pagination: json.pagination,
            startDate: fromDate,
            endDate: toDate,
            search: searchTerm,
          });
        } else {
          setFeedback({
            tone: "error",
            message: json.message || "Gagal memuat laporan presensi.",
          });
        }
      } catch {
        setFeedback({
          tone: "error",
          message: "Gagal menghubungi server untuk laporan presensi.",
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
      void loadReports(1, startDate, endDate, "");
    }, 0);
    return () => clearTimeout(timer);
  }, [cachedData, endDate, loadReports, startDate]);

  const handleExportExcel = async () => {
    setExporting(true);
    setFeedback(null);
    try {
      const params = new URLSearchParams({
        startDate,
        endDate,
        export: "all",
      });
      if (appliedSearch.trim()) params.set("search", appliedSearch.trim());

      const res = await fetch(`/api/admin/reports?${params.toString()}`, {
        cache: "no-store",
      });
      const json = (await res.json()) as {
        success?: boolean;
        rows?: ReportRow[];
        message?: string;
      };
      if (!res.ok || !json.success || !json.rows) {
        setFeedback({
          tone: "error",
          message: json.message || "Gagal menyiapkan data ekspor.",
        });
        return;
      }

      if (json.rows.length === 0) {
        setFeedback({
          tone: "info",
          message: "Tidak ada data presensi pada rentang tanggal yang dipilih.",
        });
        return;
      }

      const XLSX = await import("xlsx");
      const sheetRows = json.rows.map((r, idx) => ({
        No: idx + 1,
        "Kode Presensi": r.idPresensi,
        "ID Pegawai": r.idKaryawan,
        "Nama Pegawai": r.nama,
        Tanggal: r.tanggal,
        "Jam Masuk": r.checkIn,
        "Jam Pulang": r.checkOut,
        "Total Jam": r.totalHours,
        "Lokasi GPS": r.lokasi,
        "Foto Masuk": r.fotoMasukUrl || "-",
        "Foto Pulang": r.fotoPulangUrl || "-",
      }));

      const worksheet = XLSX.utils.json_to_sheet(sheetRows);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Rekap Presensi");
      XLSX.writeFile(
        workbook,
        `rekap-presensi-${startDate}-sd-${endDate}.xlsx`
      );
      setFeedback({
        tone: "success",
        message: `Berhasil mengunduh rekap Excel (${json.rows.length} baris).`,
      });
    } catch {
      setFeedback({
        tone: "error",
        message: "Gagal mengekspor laporan ke Excel.",
      });
    } finally {
      setExporting(false);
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

      <div className={`${SURFACE_CARD_CLASS} p-5 space-y-4`}>
        <SectionHeader
          title="Laporan & Rekap Presensi"
          subtitle="Saring berdasarkan rentang tanggal, lihat bukti swafoto, dan unduh file Excel"
          loading={loading}
          onRefresh={() => loadReports(page, startDate, endDate, appliedSearch)}
          rightSlot={
            <button
              type="button"
              disabled={exporting}
              onClick={handleExportExcel}
              className={`${BTN_PRIMARY_CLASS} px-3.5 py-2 text-xs`}
            >
              <Download className="h-3.5 w-3.5" />
              <span>{exporting ? "Menyiapkan..." : "Unduh Excel (.xlsx)"}</span>
            </button>
          }
        />

        <form
          onSubmit={(e) => {
            e.preventDefault();
            setPage(1);
            setAppliedSearch(searchInput);
            loadReports(1, startDate, endDate, searchInput);
          }}
          className="grid grid-cols-1 gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 sm:grid-cols-12 sm:items-end"
        >
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-[#475569]">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={`${COMPACT_INPUT_CLASS} w-full bg-white tabular-nums`}
            />
          </div>
          <div className="sm:col-span-3">
            <label className="mb-1 block text-[11px] font-medium text-[#475569]">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className={`${COMPACT_INPUT_CLASS} w-full bg-white tabular-nums`}
            />
          </div>
          <div className="sm:col-span-4">
            <label className="mb-1 block text-[11px] font-medium text-[#475569]">
              Cari Pegawai / Kode
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Nama atau kode presensi..."
                className={`${COMPACT_INPUT_CLASS} w-full bg-white pl-8`}
              />
            </div>
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              className={`${BTN_DARK_CLASS} w-full px-3 py-1.5 text-xs`}
            >
              Terapkan Filter
            </button>
          </div>
        </form>

        {loading && rows.length === 0 ? (
          <div className="space-y-2 py-4">
            <div className="h-12 animate-pulse rounded-xl bg-[#F1F5F9]" />
            <div className="h-12 animate-pulse rounded-xl bg-[#F1F5F9]" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<FileSpreadsheet className="h-5 w-5" />}
            title="Tidak Ada Catatan pada Rentang Ini"
            description="Coba ubah rentang tanggal atau kosongkan kata kunci pencarian."
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#475569] uppercase">
                    <th className="px-3.5 py-3">Tanggal</th>
                    <th className="px-3.5 py-3">Pegawai</th>
                    <th className="px-3.5 py-3">Masuk</th>
                    <th className="px-3.5 py-3">Pulang</th>
                    <th className="px-3.5 py-3">Durasi</th>
                    <th className="px-3.5 py-3">Foto</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {rows.map((row) => (
                    <tr
                      key={row.idPresensi}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="px-3.5 py-3.5 align-top font-mono text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                        <div className="font-semibold">{row.tanggal}</div>
                        <div className="text-[11px] text-[#64748B]">
                          {row.idPresensi}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-top">
                        <div className="font-semibold text-[#0F172A]">
                          {row.nama}
                        </div>
                        <div className="font-mono text-[11px] text-[#64748B]">
                          {row.idKaryawan}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-top font-mono text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                        {row.checkIn}
                      </td>
                      <td className="px-3.5 py-3.5 align-top font-mono text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                        {row.checkOut}
                      </td>
                      <td className="px-3.5 py-3.5 align-top font-mono text-xs font-semibold text-[#059669] tabular-nums whitespace-nowrap">
                        {row.totalHours}
                      </td>
                      <td className="px-3.5 py-3.5 align-top">
                        <div className="flex flex-wrap gap-1.5">
                          {row.fotoMasukUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhoto({
                                  title: `Swafoto Masuk — ${row.nama} (${row.tanggal})`,
                                  url: row.fotoMasukUrl,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              <ImageIcon className="h-3 w-3 text-[#059669]" />
                              <span>Masuk</span>
                            </button>
                          ) : null}
                          {row.fotoPulangUrl ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewPhoto({
                                  title: `Swafoto Pulang — ${row.nama} (${row.tanggal})`,
                                  url: row.fotoPulangUrl,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] cursor-pointer"
                            >
                              <ImageIcon className="h-3 w-3 text-[#64748B]" />
                              <span>Pulang</span>
                            </button>
                          ) : null}
                          {!row.fotoMasukUrl && !row.fotoPulangUrl ? (
                            <span className="text-xs text-[#64748B]">-</span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <PaginationBar
              pagination={pagination}
              disabled={loading}
              onPageChange={(nextPage) => {
                setPage(nextPage);
                loadReports(nextPage, startDate, endDate, appliedSearch);
              }}
            />
          </>
        )}
      </div>

      {/* Modal Pratinjau Foto */}
      {previewPhoto ? (
        <ModalShell
          title={previewPhoto.title}
          onClose={() => setPreviewPhoto(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={previewPhoto.url}
            alt={previewPhoto.title}
            className="max-h-[70vh] w-full rounded-xl border border-[#E2E8F0] object-contain bg-[#F8FAFC]"
          />
        </ModalShell>
      ) : null}
    </div>
  );
}
