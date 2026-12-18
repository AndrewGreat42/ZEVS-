export const demo = import.meta.env.MODE === "demo";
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
export const today = () => {
  const now = new Date();
  return new Date(now.valueOf() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
export const datePlus = (date, n) => new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
export const nights = (a, b) => (Date.parse(b) - Date.parse(a)) / 86400000;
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
export const overlaps = (b, start, end) => (!start || b.checkOut > start) && (!end || b.checkIn < end);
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
  return { activeRooms: active.size, occupiedRooms: busy.size, arrivals, departures };
}
