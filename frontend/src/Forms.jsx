import { useEffect, useRef, useState } from "react";
import { CalendarDays, ArrowRight, X, ChevronDown } from "lucide-react";
import { api } from "./api";
import { states, transitions, canMove, datePlus, nights, displayDate, free, money } from "./lib";

export function Badge({ item }) {
  return <span className={"badge " + item.status}>{states[item.status]}</span>;
}
function Field({ label, type = "text", ...props }) {
  return (
    <label>
      {label}
      <input type={type} required {...props} />
    </label>
  );
}
function Choice({ label, children, ...props }) {
  return (
    <label>
      {label}
      <div className="choose">
        <select required {...props}>
          {children}
        </select>
        <ChevronDown />
      </div>
    </label>
  );
}
function Entity({ room, item, save }) {
  const type = room ? "rooms" : "guests";
  function submit(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    for (const k of Object.keys(values)) values[k] = values[k].trim();
    if (room) {
      values.active = Boolean(values.active);
      values.pricePerNight = Number(values.pricePerNight);
      values.capacity = Number(values.capacity);
    }
    save(
      "/" + type + (item ? "/" + item.id : ""),
      values,
      item ? "Изменения сохранены" : room ? "Номер добавлен" : "Гость добавлен",
      item ? "PUT" : "POST",
    );
  }
  return (
    <form onSubmit={submit}>
      {room ? (
        <>
          <div className="pair">
            <Field
              label="Номер"
              name="number"
              maxLength={16}
              pattern=".*\S.*"
              placeholder="101"
              defaultValue={item?.number}
            />
            <Field
              label="Вместимость"
              type="number"
              min="1"
              max="2147483647"
              name="capacity"
              defaultValue={item?.capacity ?? 2}
            />
          </div>
          <Field
            label="Категория"
            name="category"
            pattern=".*\S.*"
            maxLength={40}
            defaultValue={item?.category ?? "Стандарт"}
          />
          <Field
            label="Цена за ночь, ₽"
            name="pricePerNight"
            type="number"
            min="0.01"
            step="0.01"
            max="9999999999.99"
            placeholder="3 500"
            defaultValue={item?.pricePerNight}
          />
          <label className="check">
            <input type="checkbox" name="active" defaultChecked={item?.active ?? true} />
            Активен для бронирования
          </label>
        </>
      ) : (
        <>
          <Field
            label="ФИО"
            name="fullName"
            pattern=".*\S.*"
            maxLength={160}
            defaultValue={item?.fullName}
            placeholder="Имя и фамилия"
          />
          <Field
            label="Телефон"
            type="tel"
            name="phone"
            pattern=".*\S.*"
            maxLength={40}
            defaultValue={item?.phone}
            placeholder="+7 (000) 000-00-00"
          />
          <Field
            label="Электронная почта"
            type="email"
            name="email"
            maxLength={160}
            required={false}
            defaultValue={item?.email}
            placeholder="Необязательно"
          />
        </>
      )}
      <button className="primary">Сохранить</button>
    </form>
  );
}

