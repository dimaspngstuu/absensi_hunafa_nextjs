import { NextRequest, NextResponse } from "next/server";
import { formatHistoryDate, getJakartaDateString } from "@/lib/geo";
import {
  fetchAppConfig,
  handleApiError,
  parsePaginationParams,
  requireSession,
} from "@/lib/server-helpers";
import { getSupabaseServerClient } from "@/lib/supabase";
import {
  AdminMonitorLog,
  AttendanceHistoryItem,
  DashboardResponse,
  TodayRecord,
} from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSession();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const { page, limit, from, to, search } = parsePaginationParams(
      request.nextUrl.searchParams,
      8
    );

    const supabase = getSupabaseServerClient();
    const today = getJakartaDateString();
    const monthStart = `${today.slice(0, 7)}-01`;

    const [config, todayResult, attendedCountResult, leaveCountResult] =
      await Promise.all([
        fetchAppConfig(supabase),
        supabase
          .from("presensi")
          .select("*")
          .eq("id_karyawan", user.idKaryawan)
          .eq("tanggal", today)
          .maybeSingle(),
        supabase
          .from("presensi")
          .select("id", { count: "exact", head: true })
          .eq("id_karyawan", user.idKaryawan)
          .gte("tanggal", monthStart)
          .lte("tanggal", today),
        supabase
          .from("pengajuan_izin")
          .select("id", { count: "exact", head: true })
          .eq("id_karyawan", user.idKaryawan)
          .eq("status", "Disetujui")
          .gte("tgl_mulai", monthStart),
      ]);

    if (todayResult.error) {
      throw new Error(`Gagal memuat status hari ini: ${todayResult.error.message}`);
    }

    const todayRow = todayResult.data;
    const todayRecord: TodayRecord | null = todayRow
      ? {
          idPresensi: String(todayRow.id),
          checkInTime: String(todayRow.check_in_time || "-"),
          checkInStatus: String(todayRow.check_in_status || "-"),
          checkInFoto: String(todayRow.check_in_photo || ""),
          checkOutTime: String(todayRow.check_out_time || "-"),
          checkOutStatus: String(todayRow.check_out_status || "-"),
          checkOutFoto: String(todayRow.check_out_photo || ""),
          totalHours: String(todayRow.total_hours || "-"),
        }
      : null;

    let historyQuery = supabase
      .from("presensi")
      .select(
        "id, tanggal, check_in_time, check_out_time, total_hours, lokasi",
        { count: "exact" }
      )
      .eq("id_karyawan", user.idKaryawan)
      .order("tanggal", { ascending: false });

    if (search) {
      historyQuery = historyQuery.or(
        `id.ilike.%${search}%,lokasi.ilike.%${search}%,check_in_status.ilike.%${search}%`
      );
    }

    const historyResult = await historyQuery.range(from, to);
    if (historyResult.error) {
      throw new Error(`Gagal memuat riwayat: ${historyResult.error.message}`);
    }

    const history: AttendanceHistoryItem[] = (historyResult.data ?? []).map(
      (row) => {
        const rawDate = String(row.tanggal ?? "");
        const formatted = formatHistoryDate(rawDate);
        return {
          idPresensi: String(row.id),
          rawDate,
          dayNumber: formatted.dayNumber,
          dayName: formatted.dayName,
          formattedDate: formatted.formattedDate,
          checkInTime: String(row.check_in_time || "-"),
          checkOutTime: String(row.check_out_time || "-"),
          totalHours: String(row.total_hours || "-"),
          lokasi: String(row.lokasi || "-"),
        };
      }
    );

    let todayAllEmployeesLog: AdminMonitorLog[] = [];
    if (user.role === "Admin") {
      const [employeesRes, todayAllPresensiRes] = await Promise.all([
        supabase
          .from("karyawan")
          .select("id, nama")
          .eq("is_active", true)
          .order("nama", { ascending: true }),
        supabase
          .from("presensi")
          .select(
            "id, id_karyawan, nama_karyawan, check_in_time, check_in_status, check_out_time, check_out_status, total_hours"
          )
          .eq("tanggal", today),
      ]);

      const presensiByEmp = new Map<
        string,
        NonNullable<typeof todayAllPresensiRes.data>[number]
      >();
      for (const p of todayAllPresensiRes.data ?? []) {
        presensiByEmp.set(String(p.id_karyawan), p);
      }

      todayAllEmployeesLog = (employeesRes.data ?? []).map((emp) => {
        const log = presensiByEmp.get(String(emp.id));
        if (!log) {
          return {
            idPresensi: "-",
            idKaryawan: String(emp.id),
            nama: String(emp.nama),
            checkInTime: "-",
            checkInStatus: "Belum Absen",
            checkOutTime: "-",
            checkOutStatus: "-",
            totalHours: "-",
          };
        }
        return {
          idPresensi: String(log.id),
          idKaryawan: String(emp.id),
          nama: String(emp.nama),
          checkInTime: String(log.check_in_time || "-"),
          checkInStatus: String(log.check_in_status || "-"),
          checkOutTime: String(log.check_out_time || "-"),
          checkOutStatus: String(log.check_out_status || "-"),
          totalHours: String(log.total_hours || "-"),
        };
      });
    }

    const totalHistory = historyResult.count ?? history.length;
    const responseBody: DashboardResponse & {
      historyPagination: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
      serverDate: string;
    } = {
      success: true,
      config,
      todayRecord,
      history,
      stats: {
        totalAttended: attendedCountResult.count ?? 0,
        totalAbsence: leaveCountResult.count ?? 0,
      },
      todayAllEmployeesLog,
      historyPagination: {
        page,
        limit,
        total: totalHistory,
        totalPages: Math.max(1, Math.ceil(totalHistory / limit)),
      },
      serverDate: today,
    };

    return NextResponse.json(responseBody);
  } catch (error) {
    return handleApiError(error, "Gagal memuat data dashboard.");
  }
}
