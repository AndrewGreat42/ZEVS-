import { useEffect, useRef, useState } from "react";
import { CalendarDays, ArrowLeft, ArrowRight, X, ChevronDown, Trash2 } from "lucide-react";
import { useFormChanges, useUnsaved } from "./Unsaved";
import PhoneField from "./PhoneField";
import { StayButtons, StayForm, StayHistory, StayLink, stayTitles } from "./Stay";
import { api } from "./api";
import { DateField, DateRange, useToday } from "./Calendar";
import {
  switchDemo,
  practice,
  validPeriod,
  overlaps,
  matches,
  states,
  transitions,
  canMove,
  datePlus,
  nights,
  displayDate,
  free,
  money,
} from "./lib";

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
function Entity({ room, item, save, close, guests, setChanged }) {
  const form = useFormChanges(setChanged);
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
    <form ref={form} onSubmit={submit}>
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
            placeholder="Фамилия, имя, отчество"
            autoComplete="name"
          />
          <PhoneField initial={item?.phone} required guests={guests} guestId={item?.id} />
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
      <div className="pair">
        <button type="button" onClick={close}>
          Отмена
        </button>
        <button className="primary">Сохранить</button>
      </div>
    </form>
  );
}

async function availableRooms(start, end, item) {
  const params = "?checkIn=" + start + "&checkOut=" + end;
  const rooms = await api("/rooms/available" + params);
  if (!item || !overlaps(item, start, end) || rooms.some((r) => r.id === item.roomId)) return rooms;
  // При переносе отдельно проверяем исходный номер без текущей брони.
  const [inventory, bookings] = await Promise.all([api("/rooms"), api("/bookings" + params)]);
  const original = free(
    inventory.filter((r) => r.id === item.roomId),
    bookings,
    start,
    end,
    item.id,
  );
  return [...original, ...rooms];
}

