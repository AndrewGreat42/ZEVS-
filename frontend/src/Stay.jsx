import { useEffect, useState } from "react";
import { CalendarClock, History, Undo2 } from "lucide-react";
import { api } from "./api";
import { DateField, useToday } from "./Calendar";
import { displayDate, money, stayTotal, datePlus, nights, validPeriod } from "./lib";

export const stayTitles = {
  extend: "Продлить проживание",
  "undo-check-in": "Отменить заселение?",
  "early-check-out": "Досрочный выезд",
  "check-out": "Оформить выезд?",
  events: "История проживания",
};

const messages = {
  "check-in": "Гость заселён",
  "undo-check-in": "Заселение отменено",
  extend: "Проживание продлено",
  "early-check-out": "Оформлен досрочный выезд",
  "check-out": "Выезд оформлен",
};

export function StayButtons({ item, setStep }) {
  const day = useToday();
  const early = day < item.checkOut;
  return (
    <div className="stay-buttons">
      {item.checkOut < "9999-12-31" && (
        <button onClick={() => setStep("extend")}>
          <CalendarClock size={17} /> Продлить проживание
        </button>
      )}
      {day >= item.checkIn && (
        <button className="primary" onClick={() => setStep(early ? "early-check-out" : "check-out")}>
          {early ? "Досрочный выезд" : "Оформить выезд"}
        </button>
      )}
      {item.checkedInOn === day ? (
        <button className="link danger" onClick={() => setStep("undo-check-in")}>
          <Undo2 size={16} /> Отменить заселение
        </button>
      ) : (
        <small>Заселение можно отменить только в день оформления.</small>
      )}
    </div>
  );
}

