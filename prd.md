# Dokumen Produk & Ringkasan Sistem: Al Hunafa Attendance (`absensi_pegawai_nextjs`)

---

## Bagian 1 — Rencana Produk

### 1.1 Ringkasan Produk
- **Nama Aplikasi:** Al Hunafa Attendance (`absensi_pegawai_nextjs`)
- **Tujuan:** Sistem presensi pegawai berbasis web dengan verifikasi lokasi GPS (geofencing radius kantor), foto swafoto, pengajuan izin/sakit/cuti/lembur, pemantauan kehadiran harian oleh admin, dan ekspor laporan ke Excel (`.xlsx`).
- **Arah Desain:** *Crisp Daylight Emerald* — modern, segar, bersih tanpa tampilan AI klise (kanvas `#F8FAFC`, kartu putih `#FFFFFF` dengan bayangan halus & hairline border `#E2E8F0`, teks slate `#0F172A`, dan aksen Fresh Emerald `#059669` selaras `public/favicon.png`, tanpa emoji & tanpa gradasi mencolok).

### 1.2 Peran Pengguna
1. **Pegawai:** Login dengan NIP/Username + PIN, check-in/check-out dengan peta radius GPS & kamera swafoto, melihat riwayat presensi pribadi (cari & paginasi), serta mengajukan izin/sakit/cuti/lembur dengan lampiran opsional.
2. **Admin:** Seluruh kemampuan pegawai ditambah pantauan kehadiran seluruh pegawai hari ini (`Monitor`), persetujuan/penolakan izin, pengelolaan data pegawai (tambah/ubah/nonaktifkan), pengaturan koordinat/radius/jam kerja kantor via peta interaktif, dan laporan rentang tanggal + ekspor Excel (`.xlsx`).

### 1.3 Pilihan Stack
- **Frontend & Server:** Next.js `16.4.6` (App Router) + React `19.3.0` + TypeScript `^5` + Tailwind CSS `4.3.3` (`@tailwindcss/turbopack`)
- **Peta, Ikon & Ekspor:** `leaflet` (`^1.9.4`), `lucide-react` (`^1.85.0`), `xlsx` (`^0.18.5`)
- **Database & Storage:** Supabase Cloud PostgreSQL + Storage Bucket `attendance-photos` (`@supabase/supabase-js` `^2.120.0`)
- **Target Deploy:** Vercel + variabel lingkungan `.env.local` / Vercel Environment Variables

---

## Bagian 2 — Ringkasan Sistem Berjalan (Kondisi Aktual Terkini)

> Dokumen acuan tunggal kondisi sistem saat ini. Seluruh fitur inti telah terbangun, lolos `npm run lint` dan `npm run build`.

### 2.1 Arsitektur & Berkas Aktif

