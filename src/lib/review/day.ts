// Ngày lịch theo giờ thiết bị cho Sổ ôn tập (P-16).
// Không đọc đồng hồ hệ thống: mọi hàm nhận thời điểm truyền vào. Không dùng chuỗi ISO (ngày UTC,
// lệch ngày ở múi giờ Việt Nam trước 7:00 sáng).
// Cộng/trừ ngày làm trên lịch thuần (Date.UTC theo năm/tháng/ngày), nên đổi giờ mùa hè
// (DST) không làm một ngày thành 23 hay 25 giờ.
import type { DayKey } from "@/types/review";

const MS_PER_DAY = 86_400_000;
const DAY_KEY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function formatYmd(year: number, month1: number, day: number): DayKey {
  return `${String(year).padStart(4, "0")}-${pad2(month1)}-${pad2(day)}`;
}

/** 'YYYY-MM-DD' theo giờ địa phương của thiết bị tại thời điểm `ms`. */
export function dayKey(ms: number): DayKey {
  const d = new Date(ms);
  return formatYmd(d.getFullYear(), d.getMonth() + 1, d.getDate());
}

/** Số ngày lịch (UTC thuần) của một DayKey hợp lệ; null khi sai dạng hoặc ngày không có thật. */
function toDayNumber(key: DayKey): number | null {
  const m = DAY_KEY_RE.exec(key);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month - 1 ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return Math.round(ms / MS_PER_DAY);
}

/** Đúng dạng 'YYYY-MM-DD' và là ngày có thật. */
export function isDayKey(value: unknown): value is DayKey {
  return typeof value === "string" && toDayNumber(value) !== null;
}

/** Ngày lịch cách `key` đúng `n` ngày (n âm = lùi). Ném lỗi nếu `key` sai dạng. */
export function addDays(key: DayKey, n: number): DayKey {
  const num = toDayNumber(key);
  if (num === null) throw new Error(`Invalid day key: ${key}`);
  const d = new Date((num + Math.trunc(n)) * MS_PER_DAY);
  return formatYmd(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Số ngày lịch từ `a` tới `b` (b − a): hôm qua → hôm nay = 1. Ném lỗi nếu sai dạng. */
export function diffDays(a: DayKey, b: DayKey): number {
  const na = toDayNumber(a);
  const nb = toDayNumber(b);
  if (na === null || nb === null) throw new Error(`Invalid day key: ${na === null ? a : b}`);
  return nb - na;
}
