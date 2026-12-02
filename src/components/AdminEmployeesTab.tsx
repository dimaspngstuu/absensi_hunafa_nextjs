"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Pencil, Plus, Search, Trash2, Users } from "lucide-react";
import { EmployeeItem, SessionUser, UserRole } from "@/lib/types";
import {
  BTN_PRIMARY_CLASS,
  BTN_SECONDARY_CLASS,
  COMPACT_INPUT_CLASS,
  EmptyState,
  FeedbackBanner,
  INPUT_FIELD_CLASS,
  LABEL_CLASS,
  ModalShell,
  PaginationBar,
  PaginationMeta,
  SectionHeader,
  StatusBadge,
  SURFACE_CARD_CLASS,
} from "./ui";

export interface EmployeesCachePayload {
  items: EmployeeItem[];
  pagination: PaginationMeta;
  search: string;
  statusFilter: string;
}

interface AdminEmployeesTabProps {
  currentUser: SessionUser;
  cachedData: EmployeesCachePayload | null;
  onDataLoaded: (data: EmployeesCachePayload) => void;
}

interface EmployeeFormState {
  idKaryawan?: string;
  nip: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  username: string;
  email: string;
  status: "Aktif" | "Nonaktif";
  pin: string;
}

const EMPTY_FORM: EmployeeFormState = {
  nip: "",
  nama: "",
  role: "Pegawai",
  jabatan: "Staff",
  username: "",
  email: "",
  status: "Aktif",
  pin: "",
};

