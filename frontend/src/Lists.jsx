import { useState } from "react";
import {
  ArrowRight,
  ArrowUp,
  ArrowDown,
  ArrowUpDown,
  ArrowUpRight,
  BedDouble,
  ChevronRight,
  ClipboardList,
  Pencil,
  UserRound,
} from "lucide-react";
import { FilterDates, DayPicker, numeric } from "./Calendar";
import {
  states,
  matches,
  initials,
  money,
  displayDate,
  datePlus,
  occupiedOn,
  roomLabels,
  roomStatus,
} from "./lib";
import { Badge } from "./Forms";

function Empty({ children, Icon = ClipboardList }) {
  return (
    <div className="empty">
      <Icon size={30} />
      {children}
    </div>
  );
}
function Person({ name, id }) {
  return (
    <span className="row person">
      <i className={"portrait tint" + (id % 4)}>{initials(name)}</i>
      {name}
    </span>
  );
}
const plural = new Intl.PluralRules("ru");
const seats = { one: "место", few: "места", many: "мест", other: "места" };

const dateTypes = { checkIn: "Заезды", checkOut: "Выезды", stay: "Проживания" };
const initialSort = { field: "checkIn", direction: -1 };

function inPeriod(booking, field, [from, to]) {
  if (field === "stay") {
    if ((from || to) && booking.checkIn === booking.checkOut) return false;
    return (!from || booking.checkOut > from) && (!to || booking.checkIn <= to);
  }
  return (!from || booking[field] >= from) && (!to || booking[field] <= to);
}

function SortDate({ field, sort, setSort, children }) {
  const active = field === sort.field;
  const direction = active ? -sort.direction : 1;
  const Icon = !active ? ArrowUpDown : sort.direction === 1 ? ArrowUp : ArrowDown;
  const description = direction === 1 ? "Сначала ранние даты" : "Сначала поздние даты";
  return (
    <button
      type="button"
      className="sort-date"
      aria-pressed={active}
      aria-label={children + ", " + description.toLowerCase()}
      title={description}
      onClick={() => setSort({ field, direction })}
    >
      {children}
      <Icon size={15} aria-hidden="true" />
    </button>
  );
}

