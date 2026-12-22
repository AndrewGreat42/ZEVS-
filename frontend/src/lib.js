export const demo = import.meta.env.MODE === "demo";
export const practice = demo && new URLSearchParams(location.search).get("practice") === "1";
export function switchDemo() {
  const url = new URL(location.href);
  url.hash = "";
  if (practice) url.searchParams.delete("practice");
  else url.searchParams.set("practice", "1");
  location.assign(url.href);
}

export const states = {
  PENDING: "Ожидает",
  CONFIRMED: "Подтверждена",
  CHECKED_IN: "Заселён",
  CHECKED_OUT: "Выехал",
  CANCELLED: "Отменена",
};
export const transitions = {
  PENDING: ["confirm", "Подтвердить", "CONFIRMED"],
  CONFIRMED: ["check-in", "Заселить", "CHECKED_IN"],
  CHECKED_IN: ["check-out", "Оформить выезд", "CHECKED_OUT"],
};
export const canMove = (b) => ["PENDING", "CONFIRMED"].includes(b.status);
export function today() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Moscow" });
}
const DAY_MS = 24 * 60 * 60 * 1000;
export const datePlus = (date, n) => new Date(Date.parse(date) + n * DAY_MS).toISOString().slice(0, 10);
export const nights = (a, b) => (Date.parse(b) - Date.parse(a)) / DAY_MS;
export const money = (sum) => Number(sum).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) + " ₽";
export const displayDate = (date, full = false) =>
  new Date(date)
    .toLocaleDateString("ru-RU", {
      day: "numeric",
      month: full ? "long" : "short",
      year: full ? "numeric" : undefined,
      timeZone: "UTC",
    })
    .replace(/( г)?\.$/, "");
export const initials = (name) =>
  name
    .trim()
    .split(/[\s-]+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();
// День выезда не считается занятой ночью.
export const overlaps = (b, start, end) =>
  (!start && !end) || (b.checkIn < b.checkOut && (!start || b.checkOut > start) && (!end || b.checkIn < end));
export const free = (rooms, bookings, start, end, omit) =>
  rooms.filter(
    (r) =>
      r.active &&
      !bookings.some(
        (b) => b.id !== omit && b.roomId === r.id && b.status !== "CANCELLED" && overlaps(b, start, end),
      ),
  );
export function summary(rooms, bookings, day) {
  const active = new Set(rooms.filter((r) => r.active).map((r) => r.id));
  const busy = new Set();
  let arrivals = 0,
    departures = 0;
  for (const b of bookings) {
    if (b.status === "CANCELLED") continue;
    if (b.checkIn === day) arrivals++;
    if (b.checkOut === day) departures++;
    if (active.has(b.roomId) && b.checkIn <= day && day < b.checkOut) busy.add(b.roomId);
  }
  return {
    activeRooms: active.size,
    occupiedRooms: busy.size,
    arrivals,
    departures,
  };
}

const searchDigits = (text) => text.replace(/\D/g, "").replace(/^8(?=\d{10}$)/, "7");
export function matches(q, ...values) {
  if (!q) return true;
  const number = /^[+()0-9 .-]+$/.test(q) ? searchDigits(q) : "";
  return values.some(
    (v) => v && (v.toLowerCase().includes(q) || (number && searchDigits(v).includes(number))),
  );
}

export function occupiedOn(bookings, day) {
  return new Map(
    bookings
      .filter((b) => b.status !== "CANCELLED" && b.checkIn <= day && day < b.checkOut)
      .map((b) => [b.roomId, b]),
  );
}
export function roomStatus(room, booking) {
  if (!room.active) return "closed";
  if (booking) return "busy";
  return "free";
}
export const roomLabels = { free: "Свободен", busy: "Занят", closed: "Закрыт" };
export function validDate(d) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(d) &&
    d >= "0001-01-01" &&
    Number.isFinite(Date.parse(d)) &&
    new Date(d).toISOString().slice(0, 10) === d
  );
}
export function validPeriod(start, end) {
  return validDate(start) && validDate(end) && start < end;
}

export function stayTotal(booking, end) {
  const count = Math.max(1, nights(booking.checkIn, end));
  return (Math.round(booking.nightlyRate * 100) * count) / 100;
}
