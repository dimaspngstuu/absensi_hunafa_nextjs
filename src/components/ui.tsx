"use client";

import React from "react";
import { ChevronLeft, ChevronRight, RefreshCw, X } from "lucide-react";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/* Kelas utilitas bersama untuk konsistensi permukaan kartu, input, dan tombol di seluruh halaman */
export const SURFACE_CARD_CLASS =
  "rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]";

export const INPUT_FIELD_CLASS =
  "w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3.5 py-2.5 text-sm text-[#0F172A] placeholder:text-[#94A3B8] transition-all duration-200 focus:border-[#059669] focus:bg-white focus:ring-3 focus:ring-[#059669]/15 focus:outline-none";

export const COMPACT_INPUT_CLASS =
  "rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-xs text-[#0F172A] placeholder:text-[#94A3B8] transition-all duration-200 focus:border-[#059669] focus:bg-white focus:ring-3 focus:ring-[#059669]/15 focus:outline-none";

export const LABEL_CLASS =
  "mb-1.5 block text-xs font-medium text-[#475569]";

export const BTN_PRIMARY_CLASS =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#059669] px-4 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(5,150,105,0.2)] transition-all duration-200 hover:bg-[#047857] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#64748B] disabled:shadow-none cursor-pointer";

export const BTN_DARK_CLASS =
  "inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2.5 text-sm font-medium text-white shadow-[0_1px_2px_rgba(15,23,42,0.16)] transition-all duration-200 hover:bg-[#1E293B] active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-[#E2E8F0] disabled:text-[#64748B] disabled:shadow-none cursor-pointer";

export const BTN_SECONDARY_CLASS =
  "inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-medium text-[#0F172A] transition-colors duration-200 hover:border-[#CBD5E1] hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer";

interface BadgeStyle {
  pill: string;
  dot: string;
}

const BADGE_STYLES: Record<string, BadgeStyle> = {
  "Tepat Waktu": {
    pill: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dot: "bg-[#10B981]",
  },
  "Pulang Tepat Waktu": {
    pill: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dot: "bg-[#10B981]",
  },
  Disetujui: {
    pill: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dot: "bg-[#10B981]",
  },
  Aktif: {
    pill: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dot: "bg-[#10B981]",
  },
  "Dalam Radius": {
    pill: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dot: "bg-[#10B981]",
  },
  Terlambat: {
    pill: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dot: "bg-[#F59E0B]",
  },
  "Pulang Lebih Awal": {
    pill: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dot: "bg-[#F59E0B]",
  },
  Menunggu: {
    pill: "bg-[#FFFBEB] text-[#B45309] border-[#FDE68A]",
    dot: "bg-[#F59E0B]",
  },
  Ditolak: {
    pill: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
    dot: "bg-[#EF4444]",
  },
  Nonaktif: {
    pill: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
    dot: "bg-[#EF4444]",
  },
  "Di Luar Radius": {
    pill: "bg-[#FEF2F2] text-[#B91C1C] border-[#FECACA]",
    dot: "bg-[#EF4444]",
  },
  "Belum Absen": {
    pill: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
    dot: "bg-[#94A3B8]",
  },
  Admin: {
    pill: "bg-[#ECFDF5] text-[#047857] border-[#A7F3D0]",
    dot: "bg-[#059669]",
  },
  Pegawai: {
    pill: "bg-[#F1F5F9] text-[#334155] border-[#E2E8F0]",
    dot: "bg-[#64748B]",
  },
};

const DEFAULT_BADGE_STYLE: BadgeStyle = {
  pill: "bg-[#F1F5F9] text-[#475569] border-[#E2E8F0]",
  dot: "bg-[#94A3B8]",
};

export function StatusBadge({ label }: { label: string }) {
  const style = BADGE_STYLES[label] || DEFAULT_BADGE_STYLE;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      <span>{label}</span>
    </span>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ReactNode;
}) {
  return (
    <div
      className={`${SURFACE_CARD_CLASS} p-4 sm:p-5 transition-all duration-200 hover:border-[#CBD5E1] hover:shadow-[0_4px_12px_-4px_rgba(15,23,42,0.06)]`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-[#0F172A] tabular-nums">
            {value}
          </p>
          {hint ? (
            <p className="mt-1.5 text-xs text-[#64748B] leading-relaxed">
              {hint}
            </p>
          ) : null}
        </div>
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#A7F3D0]/70 bg-[#ECFDF5] text-[#059669]">
          {icon}
        </div>
      </div>
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  onRefresh,
  loading,
  rightSlot,
}: {
  title: string;
  subtitle?: string;
  onRefresh?: () => void;
  loading?: boolean;
  rightSlot?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-base font-semibold tracking-tight text-[#0F172A]">
          {title}
        </h2>
        {subtitle ? (
          <p className="mt-0.5 text-xs sm:text-sm text-[#64748B]">{subtitle}</p>
        ) : null}
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {rightSlot}
        {onRefresh ? (
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            className={BTN_SECONDARY_CLASS}
          >
            <RefreshCw
              className={`h-3.5 w-3.5 text-[#475569] ${
                loading ? "animate-spin text-[#059669]" : ""
              }`}
            />
            <span>Muat Ulang Data</span>
          </button>
        ) : null}
      </div>
    </div>
  );
}

export function PaginationBar({
  pagination,
  onPageChange,
  disabled,
}: {
  pagination: PaginationMeta;
  onPageChange: (nextPage: number) => void;
  disabled?: boolean;
}) {
  if (pagination.total === 0) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-3.5 text-xs text-[#64748B]">
      <span className="tabular-nums">
        Halaman{" "}
        <strong className="font-semibold text-[#0F172A]">
          {pagination.page}
        </strong>{" "}
        dari{" "}
        <strong className="font-semibold text-[#0F172A]">
          {pagination.totalPages}
        </strong>{" "}
        ({pagination.total} data)
      </span>
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(pagination.page - 1)}
          disabled={disabled || pagination.page <= 1}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" />
          <span>Sebelumnya</span>
        </button>
        <button
          type="button"
          onClick={() => onPageChange(pagination.page + 1)}
          disabled={disabled || pagination.page >= pagination.totalPages}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1.5 font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
        >
          <span>Berikutnya</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-6 py-10 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#64748B] shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
        {icon}
      </div>
      <p className="mt-3 text-sm font-semibold text-[#0F172A]">{title}</p>
      <p className="mt-1 max-w-sm text-xs text-[#64748B] leading-relaxed">
        {description}
      </p>
    </div>
  );
}

export function FeedbackBanner({
  tone,
  message,
  onClose,
}: {
  tone: "success" | "error" | "info";
  message: string;
  onClose?: () => void;
}) {
  const toneStyle =
    tone === "success"
      ? "border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]"
      : tone === "error"
      ? "border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]"
      : "border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]";

  return (
    <div
      role="status"
      className={`flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${toneStyle}`}
    >
      <p className="leading-relaxed font-medium">{message}</p>
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          className="shrink-0 text-xs font-semibold underline underline-offset-2 opacity-80 hover:opacity-100 cursor-pointer"
        >
          Tutup
        </button>
      ) : null}
    </div>
  );
}

export function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 p-4 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.2)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between gap-3 border-b border-[#F1F5F9] pb-3.5">
          <h3 className="text-base font-semibold text-[#0F172A]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="rounded-lg p-1.5 text-[#64748B] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