function Reserve({ data, day, item, save, open, draft, expire, clearError, close, setChanged }) {
  const [checkIn, setIn] = useState(item?.checkIn ?? draft?.checkIn ?? day);
  const [checkOut, setOut] = useState(item?.checkOut ?? draft?.checkOut ?? datePlus(day, 1));
  const [roomId, setRoom] = useState(item?.roomId || draft?.roomId || "");
  const [guestId, setGuest] = useState(draft?.guestId || "");
  const [query, setQuery] = useState(draft?.query || "");
  const guests = data.guests.filter((g) => matches(query.trim().toLowerCase(), g.fullName, g.phone));
  const guestSelected = guests.some((g) => g.id === guestId);
  const [retry, setRetry] = useState(0);
  const initial = useRef(draft?.initial ?? { roomId, checkIn, checkOut, guestId, query });
  const original = initial.current;
  const changed =
    checkIn !== original.checkIn ||
    checkOut !== original.checkOut ||
    roomId !== original.roomId ||
    guestId !== original.guestId ||
    query !== original.query;
  useEffect(() => setChanged(changed), [changed, setChanged]);
  const values = { roomId, checkIn, checkOut, guestId, query, initial: original, changed };
  const addGuest = () => open("guest", null, values);
  const [options, setOptions] = useState(null);
  const [error, setError] = useState("");
  const total = nights(checkIn, checkOut);
  const valid = validPeriod(checkIn, checkOut);
  useEffect(() => {
    let current = true;
    setOptions(null);
    setError("");
    if (valid) {
      availableRooms(checkIn, checkOut, item)
        .then((list) => {
          if (!current) return;
          setOptions(list);
          // Не подменяем выбранный номер, даже если его только что заняли.
          if (!initial.current.roomId && list.length) initial.current.roomId = list[0].id;
          setRoom((id) => id || list[0]?.id || "");
        })
        .catch((err) => {
          if (!current) return;
          if (err.status === 401) return expire();
          setError(err.message);
        });
    }
    return () => {
      current = false;
    };
  }, [checkIn, checkOut, valid, data, item, retry, expire]);
  const selected = options?.find((r) => r.id === roomId);
  function rate(room) {
    if (room.id === item?.roomId) {
      return item.nightlyRate ?? item.totalAmount / nights(item.checkIn, item.checkOut);
    }
    return room.pricePerNight;
  }
  const amount = valid && selected ? (Math.round(rate(selected) * 100) * total) / 100 : 0;
  if (!data.rooms.some((r) => r.active))
    return (
      <div className="stack">
        <p>Для бронирования нужен активный номер. Его добавляет администратор.</p>
        {data.admin && (
          <button className="primary" onClick={() => open("room", null, values)}>
            Добавить номер
          </button>
        )}
      </div>
    );
  if (!data.guests.length)
    return (
      <div className="stack">
        <p>Сначала сохраните карточку гостя.</p>
        <button className="primary" onClick={addGuest}>
          Добавить гостя
        </button>
      </div>
    );
  function submit(e) {
    e.preventDefault();
    if (!valid || !selected || (!item && !guestSelected)) return;
    const payload = { checkIn, checkOut, roomId };
    if (!item) payload.guestId = guestId;
    save(
      "/bookings" + (item ? "/" + item.id : ""),
      payload,
      item ? "Бронь перенесена" : "Бронь создана",
      item ? "PUT" : "POST",
    );
  }
  return (
    <form onSubmit={submit} onChange={clearError}>
      {item ? (
        <div>
          <strong>{item.fullName}</strong>
          <small>
            Исходная бронь · № {item.number} · {displayDate(item.checkIn, true)} —{" "}
            {displayDate(item.checkOut, true)}
          </small>
        </div>
      ) : (
        <>
          <div className="guest-field">
            <div className="row spread">
              <label htmlFor="find-guest">Гость</label>
              <button type="button" className="link" onClick={addGuest}>
                + Добавить нового гостя
              </button>
            </div>
            <input
              id="find-guest"
              type="search"
              autoComplete="off"
              placeholder="Поиск по ФИО или телефону"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setGuest("");
              }}
            />
            <Choice
              name="guestId"
              aria-label="Выбор гостя"
              disabled={!guests.length}
              value={guestId}
              onChange={(e) => setGuest(Number(e.target.value))}
            >
              <option value="" disabled>
                {guests.length ? "Выберите гостя" : "Гость не найден"}
              </option>
              {guests.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.fullName} · {g.phone}
                </option>
              ))}
            </Choice>
          </div>
        </>
      )}
      <div className="pair">
        <DateRange
          dates={[checkIn, checkOut]}
          required
          names={["checkIn", "checkOut"]}
          labels={["Заезд", "Выезд"]}
          set={([start, end]) => {
            clearError();
            if (start !== checkIn || end !== checkOut) setOptions(null);
            setIn(start);
            setOut(end);
          }}
        />
      </div>
      {!valid ? (
        <p role="alert" className="error">
          Выезд должен быть позже заезда.
        </p>
      ) : error ? (
        <div role="alert" className="error">
          {error}
          <button type="button" className="link" onClick={() => setRetry((n) => n + 1)}>
            Проверить ещё раз
          </button>
        </div>
      ) : (
        <Choice
          name="roomId"
          label="Свободный номер"
          value={selected?.id ?? ""}
          disabled={!options?.length}
          onChange={(e) => setRoom(Number(e.target.value))}
        >
          {options?.length > 0 && !selected && (
            <option value="" disabled>
              Выберите другой номер
            </option>
          )}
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
      {valid && options?.length === 0 && (
        <p role="status">На весь выбранный период свободных номеров нет. Попробуйте другие даты.</p>
      )}
      {valid && options?.length > 0 && !!roomId && !selected && (
        <p role="status" className="error">
          Выбранный номер недоступен. Измените даты или выберите другой номер.
        </p>
      )}
      {valid && selected && item && (
        <small className="rate-note">
          {selected.id === item.roomId
            ? "Номер тот же. Сохраняется тариф исходной брони."
            : "Номер изменён. Применяется текущий тариф нового номера."}
        </small>
      )}
      {valid && selected && (
        <div className="row spread bill">
          <span>
            Ночей · {total} × {money(rate(selected))}
          </span>
          <b>{money(amount)}</b>
        </div>
      )}
      <div className="pair">
        <button type="button" onClick={close}>
          Отмена
        </button>
        <button
          className="primary"
          disabled={!selected || !valid || (!item && !guestSelected) || amount > 9999999999.99}
        >
          {item ? "Сохранить перенос" : "Создать бронь"}
        </button>
      </div>
      {amount > 9999999999.99 && (
        <p className="error">Сумма превышает допустимый предел. Проверьте срок и тариф.</p>
      )}
    </form>
  );
}

function AfterCheckout({ item, expire }) {
  const start = item.checkOut;
  const min = datePlus(start, 1);
  const [end, setEnd] = useState(min);
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let current = true;
    setResult(null);
    if (validPeriod(start, end)) {
      availableRooms(start, end)
        .then((rooms) => {
          if (current) setResult({ available: rooms.some((r) => r.id === item.roomId) });
        })
        .catch((e) => {
          if (!current) return;
          if (e.status === 401) return expire();
          setResult({ error: e.message });
        });
    }
    return () => {
      current = false;
    };
  }, [start, end, expire, item.roomId, retry]);
  return (
    <div className="stack">
      <strong>
        Номер {item.number} · с {displayDate(start, true)}
      </strong>
      <DateField
        name="afterStay"
        required
        label="До какой даты"
        min={min}
        range={[start, end]}
        value={end}
        onChange={setEnd}
      />
      {!validPeriod(start, end) ? (
        <p className="error" role="alert">
          Выберите дату позже текущего выезда.
        </p>
      ) : result?.error ? (
        <div className="error" role="alert">
          {result.error}
          <button className="link" onClick={() => setRetry((n) => n + 1)}>
            Повторить
          </button>
        </div>
      ) : (
        <p role="status">
          {!result
            ? "Проверяем доступность…"
            : result.available
              ? "Номер свободен на весь период."
              : "На выбранный период номер недоступен."}
        </p>
      )}
      <small>Это только проверка. Бронь и дата выезда остаются без изменений.</small>
    </div>
  );
}

