export type UserRole = "Admin" | "Pegawai";

export interface SessionUser {
  idKaryawan: string;
  nip: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  photoUrl: string;
  email: string;
  username: string;
}

export interface AppConfig {
  NAMA_KANTOR: string;
  ALAMAT_KANTOR: string;
  LATITUDE_KANTOR: number;
  LONGITUDE_KANTOR: number;
  RADIUS_MAKSIMAL_METER: number;
  JAM_MASUK_STANDAR: string;
  JAM_PULANG_STANDAR: string;
}

export interface TodayRecord {
  idPresensi: string;
  checkInTime: string;
  checkInStatus: string;
  checkInFoto: string;
  checkOutTime: string;
  checkOutStatus: string;
  checkOutFoto: string;
  totalHours: string;
}

export interface AttendanceHistoryItem {
  idPresensi: string;
  rawDate: string;
  dayNumber: string;
  dayName: string;
  formattedDate: string;
  checkInTime: string;
  checkOutTime: string;
  totalHours: string;
  lokasi: string;
}

export interface AdminMonitorLog {
  idPresensi: string;
  idKaryawan: string;
  nama: string;
  checkInTime: string;
  checkInStatus: string;
  checkOutTime: string;
  checkOutStatus: string;
  totalHours: string;
}

export interface DashboardResponse {
  success: boolean;
  config: AppConfig;
  todayRecord: TodayRecord | null;
  history: AttendanceHistoryItem[];
  stats: {
    totalAttended: number;
    totalAbsence: number;
  };
  todayAllEmployeesLog: AdminMonitorLog[];
  message?: string;
}

export interface LeaveRequestItem {
  idPengajuan: string;
  idKaryawan: string;
  nama: string;
  jenis: string;
  tglMulai: string;
  tglSelesai: string;
  alasan: string;
  bukti: string;
  status: string;
  createdAt?: string;
}

export interface ReportRow {
  idPresensi: string;
  idKaryawan: string;
  nama: string;
  tanggal: string;
  checkIn: string;
  checkOut: string;
  totalHours: string;
  lokasi: string;
  fotoMasukUrl: string;
  fotoPulangUrl: string;
}

export interface EmployeeItem {
  idKaryawan: string;
  nip: string;
  nama: string;
  role: UserRole;
  jabatan: string;
  pin?: string;
  hasPin?: boolean;
  status: "Aktif" | "Nonaktif";
  fotoUrl: string;
  email?: string;
  username?: string;
}

export const DEFAULT_APP_CONFIG: AppConfig = {
  NAMA_KANTOR: "Al Hunafa Attendance Center",
  ALAMAT_KANTOR: "Kantor Al Hunafa",
  LATITUDE_KANTOR: -6.34,
  LONGITUDE_KANTOR: 107.03,
  RADIUS_MAKSIMAL_METER: 100,
  JAM_MASUK_STANDAR: "08:00",
  JAM_PULANG_STANDAR: "17:00",
};
