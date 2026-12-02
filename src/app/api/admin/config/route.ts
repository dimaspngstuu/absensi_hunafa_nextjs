import { NextRequest, NextResponse } from "next/server";
import {
  fetchAppConfig,
  handleApiError,
  requireAdmin,
} from "@/lib/server-helpers";
import { getSupabaseServerClient } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export async function GET() {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const supabase = getSupabaseServerClient();
    const config = await fetchAppConfig(supabase);

    return NextResponse.json({ success: true, config });
  } catch (error) {
    return handleApiError(error, "Gagal memuat pengaturan kantor.");
  }
}

export async function PUT(request: NextRequest) {
  try {
    const auth = await requireAdmin();
    if (auth.errorResponse) return auth.errorResponse;

    const body = (await request.json()) as Record<string, unknown>;
    const namaKantor = String(body?.NAMA_KANTOR ?? "").trim();
    const alamatKantor = String(body?.ALAMAT_KANTOR ?? "").trim();
    const lat = Number(body?.LATITUDE_KANTOR);
    const lng = Number(body?.LONGITUDE_KANTOR);
    const radius = Number(body?.RADIUS_MAKSIMAL_METER);
    const jamMasuk = String(body?.JAM_MASUK_STANDAR ?? "").trim();
    const jamPulang = String(body?.JAM_PULANG_STANDAR ?? "").trim();

    if (!namaKantor || !alamatKantor) {
      return NextResponse.json(
        { success: false, message: "Nama dan alamat kantor wajib diisi." },
        { status: 400 }
      );
    }

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      return NextResponse.json(
        { success: false, message: "Koordinat latitude/longitude tidak valid." },
        { status: 400 }
      );
    }

    if (!Number.isFinite(radius) || radius < 10 || radius > 50000) {
      return NextResponse.json(
        {
          success: false,
          message: "Radius maksimal harus antara 10 hingga 50.000 meter.",
        },
        { status: 400 }
      );
    }

    if (!TIME_PATTERN.test(jamMasuk) || !TIME_PATTERN.test(jamPulang)) {
      return NextResponse.json(
        { success: false, message: "Format jam standar harus HH:MM (contoh 08:00)." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    const rows = [
      {
        key: "NAMA_KANTOR",
        value: namaKantor,
        description: "Nama Resmi Lembaga / Kantor",
      },
      {
        key: "ALAMAT_KANTOR",
        value: alamatKantor,
        description: "Alamat Titik Presensi",
      },
      {
        key: "LATITUDE_KANTOR",
        value: lat.toFixed(6),
        description: "Koordinat Latitude Kantor",
      },
      {
        key: "LONGITUDE_KANTOR",
        value: lng.toFixed(6),
        description: "Koordinat Longitude Kantor",
      },
      {
        key: "RADIUS_MAKSIMAL_METER",
        value: String(Math.round(radius)),
        description: "Radius Maksimal Presensi Diterima (Meter)",
      },
      {
        key: "JAM_MASUK_STANDAR",
        value: jamMasuk,
        description: "Batas Jam Masuk Tepat Waktu",
      },
      {
        key: "JAM_PULANG_STANDAR",
        value: jamPulang,
        description: "Batas Jam Pulang Standar",
      },
    ];

    const { error } = await supabase
      .from("config")
      .upsert(rows, { onConflict: "key" });

    if (error) {
      throw new Error(`Gagal menyimpan pengaturan: ${error.message}`);
    }

    const config = await fetchAppConfig(supabase);
    return NextResponse.json({
      success: true,
      config,
      message: "Pengaturan kantor dan geofencing berhasil diperbarui.",
    });
  } catch (error) {
    return handleApiError(error, "Gagal memperbarui pengaturan kantor.");
  }
}
