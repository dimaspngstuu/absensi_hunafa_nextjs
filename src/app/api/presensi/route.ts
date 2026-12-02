import { NextRequest, NextResponse } from "next/server";
import {
  calculateDurationHHMM,
  calculateHaversineMeters,
  getJakartaDateString,
  getJakartaTimeString,
} from "@/lib/geo";
import {
  fetchAppConfig,
  generateNextSequentialId,
  handleApiError,
  parseTimeToMinutes,
  requireSession,
} from "@/lib/server-helpers";
import {
  getSupabaseServerClient,
  uploadDataUrlToStorage,
} from "@/lib/supabase";

export async function POST(request: NextRequest) {
  try {
    const auth = await requireSession();
    if (auth.errorResponse) return auth.errorResponse;
    const { user } = auth;

    const body = (await request.json()) as {
      action?: unknown;
      latitude?: unknown;
      longitude?: unknown;
      photoDataUrl?: unknown;
    };

    const action = body?.action === "checkout" ? "checkout" : "checkin";
    const latitude = Number(body?.latitude);
    const longitude = Number(body?.longitude);
    const photoDataUrl = String(body?.photoDataUrl ?? "").trim();

    if (
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return NextResponse.json(
        { success: false, message: "Koordinat GPS tidak valid. Aktifkan lokasi." },
        { status: 400 }
      );
    }

    if (!photoDataUrl) {
      return NextResponse.json(
        { success: false, message: "Foto selfie wajib diambil sebelum mengirim presensi." },
        { status: 400 }
      );
    }

    const supabase = getSupabaseServerClient();
    const config = await fetchAppConfig(supabase);

    const distanceMeters = Math.round(
      calculateHaversineMeters(
        latitude,
        longitude,
        config.LATITUDE_KANTOR,
        config.LONGITUDE_KANTOR
      )
    );

    if (distanceMeters > config.RADIUS_MAKSIMAL_METER) {
      return NextResponse.json(
        {
          success: false,
          message: `Posisi Anda ${distanceMeters} meter dari titik kantor (batas maksimal ${config.RADIUS_MAKSIMAL_METER} meter).`,
        },
        { status: 400 }
      );
    }

    const today = getJakartaDateString();
    const nowTime = getJakartaTimeString();
    const coordLabel = `${latitude.toFixed(6)}, ${longitude.toFixed(6)} (${distanceMeters} m)`;

    const { data: existingToday, error: existingErr } = await supabase
      .from("presensi")
      .select("id, check_in_time, check_out_time")
      .eq("id_karyawan", user.idKaryawan)
      .eq("tanggal", today)
      .maybeSingle();

    if (existingErr) {
      throw new Error(`Gagal memeriksa status presensi: ${existingErr.message}`);
    }

    if (action === "checkin") {
      if (existingToday) {
        return NextResponse.json(
          { success: false, message: "Anda sudah melakukan Check-In hari ini." },
          { status: 409 }
        );
      }

      const photoUrl = await uploadDataUrlToStorage(
        supabase,
        `selfie/${today}/${user.idKaryawan}-in`,
        photoDataUrl,
        false
      );

      const nowMinutes = parseTimeToMinutes(nowTime);
      const standardInMinutes = parseTimeToMinutes(config.JAM_MASUK_STANDAR);
      const checkInStatus =
        nowMinutes <= standardInMinutes ? "Tepat Waktu" : "Terlambat";

      // Retry hingga 3 kali bila terjadi bentrokan nomor urut simultan
      let insertedId = "";
      for (let attempt = 0; attempt < 3; attempt++) {
        const nextId = await generateNextSequentialId(
          supabase,
          "presensi",
          "PRS",
          true
        );

        const { error: insertErr } = await supabase.from("presensi").insert({
          id: nextId,
          id_karyawan: user.idKaryawan,
          nama_karyawan: user.nama,
          tanggal: today,
          check_in_time: nowTime,
          check_in_status: checkInStatus,
          check_in_distance: distanceMeters,
          check_in_photo: photoUrl,
          total_hours: "-",
          lokasi: coordLabel,
        });

        if (!insertErr) {
          insertedId = nextId;
          break;
        }
        if (insertErr.code !== "23505" || attempt === 2) {
          throw new Error(`Gagal mencatat Check-In: ${insertErr.message}`);
        }
      }

      return NextResponse.json({
        success: true,
        message: `Check-In berhasil (${checkInStatus}, jarak ${distanceMeters} m).`,
        idPresensi: insertedId,
      });
    }

    // Check-Out flow
    if (!existingToday || !existingToday.check_in_time) {
      return NextResponse.json(
        { success: false, message: "Anda belum melakukan Check-In hari ini." },
        { status: 400 }
      );
    }

    if (existingToday.check_out_time) {
      return NextResponse.json(
        { success: false, message: "Anda sudah melakukan Check-Out hari ini." },
        { status: 409 }
      );
    }

    const photoUrl = await uploadDataUrlToStorage(
      supabase,
      `selfie/${today}/${user.idKaryawan}-out`,
      photoDataUrl,
      false
    );

    const nowMinutes = parseTimeToMinutes(nowTime);
    const standardOutMinutes = parseTimeToMinutes(config.JAM_PULANG_STANDAR);
    const checkOutStatus =
      nowMinutes >= standardOutMinutes ? "Pulang Tepat Waktu" : "Pulang Lebih Awal";

    const totalHours = calculateDurationHHMM(
      String(existingToday.check_in_time),
      nowTime
    );

    const { error: updateErr } = await supabase
      .from("presensi")
      .update({
        check_out_time: nowTime,
        check_out_status: checkOutStatus,
        check_out_distance: distanceMeters,
        check_out_photo: photoUrl,
        total_hours: totalHours,
      })
      .eq("id", existingToday.id)
      .eq("id_karyawan", user.idKaryawan);

    if (updateErr) {
      throw new Error(`Gagal mencatat Check-Out: ${updateErr.message}`);
    }

    return NextResponse.json({
      success: true,
      message: `Check-Out berhasil (${checkOutStatus}, total kerja ${totalHours}).`,
    });
  } catch (error) {
    return handleApiError(error, "Gagal menyimpan data presensi.");
  }
}