| Berkas / Modul | Fungsi |
| :--- | :--- |
| `next.config.ts` | Izin header `camera=*, geolocation=*`, `images.unoptimized: true`, dan loader `@tailwindcss/turbopack` untuk `*.css` |
| `src/app/layout.tsx` & `globals.css` | Metadata Al Hunafa Attendance, ikon `/favicon.svg` & `/favicon.png`, palet *Crisp Daylight Emerald*, pola titik arsitektural `.bg-dot-grid`, angka `tabular-nums`, dan aturan kompatibilitas Leaflet |
| `src/app/page.tsx` | Server Component pintu masuk: mengecek sesi cookie & status konfigurasi Supabase lalu merender `AppShell` |
| `src/lib/types.ts` | Kontrak tipe data `SessionUser`, `AppConfig`, `TodayRecord`, `AttendanceHistoryItem`, `AdminMonitorLog`, `DashboardResponse`, `LeaveRequestItem`, `ReportRow`, `EmployeeItem` |
| `src/lib/auth.ts` | Manajemen cookie sesi HMAC-SHA256 `alhunafa_session` (12 jam, `httpOnly`, `sameSite: lax`) |
| `src/lib/geo.ts` | Rumus jarak GPS Haversine, waktu & label jam WIB strict (`Asia/Jakarta`), format tanggal Indonesia, dan kalkulasi durasi kerja |
| `src/lib/supabase.ts` | Klien Supabase server-side (`SUPABASE_SERVICE_ROLE_KEY` prioritas) dan unggah base64 data URL ke bucket `attendance-photos` (maks 2,5 MB) |
| `src/lib/server-helpers.ts` | Guard sesi/admin, pembaca `config`, generator ID urut `MAX + 1` (`PRS-YYYYMM-XXX`, `IZN-YYYYMM-XXX`, `PEG-XXX`, `ADM-XXX`), perbandingan PIN `timingSafeEqual`, serta parser paginasi & sanitasi pencarian |
| `src/app/api/auth/*` | Endpoint `/api/auth/me`, `/api/auth/login`, `/api/auth/logout` |
| `src/app/api/dashboard/route.ts` | Endpoint status hari ini, statistik bulan berjalan, riwayat pribadi terpaginasi, dan monitor harian Admin |
| `src/app/api/presensi/route.ts` | Endpoint `checkin` & `checkout` dengan validasi jarak geofencing server, unggah swafoto, dan penentuan status tepat waktu/terlambat |
| `src/app/api/izin/route.ts` | Endpoint daftar pengajuan terpaginasi, kirim pengajuan + lampiran, serta persetujuan Admin |
| `src/app/api/admin/employees/route.ts` | Endpoint CRUD pegawai (tanpa mengirim PIN mentah; mencegah admin menonaktifkan/menghapus diri sendiri serta mencegah hapus permanen bila sudah ada riwayat presensi/izin) |
| `src/app/api/admin/config/route.ts` | Endpoint baca & simpan pengaturan kantor, koordinat, radius, dan jam standar |
| `src/app/api/admin/reports/route.ts` | Endpoint rekap presensi berdasarkan rentang tanggal & pencarian (mode paginasi maupun `export=all`) |
| `src/components/*` | `AppShell` (navigasi responsif + menu *Lainnya* di HP + cache memori antar-tab), `LoginView`, `AttendanceTab`, `LeaveTab`, `AdminMonitorTab`, `AdminReportsTab`, `AdminEmployeesTab`, `AdminConfigTab`, `OfficeMap`, `SelfieCamera`, dan `ui.tsx` |

### 2.2 Aturan Bisnis & Pengamanan yang Berlaku
1. **Validasi Geofencing & Waktu di Server:** Jarak dihitung ulang di `/api/presensi` memakai `calculateHaversineMeters`; penolakan otomatis terjadi jika jarak melebihi `RADIUS_MAKSIMAL_METER`. Seluruh stempel tanggal & jam mengikuti zona waktu `Asia/Jakarta` (WIB).
2. **Penomoran Urut Anti-Duplikat:** Kode `PRS-YYYYMM-XXX`, `IZN-YYYYMM-XXX`, `PEG-XXX`, dan `ADM-XXX` dihitung dari nilai maksimum (`MAX + 1`) di database dengan pengulangan otomatis jika terjadi bentrokan simultan (`23505`), ditambah constraint `UNIQUE (id_karyawan, tanggal)` pada `public.presensi`.
3. **Perlindungan Arsip Pegawai:** Pegawai yang sudah memiliki riwayat di `presensi` atau `pengajuan_izin` tidak dapat dihapus permanen (`409 Conflict`) dan diarahkan menggunakan status `Nonaktif` agar data historis tidak terhapus oleh `ON DELETE CASCADE`.
4. **Koneksi Server-Only:** Seluruh query database lewat API Route menggunakan `SUPABASE_SERVICE_ROLE_KEY` sehingga data pegawai & PIN tidak terekspos ke sisi browser. Kredensial tetap disimpan di `.env.local` (tidak di-commit).

### 2.3 Riwayat Pembaruan Terbaru
- **2026-12-02:** Penyegaran menyeluruh antarmuka ke tema *Crisp Daylight Emerald* (`#F8FAFC` / `#FFFFFF` / Fresh Emerald `#059669`), halaman login split-screen 2 kolom responsif (`LoginView`) dengan jam WIB anti-hydration mismatch, navigasi segmented pill + user initials chip (`AppShell`), progres presensi harian bernomor langkah (`AttendanceTab`), serta komponen bersama (`ModalShell`, `StatusBadge` bertitik indikator) di seluruh tab Admin & Pegawai. Kondisi sebelum pembaruan dicadangkan di `.backup_kyzoo/pre_fresh_theme/`.
- **2026-12-01:** Pembangunan lengkap arsitektur Next.js 16 + Supabase, perbaikan loader `@tailwindcss/turbopack` di `next.config.ts`, serta seluruh endpoint API dan modul Pegawai/Admin (berkas awal dicadangkan di `.backup_kyzoo/`).
