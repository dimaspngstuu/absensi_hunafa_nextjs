import { NextRequest, NextResponse } from "next/server";
import { normalizeRole } from "@/lib/auth";
import {
  generateNextSequentialId,
  handleApiError,
  parsePaginationParams,
  requireAdmin,
} from "@/lib/server-helpers";
import { getSupabaseServerClient } from "@/lib/supabase";
import { EmployeeItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const params = request.nextUrl.searchParams;
    const statusFilter = params.get("status") || "";
    const { page, limit, from, to, search } = parsePaginationParams(params, 10);

    const supabase = getSupabaseServerClient();
    let query = supabase
      .from("karyawan")
      .select(
        "id, nip, nama, role, jabatan, pin, is_active, foto_url, email, username",
        { count: "exact" }
      )
      .order("nama", { ascending: true });

    if (statusFilter === "Aktif") {
      query = query.eq("is_active", true);
    } else if (statusFilter === "Nonaktif") {
      query = query.eq("is_active", false);
    }

    if (search) {
      query = query.or(
        `id.ilike.%${search}%,nip.ilike.%${search}%,nama.ilike.%${search}%,jabatan.ilike.%${search}%,username.ilike.%${search}%`
      );
    }

    const { data, count, error } = await query.range(from, to);
    if (error) {
      throw new Error(`Gagal memuat data pegawai: ${error.message}`);
    }

    const items: EmployeeItem[] = (data ?? []).map((row) => ({
      idKaryawan: String(row.id),
      nip: String(row.nip),
      nama: String(row.nama),
      role: normalizeRole(row.role),
      jabatan: String(row.jabatan || "Staff"),
      hasPin: Boolean(String(row.pin || "").trim()),
      status: row.is_active === false ? "Nonaktif" : "Aktif",
      fotoUrl: String(row.foto_url || ""),
      email: String(row.email || ""),
      username: String(row.username || ""),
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
    return handleApiError(error, "Gagal mengambil daftar pegawai.");
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const body = (await request.json()) as {
      nip?: unknown;
      nama?: unknown;
      role?: unknown;
      jabatan?: unknown;
      pin?: unknown;
      email?: unknown;
      username?: unknown;
      status?: unknown;
    };

    const nip = String(body?.nip ?? "").trim();
    const nama = String(body?.nama ?? "").trim();
    const role = normalizeRole(body?.role);
    const jabatan = String(body?.jabatan ?? "").trim() || "Staff";
    const rawPin = String(body?.pin ?? "").trim();
    const pin = rawPin || "123456";
    const email = String(body?.email ?? "").trim();
    const username = String(body?.username ?? "").trim();
    const isActive = body?.status !== "Nonaktif";

    if (!nip || !nama) {
      return NextResponse.json(
        { success: false, message: "NIP dan Nama Lengkap wajib diisi." },
        { status: 400 }
      );
    }

    if (pin.length < 4 || pin.length > 12) {
      return NextResponse.json(
        { success: false, message: "PIN harus terdiri dari 4 hingga 12 karakter." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();

    const { data: dupNip } = await supabase
      .from("karyawan")
      .select("id")
      .eq("nip", nip)
      .maybeSingle();

    if (dupNip) {
      return NextResponse.json(
        { success: false, message: `NIP "${nip}" sudah terdaftar.` },
        { status: 409 }
      );
    }

    const prefix = role === "Admin" ? "ADM" : "PEG";
    let insertedId = "";
    for (let attempt = 0; attempt < 3; attempt++) {
      const nextId = await generateNextSequentialId(
        supabase,
        "karyawan",
        prefix,
        false
      );

      const { error } = await supabase.from("karyawan").insert({
        id: nextId,
        nip,
        nama,
        role,
        jabatan,
        pin,
        is_active: isActive,
        foto_url: "",
        email,
        username,
      });

      if (!error) {
        insertedId = nextId;
        break;
      }
      if (error.code !== "23505" || attempt === 2) {
        throw new Error(`Gagal menambah pegawai: ${error.message}`);
      }
    }

    return NextResponse.json({
      success: true,
      idKaryawan: insertedId,
      message: `Pegawai ${nama} berhasil ditambahkan (${insertedId}).`,
    });
  } catch (error) {
    return handleApiError(error, "Gagal menyimpan data pegawai baru.");
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const body = (await request.json()) as {
      idKaryawan?: unknown;
      nip?: unknown;
      nama?: unknown;
      role?: unknown;
      jabatan?: unknown;
      pin?: unknown;
      email?: unknown;
      username?: unknown;
      status?: unknown;
    };

    const idKaryawan = String(body?.idKaryawan ?? "").trim();
    const nip = String(body?.nip ?? "").trim();
    const nama = String(body?.nama ?? "").trim();
    const role = normalizeRole(body?.role);
    const jabatan = String(body?.jabatan ?? "").trim() || "Staff";
    const newPin = String(body?.pin ?? "").trim();
    const email = String(body?.email ?? "").trim();
    const username = String(body?.username ?? "").trim();
    const isActive = body?.status !== "Nonaktif";

    if (!idKaryawan || !nip || !nama) {
      return NextResponse.json(
        { success: false, message: "ID, NIP, dan Nama wajib diisi." },
        { status: 400 }
      );
    }

    // Pengaman: jangan izinkan admin mengunci atau menonaktifkan akun sendiri
    if (idKaryawan === user.idKaryawan && (!isActive || role !== "Admin")) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Anda tidak dapat menonaktifkan atau menurunkan peran akun Anda sendiri yang sedang aktif.",
        },
        { status: 400 }
      );
    }

    if (newPin && (newPin.length < 4 || newPin.length > 12)) {
      return NextResponse.json(
        { success: false, message: "PIN baru harus terdiri dari 4 hingga 12 karakter." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();

    const { data: dupNip } = await supabase
      .from("karyawan")
      .select("id")
      .eq("nip", nip)
      .neq("id", idKaryawan)
      .maybeSingle();

    if (dupNip) {
      return NextResponse.json(
        { success: false, message: `NIP "${nip}" sudah dipakai pegawai lain.` },
        { status: 409 }
      );
    }

    const updatePayload: Record<string, unknown> = {
      nip,
      nama,
      role,
      jabatan,
      is_active: isActive,
      email,
      username,
    };

    if (newPin) {
      updatePayload.pin = newPin;
    }

    const { error } = await supabase
      .from("karyawan")
      .update(updatePayload)
      .eq("id", idKaryawan);

    if (error) {
      throw new Error(`Gagal memperbarui data pegawai: ${error.message}`);
    }

    return NextResponse.json({
      success: true,
      message: `Data ${nama} berhasil diperbarui.`,
    });
  } catch (error) {
    return handleApiError(error, "Gagal memperbarui data pegawai.");
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const idKaryawan = String(
      request.nextUrl.searchParams.get("idKaryawan") || ""
    ).trim();

    if (!idKaryawan) {
      return NextResponse.json(
        { success: false, message: "ID pegawai wajib disertakan." },
        { status: 400 }
      );
    }

    if (idKaryawan === user.idKaryawan) {
      return NextResponse.json(
        { success: false, message: "Anda tidak dapat menghapus akun sendiri." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();

    // Cegah penghapusan permanen jika sudah memiliki riwayat presensi/izin (menghindari ON DELETE CASCADE menghapus arsip)
    const [presensiRef, izinRef] = await Promise.all([
      supabase
        .from("presensi")
        .select("id")
        .eq("id_karyawan", idKaryawan)
        .limit(1),
      supabase
        .from("pengajuan_izin")
        .select("id")
        .eq("id_karyawan", idKaryawan)
        .limit(1),
    ]);

    if (
      (presensiRef.data && presensiRef.data.length > 0) ||
      (izinRef.data && izinRef.data.length > 0)
    ) {
      return NextResponse.json(
        {
          success: false,
          message:
            "Pegawai ini sudah memiliki catatan presensi/izin. Ubah status menjadi Nonaktif agar arsip lama tetap utuh.",
        },
        { status: 409 }
      );
    }

    const { error } = await supabase
      .from("karyawan")
      .delete()
      .eq("id", idKaryawan);

    if (error) {
      throw new Error(`Gagal menghapus data pegawai: ${error.message}`);
    }

    return NextResponse.json({
      success: true,
      message: "Data pegawai berhasil dihapus.",
    });
  } catch (error) {
    return handleApiError(error, "Gagal menghapus data pegawai.");
  }
}
