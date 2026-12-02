const SHORT_DAYS_ID = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];
const SHORT_MONTHS_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

/**
 * Menghitung jarak antara dua koordinat GPS dalam satuan meter menggunakan rumus Haversine.
 */
export function calculateHaversineMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Mengembalikan tanggal hari ini format YYYY-MM-DD strict zona waktu Asia/Jakarta (WIB).
 */
export function getJakartaDateString(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/**
 * Mengembalikan jam hari ini format HH:mm:ss strict zona waktu Asia/Jakarta (WIB).
 */
export function getJakartaTimeString(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).formatToParts(date);

  const hour = parts.find((p) => p.type === "hour")?.value ?? "00";
  const minute = parts.find((p) => p.type === "minute")?.value ?? "00";
  const second = parts.find((p) => p.type === "second")?.value ?? "00";
  return `${hour === "24" ? "00" : hour}:${minute}:${second}`;
}

export function formatHistoryDate(rawDateStr: string): {
  dayNumber: string;
  dayName: string;
  formattedDate: string;
} {
  if (!rawDateStr) {
    return { dayNumber: "--", dayName: "-", formattedDate: "-" };
  }
  const clean = String(rawDateStr).trim().slice(0, 10);
  const [yStr, mStr, dStr] = clean.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  const d = Number(dStr);
  if (!y || !m || !d) {
    return { dayNumber: "--", dayName: "-", formattedDate: clean };
  }

  const utcDate = new Date(Date.UTC(y, m - 1, d));
  const dayName = SHORT_DAYS_ID[utcDate.getUTCDay()] ?? "-";
  const monthName = SHORT_MONTHS_ID[m - 1] ?? mStr;
  const dayNumber = String(d).padStart(2, "0");
  return {
    dayNumber,
    dayName,
    formattedDate: `${dayNumber} ${monthName} ${y}`,
  };
}

export function calculateDurationHHMM(
  checkInTime: string,
  checkOutTime: string
): string {
  try {
    const inParts = checkInTime.split(":");
    const outParts = checkOutTime.split(":");
    const inMin =
      parseInt(inParts[0] || "0", 10) * 60 + parseInt(inParts[1] || "0", 10);
    const outMin =
      parseInt(outParts[0] || "0", 10) * 60 + parseInt(outParts[1] || "0", 10);
    const diff = Math.max(0, outMin - inMin);
    const h = String(Math.floor(diff / 60)).padStart(2, "0");
    const m = String(diff % 60).padStart(2, "0");
    return `${h}:${m}`;
  } catch {
    return "-";
  }
}

export function normalizeDateRange(
  dateStr: string | null | undefined,
  fallback: string
): string {
  if (!dateStr) return fallback;
  const trimmed = String(dateStr).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : fallback;
}

/**
 * Mengembalikan label tanggal Indonesia lengkap dan jam HH:mm:ss strict zona WIB (Asia/Jakarta).
 */
export function getJakartaClockText(date: Date = new Date()): {
  dateLabel: string;
  timeLabel: string;
} {
  const dateLabel = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);

  const timeLabel = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Jakarta",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  }).format(date);

  return { dateLabel, timeLabel };
}