export function StayHistory({ item, expire }) {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api("/bookings/" + item.id + "/events")
      .then((list) => {
        if (active) setEvents(list);
      })
      .catch((e) => {
        if (!active) return;
        if (e.status === 401) expire();
        else setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [item.id, expire, retry]);
  if (error)
    return (
      <div className="stack">
        <p role="alert" className="error">
          {error}
        </p>
        <button
          onClick={() => {
            setError("");
            setRetry(retry + 1);
          }}
        >
          Повторить
        </button>
      </div>
    );
  if (!events) return <p role="status">Загружаем историю…</p>;
  if (!events.length) return <p>Действий с проживанием пока нет.</p>;
  return (
    <div className="stack">
      <strong>
        {item.fullName} · Бронь № {item.id}
      </strong>
      {events.map((e) => (
        <div className="stay-event" key={e.id}>
          <strong>{messages[e.action]}</strong>
          <small>
            {new Date(e.happenedAt).toLocaleString("ru-RU", {
              dateStyle: "short",
              timeStyle: "short",
              timeZone: "Europe/Moscow",
            })}{" "}
            МСК · {e.username}
          </small>
          {e.reason && <p>{e.reason}</p>}
          {e.oldEnd !== e.newEnd && (
            <p>
              {displayDate(e.oldEnd, true)} → {displayDate(e.newEnd, true)}
              <br />
              {money(e.oldTotal)} → {money(e.newTotal)}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

export function StayLink({ setStep }) {
  return (
    <button className="link stay-history" onClick={() => setStep("events")}>
      <History size={16} />
      История проживания
    </button>
  );
}

export function StayForm({ item, step, save, expire, setChanged, clearError }) {
  const [version] = useState(item.stayVersion ?? 0);
  const day = useToday();
  const extend = step === "extend",
    undo = step === "undo-check-in",
    early = step === "early-check-out";
  const min = extend ? datePlus(item.checkOut > day ? item.checkOut : day, 1) : item.checkOut;
  const [end, setEnd] = useState(early ? day : min);
  const [reason, setReason] = useState("");
  const [other, setOther] = useState("");
  const [retry, setRetry] = useState(0);
  const [result, setResult] = useState(null);
  const stale =
    (early && end !== day) ||
    (undo && item.checkedInOn !== day) ||
    item.status !== "CHECKED_IN" ||
    version !== (item.stayVersion ?? 0);
  const valid = validPeriod(item.checkOut, end) && end > day;
  const total = stayTotal(item, end);
  const reasonText = reason === "Другое" ? other.trim() : reason;
  const changed = !stale && (undo ? !!reason : extend && end !== min);
  useEffect(() => setChanged(changed), [changed, setChanged]);
  useEffect(() => {
    if (!extend || !valid || stale) return;
    let current = true;
    setResult(null);
    api("/rooms/available?checkIn=" + item.checkOut + "&checkOut=" + end)
      .then((rooms) => {
        if (current) setResult({ end, available: rooms.some((r) => r.id === item.roomId) });
      })
      .catch((e) => {
        if (!current) return;
        if (e.status === 401) expire();
        else setResult({ end, error: e.message });
      });
    return () => {
      current = false;
    };
  }, [extend, valid, stale, item, end, retry, expire]);
  if (stale)
    return <p role="alert">Данные брони изменились. Вернитесь в карточку и проверьте даты и статус.</p>;
  const available = result?.end === end && result.available;
  const disabled = undo ? !reasonText : extend ? !valid || !available || total > 9999999999.99 : false;
  function submit(e) {
    e.preventDefault();
    if (!disabled)
      save(
        "/bookings/" + item.id + "/stay",
        { action: step, version, checkOut: end, reason: reasonText },
        messages[step],
      );
  }
  return (
    <form onSubmit={submit} className="stay-form" onChange={clearError}>
      <div>
        <strong>
          {item.fullName} · № {item.number}
        </strong>
        <small>
          По брони · {displayDate(item.checkIn, true)} — {displayDate(item.checkOut, true)}
        </small>
      </div>
      {undo ? (
        <>
          <p>
            Бронь вернётся в статус «Подтверждена». Номер останется забронированным. При отказе гостя отмените
            саму бронь отдельно.
          </p>
          <label>
            Причина отмены
            <select name="reason" required value={reason} onChange={(e) => setReason(e.target.value)}>
              <option value="">Выберите причину</option>
              {["Ошибка сотрудника", "Отказ гостя от заселения", "Замена номера", "Другое"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          {reason === "Другое" && (
            <label>
              Уточните причину
              <input
                name="otherReason"
                required
                maxLength={240}
                value={other}
                onChange={(e) => setOther(e.target.value)}
              />
            </label>
          )}
        </>
      ) : (
        <>
          {extend ? (
            <>
              <DateField
                name="newEnd"
                label="Новая дата выезда"
                required
                min={min}
                range={[item.checkOut, end]}
                value={end}
                onChange={(d) => {
                  clearError();
                  if (end !== d) setResult(null);
                  setEnd(d);
                }}
              />
              {result?.error ? (
                <div className="error" role="alert">
                  {result.error}
                  <button className="link" type="button" onClick={() => setRetry(retry + 1)}>
                    Проверить ещё раз
                  </button>
                </div>
              ) : (
                <p role="status" className={result && !available ? "error" : ""}>
                  {!result
                    ? "Проверяем доступность…"
                    : available
                      ? "Номер свободен на весь дополнительный срок."
                      : "Номер недоступен на эти даты. Выберите другой срок."}
                </p>
              )}
            </>
          ) : early ? (
            <p>
              Выезд сегодня, {displayDate(day, true)}. Номер освободится сразу.{" "}
              {day === item.checkIn
                ? "При выезде в день заезда оплачивается одна ночь. Если гость не заселялся, отмените заселение."
                : "Стоимость пересчитана по исходному тарифу."}
            </p>
          ) : (
            <p>Подтвердите выезд. Бронь останется в истории.</p>
          )}
          {(!extend || available) && (
            <div className="bill">
              {end !== item.checkOut && <small>Было · {money(item.totalAmount)}</small>}
              <div className="row spread">
                <span>Стоимость проживания</span>
                <b>{money(total)}</b>
              </div>
              <small>
                По тарифу · {Math.max(1, nights(item.checkIn, end))} × {money(item.nightlyRate)}
              </small>
            </div>
          )}
          {total > 9999999999.99 && (
            <p className="error" role="alert">
              Сумма превышает допустимый предел.
            </p>
          )}
        </>
      )}
      <button type="submit" className={undo ? "danger" : "primary"} disabled={disabled}>
        {undo ? "Да, отменить заселение" : extend ? "Подтвердить продление" : "Подтвердить выезд"}
      </button>
    </form>
  );
}
