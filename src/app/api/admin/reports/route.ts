import { NextRequest, NextResponse } from "next/server";
import { getJakartaDateString, normalizeDateRange } from "@/lib/geo";
import {
  handleApiError,
  parsePaginationParams,
  requireAdmin,
} from "@/lib/server-helpers";
import { getSupabaseServerClient } from "@/lib/supabase";
import { ReportRow } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const params = request.nextUrl.searchParams;
    const today = getJakartaDateString();
    const defaultStart = `${today.slice(0, 7)}-01`;

    const startDate = normalizeDateRange(params.get("startDate"), defaultStart);
    const endDate = normalizeDateRange(params.get("endDate"), today);
    const exportAll = params.get("export") === "all";
    const { page, limit, from, to, search } = parsePaginationParams(params, 15);

    const supabase = getSupabaseServerClient();
    let query = supabase
      .from("presensi")
      .select(
        "id, id_karyawan, nama_karyawan, tanggal, check_in_time, check_out_time, total_hours, lokasi, check_in_photo, check_out_photo",
        { count: "exact" }
      )
      .gte("tanggal", startDate)
      .lte("tanggal", endDate)
      .order("tanggal", { ascending: false })
      .order("nama_karyawan", { ascending: true });

    if (search) {
      query = query.or(
        `id.ilike.%${search}%,id_karyawan.ilike.%${search}%,nama_karyawan.ilike.%${search}%`
      );
    }

    const result = exportAll
      ? await query.range(0, 4999)
      : await query.range(from, to);

    if (result.error) {
      throw new Error(`Gagal memuat laporan: ${result.error.message}`);
    }

    const rows: ReportRow[] = (result.data ?? []).map((row) => ({
      idPresensi: String(row.id),
      idKaryawan: String(row.id_karyawan),
      nama: String(row.nama_karyawan),
      tanggal: String(row.tanggal),
      checkIn: String(row.check_in_time || "-"),
      checkOut: String(row.check_out_time || "-"),
      totalHours: String(row.total_hours || "-"),
      lokasi: String(row.lokasi || "-"),
      fotoMasukUrl: String(row.check_in_photo || ""),
      fotoPulangUrl: String(row.check_out_photo || ""),
    }));

    const total = result.count ?? rows.length;
    return NextResponse.json({
      success: true,
      rows,
      range: { startDate, endDate },
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil laporan presensi.");
  }
}