function Reserve({ data, day, item, save, open }) {
  const [checkIn, setIn] = useState(item?.checkIn || day);
  const [checkOut, setOut] = useState(item?.checkOut || datePlus(day, 1));
  const [roomId, setRoom] = useState(item?.roomId || "");
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");
  const total = nights(checkIn, checkOut);
  const valid = total > 0;
  useEffect(() => {
    let current = true;
    setOptions(null);
    setError("");
    if (valid) {
      api(`/rooms/available?checkIn=${checkIn}&checkOut=${checkOut}`)
        .then((list) => {
          if (!current) return;
          // On a move the original room can overlap only the booking we are editing.
          if (item && !list.some((r) => r.id === item.roomId)) {
            const original = free(data.rooms, data.bookings, checkIn, checkOut, item.id).find(
              (r) => r.id === item.roomId,
            );
            if (original) list = [original, ...list];
          }
          setOptions(list);
          setRoom((id) => list.find((r) => r.id === id)?.id || list[0]?.id || "");
        })
        .catch((err) => {
          if (current) setError(err.message);
        });
    }
    return () => {
      current = false;
    };
  }, [checkIn, checkOut, valid, data, item]);
  const selected = options?.find((r) => r.id === roomId);
  const rate = (room) =>
    room.id === item?.roomId
      ? (item.nightlyRate ?? item.totalAmount / nights(item.checkIn, item.checkOut))
      : room.pricePerNight;
  const amount = valid && selected ? (Math.round(rate(selected) * 100) * total) / 100 : 0;
  if (!data.rooms.some((r) => r.active))
    return (
      <div className="stack">
        <p>Для бронирования нужен активный номер. Его добавляет администратор.</p>
        {data.admin && (
          <button className="primary" onClick={() => open("room")}>
            Добавить номер
          </button>
        )}
      </div>
    );
  if (!data.guests.length)
    return (
      <div className="stack">
        <p>Сначала сохраните карточку гостя.</p>
        <button className="primary" onClick={() => open("guest")}>
          Добавить гостя
        </button>
      </div>
    );
  function submit(e) {
    e.preventDefault();
    if (!valid || !selected) return;
    const payload = { checkIn, checkOut, roomId };
    if (!item) payload.guestId = Number(e.currentTarget.elements.guestId.value);
    save(
      "/bookings" + (item ? "/" + item.id : ""),
      payload,
      item ? "Бронь перенесена" : "Бронь создана",
      item ? "PUT" : "POST",
    );
  }
  return (
    <form onSubmit={submit}>
      {item ? (
        <strong>{item.fullName}</strong>
      ) : (
        <Choice name="guestId" label="Гость">
          {data.guests.map((g) => (
            <option key={g.id} value={g.id}>
              {g.fullName} · {g.phone}
            </option>
          ))}
        </Choice>
      )}
      <div className="pair">
        <Field
          type="date"
          name="checkIn"
          label="Заезд"
          value={checkIn}
          onChange={(e) => {
            const d = e.target.value;
            setIn(d);
            if (d && (!checkOut || d >= checkOut)) setOut(datePlus(d, 1));
          }}
        />
        <Field
          type="date"
          name="checkOut"
          label="Выезд"
          value={checkOut}
          onChange={(e) => setOut(e.target.value)}
        />
      </div>
      {!valid ? (
        <p className="error">Выезд должен быть позже заезда.</p>
      ) : error ? (
        <p className="error">{error}</p>
      ) : (
        <Choice
          name="roomId"
          label="Свободный номер"
          value={roomId}
          disabled={!options?.length}
          onChange={(e) => setRoom(Number(e.target.value))}
        >
          {!options?.length && (
            <option value="">{options ? "Нет свободных номеров" : "Проверяем доступность…"}</option>
          )}
          {options?.map((r) => (
            <option key={r.id} value={r.id}>
              № {r.number} · {r.category} · {money(rate(r))} / ночь
            </option>
          ))}
        </Choice>
      )}
      {valid && selected && (
        <div className="row spread bill">
          <span>
            Ночей · {total} × {money(rate(selected))}
          </span>
          <b>{money(amount)}</b>
        </div>
      )}
      <button className="primary" disabled={!selected || !valid || amount > 9999999999.99}>
        {item ? "Сохранить перенос" : "Создать бронь"}
      </button>
      {amount > 9999999999.99 && (
        <p className="error">Сумма превышает допустимый предел. Проверьте срок и тариф.</p>
      )}
    </form>
  );
}

function Booking({ item, save, open }) {
  const [action, label, target] = transitions[item.status] || [];
  const [cancel, setCancel] = useState(false);
  const change = (key, message) => save(`/bookings/${item.id}/${key}`, {}, message);
  return (
    <div className="stack">
      <div className="row spread">
        <strong>{item.fullName}</strong>
        <Badge item={item} />
      </div>
      <p className="row">
        <CalendarDays size={18} />
        {displayDate(item.checkIn, true)} <ArrowRight size={15} /> {displayDate(item.checkOut, true)}
      </p>
      <div className="row spread bill">
        <span>
          Номер {item.number} · ночей {nights(item.checkIn, item.checkOut)}
        </span>
        <b>{money(item.totalAmount)}</b>
      </div>
      {cancel ? (
        <>
          <p>Отменить бронь и освободить номер? Запись останется в истории.</p>
          <div className="pair">
            <button onClick={() => setCancel(false)}>Назад</button>
            <button className="danger" onClick={() => change("cancel", "Бронь отменена")}>
              Да, отменить
            </button>
          </div>
        </>
      ) : (
        <>
          {action && (
            <button className="primary" onClick={() => change(action, states[target])}>
              {label}
            </button>
          )}
          {canMove(item) && (
            <div className="pair">
              <button onClick={() => open("move", item)}>Перенести</button>
              <button className="danger" onClick={() => setCancel(true)}>
                Отменить бронь
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
export function Editor({ modal, close, open, data, day, mutate }) {
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const { type, id } = modal;
  const item =
    id && data[type === "room" ? "rooms" : type === "guest" ? "guests" : "bookings"].find((r) => r.id === id);
  const title = {
    room: id ? "Изменить номер" : "Добавить номер",
    guest: id ? "Карточка гостя" : "Добавить гостя",
    reserve: "Новая бронь",
    move: "Перенос брони",
    detail: "Бронь № " + id,
    reset: "Сбросить демоданные?",
  }[type];
  async function save(...args) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await mutate(...args);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="editor-title"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) close();
      }}
    >
      <div className="editor">
        <div className="row spread">
          <h2 id="editor-title">{title}</h2>
          <button aria-label="Закрыть" className="icon" disabled={busy} onClick={close}>
            <X />
          </button>
        </div>
        <fieldset disabled={busy}>
          {["room", "guest"].includes(type) && <Entity room={type === "room"} item={item} save={save} />}
          {["reserve", "move"].includes(type) && (
            <Reserve data={data} day={day} item={item} save={save} open={open} />
          )}
          {type === "detail" && <Booking item={item} save={save} open={open} />}
          {type === "reset" && (
            <div className="stack">
              <p>Сделанные в этом браузере изменения будут заменены исходными учебными данными.</p>
              <button className="primary" onClick={() => save("/reset", {}, "Учебные данные восстановлены")}>
                Сбросить данные
              </button>
            </div>
          )}
        </fieldset>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}
