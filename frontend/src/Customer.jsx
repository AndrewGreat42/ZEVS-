import { useState } from "react";
import { get, post, query } from "./api";
import { CAPACITY, STATES, dateLabel, matches, money, nights, roomType } from "./domain";
import { Button, DateFields, Empty, ErrorBox, Field, Icon, Loading, Modal, PageHeader, Search, Status, useAction, useAsync, useBookingDates } from "./components";
import BookingDetail from "./BookingDetail";

function BookRoom({ room, from, to, onClose, onDone, onExpired }) {
  const action = useAction(onExpired);
  const length = nights(from, to);
  return <Modal title="Подтверждение бронирования" onClose={onClose} busy={action.busy}>
    <div className="form-stack">
      <div className="booking-room-summary"><div className="room-symbol"><Icon name="bed" size={30}/></div><div><h3>{roomType(room.capacity)} номер</h3><p className="muted">№ {room.number} · {room.category}</p></div></div>
      <div className="detail-row"><span>Заезд</span><strong>{dateLabel(from, true)}</strong></div>
      <div className="detail-row"><span>Выезд</span><strong>{dateLabel(to, true)}</strong></div>
      <div className="bill"><div><small>{length} ноч. × {money(room.pricePerNight)}</small><span>Итого за проживание</span></div><strong>{money(length * Number(room.pricePerNight))}</strong></div>
      <ErrorBox error={action.error}/>
      <p className="muted">После оформления бронь будет ожидать подтверждения сотрудником отеля.</p>
      <div className="modal-actions"><Button variant="secondary" disabled={action.busy} onClick={onClose}>Назад</Button><Button disabled={action.busy} onClick={() => action.run(() => post("/bookings", { roomId: room.id, checkIn: from, checkOut: to }), onDone)}>{action.busy ? "Оформляем…" : "Забронировать"}</Button></div>
    </div>
  </Modal>;
}

function roomPhoto(room) {
  const category = room.category.trim().toLowerCase();
  const group = {
    "стандарт": "standard", standard: "standard",
    "комфорт": "comfort", comfort: "comfort",
    "люкс": "suite", suite: "suite", luxury: "suite"
  }[category] ?? ["standard", "comfort", "suite"][room.capacity - 1] ?? "standard";
  // Consecutive demo rooms repeat categories every three numbers.
  const number = Number(room.number) || room.id;
  const variant = Math.floor(Math.abs(number - 1) / 3) % 3 + 1;
  return `/rooms/${group}-${variant}.webp`;
}

function RoomCard({ room, from, to, choose }) {
  const total = Number(room.pricePerNight) * nights(from, to);
  return <article className="room-card panel">
    <div className="room-card-top">
      <img className="room-photo" src={roomPhoto(room)} alt={`Пример интерьера номера категории «${room.category}»`} loading="lazy" decoding="async"/>
      <span className="room-number">№ {room.number}</span>
      <span className="room-available"><span/> Свободен</span>
    </div>
    <div className="room-card-body">
      <div><h3>{roomType(room.capacity)} номер</h3><p className="muted">{room.category}</p></div>
      <div className="room-fact"><Icon name="users" size={17}/> {room.capacity} {room.capacity === 1 ? "гость" : "гостя"}</div>
      <div className="room-price"><div><strong>{money(room.pricePerNight)}</strong><small>за ночь</small></div><div className="room-total"><small>Всего за {nights(from, to)} ноч.</small><b>{money(total)}</b></div></div>
      <Button onClick={() => choose(room)}>Забронировать<Icon name="arrow" size={17}/></Button>
    </div>
  </article>;
}

