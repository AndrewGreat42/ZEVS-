import { useState } from "react";
import { get, query, remove } from "./api";
import { CAPACITY, ROLES, STATES, availability, dateLabel, matches, money, overlaps, roomType, today } from "./domain";
import { Avatar, Button, DateFields, Empty, ErrorBox, Field, Icon, Loading, Modal, PageHeader, Search, Status, Table, useAction, useAsync, useBookingDates } from "./components";
import { BlockForm, EmployeeForm, GuestForm, ReservationForm, RoomForm } from "./StaffForms";
import BookingDetail from "./BookingDetail";

function BookingTable({ bookings, onSelect, recent = false }) {
  return bookings.length ? <Table label="Бронирования" headers={["Гость / Бронь", "Номер", "Даты проживания", "Статус", "Сумма", ""]}>
    {bookings.map(booking => <tr key={booking.id}>
      <td><div className="person-cell"><Avatar name={booking.fullName}/><div><button className="table-link" onClick={() => onSelect(booking)}>{booking.fullName}</button><small>Бронь № {booking.id}</small></div></div></td>
      <td><strong>№ {booking.number}</strong></td>
      <td className="nowrap">{dateLabel(booking.checkIn)} — {dateLabel(booking.checkOut, !recent)}</td>
      <td><Status status={booking.status}/></td>
      <td><strong className="nowrap">{money(booking.totalAmount)}</strong></td>
      <td><button className="icon-button" aria-label={"Открыть бронь № " + booking.id} title="Открыть бронь" onClick={() => onSelect(booking)}><Icon name="chevron" size={18}/></button></td>
    </tr>)}
  </Table> : <Empty title="Бронирований нет" text="Новые бронирования будут отображаться здесь."/>;

}

function Dashboard({ data, day, setDay, open, navigate }) {
  const stat = availability(data.stats);
  const items = [
    { title: "Свободные номера", value: stat.free, icon: "door", className: "mint", note: "Доступно для бронирования" },
    { title: "Занятые номера", value: stat.occupied, icon: "bed", className: "blue", note: "Из " + stat.total + " активных" },
    { title: "Заезды", value: data.stats.arrivals, icon: "arrow", className: "sand", note: "На выбранную дату" },
    { title: "Выезды", value: data.stats.departures, icon: "exit", className: "rose", note: "На выбранную дату" }
  ];
  const active = data.bookings.filter(b => b.status !== "CANCELLED");
  const arrivals = active.filter(b => b.checkIn === day);
  const departures = active.filter(b => b.checkOut === day);
  const occupiedPct = stat.total ? stat.occupied / stat.total * 100 : 0;
  const blockedPct = stat.total ? stat.blocked / stat.total * 100 : 0;
  return <>
    <PageHeader title="Обзор отеля" description="Управляйте загрузкой, заездами и бронированиями в одном месте.">
      <label className="date-control"><Icon name="calendar" size={18}/><input aria-label="Дата обзора" type="date" value={day} onChange={event => event.target.value && setDay(event.target.value)}/></label>
      <Button icon="plus" onClick={() => open("reserve")}>Новая бронь</Button>
    </PageHeader>
    <div className="metric-grid">{items.map(item => <article key={item.title} className="panel metric-card"><div className="metric-top"><span>{item.title}</span><div className={"metric-icon " + item.className}><Icon name={item.icon} size={22}/></div></div><strong>{item.value ?? 0}</strong><small>{item.note}</small></article>)}</div>
    <div className="dashboard-grid">
      <section className="panel occupancy-panel">
        <div className="panel-heading"><div><h2>Загрузка номерного фонда</h2><p>{dateLabel(day, true)}</p></div><span className="neutral-tag">{stat.total} ном.</span></div>
        <div className="occupancy-value"><strong>{stat.percent}%</strong><span>занято на выбранную дату</span></div>
        <div className="occupancy-track" aria-label={"Занято " + stat.percent + "%"}><span className="occupied-fill" style={{width: occupiedPct + "%"}}/><span className="blocked-fill" style={{width: blockedPct + "%"}}/></div>
        <div className="occupancy-legend">{[["Занято","occupied",stat.occupied],["Свободно","free",stat.free],["Заблокировано","blocked",stat.blocked]].map(([label,key,value]) => <div key={key}><span className={"legend-dot " + key}/><span>{label}</span><strong>{value}</strong></div>)}</div>
      </section>
      <section className="panel agenda-panel">
        <div className="panel-heading"><div><h2>Заезды и выезды</h2><p>План на {dateLabel(day)}</p></div><Icon name="calendar" size={21}/></div>
        <div className="agenda-counts"><div><span className="arrival-dot"/><span>Заезды</span><strong>{arrivals.length}</strong></div><div><span className="departure-dot"/><span>Выезды</span><strong>{departures.length}</strong></div></div>
        {[...arrivals.map(b => ({booking:b,kind:"Заезд"})),...departures.map(b => ({booking:b,kind:"Выезд"}))].slice(0,4).map(({booking,kind}) => <button key={booking.id + kind} className="agenda-item" onClick={() => open("detail",booking)}><Avatar name={booking.fullName}/><span><strong>{booking.fullName}</strong><small>№ {booking.number} · {kind}</small></span><Icon name="chevron" size={15}/></button>)}
        {!arrivals.length && !departures.length && <div className="agenda-empty">На эту дату нет запланированных заездов и выездов.</div>}
      </section>
    </div>
    <section className="panel list-panel"><div className="panel-heading"><div><h2>Последние бронирования</h2><p>Недавние записи в системе</p></div><Button variant="ghost" onClick={() => navigate("bookings")}>Все бронирования<Icon name="arrow" size={17}/></Button></div><BookingTable bookings={data.bookings.slice(0,5)} onSelect={booking => open("detail",booking)} recent/></section>
  </>;
}

