import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { fetchAppConfig } from "@/lib/server-helpers";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { DEFAULT_APP_CONFIG } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET() {
  const configured = isSupabaseConfigured();
  const user = await getSessionUser();
  let officeName = DEFAULT_APP_CONFIG.NAMA_KANTOR;
  let officeAddress = DEFAULT_APP_CONFIG.ALAMAT_KANTOR;

  if (configured) {
    try {
      const supabase = getSupabaseServerClient();
      const config = await fetchAppConfig(supabase);
      officeName = config.NAMA_KANTOR;
      officeAddress = config.ALAMAT_KANTOR;
    } catch {
      // Tetap tampilkan identitas default jika tabel config belum siap.
    }
  }

  return NextResponse.json({
    success: true,
    supabaseConfigured: configured,
    user,
    officeName,
    officeAddress,
  });
}