export default function Customer({ section, navigate, refresh, notify, onExpired }) {
  const dates = useBookingDates();
  const [capacity, setCapacity] = useState("");
  const [category, setCategory] = useState("");
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [status, setStatus] = useState("");
  const [search, setSearch] = useState("");
  const catalog = useAsync(signal => get("/rooms", signal), [refresh], onExpired);
  const available = useAsync(signal => section === "catalog" && dates.valid ?
    get(query("/rooms/available", { checkIn: dates.from, checkOut: dates.to, capacity, category }), signal) : [],
    [section, dates.from, dates.to, dates.valid, capacity, category, refresh], onExpired);
  const bookings = useAsync(signal => get("/bookings", signal), [refresh], onExpired);
  const categories = [...new Set((catalog.data || []).map(room => room.category))];
  const { valid } = dates;
  if (section === "catalog") return <>
    <PageHeader title="Выберите свой номер" description="Найдите свободный номер на нужные даты и оформите бронирование."/>
    <section className="catalog-banner"><div><h2>{dateLabel(dates.from)} — {dateLabel(dates.to, true)}</h2><p>{dates.valid ? nights(dates.from, dates.to) + " ноч. · Выбранный период проживания" : "Укажите даты проживания"}</p></div><div className="catalog-banner-emblem"><Icon name="bed" size={92}/></div></section>
    <section className="panel catalog-filters">
      <div className="form-grid two"><DateFields {...dates}/><Field label="Категория"><select value={category} onChange={event => setCategory(event.target.value)}><option value="">Все категории</option>{categories.map(value => <option key={value}>{value}</option>)}</select></Field></div>
      <div className="capacity-filter" aria-label="Вместимость"><span>Количество гостей</span><div className="chips">{[["","Все"],["1","1 гость"],["2","2 гостя"],["3","3 гостя"]].map(([value, name]) => <button key={value} className={"chip" + (capacity === value ? " chip-active" : "")} onClick={() => setCapacity(value)} aria-pressed={capacity === value}>{name}</button>)}</div></div>
    </section>
    <div className="section-title"><h2>Доступные номера</h2>{!available.loading && valid && !available.error && <span>{available.data?.length || 0} найд.</span>}</div>
    <ErrorBox error={catalog.error} onRetry={catalog.refresh}/>
    {!valid ? <ErrorBox error={dates.error}/> : available.loading ? <Loading text="Проверяем свободные номера…"/> : available.error ? <ErrorBox error={available.error} onRetry={available.refresh}/> :
      available.data?.length ? <div className="room-grid">{available.data.map(room => <RoomCard key={room.id} room={room} from={dates.from} to={dates.to} choose={setSelected}/>)}</div> :
        <section className="panel"><Empty icon="bed" title="Нет свободных номеров" text="Попробуйте другие даты или измените фильтр вместимости."/></section>}
    {selected && <BookRoom room={selected} from={dates.from} to={dates.to} onClose={() => setSelected(null)} onExpired={onExpired} onDone={() => {setSelected(null); notify("Бронирование создано"); navigate("my-bookings");}}/>}
  </>;
  const filtered = (bookings.data || []).filter(booking => (!status || booking.status === status) && matches(search, booking.number, booking.id, STATES[booking.status]));
  return <>
    <PageHeader title="Мои бронирования" description="Управляйте своими поездками и следите за статусом проживания."><Button icon="plus" onClick={() => navigate("catalog")}>Новая бронь</Button></PageHeader>
    <section className="panel">
      <div className="toolbar"><Search value={search} onChange={setSearch} placeholder="Номер или ID брони"/><select aria-label="Статус брони" value={status} onChange={event => setStatus(event.target.value)}><option value="">Все статусы</option>{Object.entries(STATES).map(([key, label]) => <option value={key} key={key}>{label}</option>)}</select></div>
      {bookings.loading ? <Loading/> : bookings.error ? <ErrorBox error={bookings.error} onRetry={bookings.refresh}/> : filtered.length ? <div className="my-bookings">{filtered.map(booking => <button className="my-booking" key={booking.id} onClick={() => setDetail(booking)}>
        <div className="booking-room-icon"><Icon name="bed" size={27}/></div><div className="my-booking-name"><small>Бронь № {booking.id}</small><strong>Номер № {booking.number}</strong></div><div className="my-booking-dates"><small>Даты проживания</small><strong>{dateLabel(booking.checkIn)} — {dateLabel(booking.checkOut, true)}</strong></div><Status status={booking.status}/><strong className="my-booking-amount">{money(booking.totalAmount)}</strong><Icon name="chevron" size={18}/></button>)}</div> :
        <Empty title={bookings.data?.length ? "Нет броней по этим условиям" : "У вас пока нет бронирований"} text={!bookings.data?.length ? "Выберите свободный номер для первой поездки." : undefined} action={<Button variant="secondary" onClick={() => navigate("catalog")}>Выбрать номер</Button>}/>}
    </section>
    {detail && <BookingDetail booking={detail} customer onClose={() => setDetail(null)} onDone={notify} onExpired={onExpired}/>}
  </>;
}
