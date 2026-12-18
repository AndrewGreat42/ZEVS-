import { useState } from "react";
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  ChevronRight,
  ClipboardList,
  Pencil,
  UserRound,
} from "lucide-react";
import { states, free, overlaps, initials, money, displayDate } from "./lib";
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
const matches = (q, ...values) =>
  !q ||
  values.some(
    (v) =>
      v?.toLowerCase().includes(q) ||
      (q.replace(/\D/g, "").length > 2 &&
        !/[a-zа-я]/i.test(q) &&
        v?.replace(/\D/g, "").includes(q.replace(/\D/g, ""))),
  );
function Dates({ dates, set }) {
  return (
    <>
      <label>
        С<input type="date" value={dates[0]} onChange={(e) => set([e.target.value, dates[1]])} />
      </label>
      <label>
        До
        <input type="date" value={dates[1]} onChange={(e) => set([dates[0], e.target.value])} />
      </label>
    </>
  );
}
export function Bookings({ data, q, open, home, navigate }) {
  const [status, setStatus] = useState("");
  const [dates, setDates] = useState(["", ""]);
  const invalid = dates[0] && dates[1] && dates[1] <= dates[0];
  const list = data.bookings.filter(
    (b) =>
      (home || ((!status || b.status === status) && overlaps(b, ...dates))) &&
      matches(q, b.fullName, b.number, data.people.get(b.guestId)?.phone),
  );
  const shown = home ? list.slice(0, 5) : list;
  return (
    <section className="card list">
      {home ? (
        <div className="row spread list-head">
          <h2>{q ? "Найденные брони" : "Последние бронирования"}</h2>
          <button className="link" onClick={() => navigate("bookings", true)}>
            Все брони <ArrowUpRight size={17} />
          </button>
        </div>
      ) : (
        <div className="filters row">
          <select aria-label="Статус" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">Все статусы</option>
            {Object.entries(states).map(([k, v]) => (
              <option value={k} key={k}>
                {v}
              </option>
            ))}
          </select>
          <Dates dates={dates} set={setDates} />
          <button
            className="link"
            onClick={() => {
              setDates(["", ""]);
              setStatus("");
              navigate("bookings");
            }}
          >
            Сбросить
          </button>
        </div>
      )}
      {invalid ? (
        <Empty>Конец периода должен быть позже начала.</Empty>
      ) : shown.length ? (
        <>
          <div className="grid bookings labels">
            <span>Гость</span>
            <span>Номер</span>
            <span>Заезд и выезд</span>
            <span>Статус</span>
            <span>Сумма</span>
          </div>
          {shown.map((b) => (
            <button key={b.id} className="grid bookings" onClick={() => open("detail", b)}>
              <Person name={b.fullName} id={b.guestId} />
              <span>№ {b.number}</span>
              <span
                className="row dates"
                title={displayDate(b.checkIn, true) + " — " + displayDate(b.checkOut, true)}
              >
                {displayDate(b.checkIn, !home)} <ArrowRight size={14} />
                {displayDate(b.checkOut, !home)}
              </span>
              <Badge item={b} />
              <strong>{money(b.totalAmount)}</strong>
              <ChevronRight size={16} />
            </button>
          ))}
        </>
      ) : (
        <Empty>
          {list.length || q || status || dates.some(Boolean)
            ? "Нет броней по этим условиям"
            : "Бронирований пока нет"}
        </Empty>
      )}
    </section>
  );
}
export function Rooms({ data, q, open }) {
  const [category, setCategory] = useState("");
  const [dates, setDates] = useState(["", ""]);
  const invalid = dates.some(Boolean) && (!dates.every(Boolean) || dates[0] >= dates[1]);
  const list = (dates.every(Boolean) ? free(data.rooms, data.bookings, ...dates) : data.rooms).filter(
    (r) => (!category || r.category === category) && matches(q, r.number, r.category),
  );
  return (
    <section className="card list">
      <div className="filters row">
        <select aria-label="Категория" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">Все категории</option>
          {[...new Set(data.rooms.map((r) => r.category))].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <span>Свободные</span>
        <Dates dates={dates} set={setDates} />
        <button
          className="link"
          onClick={() => {
            setCategory("");
            setDates(["", ""]);
          }}
        >
          Сбросить
        </button>
      </div>
      {invalid ? (
        <Empty Icon={BedDouble}>Укажите даты заезда и выезда по порядку.</Empty>
      ) : list.length ? (
        <>
          <div className="grid rooms labels">
            <span>Номер</span>
            <span>Категория</span>
            <span>Мест</span>
            <span>Цена за ночь</span>
            <span>Доступ</span>
          </div>
          {list.map((r) => (
            <button disabled={!data.admin} className="grid rooms" key={r.id} onClick={() => open("room", r)}>
              <strong className="row">
                <BedDouble size={18} /> № {r.number}
              </strong>
              <span>{r.category}</span>
              <span>
                {r.capacity}
                <em> мест</em>
              </span>
              <strong>{money(r.pricePerNight)}</strong>
              <span className={"badge " + (r.active ? "CHECKED_IN" : "CANCELLED")}>
                {r.active ? (dates[0] ? "Свободен" : "Активен") : "Закрыт"}
              </span>
              {data.admin && <Pencil size={15} />}
            </button>
          ))}
        </>
      ) : (
        <Empty Icon={BedDouble}>
          {data.rooms.length
            ? "Подходящих номеров нет"
            : "Добавьте первый номер под учётной записью администратора"}
        </Empty>
      )}
    </section>
  );
}
export function Guests({ data, q, open }) {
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
            <button className="grid guests" key={g.id} onClick={() => open("guest", g)}>
              <Person name={g.fullName} id={g.id} />
              <span>{g.phone}</span>
              <span>{g.email || "—"}</span>
              <Pencil size={15} />
            </button>
          ))}
        </>
      ) : (
        <Empty Icon={UserRound}>{q ? "Гость не найден" : "Список гостей пока пуст"}</Empty>
      )}
    </section>
  );
}