function BookingsPage({ data, open }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const invalid = start && end && end <= start;
  const shown = data.bookings.filter(booking => (!status || booking.status === status) && overlaps(booking,start,end) && matches(search, booking.id, booking.fullName, booking.number, data.guests.find(g => g.id === booking.guestId)?.phone));
  return <>
    <PageHeader title="Бронирования" description="Все брони отеля, подтверждения, заселения и выезды."><Button icon="plus" onClick={() => open("reserve")}>Новая бронь</Button></PageHeader>
    <section className="panel list-panel">
      <div className="toolbar"><Search value={search} onChange={setSearch} placeholder="Поиск по гостю, номеру или ID"/><select aria-label="Статус" value={status} onChange={event => setStatus(event.target.value)}><option value="">Все статусы</option>{Object.entries(STATES).map(([key,label]) => <option value={key} key={key}>{label}</option>)}</select></div>
      <div className="toolbar date-toolbar"><Field label="С даты" type="date" value={start} onChange={e => setStart(e.target.value)}/><Field label="До даты" type="date" value={end} onChange={e => setEnd(e.target.value)}/><Button variant="ghost" onClick={() => {setSearch("");setStatus("");setStart("");setEnd("");}}>Сбросить фильтры</Button><span className="result-count">Найдено: {invalid ? 0 : shown.length}</span></div>
      {invalid ? <ErrorBox error="Конец периода должен быть позже начала."/> : <BookingTable bookings={shown} onSelect={booking => open("detail",booking)}/>}
    </section>
  </>;
}
function RoomsPage({ data, admin, open, refresh, onExpired }) {
  const [search, setSearch] = useState("");
  const [capacity, setCapacity] = useState("");
  const [category, setCategory] = useState("");
  const [filter, setFilter] = useState(false);
  const dates = useBookingDates();
  const free = useAsync(signal => filter && dates.valid ?
    get(query("/rooms/available",{checkIn: dates.from, checkOut: dates.to, category, capacity}),signal) : [],
    [filter,dates.from,dates.to,dates.valid,category,capacity,refresh],onExpired);
  const categories = [...new Set(data.rooms.map(room => room.category))];
  const rooms = (filter ? free.data || [] : data.rooms).filter(room => (!category || room.category === category) && (!capacity || room.capacity === Number(capacity)) && matches(search, room.number, room.category, roomType(room.capacity)));
  return <>
    <PageHeader title="Номерной фонд" description="Каталог номеров, вместимость, стоимость и доступность.">{admin && <Button icon="plus" onClick={() => open("room")}>Добавить номер</Button>}</PageHeader>
    <section className="panel list-panel">
      <div className="toolbar"><Search value={search} onChange={setSearch} placeholder="Поиск по номеру или категории"/><select value={category} aria-label="Категория" onChange={e => setCategory(e.target.value)}><option value="">Все категории</option>{categories.map(value => <option key={value}>{value}</option>)}</select><select aria-label="Вместимость" value={capacity} onChange={e => setCapacity(e.target.value)}><option value="">Любая вместимость</option>{Object.entries(CAPACITY).map(([id,name]) => <option key={id} value={id}>{name}</option>)}</select></div>
      <div className="toolbar room-filter"><label className="checkbox-field"><input type="checkbox" checked={filter} onChange={event => setFilter(event.target.checked)}/> Только свободные на даты</label>{filter && <DateFields {...dates}/>}<span className="result-count">Найдено: {rooms.length}</span></div>
      {filter && !dates.valid ? <ErrorBox error={dates.error}/> : filter && free.loading ? <Loading text="Проверяем доступность…"/> : filter && free.error ? <ErrorBox error={free.error} onRetry={free.refresh}/> : rooms.length ? <Table label="Номера" headers={["Номер", "Категория", "Вместимость", "Цена за ночь", "Доступ", ""]}>
        {rooms.map(room => <tr key={room.id}><td><div className="person-cell"><div className="table-room-icon"><Icon name="bed" size={20}/></div><strong>№ {room.number}</strong></div></td><td>{room.category}</td><td>{roomType(room.capacity)} · {room.capacity} мест.</td><td><strong className="nowrap">{money(room.pricePerNight)}</strong></td><td><Status status={room.active ? "confirmed" : "cancelled"} label={room.active ? (filter ? "Свободен" : "Активен") : "Закрыт"}/></td><td>{admin && <Button variant="ghost" icon="edit" onClick={() => open("room",room)}>Изменить</Button>}</td></tr>)}
      </Table> : <Empty icon="bed" title="Номера не найдены" text={data.rooms.length ? "Измените параметры поиска или даты." : admin ? "Добавьте первый номер в каталог." : "Администратор ещё не добавил номера."} action={admin && !data.rooms.length ? <Button icon="plus" onClick={() => open("room")}>Добавить номер</Button> : undefined}/>}
    </section>
  </>;
}