export function Bookings({ data, q, open, home, navigate, day }) {
  const [view, setView] = useState("recent");
  const byDay = home && !q && view !== "recent";
  const event = view === "arrivals" ? "checkIn" : "checkOut";
  const [status, setStatus] = useState("");
  const [dates, setDates] = useState(["", ""]);
  const [dateType, setDateType] = useState("checkIn");
  const [sort, setSort] = useState(initialSort);
  const list = data.bookings.filter((booking) => {
    if (byDay && (booking.status === "CANCELLED" || booking[event] !== day)) return false;
    if (!home) {
      if (status && booking.status !== status) return false;
      if (!inPeriod(booking, dateType, dates)) return false;
    }
    const phone = data.people.get(booking.guestId)?.phone;
    return matches(q, booking.fullName, booking.number, phone);
  });
  let shown = list;
  if (!home) {
    list.sort((a, b) => {
      const result = a[sort.field].localeCompare(b[sort.field]);
      return sort.direction * result || b.id - a.id;
    });
  } else if (byDay) {
    list.sort((a, b) => a.number.localeCompare(b.number, "ru", { numeric: true }));
  } else if (!q) {
    shown = list.slice(0, 5);
  }
  let emptyMessage = "Бронирований пока нет";
  if (byDay) {
    emptyMessage = view === "arrivals" ? "На эту дату нет заездов" : "На эту дату нет выездов";
  } else if (q || status || dates.some(Boolean)) {
    emptyMessage = "Нет броней по этим условиям";
  }
  const tabs = [
    ["recent", "Последние брони"],
    ["arrivals", "Заезды", data.stats.arrivals],
    ["departures", "Выезды", data.stats.departures],
  ];
  return (
    <section className="card list">
      {home ? (
        <div className="row spread list-head">
          {q ? (
            <h2>Найденные брони · {list.length}</h2>
          ) : (
            <div className="day-tabs" role="group" aria-label="Брони на главной">
              {tabs.map(([id, title, count]) => (
                <button key={id} aria-pressed={view === id} onClick={() => setView(id)}>
                  {title}
                  {count != null && <span>{count}</span>}
                </button>
              ))}
            </div>
          )}
          {data.bookings.length > 0 && (
            <button className="link" onClick={() => navigate("bookings", true)}>
              Все брони <ArrowUpRight size={17} />
            </button>
          )}
        </div>
      ) : (
        <div className="filters row booking-filters">
          <select aria-label="Статус" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Все статусы</option>
            {Object.entries(states).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
          <select
            aria-label="Фильтр по датам"
            value={dateType}
            onChange={(e) => {
              const field = e.target.value;
              setDateType(field);
              setSort((current) => ({
                ...current,
                field: field === "checkOut" ? "checkOut" : "checkIn",
              }));
            }}
          >
            {Object.entries(dateTypes).map(([field, label]) => (
              <option key={field} value={field}>
                {label}
              </option>
            ))}
          </select>
          <FilterDates dates={dates} set={setDates} />
          <button
            className="link"
            onClick={() => {
              setDates(["", ""]);
              setStatus("");
              setDateType("checkIn");
              setSort(initialSort);
              navigate("bookings");
            }}
          >
            Сбросить
          </button>
          <span className="result-count" role="status">
            Найдено {list.length} из {data.bookings.length}
          </span>
        </div>
      )}
      {byDay && (
        <p className="day-caption">
          {view === "arrivals" ? "Плановые заезды" : "Плановые выезды"} · {displayDate(day, true)}
        </p>
      )}
      {shown.length ? (
        <>
          <div className={"grid bookings labels" + (home ? "" : " booking-columns")}>
            <span>Гость</span>
            <span>Номер</span>
            {home ? (
              <span>Заезд и выезд</span>
            ) : (
              <div className="date-columns">
                <SortDate field="checkIn" sort={sort} setSort={setSort}>
                  Заезд
                </SortDate>
                <SortDate field="checkOut" sort={sort} setSort={setSort}>
                  Выезд
                </SortDate>
              </div>
            )}
            <span>Статус</span>
            <span>Сумма</span>
          </div>
          {shown.map((b) => (
            <button key={b.id} className="grid bookings" onClick={() => open("detail", b)}>
              <Person name={b.fullName} id={b.guestId} />
              <span>№ {b.number}</span>
              <span
                className={home ? "row dates" : "date-columns dates"}
                title={displayDate(b.checkIn, true) + " — " + displayDate(b.checkOut, true)}
              >
                <time dateTime={b.checkIn}>{home ? displayDate(b.checkIn) : numeric(b.checkIn)}</time>
                <ArrowRight size={14} aria-hidden="true" />
                <time dateTime={b.checkOut}>{home ? displayDate(b.checkOut) : numeric(b.checkOut)}</time>
              </span>
              <Badge item={b} />
              <strong>{money(b.totalAmount)}</strong>
              <ChevronRight size={16} />
            </button>
          ))}
        </>
      ) : (
        <Empty>
          <b>{emptyMessage}</b>
          {(q || status || dates.some(Boolean)) &&
            (home ? (
              <button className="link" onClick={() => navigate("home")}>
                Очистить поиск
              </button>
            ) : (
              <span>Измените запрос или сбросьте фильтры.</span>
            ))}
          {!byDay &&
            !data.bookings.length &&
            !q &&
            !status &&
            !dates.some(Boolean) &&
            (home ? (
              <button className="link" onClick={() => navigate("bookings")}>
                Перейти к бронированиям
              </button>
            ) : (
              <span>Для оформления выберите «Новая бронь».</span>
            ))}
        </Empty>
      )}
      {home && !q && data.bookings.length > 0 && (
        <button className="link all-on-mobile" onClick={() => navigate("bookings")}>
          Все брони <ArrowUpRight size={16} />
        </button>
      )}
    </section>
  );
}
export function Rooms({ data, q, open, navigate, day, changeDay, refreshing }) {
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const occupied = occupiedOn(data.bookings, day);
  const rows = data.rooms
    .filter((r) => (!category || category === r.category) && matches(q, r.number, r.category))
    .map((room) => {
      const booking = occupied.get(room.id);
      return { room, booking, state: roomStatus(room, booking) };
    });
  const list = rows.filter(({ state }) => !status || state === status);
  return (
    <section className="card list">
      <div className="filters row room-filters">
        <select aria-label="Категория" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Все категории</option>
          {[...new Set(data.rooms.map((r) => r.category))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select aria-label="Статус номера" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Все статусы</option>
          {Object.entries(roomLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
        <DayPicker day={day} change={changeDay} disabled={refreshing} />
        <button
          className="link"
          onClick={() => {
            navigate("rooms");
            setCategory("");
            setStatus("");
          }}
        >
          Сбросить
        </button>
        <span className="result-count" role="status">
          Найдено {list.length} из {data.rooms.length}
        </span>
      </div>
      {list.length ? (
        <>
          <div className={"grid rooms labels" + (data.admin ? " editable" : "")}>
            <span>Номер</span>
            <span>Категория</span>
            <span>Мест</span>
            <span>Цена за ночь</span>
            <span>Статус</span>
            <span className="room-action-label">Действие</span>
          </div>
          {list.map(({ room: r, booking, state }) => {
            const action = booking
              ? "Открыть бронь номера " + r.number
              : state === "free"
                ? "Забронировать номер " + r.number
                : "Номер " + r.number + " закрыт";
            return (
              <div className={"room-row" + (data.admin ? " editable" : "")} key={r.id}>
                <button
                  disabled={refreshing || (!r.active && !booking)}
                  className="grid rooms"
                  aria-label={action}
                  title={action}
                  onClick={() =>
                    booking
                      ? open("detail", booking)
                      : open("reserve", null, {
                          roomId: r.id,
                          checkIn: day,
                          checkOut: datePlus(day, 1),
                        })
                  }
                >
                  <strong className="row">
                    <BedDouble size={18} /> № {r.number}
                  </strong>
                  <span>{r.category}</span>
                  <span>
                    {r.capacity}
                    <em> {seats[plural.select(r.capacity)]}</em>
                  </span>
                  <strong>{money(r.pricePerNight)}</strong>
                  <span
                    className={"badge occupancy " + state}
                    title={r.active ? "Открыт для бронирования" : "Бронирование отключено"}
                  >
                    {roomLabels[state]}
                  </span>
                  {(r.active || booking) && (
                    <span className="room-action">
                      {booking ? "Открыть бронь" : "Забронировать"} <ChevronRight size={14} />
                    </span>
                  )}
                </button>
                {data.admin && (
                  <button
                    className="icon edit-room"
                    title="Изменить номер"
                    aria-label={"Изменить номер " + r.number}
                    onClick={() => open("room", r)}
                  >
                    <Pencil size={16} />
                  </button>
                )}
              </div>
            );
          })}
        </>
      ) : (
        <Empty Icon={BedDouble}>
          {data.rooms.length ? (
            <>
              <b>Подходящих номеров нет</b>
              <span>Измените запрос или сбросьте фильтры.</span>
            </>
          ) : (
            <>
              <b>Номера ещё не добавлены</b>
              <span>
                {data.admin
                  ? "Чтобы начать, нажмите «Добавить номер»."
                  : "Попросите администратора добавить номера."}
              </span>
            </>
          )}
        </Empty>
      )}
    </section>
  );
}

export function Guests({ data, q, open, navigate }) {
  const list = data.guests.filter((g) => matches(q, g.fullName, g.phone, g.email));
  return (
    <section className="card list">
      {list.length ? (
        <>
          <div className="grid guests labels">
            <span>Гость</span>
            <span>Телефон</span>
            <span>Электронная почта</span>
          </div>
          {list.map((g) => (
            <button key={g.id} className="grid guests" onClick={() => open("guest", g)}>
              <Person name={g.fullName} id={g.id} />
              <span>{g.phone}</span>
              <span>{g.email || "—"}</span>
              <Pencil size={15} />
            </button>
          ))}
        </>
      ) : (
        <Empty Icon={UserRound}>
          <b>{q ? "Гость не найден" : "Список гостей пока пуст"}</b>
          {q ? (
            <button className="link" onClick={() => navigate("guests")}>
              Очистить поиск
            </button>
          ) : (
            <span>Нажмите «Добавить гостя», чтобы создать первую карточку.</span>
          )}
        </Empty>
      )}
    </section>
  );
}
