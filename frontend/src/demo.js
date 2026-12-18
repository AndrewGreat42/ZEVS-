import { datePlus, today, summary, nights, free, transitions, canMove } from "./lib";

const key = "zevs.presentation.1";
let memory;
let username = "Анна Белова";
const error = (message, status = 409) => {
  throw Object.assign(new Error(message), { status });
};

function seed() {
  const rooms = Array.from({ length: 40 }, (_, i) => ({
    id: i + 1,
    number: String(101 + 100 * Math.floor(i / 10) + (i % 10)),
    category: ["Стандарт", "Комфорт", "Люкс", "Стандарт"][i % 4],
    pricePerNight: [3500, 4700, 8400, 3500][i % 4],
    capacity: i % 4 === 2 ? 3 : 2,
    active: true,
  }));
  const names = [
    "Анна Смирнова",
    "Иван Морозов",
    "Мария Орлова",
    "Леонид Лебедев",
    "Кира Волкова",
    "Олег Лазарев",
    "Павел Соколов",
    "Лилия Иванова",
    "Артём Ларин",
    "Егор Титов",
    "Марина Власова",
    "Виктор Серов",
    "Елена Крылова",
    "Наталья Котова",
    "Лев Сидоров",
    "Полина Данилова",
    "Денис Егоров",
    "Ева Гришина",
    "Борис Ефимов",
    "Катерина Захарова",
    "Руслан Зайцев",
    "Вера Вишнёва",
    "Тимур Голиков",
    "Вадим Шаров",
    "Алексей Чернов",
    "Ольга Петрова",
    "Евгений Давыдов",
    "Дарья Денисова",
    "Игорь Панов",
    "Алёна Сергеева",
    "Оксана Горина",
    "Александр Гаврилов",
    "Алиса Семёнова",
    "Татьяна Белова",
    "Максим Ковалёв",
    "Артур Романов",
    "Арина Калинина",
    "Елизавета Попова",
    "Матвей Щукин",
    "Даниил Никитин",
  ];
  const guests = names.map((fullName, i) => ({
    id: i + 1,
    fullName,
    phone: "+7 (000) 000-00-" + String(i + 1).padStart(2, "0"),
  }));
  const bookings = [];
  const day = today();
  const counts = [
    14, 15, 20, 16, 12, 14, 19, 17, 15, 18, 22, 17, 19, 22, 18, 20, 26, 22, 15, 18, 25, 23, 21, 28, 34, 29,
    29, 32,
  ];
  // Group neighbouring nights into real stays. Every visible statistic is calculated from these bookings.
  rooms.forEach((room, i) => {
    let start = null;
    for (let n = 0; n <= counts.length; n++) {
      const offset = n - counts.length + 1;
      const active = i < counts[n];
      if (start !== null && (!active || (offset === 0 ? i < 6 : (i + n) % 5 === 0))) {
        const end = offset === 1 ? 1 + (i % 5) : offset;
        bookings.push({
          roomId: room.id,
          guestId: i + 1,
          checkIn: datePlus(day, start),
          checkOut: datePlus(day, end),
          status:
            end <= 0 ? "CHECKED_OUT" : start < 0 || i < 2 ? "CHECKED_IN" : i % 2 ? "CONFIRMED" : "PENDING",
          nightlyRate: room.pricePerNight,
          totalAmount: room.pricePerNight * (end - start),
        });
        start = null;
      }
      if (active && start === null) start = offset;
    }
  });
  bookings.sort((a, b) => a.checkIn.localeCompare(b.checkIn)).forEach((b, i) => (b.id = i + 1));
  return { rooms, guests, bookings };
}
function persist(data) {
  memory = data;
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    /* In-memory mode in private viewers. */
  }
}
function read() {
  try {
    memory = JSON.parse(localStorage.getItem(key)) || memory;
  } catch {
    /* No local storage. */
  }
  if (!memory) persist(seed());
  return structuredClone(memory);
}
export function offline(path, body, method) {
  if (path === "/auth/logout") {
    username = "";
    return;
  }
  if (path === "/auth/login") {
    username = body.get("username");
    return;
  }
  if (!username) error("Выберите роль", 401);
  const admin = username === "Анна Белова";
  if (path === "/auth/me")
    return { username, roles: [{ authority: admin ? "ROLE_ADMIN" : "ROLE_RECEPTIONIST" }] };
  if (path === "/reset") {
    persist(seed());
    return;
  }
  const [, name, id, action] = path.split("?")[0].split("/");
  const query = new URLSearchParams(path.split("?")[1]);
  const db = read();
  const { rooms, guests, bookings } = db;
  if (name === "dashboard") return summary(rooms, bookings, query.get("date"));
  if (id === "available") return free(rooms, bookings, query.get("checkIn"), query.get("checkOut"));
  const list = db[name];
  const row = list.find((x) => x.id === Number(id));
  if (body === undefined) {
    if (name !== "bookings") return list;
    return bookings
      .map((b) => ({
        ...b,
        number: rooms.find((r) => r.id === b.roomId).number,
        fullName: guests.find((g) => g.id === b.guestId).fullName,
      }))
      .reverse();
  }
  if (name === "rooms") {
    if (!admin) error("Доступно администратору", 403);
    if (rooms.some((r) => r !== row && r.number === body.number)) error("Такой номер уже существует");
  }
  if (name === "bookings" && action) {
    const transition = transitions[row.status];
    if (action === "cancel" && canMove(row)) row.status = "CANCELLED";
    else if (transition?.[0] === action) row.status = transition[2];
    else error("Статус изменился. Обновите список.");
  } else {
    if (name === "bookings") {
      const { roomId, checkIn, checkOut } = body;
      if (row && !canMove(row)) error("Перенос возможен только до заселения");
      const room = free(rooms, bookings, checkIn, checkOut, row?.id).find((r) => r.id === roomId);
      if (!room) error("Номер уже занят");
      const rate = row?.roomId === roomId ? row.nightlyRate : room.pricePerNight;
      body = {
        ...body,
        status: row?.status || "PENDING",
        nightlyRate: rate,
        totalAmount: (Math.round(rate * 100) * nights(checkIn, checkOut)) / 100,
      };
    }
    if (method === "PUT") Object.assign(row, body);
    else list.push({ ...body, id: list.length + 1 });
  }
  persist(db);
  return row || list.at(-1);
}
