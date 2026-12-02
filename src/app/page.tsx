import { getSessionUser } from "@/lib/auth";
import { fetchAppConfig } from "@/lib/server-helpers";
import { getSupabaseServerClient, isSupabaseConfigured } from "@/lib/supabase";
import { DEFAULT_APP_CONFIG } from "@/lib/types";
import { AppShell } from "@/components/AppShell";

export const dynamic = "force-dynamic";

export default async function HomePage() {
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
      // Gunakan identitas bawaan jika koneksi atau tabel config belum tersedia
    }
  }

  return (
    <AppShell
      initialUser={user}
      supabaseConfigured={configured}
      initialOfficeName={officeName}
      initialOfficeAddress={officeAddress}
    />
  );
}
