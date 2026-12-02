import { NextRequest, NextResponse } from "next/server";
import { getJakartaDateString, normalizeDateRange } from "@/lib/geo";
import {
  generateNextSequentialId,
  handleApiError,
  parsePaginationParams,
  requireAdmin,
  requireSession,
} from "@/lib/server-helpers";
import {
  getSupabaseServerClient,
  uploadDataUrlToStorage,
} from "@/lib/supabase";
import { LeaveRequestItem } from "@/lib/types";

export const dynamic = "force-dynamic";

const ALLOWED_LEAVE_TYPES = new Set(["Sakit", "Izin", "Cuti", "Lembur"]);
const ALLOWED_STATUS_FILTERS = new Set(["Menunggu", "Disetujui", "Ditolak"]);

export async function GET(request: NextRequest) {
  try {
    const auth = await requireSession();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const params = request.nextUrl.searchParams;
    const scope = params.get("scope") === "all" && user.role === "Admin" ? "all" : "mine";
    const statusFilter = params.get("status") || "";
    const { page, limit, from, to, search } = parsePaginationParams(params, 10);

    const supabase = getSupabaseServerClient();
    let query = supabase
      .from("pengajuan_izin")
      .select(
        "id, id_karyawan, nama_karyawan, jenis, tgl_mulai, tgl_selesai, alasan, bukti_url, status, created_at",
        { count: "exact" }
      )
      .order("created_at", { ascending: false });

    if (scope === "mine") {
      query = query.eq("id_karyawan", user.idKaryawan);
    }

    if (ALLOWED_STATUS_FILTERS.has(statusFilter)) {
      query = query.eq("status", statusFilter);
    }

    if (search) {
      query = query.or(
        `id.ilike.%${search}%,nama_karyawan.ilike.%${search}%,jenis.ilike.%${search}%,alasan.ilike.%${search}%`
      );
    }

    const { data, count, error } = await query.range(from, to);
    if (error) {
      throw new Error(`Gagal memuat daftar pengajuan: ${error.message}`);
    }

    const items: LeaveRequestItem[] = (data ?? []).map((row) => ({
      idPengajuan: String(row.id),
      idKaryawan: String(row.id_karyawan),
      nama: String(row.nama_karyawan),
      jenis: String(row.jenis),
      tglMulai: String(row.tgl_mulai),
      tglSelesai: String(row.tgl_selesai),
      alasan: String(row.alasan),
      bukti: String(row.bukti_url || "-"),
      status: String(row.status || "Menunggu"),
      createdAt: row.created_at ? String(row.created_at) : undefined,
    }));

    const total = count ?? items.length;
    return NextResponse.json({
      success: true,
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error) {
    return handleApiError(error, "Gagal mengambil data pengajuan izin.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const body = (await request.json()) as {
      jenis?: unknown;
      tglMulai?: unknown;
      tglSelesai?: unknown;
      alasan?: unknown;
      buktiDataUrl?: unknown;
    };

    const jenis = String(body?.jenis ?? "").trim();
    const today = getJakartaDateString();
    const tglMulai = normalizeDateRange(String(body?.tglMulai ?? ""), "");
    const tglSelesai = normalizeDateRange(String(body?.tglSelesai ?? ""), "");
    const alasan = String(body?.alasan ?? "").trim();
    const buktiDataUrl = String(body?.buktiDataUrl ?? "").trim();

    if (!ALLOWED_LEAVE_TYPES.has(jenis)) {
      return NextResponse.json(
        { success: false, message: "Jenis pengajuan tidak valid." },
        { status: 400 }
      );
    }

    if (!tglMulai || !tglSelesai) {
      return NextResponse.json(
        { success: false, message: "Tanggal mulai dan selesai wajib diisi." },
        { status: 400 }
      );
    }

    if (tglMulai > tglSelesai) {
      return NextResponse.json(
        {
          success: false,
          message: "Tanggal selesai tidak boleh lebih awal dari tanggal mulai.",
        },
        { status: 400 }
      );
    }

    if (alasan.length < 5 || alasan.length > 500) {
      return NextResponse.json(
        {
          success: false,
          message: "Alasan pengajuan wajib diisi (minimal 5 karakter, maksimal 500 karakter).",
        },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    let buktiUrl = "-";
    if (buktiDataUrl) {
      buktiUrl = await uploadDataUrlToStorage(
        supabase,
        `izin/${today}/${user.idKaryawan}`,
        buktiDataUrl,
        true
      );
    }

    let insertedId = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const nextId = await generateNextSequentialId(
        supabase,
        "pengajuan_izin",
        "IZN",
        true
      );

      const { error } = await supabase.from("pengajuan_izin").insert({
        id: nextId,
        id_karyawan: user.idKaryawan,
        nama_karyawan: user.nama,
        jenis,
        tgl_mulai: tglMulai,
        tgl_selesai: tglSelesai,
        alasan,
        bukti_url: buktiUrl,
        status: "Menunggu",
      });

      if (!error) {
        insertedId = nextId;
        break;
      }
      if (error.code !== "23505" || attempt === 2) {
        throw new Error(`Gagal menyimpan pengajuan: ${error.message}`);
      }
    }

    return NextResponse.json({
      success: true,
      idPengajuan: insertedId,
      message: "Pengajuan berhasil dikirim dan menunggu persetujuan Admin.",
    });
  } catch (error) {
    return handleApiError(error, "Gagal mengirim pengajuan.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const body = (await request.json()) as {
      idPengajuan?: unknown;
      status?: unknown;
    };

    const idPengajuan = String(body?.idPengajuan ?? "").trim();
    const status = String(body?.status ?? "").trim();

    if (!idPengajuan || (status !== "Disetujui" && status !== "Ditolak")) {
      return NextResponse.json(
        { success: false, message: "ID pengajuan dan status validasi tidak valid." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    const { data, error } = await supabase
      .from("pengajuan_izin")
      .update({ status })
      .eq("id", idPengajuan)
      .select("id")
      .maybeSingle();

    if (error) {
      throw new Error(`Gagal memperbarui status pengajuan: ${error.message}`);
    }

    if (!data) {
      return NextResponse.json(
        { success: false, message: "Data pengajuan tidak ditemukan." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Pengajuan ${idPengajuan} berhasil diubah menjadi ${status}.`,
    });
  } catch (error) {
    return handleApiError(error, "Gagal memproses persetujuan izin.");
  }
}