function GuestsPage({ data, open }) {
  const [search,setSearch] = useState("");
  const guests = data.guests.filter(g => matches(search,g.fullName,g.phone,g.email));
  return <>
    <PageHeader title="Гости" description="Карточки гостей и контактные данные."><Button icon="plus" onClick={() => open("guest")}>Добавить гостя</Button></PageHeader>
    <section className="panel list-panel"><div className="toolbar"><Search value={search} onChange={setSearch} placeholder="Поиск по ФИО, телефону или почте"/><span className="result-count">Гостей: {guests.length}</span></div>
      {guests.length ? <Table label="Гости" headers={["ФИО", "Телефон", "Email", "Бронирования", ""]}>{guests.map(g => <tr key={g.id}><td><div className="person-cell"><Avatar name={g.fullName}/><button className="table-link" onClick={() => open("guest",g)}>{g.fullName}</button></div></td><td>{g.phone || "—"}</td><td>{g.email || "—"}</td><td>{data.bookings.filter(b => b.guestId === g.id).length}</td><td><Button variant="ghost" icon="edit" onClick={() => open("guest",g)}>Изменить</Button></td></tr>)}</Table> : <Empty icon="users" title="Гости не найдены" text="Добавьте гостя или измените поиск."/>}
    </section>
  </>;
}

function BlocksPage({ rooms, refresh, notify, onExpired }) {
  const [selectedId,setSelectedId] = useState("");
  const [creating,setCreating] = useState(false);
  const [deleting,setDeleting] = useState(null);
  const room = rooms.find(r => String(r.id) === selectedId) || rooms[0];
  const blocks = useAsync(signal => room ? get("/admin/rooms/" + room.id + "/blocks",signal) : [], [room?.id,refresh],onExpired);
  const action = useAction(onExpired);
  function confirmDelete() {
    action.run(() => remove("/admin/rooms/" + room.id + "/blocks/" + deleting.id), () => {setDeleting(null); notify("Блокировка снята");});
  }
  return <>
    <PageHeader title="Блокировки номеров" description="Закрывайте номера на ремонт, обслуживание и другие периоды."><Button icon="plus" disabled={!room} onClick={() => setCreating(true)}>Заблокировать даты</Button></PageHeader>
    <section className="panel list-panel"><div className="toolbar"><Field label="Номер"><select value={room ? String(room.id) : ""} onChange={e => {setSelectedId(e.target.value); setDeleting(null);}}><option value="" disabled>Нет номеров</option>{rooms.map(r => <option key={r.id} value={r.id}>№ {r.number} · {r.category}</option>)}</select></Field>{room && <span className="neutral-tag">{roomType(room.capacity)}</span>}</div>
      {blocks.loading ? <Loading/> : blocks.error ? <ErrorBox error={blocks.error} onRetry={blocks.refresh}/> : blocks.data?.length ? <Table label="Блокировки" headers={["Период", "Причина", "Создал", ""]}>{blocks.data.map(block => <tr key={block.id}><td><strong className="nowrap">{dateLabel(block.checkIn,true)} — {dateLabel(block.checkOut,true)}</strong></td><td>{block.reason}</td><td>{block.createdBy}</td><td><Button variant="danger-outline" onClick={() => {action.setError(null);setDeleting(block);}}>Снять блокировку</Button></td></tr>)}</Table> : <Empty icon="lock" title="Нет блокировок" text="Выберите номер и заблокируйте нужные даты."/>}
    </section>
    {creating && room && <BlockForm room={room} onClose={() => setCreating(false)} onDone={notify} onExpired={onExpired}/>}
    {deleting && <Modal title="Снять блокировку?" onClose={() => setDeleting(null)} busy={action.busy}><div className="form-stack"><p>Номер № {room?.number} снова будет доступен для бронирования на период {dateLabel(deleting.checkIn)} — {dateLabel(deleting.checkOut,true)}, если нет других ограничений.</p><ErrorBox error={action.error}/><div className="modal-actions"><Button variant="secondary" disabled={action.busy} onClick={() => setDeleting(null)}>Назад</Button><Button disabled={action.busy} onClick={confirmDelete}>Снять блокировку</Button></div></div></Modal>}
  </>;
}

