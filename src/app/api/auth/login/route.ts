import { NextRequest, NextResponse } from "next/server";
import { normalizeRole, setSessionCookie } from "@/lib/auth";
import { comparePinSafe, handleApiError } from "@/lib/server-helpers";
import { getSupabaseServerClient } from "@/lib/supabase";
import { SessionUser } from "@/lib/types";

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      identifier?: unknown;
      pin?: unknown;
    };

    const identifier = String(body?.identifier ?? "").trim();
    const pin = String(body?.pin ?? "").trim();

    if (!identifier || !pin) {
      return NextResponse.json(
        { success: false, message: "NIP/Username dan PIN wajib diisi." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();

    // Cari berdasarkan NIP dulu, lalu fallback username (case-insensitive)
    let { data: employee, error } = await supabase
      .from("karyawan")
      .select(
        "id, nip, nama, role, jabatan, pin, is_active, foto_url, email, username"
      )
      .eq("nip", identifier)
      .maybeSingle();

    if (!error && !employee) {
      const byUsername = await supabase
        .from("karyawan")
        .select(
          "id, nip, nama, role, jabatan, pin, is_active, foto_url, email, username"
        )
        .ilike("username", identifier)
        .maybeSingle();
      employee = byUsername.data;
      error = byUsername.error;
    }

    if (error) {
      throw new Error(`Gagal memeriksa akun: ${error.message}`);
    }

    if (!employee) {
      return NextResponse.json(
        { success: false, message: "NIP atau username tidak ditemukan." },
        { status: 401 }
      );
    }

    if (employee.is_active === false) {
      return NextResponse.json(
        {
          success: false,
          message: "Akun Anda sedang dinonaktifkan. Hubungi Admin.",
        },
        { status: 403 }
      );
    }

    if (!comparePinSafe(pin, String(employee.pin ?? ""))) {
      return NextResponse.json(
        { success: false, message: "PIN tidak sesuai." },
        { status: 401 }
      );
    }

    const sessionUser: SessionUser = {
      idKaryawan: String(employee.id),
      nip: String(employee.nip),
      nama: String(employee.nama),
      role: normalizeRole(employee.role),
      jabatan: String(employee.jabatan || "Staff"),
      photoUrl: String(employee.foto_url || ""),
      email: String(employee.email || ""),
      username: String(employee.username || ""),
    };

    await setSessionCookie(sessionUser);

    return NextResponse.json({
      success: true,
      user: sessionUser,
    });
  } catch (error) {
    return handleApiError(error, "Terjadi kendala saat memproses login.");
  }
}
