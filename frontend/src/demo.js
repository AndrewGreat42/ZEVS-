import {
  practice,
  stayTotal,
  datePlus,
  today,
  summary,
  nights,
  free,
  transitions,
  canMove,
  validPeriod,
  overlaps,
} from "./lib";

const key = practice ? "zevs.practice.1" : "zevs.presentation.light.1";
let memory;
const sessionKey = key + ".role";
let username = practice ? "" : "Анна Белова";
try {
  username = sessionStorage.getItem(sessionKey) ?? username;
} catch {
  /* Сеанс только в памяти. */
}
function setUsername(value) {
  username = value;
  try {
    sessionStorage.setItem(sessionKey, value);
  } catch {
    /* Сеанс только в памяти. */
  }
}
const error = (message, status = 409) => {
  throw Object.assign(new Error(message), { status });
};

function seed() {
  if (practice) return { rooms: [], guests: [], bookings: [] };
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
    18, 20, 17, 23, 24, 19, 16, 12, 15, 16, 19, 25, 21, 18, 17, 14, 21, 22, 18, 16, 19, 22, 24, 27, 21, 19,
    16, 17, 20, 22, 24, 20, 15, 17, 19, 14, 15, 20, 16, 12, 14, 19, 17, 15, 18, 22, 17, 19, 22, 18, 20, 26,
    22, 15, 18, 25, 23, 21, 28, 34, 29, 29, 32,
  ];
  // Генерируем учебные брони на основе числа занятых номеров за каждый день.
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
  for (const b of bookings) if (b.status === "CHECKED_IN") b.checkedInOn = b.checkIn;
  return { rooms, guests, bookings };
}
function persist(data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    if (memory) error("Браузер не сохранил данные. Проверьте доступ к хранилищу и свободное место.", 507);
  }
  memory = data;
}
function read() {
  try {
    memory = JSON.parse(localStorage.getItem(key)) || memory;
  } catch {}
  if (!memory) persist(seed());
  return structuredClone(memory);
}
function updateStay(db, row, action, body) {
  const day = today();
  const oldEnd = row.checkOut;
  const oldTotal = row.totalAmount;
  const version = row.stayVersion ?? 0;
  let reason = "";
  if (action === "check-in") {
    if (row.status !== "CONFIRMED" || day < row.checkIn || day >= oldEnd)
      error("Заселить можно по подтверждённой брони в период проживания.");
    row.status = "CHECKED_IN";
    row.checkedInOn = day;
  } else {
    if (row.status !== "CHECKED_IN" || version !== body.version)
      error("Бронь изменилась. Проверьте её заново.");
    action = body.action;
    if (action === "undo-check-in") {
      if (row.checkedInOn !== day) error("Заселение можно отменить только в день его оформления.");
      reason = body.reason?.trim();
      if (!reason || reason.length > 240) error("Укажите причину отмены.", 400);
      row.status = "CONFIRMED";
      row.checkedInOn = null;
    } else if (action === "extend") {
      if (!validPeriod(oldEnd, body.checkOut) || day >= body.checkOut)
        error("Проверьте новую дату выезда.", 400);
      const rooms = free(db.rooms, db.bookings, oldEnd, body.checkOut, row.id);
      if (!rooms.some((r) => r.id === row.roomId)) error("Номер занят или закрыт на выбранные даты.");
      row.checkOut = body.checkOut;
    } else if (action === "early-check-out") {
      if (body.checkOut !== day || day < row.checkIn || day >= oldEnd)
        error("Проверьте дату досрочного выезда.");
      row.status = "CHECKED_OUT";
      row.checkOut = day;
    } else if (action === "check-out" && day >= oldEnd) {
      row.status = "CHECKED_OUT";
    } else error("Действие недоступно. Обновите данные.");
    if (body.checkOut !== row.checkOut) error("Дата выезда изменилась.");
  }
  row.totalAmount = stayTotal(row, row.checkOut);
  if (row.totalAmount > 9999999999.99) error("Сумма превышает допустимый предел.", 400);
  row.stayVersion = version + 1;
  db.events ??= {};
  const list = (db.events[row.id] ??= []);
  list.unshift({
    id: row.stayVersion,
    action,
    username,
    reason,
    happenedAt: new Date().toISOString(),
    oldEnd,
    newEnd: row.checkOut,
    oldTotal,
    newTotal: row.totalAmount,
  });
}

export function offline(path, body, method) {
  if (path === "/auth/logout") {
    setUsername("");
    return;
  }
  if (path === "/auth/login") {
    setUsername(body.get("username"));
    return;
  }
  if (!username) error("Выберите роль", 401);
  const admin = username === "Анна Белова";
  if (path === "/auth/me")
    return {
      username,
      canDeleteGuests: true,
      stayActions: true,
      roles: [{ authority: admin ? "ROLE_ADMIN" : "ROLE_RECEPTIONIST" }],
    };
  if (path === "/reset") {
    persist(seed());
    return;
  }
  const [, name, id, action] = path.split("?")[0].split("/");
  const query = new URLSearchParams(path.split("?")[1]);
  const db = read();
  const { rooms, guests, bookings } = db;
  if (name === "dashboard") return summary(rooms, bookings, query.get("date"));
  if (id === "available") {
    const start = query.get("checkIn"),
      end = query.get("checkOut");
    if (!validPeriod(start, end)) error("Выезд должен быть позже заезда.", 400);
    return free(rooms, bookings, start, end);
  }
  const list = db[name];
  const row = list.find((x) => x.id === Number(id));
  if (method === "DELETE" && name === "guests") {
    if (!row) error("Гость не найден", 404);
    if (bookings.some((b) => b.guestId === row.id)) error("У гостя есть связанные бронирования.");
    guests.splice(guests.indexOf(row), 1);
    persist(db);
    return;
  }
  if (name === "bookings" && action === "events") return db.events?.[id] ?? [];
  if (body === undefined) {
    if (name !== "bookings") return list;
    return bookings
      .filter((b) => overlaps(b, query.get("checkIn"), query.get("checkOut")))
      .map((b) => ({
        ...b,
        number: rooms.find((r) => r.id === b.roomId).number,
        fullName: guests.find((g) => g.id === b.guestId).fullName,
      }))
      .reverse();
  }
  if (id && !row) error("Запись не найдена", 404);
  if (name === "rooms") {
    if (!admin) error("Доступно администратору", 403);
    if (rooms.some((r) => r !== row && r.number === body.number)) error("Такой номер уже существует");
  }
  if (name === "bookings" && action) {
    const transition = transitions[row.status];
    if (action === "stay" || action === "check-in") updateStay(db, row, action, body);
    else if (action === "cancel" && canMove(row)) row.status = "CANCELLED";
    else if (action !== "check-out" && transition?.[0] === action) row.status = transition[2];
    else error("Статус изменился. Обновите список.");
  } else {
    if (name === "bookings") {
      const { roomId, checkIn, checkOut } = body;
      if (!validPeriod(checkIn, checkOut)) error("Выезд должен быть позже заезда.", 400);
      if (!guests.some((g) => g.id === (row?.guestId ?? body.guestId))) error("Гость не найден", 404);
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
    else {
      db.nextId ??= {};
      const next = db.nextId[name] ?? list.reduce((max, x) => Math.max(max, x.id), 0) + 1;
      db.nextId[name] = next + 1;
      list.push({ ...body, id: next });
    }
  }
  persist(db);
  return row || list.at(-1);
}
