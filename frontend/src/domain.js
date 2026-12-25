export const STATES = {
  PENDING: "Ожидает подтверждения",
  CONFIRMED: "Подтверждена",
  CHECKED_IN: "Заселён",
  CHECKED_OUT: "Завершена",
  CANCELLED: "Отменена"
};

export const ROLES = {
  CUSTOMER: "Гость",
  RECEPTIONIST: "Сотрудник стойки",
  ADMIN: "Администратор"
};

export function roleOf(user) {
  return user?.roles?.map(item => item.authority).find(role => Object.hasOwn(ROLES, role.replace("ROLE_", "")))?.replace("ROLE_", "");
}

export const CAPACITY = { 1: "Одноместный", 2: "Двухместный", 3: "Трёхместный" };
export function roomType(capacity) { return CAPACITY[capacity] || "Номер"; }
export function today() { return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Moscow" }).format(new Date()); }
export function datePlus(date, amount) {
  if (!date) return "";
  return new Date(Date.parse(date + "T00:00:00Z") + amount * 86400000).toISOString().slice(0, 10);
}
export function nights(start, end) { return start && end ? Math.round((Date.parse(end) - Date.parse(start)) / 86400000) : 0; }
export function validDates(start, end) { return nights(start, end) > 0; }
export function dateLabel(date, year = false) {
  if (!date) return "—";
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "short", year: year ? "numeric" : undefined, timeZone: "UTC" }).format(new Date(date));
}
export function money(value) {
  return new Intl.NumberFormat("ru-RU", { style: "currency", currency: "RUB", maximumFractionDigits: 2, minimumFractionDigits: 0 }).format(Number(value) || 0);
}
export function initials(value = "") {
  return value.trim().split(/\s+/).slice(0, 2).map(word => word[0] || "").join("").toUpperCase() || "З";
}
export function canChange(booking) { return ["PENDING", "CONFIRMED"].includes(booking?.status); }
export function overlaps(item, from, to) { return (!from || item.checkOut > from) && (!to || item.checkIn < to); }
export function matches(text, ...values) {
  const needle = text.trim().toLocaleLowerCase("ru");
  return !needle || values.some(value => String(value ?? "").toLocaleLowerCase("ru").includes(needle));
}
export function availability(stats) {
  const total = Number(stats?.activeRooms) || 0;
  const occupied = Number(stats?.occupiedRooms) || 0;
  const blocked = Number(stats?.blockedRooms) || 0;
  return { total, occupied, blocked, free: Math.max(0, total - occupied - blocked), percent: total ? Math.round(100 * occupied / total) : 0 };
}

export function phoneDigits(value = "") {
  const number = (value ?? "").replace(/[\s()-]/g, "");
  if (/^[0-9]{0,10}$/.test(number)) return number;
  if (/^(\+7|7|8)[0-9]{10}$/.test(number)) return number.slice(-10);
  return null;
}
