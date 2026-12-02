import crypto from "crypto";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { getSessionUser, normalizeRole } from "./auth";
import { getJakartaDateString } from "./geo";
import { SupabaseConfigError } from "./supabase";
import { AppConfig, DEFAULT_APP_CONFIG, SessionUser } from "./types";

export interface PaginationParams {
  page: number;
  limit: number;
  from: number;
  to: number;
  search: string;
}

/**
 * Memastikan request berasal dari pengguna yang sudah login.
 */
export async function requireSession(): Promise<
  { user: SessionUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const user = await getSessionUser();
  if (!user) {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Sesi berakhir. Silakan login kembali." },
        { status: 401 }
      ),
    };
  }
  return { user };
}

/**
 * Memastikan request berasal dari pengguna dengan peran Admin.
 */
export async function requireAdmin(): Promise<
  { user: SessionUser; errorResponse?: never } | { user?: never; errorResponse: NextResponse }
> {
  const auth = await requireSession();
  if (auth.errorResponse) return auth;
  if (normalizeRole(auth.user.role) !== "Admin") {
    return {
      errorResponse: NextResponse.json(
        { success: false, message: "Akses ditolak. Fitur ini khusus Admin." },
        { status: 403 }
      ),
    };
  }
  return { user: auth.user };
}

/**
 * Membaca pengaturan kantor & jam kerja dari tabel config dengan fallback default.
 */
export async function fetchAppConfig(
  supabase: SupabaseClient
): Promise<AppConfig> {
  const { data, error } = await supabase.from("config").select("key, value");
  if (error || !data) {
    return { ...DEFAULT_APP_CONFIG };
  }

  const map = new Map<string, string>();
  for (const row of data) {
    if (row.key) {
      map.set(String(row.key), String(row.value ?? ""));
    }
  }

  const numOr = (key: string, fallback: number): number => {
    const parsed = Number(map.get(key));
    return Number.isFinite(parsed) ? parsed : fallback;
  };

  return {
    NAMA_KANTOR: map.get("NAMA_KANTOR")?.trim() || DEFAULT_APP_CONFIG.NAMA_KANTOR,
    ALAMAT_KANTOR:
      map.get("ALAMAT_KANTOR")?.trim() || DEFAULT_APP_CONFIG.ALAMAT_KANTOR,
    LATITUDE_KANTOR: numOr("LATITUDE_KANTOR", DEFAULT_APP_CONFIG.LATITUDE_KANTOR),
    LONGITUDE_KANTOR: numOr(
      "LONGITUDE_KANTOR",
      DEFAULT_APP_CONFIG.LONGITUDE_KANTOR
    ),
    RADIUS_MAKSIMAL_METER: Math.max(
      10,
      numOr("RADIUS_MAKSIMAL_METER", DEFAULT_APP_CONFIG.RADIUS_MAKSIMAL_METER)
    ),
    JAM_MASUK_STANDAR:
      map.get("JAM_MASUK_STANDAR")?.trim() ||
      DEFAULT_APP_CONFIG.JAM_MASUK_STANDAR,
    JAM_PULANG_STANDAR:
      map.get("JAM_PULANG_STANDAR")?.trim() ||
      DEFAULT_APP_CONFIG.JAM_PULANG_STANDAR,
  };
}

/**
 * Membuat ID berurutan berbasis nilai tertinggi (MAX + 1) agar tidak duplikat jika ada data terhapus.
 */
export async function generateNextSequentialId(
  supabase: SupabaseClient,
  table: "presensi" | "pengajuan_izin" | "karyawan",
  prefix: string,
  includeYearMonth: boolean
): Promise<string> {
  const periodPrefix = includeYearMonth
    ? `${prefix}-${getJakartaDateString().slice(0, 7).replace("-", "")}-`
    : `${prefix}-`;

  const { data, error } = await supabase
    .from(table)
    .select("id")
    .like("id", `${periodPrefix}%`);

  if (error) {
    throw new Error(`Gagal menyiapkan nomor urut (${table}): ${error.message}`);
  }

  let maxNum = 0;
  for (const row of data ?? []) {
    const idStr = String(row.id ?? "");
    if (!idStr.startsWith(periodPrefix)) continue;
    const suffix = idStr.slice(periodPrefix.length);
    const parsed = parseInt(suffix, 10);
    if (Number.isFinite(parsed) && parsed > maxNum) {
      maxNum = parsed;
    }
  }

  const nextNum = String(maxNum + 1).padStart(3, "0");
  return `${periodPrefix}${nextNum}`;
}

/**
 * Membandingkan PIN secara aman terhadap serangan timing.
 */
export function comparePinSafe(inputPin: string, storedPin: string): boolean {
  const digestA = crypto.createHash("sha256").update(inputPin.trim()).digest();
  const digestB = crypto.createHash("sha256").update(storedPin.trim()).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Memparsing parameter paginasi & pencarian untuk query sisi server.
 */
export function parsePaginationParams(
  searchParams: URLSearchParams,
  defaultLimit = 10
): PaginationParams {
  const rawPage = parseInt(searchParams.get("page") || "1", 10);
  const rawLimit = parseInt(
    searchParams.get("limit") || String(defaultLimit),
    10
  );

  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit =
    Number.isFinite(rawLimit) && rawLimit >= 1
      ? Math.min(rawLimit, 100)
      : defaultLimit;

  const from = (page - 1) * limit;
  const to = from + limit - 1;
  const search = sanitizeSearchTerm(searchParams.get("search") || "");

  return { page, limit, from, to, search };
}

/**
 * Membersihkan kata kunci pencarian agar aman dipakai di filter ilike Supabase.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw.replace(/[,()%*\\]/g, " ").trim().slice(0, 80);
}

/**
 * Mengembalikan respons error terstruktur tanpa membocorkan detail internal.
 */
export function handleApiError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof SupabaseConfigError) {
    return NextResponse.json(
      { success: false, code: "ENV_MISSING", message: error.message },
      { status: 503 }
    );
  }
  const message =
    error instanceof Error && error.message ? error.message : fallbackMessage;
  return NextResponse.json({ success: false, message }, { status: 400 });
}

/**
 * Mengubah waktu HH:mm[:ss] menjadi menit sejak tengah malam untuk perbandingan akurat.
 */
export function parseTimeToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.trim().split(":");
  const h = parseInt(hStr || "0", 10);
  const m = parseInt(mStr || "0", 10);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}
