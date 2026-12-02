"use client";

import React, { useCallback, useState } from "react";
import Image from "next/image";
import {
  Activity,
  Clock,
  FileSpreadsheet,
  FileText,
  LogOut,
  MoreHorizontal,
  Settings,
  Users,
  X,
} from "lucide-react";
import { AppConfig, SessionUser } from "@/lib/types";
import { AdminConfigTab } from "./AdminConfigTab";
import {
  AdminEmployeesTab,
  EmployeesCachePayload,
} from "./AdminEmployeesTab";
import { AdminMonitorTab } from "./AdminMonitorTab";
import { AdminReportsTab, ReportsCachePayload } from "./AdminReportsTab";
import { AttendanceTab, DashboardCachePayload } from "./AttendanceTab";
import { LeaveCachePayload, LeaveTab } from "./LeaveTab";
import { LoginView } from "./LoginView";
import { StatusBadge } from "./ui";

type TabId =
  | "presensi"
  | "izin"
  | "monitor"
  | "laporan"
  | "pegawai"
  | "pengaturan";

interface AppShellProps {
  initialUser: SessionUser | null;
  supabaseConfigured: boolean;
  initialOfficeName: string;
  initialOfficeAddress: string;
}

interface NavItem {
  id: TabId;
  label: string;
  icon: React.ReactNode;
  adminOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  {
    id: "presensi",
    label: "Presensi",
    icon: <Clock className="h-4 w-4" />,
  },
  {
    id: "izin",
    label: "Izin & Cuti",
    icon: <FileText className="h-4 w-4" />,
  },
  {
    id: "monitor",
    label: "Monitor",
    icon: <Activity className="h-4 w-4" />,
    adminOnly: true,
  },
  {
    id: "laporan",
    label: "Laporan",
    icon: <FileSpreadsheet className="h-4 w-4" />,
    adminOnly: true,
  },
  {
    id: "pegawai",
    label: "Pegawai",
    icon: <Users className="h-4 w-4" />,
    adminOnly: true,
  },
  {
    id: "pengaturan",
    label: "Pengaturan",
    icon: <Settings className="h-4 w-4" />,
    adminOnly: true,
  },
];

