import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const ATTENDANCE_BUCKET = "attendance-photos";
const MAX_UPLOAD_BYTES = 2_500_000; // 2.5 MB

const ALLOWED_MIME_EXTENSIONS: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

/**
 * Error khusus ketika variabel lingkungan Supabase belum dikonfigurasi.
 */
export class SupabaseConfigError extends Error {
  constructor(
    message = "Koneksi Supabase belum dikonfigurasi. Lengkapi SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local."
  ) {
    super(message);
    this.name = "SupabaseConfigError";
  }
}

export function isSupabaseConfigured(): boolean {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  return Boolean(url && key);
}

/**
 * Membuat klien Supabase khusus sisi server (mengutamakan Service Role Key).
 */
export function getSupabaseServerClient(): SupabaseClient {
  const url =
    process.env.SUPABASE_URL?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) {
    throw new SupabaseConfigError();
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Mengunggah berkas base64 data URL (foto selfie / bukti izin) ke bucket Supabase Storage.
 */
export async function uploadDataUrlToStorage(
  supabase: SupabaseClient,
  pathPrefix: string,
  dataUrl: string,
  allowPdf = false
): Promise<string> {
  const match = /^data:([a-zA-Z0-9/+.-]+);base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl.trim()
  );

  if (!match) {
    throw new Error("Format berkas unggahan tidak valid.");
  }

  const mimeType = match[1].toLowerCase();
  const ext = ALLOWED_MIME_EXTENSIONS[mimeType];
  if (!ext || (!allowPdf && mimeType === "application/pdf")) {
    throw new Error(
      allowPdf
        ? "Format berkas harus JPG, PNG, WebP, atau PDF."
        : "Format foto harus JPG, PNG, atau WebP."
    );
  }

  const buffer = Buffer.from(match[2], "base64");
  if (buffer.byteLength === 0 || buffer.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("Ukuran berkas melebihi batas maksimal 2,5 MB.");
  }

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const objectPath = `${pathPrefix}-${uniqueSuffix}.${ext}`;

  const { error } = await supabase.storage
    .from(ATTENDANCE_BUCKET)
    .upload(objectPath, buffer, {
      contentType: mimeType,
      upsert: false,
    });

  if (error) {
    throw new Error(`Gagal mengunggah berkas ke penyimpanan: ${error.message}`);
  }

  const { data } = supabase.storage
    .from(ATTENDANCE_BUCKET)
    .getPublicUrl(objectPath);

  return data.publicUrl;
}
