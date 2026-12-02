"use client";

import React, { useState } from "react";
import { Search, UserCheck, UserMinus, Users } from "lucide-react";
import { AdminMonitorLog } from "@/lib/types";
import {
  COMPACT_INPUT_CLASS,
  EmptyState,
  MetricCard,
  SectionHeader,
  StatusBadge,
  SURFACE_CARD_CLASS,
} from "./ui";

interface AdminMonitorTabProps {
  logs: AdminMonitorLog[];
  serverDate?: string;
  loading: boolean;
  onRefresh: () => void;
}

export function AdminMonitorTab({
  logs,
  serverDate,
  loading,
  onRefresh,
}: AdminMonitorTabProps) {
  const [query, setQuery] = useState("");

  const filtered = logs.filter((row) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      row.nama.toLowerCase().includes(q) ||
      row.idKaryawan.toLowerCase().includes(q) ||
      row.checkInStatus.toLowerCase().includes(q)
    );
  });

  const totalPresent = logs.filter(
    (l) => l.checkInStatus !== "Belum Absen"
  ).length;
  const totalLate = logs.filter(
    (l) => l.checkInStatus === "Terlambat"
  ).length;
  const totalNotYet = logs.filter(
    (l) => l.checkInStatus === "Belum Absen"
  ).length;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <MetricCard
          label="Sudah Check-In"
          value={totalPresent}
          hint={`Dari ${logs.length} pegawai aktif`}
          icon={<UserCheck className="h-4.5 w-4.5" />}
        />
        <MetricCard
          label="Terlambat Hari Ini"
          value={totalLate}
          hint="Melewati batas jam masuk standar"
          icon={<Users className="h-4.5 w-4.5" />}
        />
        <MetricCard
          label="Belum Absen"
          value={totalNotYet}
          hint={`Tanggal ${serverDate || "hari ini"}`}
          icon={<UserMinus className="h-4.5 w-4.5" />}
        />
      </div>

      <div className={`${SURFACE_CARD_CLASS} p-5 space-y-4`}>
        <SectionHeader
          title="Pantauan Kehadiran Hari Ini"
          subtitle="Daftar status masuk dan pulang seluruh pegawai aktif"
          loading={loading}
          onRefresh={onRefresh}
          rightSlot={
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter nama pegawai..."
                className={`${COMPACT_INPUT_CLASS} w-44 pl-8 sm:w-56`}
              />
            </div>
          }
        />

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="Tidak Ada Data Pegawai"
            description="Belum ada pegawai aktif yang sesuai dengan kata kunci filter."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
            <table className="w-full border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#475569] uppercase">
                  <th className="px-3.5 py-3">Pegawai</th>
                  <th className="px-3.5 py-3">Status Masuk</th>
                  <th className="px-3.5 py-3">Jam Masuk</th>
                  <th className="px-3.5 py-3">Jam Pulang</th>
                  <th className="px-3.5 py-3">Status Pulang</th>
                  <th className="px-3.5 py-3">Durasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9] bg-white">
                {filtered.map((row) => (
                  <tr
                    key={row.idKaryawan}
                    className="transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-3.5 py-3.5 align-top">
                      <div className="font-semibold text-[#0F172A]">
                        {row.nama}
                      </div>
                      <div className="font-mono text-[11px] text-[#64748B]">
                        {row.idKaryawan}
                      </div>
                    </td>
                    <td className="px-3.5 py-3.5 align-top">
                      <StatusBadge label={row.checkInStatus} />
                    </td>
                    <td className="px-3.5 py-3.5 align-top font-mono text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                      {row.checkInTime}
                    </td>
                    <td className="px-3.5 py-3.5 align-top font-mono text-xs text-[#0F172A] tabular-nums whitespace-nowrap">
                      {row.checkOutTime}
                    </td>
                    <td className="px-3.5 py-3.5 align-top">
                      {row.checkOutStatus && row.checkOutStatus !== "-" ? (
                        <StatusBadge label={row.checkOutStatus} />
                      ) : (
                        <span className="text-xs text-[#64748B]">-</span>
                      )}
                    </td>
                    <td className="px-3.5 py-3.5 align-top font-mono text-xs font-semibold text-[#059669] tabular-nums whitespace-nowrap">
                      {row.totalHours}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
