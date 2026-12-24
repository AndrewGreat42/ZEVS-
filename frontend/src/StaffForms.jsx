import { useState } from "react";
import { get, post, put, query } from "./api";
import { CAPACITY, money, nights, roomType, today } from "./domain";
import { Button, DateFields, ErrorBox, Field, Loading, Modal, useAction, useAsync, useDates } from "./components";

export function RoomForm({ item, onClose, onDone, onExpired }) {
  const action = useAction(onExpired);
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const input = { number: data.number.trim(), category: data.category.trim(), capacity: Number(data.capacity), pricePerNight: Number(data.pricePerNight), active: data.active === "on" };
    action.run(() => item ? put("/rooms/" + item.id, input) : post("/rooms", input), () => { onClose(); onDone(item ? "Номер обновлён" : "Номер добавлен"); });
  }
  return <Modal title={item ? "Редактировать номер" : "Добавить номер"} onClose={onClose} busy={action.busy}>
    <form className="form-stack" onSubmit={submit}>
      <div className="form-grid two"><Field label="Номер" name="number" placeholder="101" maxLength={16} required defaultValue={item?.number}/><Field label="Вместимость"><select name="capacity" defaultValue={item?.capacity || 2}>{Object.entries(CAPACITY).map(([value, title]) => <option key={value} value={value}>{title}</option>)}</select></Field></div>
      <Field label="Категория" name="category" placeholder="Стандарт" defaultValue={item?.category} maxLength={40} required/>
      <Field label="Цена за ночь, ₽" name="pricePerNight" type="number" min=".01" max="9999999999.99" step=".01" defaultValue={item?.pricePerNight} required/>
      <label className="checkbox-field"><input type="checkbox" name="active" defaultChecked={item?.active ?? true}/> Доступен для бронирования</label>
      <ErrorBox error={action.error}/>
      <div className="modal-actions"><Button variant="secondary" onClick={onClose} disabled={action.busy}>Отмена</Button><Button type="submit" disabled={action.busy}>{action.busy ? "Сохраняем…" : "Сохранить"}</Button></div>
    </form>
  </Modal>;
}
export function GuestForm({ item, onClose, onDone, onExpired }) {
  const action = useAction(onExpired);
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const input = { fullName: data.fullName.trim(), phone: data.phone.trim(), email: data.email.trim() || null };
    action.run(() => item ? put("/guests/" + item.id, input) : post("/guests", input), () => { onClose(); onDone(item ? "Карточка обновлена" : "Гость добавлен"); });
  }
  return <Modal title={item ? "Карточка гостя" : "Добавить гостя"} onClose={onClose} busy={action.busy}>
    <form className="form-stack" onSubmit={submit}>
      <Field label="Фамилия, имя, отчество" name="fullName" placeholder="Иванов Иван Иванович" maxLength={160} defaultValue={item?.fullName} required/>
      <Field label="Телефон" name="phone" type="tel" placeholder="+7 900 000-00-00" defaultValue={item?.phone} maxLength={40} required/>
      <Field label="Электронная почта" name="email" type="email" maxLength={160} defaultValue={item?.email || ""}/>
      <ErrorBox error={action.error}/><div className="modal-actions"><Button variant="secondary" onClick={onClose} disabled={action.busy}>Отмена</Button><Button type="submit" disabled={action.busy}>Сохранить</Button></div>
    </form>
  </Modal>;
}
export function ReservationForm({ item, rooms, guests, day, onClose, onDone, onExpired }) {
  const dates = useDates(item?.checkIn || day || today());
  const [to, setTo] = useState(item?.checkOut || dates.to);
  const [roomId, setRoomId] = useState(item ? String(item.roomId) : "");
  const [guestId, setGuestId] = useState("");
  const [capacity, setCapacity] = useState("");
  const valid = nights(dates.from, to) > 0;
  const available = useAsync(signal => valid ? get(query("/rooms/available", { checkIn: dates.from, checkOut: to, capacity }), signal) : [], [dates.from, to, capacity, valid], onExpired);
  const action = useAction(onExpired);
  let options = available.data || [];
  const original = item && rooms.find(room => room.id === item.roomId && room.active);
  if (original && !options.some(room => room.id === original.id) && (!capacity || Number(capacity) === original.capacity)) {
    options = [{ ...original, currentRoom: true }, ...options];
  }
  const selected = options.find(room => String(room.id) === roomId);
  const rate = selected && item?.roomId === selected.id ? item.nightlyRate : selected?.pricePerNight;
  const total = Number(rate || 0) * nights(dates.from, to);
  function submit(event) {
    event.preventDefault();
    if (!valid || !selected || available.loading || available.error) return;
    const input = { roomId: Number(roomId), checkIn: dates.from, checkOut: to };
    if (!item) input.guestId = Number(guestId);
    action.run(() => item ? put("/bookings/" + item.id, input) : post("/bookings", input), () => { onClose(); onDone(item ? "Бронирование перенесено" : "Бронирование создано"); });
  }
  return <Modal title={item ? "Перенести бронирование № " + item.id : "Новое бронирование"} onClose={onClose} busy={action.busy}>
    <form className="form-stack" onSubmit={submit}>
      {item ? <div className="detail-row"><span>Гость</span><strong>{item.fullName}</strong></div> : <Field label="Гость"><select value={guestId} onChange={event => setGuestId(event.target.value)} required><option value="">Выберите гостя</option>{guests.map(g => <option key={g.id} value={g.id}>{g.fullName}{g.phone ? " · " + g.phone : ""}</option>)}</select></Field>}
      {!item && !guests.length && <ErrorBox error="Сначала добавьте гостя в разделе «Гости»."/>}
      <DateFields from={dates.from} to={to} setFrom={dates.setFrom} setTo={setTo}/>
      <Field label="Вместимость"><select value={capacity} onChange={event => { setCapacity(event.target.value); setRoomId(""); }}><option value="">Любая</option>{Object.entries(CAPACITY).map(([key,name]) => <option value={key} key={key}>{name}</option>)}</select></Field>
      {!valid ? <ErrorBox error="Дата выезда должна быть позже даты заезда."/> : available.loading ? <Loading text="Проверяем доступность…"/> : available.error ? <ErrorBox error={available.error} onRetry={available.refresh}/> : <Field label="Номер"><select required value={selected ? roomId : ""} onChange={event => setRoomId(event.target.value)}><option value="">{options.length ? "Выберите номер" : "Нет свободных номеров"}</option>{options.map(room => <option key={room.id} value={room.id}>№ {room.number} · {roomType(room.capacity)} · {money(item?.roomId === room.id ? item.nightlyRate : room.pricePerNight)}{room.currentRoom ? " (текущий, проверка при сохранении)" : ""}</option>)}</select></Field>}
      {valid && selected && !available.loading && <div className="bill"><div><small>{nights(dates.from, to)} ноч. × {money(rate)}</small><span>Стоимость проживания</span></div><strong>{money(total)}</strong></div>}
      <ErrorBox error={action.error}/>
      <div className="modal-actions"><Button variant="secondary" onClick={onClose} disabled={action.busy}>Отмена</Button><Button type="submit" disabled={action.busy || !selected || !valid || available.loading || !!available.error || (!item && !guestId) || total > 9999999999.99}>{action.busy ? "Сохраняем…" : item ? "Перенести бронь" : "Создать бронь"}</Button></div>
    </form>
  </Modal>;
}
export function BlockForm({ room, onClose, onDone, onExpired }) {
  const dates = useDates();
  const action = useAction(onExpired);
  function submit(event) {
    event.preventDefault();
    const reason = new FormData(event.currentTarget).get("reason").trim();
    action.run(() => post("/admin/rooms/" + room.id + "/blocks", { checkIn: dates.from, checkOut: dates.to, reason }), () => { onClose(); onDone("Номер заблокирован"); });
  }
  return <Modal title={"Заблокировать номер № " + room.number} onClose={onClose} busy={action.busy}>
    <form className="form-stack" onSubmit={submit}>
      <DateFields {...dates}/>
      <Field label="Причина"><textarea required maxLength={500} name="reason" placeholder="Например, ремонт или обслуживание" rows={3}/></Field>
      <p className="muted">На выбранный интервал номер станет недоступен. Если на эти даты уже есть бронь, сначала отмените или перенесите её.</p>
      <ErrorBox error={action.error}/><div className="modal-actions"><Button variant="secondary" onClick={onClose} disabled={action.busy}>Назад</Button><Button type="submit" disabled={action.busy || !dates.valid}>Заблокировать</Button></div>
    </form>
  </Modal>;
}
export function EmployeeForm({ onClose, onDone, onExpired }) {
  const action = useAction(onExpired);
  function submit(event) {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    action.run(() => post("/admin/employees", { username: data.username.trim(), displayName: data.displayName.trim(), email: data.email.trim(), password: data.password, role: data.role }), () => {onClose(); onDone("Сотрудник создан");});
  }
  return <Modal title="Добавить сотрудника" onClose={onClose} busy={action.busy}>
    <form className="form-stack" onSubmit={submit}>
      <Field label="Имя и фамилия" name="displayName" maxLength={100} required placeholder="Имя сотрудника"/>
      <Field label="Логин" name="username" pattern="[a-zA-Z0-9._-]{3,80}" minLength={3} maxLength={80} required placeholder="desk-01"/>
      <Field label="Почта (необязательно)" name="email" type="email" maxLength={160}/>
      <Field label="Роль"><select name="role"><option value="RECEPTIONIST">Сотрудник стойки</option><option value="ADMIN">Администратор</option></select></Field>
      <Field label="Пароль" name="password" type="password" minLength={12} maxLength={72} required placeholder="Не менее 12 символов" autoComplete="new-password"/>
      <ErrorBox error={action.error}/><div className="modal-actions"><Button variant="secondary" onClick={onClose} disabled={action.busy}>Отмена</Button><Button type="submit" disabled={action.busy}>Создать сотрудника</Button></div>
    </form>
  </Modal>;
}