function Booking({ item, save, open, data, setStep }) {
  const [action, label, target] = transitions[item.status] || [];

  const today = useToday();
  const checked = item.status === "CHECKED_IN";
  const wrongDate = action === "check-in" && (today < item.checkIn || today >= item.checkOut);
  const change = (key, message) => save(`/bookings/${item.id}/${key}`, {}, message);
  return (
    <div className="stack">
      <div className="row spread">
        <div>
          <strong>{item.fullName}</strong>
          <small>{data.people.get(item.guestId)?.phone}</small>
        </div>
        <Badge item={item} />
      </div>
      <p className="row">
        <CalendarDays size={18} />
        {displayDate(item.checkIn, true)} <ArrowRight size={15} /> {displayDate(item.checkOut, true)}
      </p>
      <div className="row spread bill">
        <span>
          Номер {item.number}
          <small>
            {item.checkIn === item.checkOut ? "По тарифу" : "Ночей"} ·{" "}
            {Math.max(1, nights(item.checkIn, item.checkOut))} × {money(item.nightlyRate)}
          </small>
        </span>
        <b>{money(item.totalAmount)}</b>
      </div>
      {checked && data.stayActions && <StayButtons item={item} setStep={setStep} />}
      {checked && !data.stayActions && (
        <div className="stay-help">
          <p>
            Этот сервер поддерживает только плановый выезд. Изменение срока и отмена заселения недоступны.
          </p>
          {item.checkOut < "9999-12-31" && (
            <button className="link" onClick={() => setStep("after")}>
              Проверить даты после выезда <ArrowRight size={16} />
            </button>
          )}
        </div>
      )}
      {wrongDate && (
        <p role="status">
          {today < item.checkIn
            ? "Заселить гостя можно с " + displayDate(item.checkIn, true) + "."
            : "Период проживания закончился."} Если даты изменились, перенесите бронь.
        </p>
      )}
      {action && !wrongDate && !(checked && data.stayActions) && (
        <button className="primary" onClick={() => change(action, states[target])}>
          {label}
        </button>
      )}
      {data.stayActions && (item.stayVersion > 0 || checked) && <StayLink setStep={setStep} />}
      {canMove(item) && (
        <div className="pair">
          <button onClick={() => open("move", item)}>Перенести</button>
          <button className="danger" onClick={() => setStep("cancel")}>
            Отменить бронь
          </button>
        </div>
      )}
    </div>
  );
}
export function Editor({ modal, close, back, open, data, day, mutate, expire }) {
  const [step, setStep] = useState("");
  const [changed, setChanged] = useState(false);
  const hasDraft = !!modal.draft?.changed && ["guest", "room"].includes(modal.type);
  const { requestClose, confirmation } = useUnsaved(changed || hasDraft);
  const closeAll = () => requestClose(close);
  const goBack = step
    ? () => {
        const leave = () => {
          setError("");
          setStep("");
          if (step !== "delete") setChanged(false);
        };
        if (step === "delete") leave();
        else requestClose(leave, changed);
      }
    : back
      ? () => requestClose(back, changed)
      : null;
  const ref = useRef();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  const { type, id } = modal;
  let records = data.bookings;
  if (type === "room") records = data.rooms;
  if (type === "guest") records = data.guests;
  const item = id && records.find((r) => r.id === id);
  const linked = type === "guest" && item && data.bookings.some((b) => b.guestId === id);
  const titles = {
    ...stayTitles,
    room: id ? "Изменить номер" : "Добавить номер",
    guest: id ? "Карточка гостя" : "Добавить гостя",
    reserve: "Новая бронь",
    move: "Перенос брони",
    detail: "Бронь № " + id,
    demoSettings: practice ? "Своя гостиница" : "Деморежим",
    reset: practice ? "Очистить тренировку?" : "Сбросить демоданные?",
    delete: "Удалить гостя?",
    cancel: "Отменить бронь?",
    after: "Даты после выезда",
  };
  const title = titles[step || type];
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
        if (!busy) (goBack || closeAll)();
      }}
      onClick={(e) => {
        if (!busy && e.target === ref.current) (goBack || closeAll)();
      }}
    >
      <div className="editor">
        {goBack && (
          <button className="link go-back" disabled={busy} onClick={goBack}>
            <ArrowLeft size={17} /> Назад
          </button>
        )}
        <div className="row spread">
          <h2 id="editor-title">{title}</h2>
          <button aria-label="Закрыть" className="icon" disabled={busy} onClick={closeAll}>
            <X />
          </button>
        </div>
        <fieldset disabled={busy}>
          {id && !item && <p role="alert">Запись больше недоступна.</p>}
          {(!id || item) && ["room", "guest"].includes(type) && (
            <div hidden={step === "delete"}>
              <Entity
                room={type === "room"}
                item={item}
                save={save}
                close={goBack || closeAll}
                setChanged={setChanged}
                guests={data.guests}
              />
              {type === "guest" && item && (
                <div className="delete-guest">
                  {linked ? (
                    <small>
                      Удаление недоступно. У гостя есть бронирования, которые нужно сохранить в истории.
                    </small>
                  ) : data.canDeleteGuests ? (
                    <button
                      type="button"
                      className="link"
                      onClick={() => {
                        setError("");
                        setStep("delete");
                      }}
                    >
                      <Trash2 size={16} />
                      Удалить гостя
                    </button>
                  ) : (
                    <small>Эта версия сервера не поддерживает удаление гостей.</small>
                  )}
                </div>
              )}
            </div>
          )}
          {step === "delete" && item && (
            <div className="stack">
              <div>
                <strong>{item.fullName}</strong>
                <small>{item.phone}</small>
              </div>
              {linked ? (
                <p>Появилась связанная бронь. Удаление недоступно.</p>
              ) : (
                <>
                  <p>Карточка и контактные данные будут удалены без возможности восстановления.</p>
                  <div className="pair">
                    <button type="button" onClick={goBack}>
                      Отмена
                    </button>
                    <button
                      type="button"
                      className="danger"
                      onClick={() => save("/guests/" + id, undefined, "Гость удалён", "DELETE")}
                    >
                      Да, удалить
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
          {type === "move" && item && !canMove(item) && (
            <p role="status">Статус изменился. Перенос недоступен.</p>
          )}
          {(type === "reserve" || (type === "move" && item && canMove(item))) && (
            <Reserve
              data={data}
              day={day}
              item={item}
              save={save}
              open={open}
              draft={modal.draft}
              expire={expire}
              close={goBack || closeAll}
              setChanged={setChanged}
              clearError={() => setError("")}
            />
          )}
          {type === "detail" &&
            item &&
            (!step ? (
              <Booking item={item} save={save} open={open} data={data} setStep={setStep} />
            ) : step === "events" ? (
              <StayHistory item={item} expire={expire} />
            ) : stayTitles[step] ? (
              <StayForm
                item={item}
                step={step}
                save={save}
                expire={expire}
                setChanged={setChanged}
                clearError={() => setError("")}
              />
            ) : step === "after" ? (
              <AfterCheckout item={item} expire={expire} />
            ) : (
              <div className="stack">
                <p>
                  {item.fullName} · № {item.number} · {displayDate(item.checkIn, true)} —{" "}
                  {displayDate(item.checkOut, true)}
                </p>
                <p>Номер освободится. Запись останется в истории.</p>
                {canMove(item) ? (
                  <button
                    className="danger"
                    onClick={() => save("/bookings/" + item.id + "/cancel", {}, "Бронь отменена")}
                  >
                    Да, отменить
                  </button>
                ) : (
                  <p role="alert">Статус изменился. Отмена недоступна.</p>
                )}
              </div>
            ))}
          {type === "demoSettings" && (
            <div className="stack">
              <p>
                {practice
                  ? "Ваша тренировка сохраняется в этом браузере отдельно от учебного примера."
                  : "Можно начать с пустой гостиницы. Пример с готовыми бронированиями сохранится отдельно."}
              </p>
              <button className="primary" onClick={switchDemo}>
                {practice ? "Вернуться к примеру" : "Своя гостиница с нуля"}
              </button>
              <button onClick={() => open("reset")}>
                {practice ? "Очистить тренировку" : "Сбросить демоданные"}
              </button>
            </div>
          )}
          {type === "reset" && (
            <div className="stack">
              <p>
                {practice
                  ? "Номера, гости и брони вашей тренировки будут удалены. Учебный пример сохранится."
                  : "Учебный пример вернётся к исходным данным. Ваша тренировка сохранится."}
              </p>
              <button onClick={close}>Отмена</button>
              <button
                className="primary"
                onClick={() =>
                  save("/reset", {}, practice ? "Тренировка очищена" : "Учебные данные восстановлены")
                }
              >
                Сбросить данные
              </button>
            </div>
          )}
        </fieldset>
        {confirmation}
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
      </div>
    </dialog>
  );
}