function EmployeesPage({ refresh, notify, onExpired }) {
  const [search,setSearch] = useState("");
  const [creating,setCreating] = useState(false);
  const employees = useAsync(signal => get("/admin/employees", signal),[refresh],onExpired);
  const list = (employees.data || []).filter(employee => matches(search,employee.username,employee.displayName,employee.email,ROLES[employee.role]));
  return <>
    <PageHeader title="Сотрудники" description="Учётные записи стойки и администраторов."><Button icon="plus" onClick={() => setCreating(true)}>Добавить сотрудника</Button></PageHeader>
    <section className="panel list-panel"><div className="toolbar"><Search value={search} onChange={setSearch} placeholder="Поиск по имени, логину или роли"/><span className="result-count">Найдено: {list.length}</span></div>
      {employees.loading ? <Loading/> : employees.error ? <ErrorBox error={employees.error} onRetry={employees.refresh}/> : list.length ? <Table label="Сотрудники" headers={["Сотрудник","Логин","Почта","Роль","Статус"]}>{list.map(e => <tr key={e.id}><td><div className="person-cell"><Avatar name={e.displayName || e.username} avatar={e.avatar}/><strong>{e.displayName || e.username}</strong></div></td><td>{e.username}</td><td>{e.email || "—"}</td><td>{ROLES[e.role]}</td><td><Status status={e.active ? "confirmed" : "cancelled"} label={e.active ? "Активен" : "Неактивен"}/></td></tr>)}</Table> : <Empty icon="shield" title="Сотрудники не найдены"/>}
    </section>
    {creating && <EmployeeForm onClose={() => setCreating(false)} onDone={notify} onExpired={onExpired}/>}
  </>;
}

export default function Staff({ section, role, navigate, refresh, notify, onExpired }) {
  const admin = role === "ADMIN";
  const [day,setDay] = useState(today());
  const [modal,setModal] = useState(null);
  const response = useAsync(async signal => {
    const [rooms,guests,bookings,stats] = await Promise.all([get("/rooms",signal),get("/guests",signal),get("/bookings",signal),get(query("/dashboard",{date:day}),signal)]);
    return {rooms,guests,bookings,stats};
  },[day,refresh],onExpired);
  function open(type, item) { setModal({type,item}); }
  const close = () => setModal(null);
  const data = response.data;
  if (!data && response.loading) return <Loading/>;
  if (!data && response.error) return <ErrorBox error={response.error} onRetry={response.refresh}/>;
  if (!data) return null;
  const props = {data,open};
  return <>
    <ErrorBox error={response.error} onRetry={response.refresh}/>
    {response.loading && <div className="small-loading" role="status"><span className="spinner"/> Обновляем данные…</div>}
    {section === "overview" && <Dashboard {...props} day={day} setDay={setDay} navigate={navigate}/>}
    {section === "bookings" && <BookingsPage {...props}/>}
    {section === "rooms" && <RoomsPage {...props} admin={admin} refresh={refresh} onExpired={onExpired}/>}
    {section === "guests" && <GuestsPage {...props}/>}
    {section === "blocks" && admin && <BlocksPage rooms={data.rooms} refresh={refresh} notify={notify} onExpired={onExpired}/>}
    {section === "employees" && admin && <EmployeesPage refresh={refresh} notify={notify} onExpired={onExpired}/>}
    {modal?.type === "room" && admin && <RoomForm item={modal.item} onClose={close} onDone={notify} onExpired={onExpired}/>}
    {modal?.type === "guest" && <GuestForm item={modal.item} onClose={close} onDone={notify} onExpired={onExpired}/>}
    {["reserve","move"].includes(modal?.type) && <ReservationForm key={modal.type + (modal.item?.id || "")} item={modal.item} rooms={data.rooms} guests={data.guests} day={day} onClose={close} onDone={notify} onExpired={onExpired}/>}
    {modal?.type === "detail" && <BookingDetail booking={modal.item} onClose={close} onMove={booking => open("move",booking)} onDone={notify} onExpired={onExpired}/>}
  </>;
}