export function AdminEmployeesTab({
  currentUser,
  cachedData,
  onDataLoaded,
}: AdminEmployeesTabProps) {
  const [items, setItems] = useState<EmployeeItem[]>(cachedData?.items ?? []);
  const [pagination, setPagination] = useState<PaginationMeta>(
    cachedData?.pagination ?? { page: 1, limit: 10, total: 0, totalPages: 1 }
  );
  const [page, setPage] = useState(cachedData?.pagination.page ?? 1);
  const [searchInput, setSearchInput] = useState(cachedData?.search ?? "");
  const [appliedSearch, setAppliedSearch] = useState(cachedData?.search ?? "");
  const [statusFilter, setStatusFilter] = useState(
    cachedData?.statusFilter ?? ""
  );
  const [loading, setLoading] = useState(!cachedData);

  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<EmployeeFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    tone: "success" | "error" | "info";
    message: string;
  } | null>(null);

  const loadEmployees = useCallback(
    async (targetPage: number, searchTerm: string, status: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(targetPage),
          limit: "10",
        });
        if (searchTerm.trim()) params.set("search", searchTerm.trim());
        if (status) params.set("status", status);

        const res = await fetch(`/api/admin/employees?${params.toString()}`, {
          cache: "no-store",
        });
        const json = (await res.json()) as {
          success?: boolean;
          items?: EmployeeItem[];
          pagination?: PaginationMeta;
          message?: string;
        };

        if (res.ok && json.success && json.items && json.pagination) {
          setItems(json.items);
          setPagination(json.pagination);
          onDataLoaded({
            items: json.items,
            pagination: json.pagination,
            search: searchTerm,
            statusFilter: status,
          });
        } else {
          setFeedback({
            tone: "error",
            message: json.message || "Gagal memuat data pegawai.",
          });
        }
      } catch {
        setFeedback({
          tone: "error",
          message: "Gagal menghubungi server untuk data pegawai.",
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
      void loadEmployees(1, "", "");
    }, 0);
    return () => clearTimeout(timer);
  }, [cachedData, loadEmployees]);

  const openCreateModal = () => {
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (emp: EmployeeItem) => {
    setForm({
      idKaryawan: emp.idKaryawan,
      nip: emp.nip,
      nama: emp.nama,
      role: emp.role,
      jabatan: emp.jabatan,
      username: emp.username || "",
      email: emp.email || "",
      status: emp.status,
      pin: "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSaving(true);

    try {
      const isEdit = Boolean(form.idKaryawan);
      const res = await fetch("/api/admin/employees", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        setFeedback({
          tone: "error",
          message: json.message || "Gagal menyimpan data pegawai.",
        });
        return;
      }

      setModalOpen(false);
      setFeedback({
        tone: "success",
        message: json.message || "Data pegawai berhasil disimpan.",
      });
      await loadEmployees(page, appliedSearch, statusFilter);
    } catch {
      setFeedback({
        tone: "error",
        message: "Terjadi kesalahan saat menyimpan data pegawai.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (emp: EmployeeItem) => {
    if (
      !window.confirm(
        `Hapus permanen data ${emp.nama} (${emp.nip})? Jika sudah memiliki catatan presensi, disarankan ubah status menjadi Nonaktif.`
      )
    ) {
      return;
    }

    setFeedback(null);
    try {
      const res = await fetch(
        `/api/admin/employees?idKaryawan=${encodeURIComponent(emp.idKaryawan)}`,
        { method: "DELETE" }
      );
      const json = (await res.json()) as {
        success?: boolean;
        message?: string;
      };
      if (!res.ok || !json.success) {
        setFeedback({
          tone: "error",
          message: json.message || "Gagal menghapus pegawai.",
        });
        return;
      }

      setFeedback({
        tone: "success",
        message: json.message || "Pegawai dihapus.",
      });
      await loadEmployees(page, appliedSearch, statusFilter);
    } catch {
      setFeedback({
        tone: "error",
        message: "Gagal menghubungi server.",
      });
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
          title="Direktori Pegawai & Admin"
          subtitle="Kelola akun masuk, jabatan, status aktif, dan atur ulang PIN"
          loading={loading}
          onRefresh={() => loadEmployees(page, appliedSearch, statusFilter)}
          rightSlot={
            <button
              type="button"
              onClick={openCreateModal}
              className={`${BTN_PRIMARY_CLASS} px-3.5 py-2 text-xs`}
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Tambah Pegawai</span>
            </button>
          }
        />

        <div className="flex flex-wrap items-center justify-between gap-2">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setPage(1);
              setAppliedSearch(searchInput);
              loadEmployees(1, searchInput, statusFilter);
            }}
            className="flex flex-wrap items-center gap-2"
          >
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Cari NIP, nama, atau jabatan..."
                className={`${COMPACT_INPUT_CLASS} w-52 pl-8 sm:w-64`}
              />
            </div>
            <button type="submit" className={BTN_SECONDARY_CLASS}>
              Cari
            </button>
          </form>

          <select
            aria-label="Filter status pegawai"
            value={statusFilter}
            onChange={(e) => {
              const next = e.target.value;
              setStatusFilter(next);
              setPage(1);
              loadEmployees(1, appliedSearch, next);
            }}
            className={COMPACT_INPUT_CLASS}
          >
            <option value="">Semua Status</option>
            <option value="Aktif">Aktif</option>
            <option value="Nonaktif">Nonaktif</option>
          </select>
        </div>

        {loading && items.length === 0 ? (
          <div className="space-y-2 py-4">
            <div className="h-12 animate-pulse rounded-xl bg-[#F1F5F9]" />
            <div className="h-12 animate-pulse rounded-xl bg-[#F1F5F9]" />
          </div>
        ) : items.length === 0 ? (
          <EmptyState
            icon={<Users className="h-5 w-5" />}
            title="Pegawai Tidak Ditemukan"
            description="Belum ada data pegawai yang cocok dengan filter pencarian Anda."
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
              <table className="w-full border-collapse text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#475569] uppercase">
                    <th className="px-3.5 py-3">NIP / ID</th>
                    <th className="px-3.5 py-3">Nama & Jabatan</th>
                    <th className="px-3.5 py-3">Peran</th>
                    <th className="px-3.5 py-3">Status</th>
                    <th className="px-3.5 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9] bg-white">
                  {items.map((emp) => (
                    <tr
                      key={emp.idKaryawan}
                      className="transition-colors hover:bg-[#F8FAFC]"
                    >
                      <td className="px-3.5 py-3.5 align-top">
                        <div className="font-mono text-xs font-semibold text-[#0F172A] whitespace-nowrap">
                          {emp.nip}
                        </div>
                        <div className="font-mono text-[11px] text-[#64748B]">
                          {emp.idKaryawan}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-top">
                        <div className="font-semibold text-[#0F172A]">
                          {emp.nama}
                        </div>
                        <div className="text-xs text-[#64748B]">
                          {emp.jabatan}
                          {emp.username ? ` • @${emp.username}` : ""}
                        </div>
                      </td>
                      <td className="px-3.5 py-3.5 align-top">
                        <StatusBadge label={emp.role} />
                      </td>
                      <td className="px-3.5 py-3.5 align-top">
                        <StatusBadge label={emp.status} />
                      </td>
                      <td className="px-3.5 py-3.5 align-top text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditModal(emp)}
                            aria-label={`Ubah ${emp.nama}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] cursor-pointer"
                          >
                            <Pencil className="h-3 w-3 text-[#475569]" />
                            <span>Ubah</span>
                          </button>
                          {emp.idKaryawan !== currentUser.idKaryawan ? (
                            <button
                              type="button"
                              onClick={() => handleDelete(emp)}
                              aria-label={`Hapus ${emp.nama}`}
                              className="inline-flex items-center rounded-lg border border-[#FECACA] bg-white p-1.5 text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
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
                loadEmployees(nextPage, appliedSearch, statusFilter);
              }}
            />
          </>
        )}
      </div>

      {/* Modal Tambah / Ubah Pegawai */}
      {modalOpen ? (
        <ModalShell
          title={form.idKaryawan ? "Ubah Data Pegawai" : "Tambah Pegawai Baru"}
          onClose={() => setModalOpen(false)}
        >
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>NIP / Kode Login *</label>
                <input
                  type="text"
                  required
                  value={form.nip}
                  onChange={(e) => setForm({ ...form, nip: e.target.value })}
                  className={INPUT_FIELD_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Username (Opsional)</label>
                <input
                  type="text"
                  value={form.username}
                  onChange={(e) =>
                    setForm({ ...form, username: e.target.value })
                  }
                  className={INPUT_FIELD_CLASS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Nama Lengkap *</label>
              <input
                type="text"
                required
                value={form.nama}
                onChange={(e) => setForm({ ...form, nama: e.target.value })}
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>Jabatan</label>
                <input
                  type="text"
                  value={form.jabatan}
                  onChange={(e) =>
                    setForm({ ...form, jabatan: e.target.value })
                  }
                  className={INPUT_FIELD_CLASS}
                />
              </div>
              <div>
                <label className={LABEL_CLASS}>Peran Sistem</label>
                <select
                  value={form.role}
                  onChange={(e) =>
                    setForm({ ...form, role: e.target.value as UserRole })
                  }
                  className={INPUT_FIELD_CLASS}
                >
                  <option value="Pegawai">Pegawai</option>
                  <option value="Admin">Admin</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={LABEL_CLASS}>Status Akun</label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      status: e.target.value as "Aktif" | "Nonaktif",
                    })
                  }
                  className={INPUT_FIELD_CLASS}
                >
                  <option value="Aktif">Aktif</option>
                  <option value="Nonaktif">Nonaktif</option>
                </select>
              </div>
              <div>
                <label className={LABEL_CLASS}>
                  {form.idKaryawan
                    ? "PIN Baru (Kosong = tetap)"
                    : "PIN Awal (Default 123456)"}
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={form.pin}
                  onChange={(e) => setForm({ ...form, pin: e.target.value })}
                  placeholder={form.idKaryawan ? "Biarkan kosong" : "123456"}
                  className={INPUT_FIELD_CLASS}
                />
              </div>
            </div>

            <div>
              <label className={LABEL_CLASS}>Email (Opsional)</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className={INPUT_FIELD_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className={BTN_SECONDARY_CLASS}
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={saving}
                className={`${BTN_PRIMARY_CLASS} px-4 py-2 text-xs`}
              >
                {saving ? "Menyimpan..." : "Simpan Data"}
              </button>
            </div>
          </form>
        </ModalShell>
      ) : null}
    </div>
  );
}