function getInitials(name: string): string {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "PG";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function AppShell({
  initialUser,
  supabaseConfigured,
  initialOfficeName,
  initialOfficeAddress,
}: AppShellProps) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [activeTab, setActiveTab] = useState<TabId>("presensi");
  const [moreOpen, setMoreOpen] = useState(false);

  // Cache memori di browser agar pindah menu instan tanpa loading ulang
  const [dashboardCache, setDashboardCache] =
    useState<DashboardCachePayload | null>(null);
  const [leaveCache, setLeaveCache] = useState<LeaveCachePayload | null>(null);
  const [employeesCache, setEmployeesCache] =
    useState<EmployeesCachePayload | null>(null);
  const [reportsCache, setReportsCache] = useState<ReportsCachePayload | null>(
    null
  );
  const [monitorRefreshing, setMonitorRefreshing] = useState(false);

  const handleLogout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } finally {
      setUser(null);
      setActiveTab("presensi");
      setMoreOpen(false);
      setDashboardCache(null);
      setLeaveCache(null);
      setEmployeesCache(null);
      setReportsCache(null);
    }
  };

  const refreshDashboardForMonitor = useCallback(async () => {
    setMonitorRefreshing(true);
    try {
      const res = await fetch("/api/dashboard?page=1&limit=8", {
        cache: "no-store",
      });
      const json = (await res.json()) as DashboardCachePayload;
      if (res.ok && json.success) {
        setDashboardCache(json);
      }
    } finally {
      setMonitorRefreshing(false);
    }
  }, []);

  const handleConfigSaved = useCallback((nextConfig: AppConfig) => {
    setDashboardCache((prev) =>
      prev ? { ...prev, config: nextConfig } : prev
    );
  }, []);

  if (!user) {
    return (
      <LoginView
        officeName={initialOfficeName}
        officeAddress={initialOfficeAddress}
        supabaseConfigured={supabaseConfigured}
        onSuccess={(loggedInUser) => {
          setUser(loggedInUser);
          setActiveTab("presensi");
        }}
      />
    );
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.adminOnly || user.role === "Admin"
  );

  // Untuk navigasi mobile satu tangan: 3 tab terpenting di bilah utama, sisanya di menu Lainnya
  const mobilePrimary =
    user.role === "Admin" ? visibleNav.slice(0, 3) : visibleNav;
  const mobileOverflow =
    user.role === "Admin" ? visibleNav.slice(3) : [];

  const officeTitle =
    dashboardCache?.config.NAMA_KANTOR || initialOfficeName;
  const userInitials = getInitials(user.nama);

  const handleSelectTab = (tabId: TabId) => {
    setActiveTab(tabId);
    setMoreOpen(false);
    if (tabId === "monitor" && !dashboardCache) {
      refreshDashboardForMonitor();
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 md:pb-12">
      {/* Header Desktop & Mobile Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white p-1 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <Image
                src="/favicon.png"
                alt="Logo Al Hunafa"
                width={26}
                height={26}
                className="h-6.5 w-6.5 object-contain"
                priority
              />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold tracking-tight text-[#0F172A]">
                {officeTitle}
              </p>
              <p className="text-[11px] font-medium text-[#64748B] truncate">
                Portal Presensi Pegawai
              </p>
            </div>
          </div>

          {/* Menu Desktop Bergaya Segmented Pill */}
          <nav
            aria-label="Navigasi Utama"
            className="hidden items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9]/85 p-1 md:flex"
          >
            {visibleNav.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectTab(item.id)}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-200 cursor-pointer ${
                    active
                      ? "bg-white text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                      : "text-[#475569] hover:text-[#0F172A]"
                  }`}
                >
                  <span className={active ? "text-[#059669]" : "text-[#64748B]"}>
                    {item.icon}
                  </span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Info User + Keluar */}
          <div className="flex items-center gap-2.5">
            <div className="hidden items-center gap-2.5 sm:flex">
              <div className="flex h-8 w-8 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-xs font-bold text-[#047857]">
                {userInitials}
              </div>
              <div className="hidden lg:block text-right">
                <p className="text-xs font-semibold text-[#0F172A] leading-tight">
                  {user.nama}
                </p>
                <p className="text-[11px] text-[#64748B] leading-tight">
                  {user.jabatan}
                </p>
              </div>
              <StatusBadge label={user.role} />
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Keluar dari Akun"
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-white px-2.5 py-1.5 text-xs font-medium text-[#475569] transition-colors hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#B91C1C] cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Konten Utama */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
        {activeTab === "presensi" ? (
          <AttendanceTab
            user={user}
            cachedData={dashboardCache}
            onDataLoaded={setDashboardCache}
          />
        ) : null}

        {activeTab === "izin" ? (
          <LeaveTab
            user={user}
            cachedData={leaveCache}
            onDataLoaded={setLeaveCache}
          />
        ) : null}

        {activeTab === "monitor" && user.role === "Admin" ? (
          <AdminMonitorTab
            logs={dashboardCache?.todayAllEmployeesLog ?? []}
            serverDate={dashboardCache?.serverDate}
            loading={monitorRefreshing}
            onRefresh={refreshDashboardForMonitor}
          />
        ) : null}

        {activeTab === "laporan" && user.role === "Admin" ? (
          <AdminReportsTab
            cachedData={reportsCache}
            onDataLoaded={setReportsCache}
          />
        ) : null}

        {activeTab === "pegawai" && user.role === "Admin" ? (
          <AdminEmployeesTab
            currentUser={user}
            cachedData={employeesCache}
            onDataLoaded={setEmployeesCache}
          />
        ) : null}

        {activeTab === "pengaturan" && user.role === "Admin" ? (
          <AdminConfigTab
            initialConfig={dashboardCache?.config ?? null}
            onConfigSaved={handleConfigSaved}
          />
        ) : null}
      </main>

      {/* Navigasi Bawah Khusus Layar HP (Mobile-First + Tombol Lainnya) */}
      <nav
        aria-label="Navigasi Ponsel"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E8F0] bg-white/95 backdrop-blur-md px-2 py-1.5 md:hidden"
      >
        <div className="mx-auto flex max-w-md items-center justify-around gap-1">
          {mobilePrimary.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectTab(item.id)}
                className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                  active
                    ? "bg-[#ECFDF5] text-[#047857]"
                    : "text-[#64748B] hover:text-[#0F172A]"
                }`}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}

          {mobileOverflow.length > 0 ? (
            <button
              type="button"
              onClick={() => setMoreOpen((prev) => !prev)}
              className={`flex flex-1 flex-col items-center gap-1 rounded-xl py-1.5 text-[11px] font-medium transition-colors cursor-pointer ${
                mobileOverflow.some((o) => o.id === activeTab) || moreOpen
                  ? "bg-[#ECFDF5] text-[#047857]"
                  : "text-[#64748B] hover:text-[#0F172A]"
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
              <span>Lainnya</span>
            </button>
          ) : null}
        </div>
      </nav>

      {/* Drawer Menu Lainnya di Ponsel */}
      {moreOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0F172A]/40 backdrop-blur-[2px] md:hidden"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="w-full rounded-t-3xl border-t border-[#E2E8F0] bg-white px-5 pt-3 pb-8 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[#CBD5E1]" />

            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#A7F3D0] bg-[#ECFDF5] text-xs font-bold text-[#047857]">
                  {userInitials}
                </div>
                <div>
                  <p className="text-sm font-semibold text-[#0F172A]">
                    {user.nama}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {user.jabatan} &bull; {user.role}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Tutup menu"
                className="rounded-xl p-1.5 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              {mobileOverflow.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectTab(item.id)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-[#ECFDF5] text-[#047857]"
                        : "text-[#0F172A] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <span
                      className={active ? "text-[#059669]" : "text-[#64748B]"}
                    >
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleLogout}
                className="mt-3 flex w-full items-center gap-3 rounded-xl border border-[#FECACA] bg-[#FEF2F2] px-3.5 py-2.5 text-sm font-medium text-[#B91C1C] cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span>Keluar dari Akun</span>
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
