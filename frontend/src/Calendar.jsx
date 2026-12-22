import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, X } from "lucide-react";
import { datePlus, displayDate, today, validDate } from "./lib";

const first = "0001-01-01";
const last = "9999-12-31";
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2026, i, 1).toLocaleString("ru-RU", { month: "long" }),
);
const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const pad = (n) => String(n).padStart(2, "0");
function within(value, min, max) {
  if (value < min) return min;
  if (value > max) return max;
  return value;
}

export function useToday() {
  const [now, setNow] = useState(today);
  useEffect(() => {
    let timer;
    function update() {
      clearTimeout(timer);
      setNow(today());
      const midnight = new Date(datePlus(today(), 1) + "T00:00:00+03:00");
      timer = setTimeout(update, Math.max(100, midnight.getTime() - Date.now() + 100));
    }
    update();
    document.addEventListener("visibilitychange", update);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  return now;
}

export const numeric = (d) => d.split("-").reverse().join(".");
const toISO = (digits) => digits.slice(4) + "-" + digits.slice(2, 4) + "-" + digits.slice(0, 2);
function Calendar({ title, value, min = first, max = last, range = [], choose, close, clearable }) {
  const [typed, setTyped] = useState(numeric(value));
  const digits = typed.replace(/\D/g, "");
  const entered = toISO(digits);
  const valid = validDate(entered) && entered >= min && entered <= max;
  function typeDate(e) {
    const s = e.target.value.replace(/\D/g, "").slice(0, 8);
    const parsed = toISO(s);
    if (validDate(parsed) && parsed >= min && parsed <= max) setFocus(parsed);
    setTyped([s.slice(0, 2), s.slice(2, 4), s.slice(4)].filter(Boolean).join("."));
  }

  const ref = useRef();
  const now = useToday();
  const [focus, setFocus] = useState(within(value || range[0] || now, min, max));
  const [year, month] = focus.split("-").map(Number);
  const start = focus.slice(0, 7) + "-01";
  const offset = (new Date(start).getUTCDay() + 6) % 7;
  const lastDay = new Date(start);
  lastDay.setUTCMonth(month, 0);
  const count = lastDay.getUTCDate();
  const prefix = start.slice(0, 8);
  const prev = start > min;
  const next = prefix + pad(count) < max;
  const days = Array.from({ length: count }, (_, i) => prefix + pad(i + 1));
  useEffect(() => {
    const node = ref.current;
    node.showModal();
    node.querySelector('[tabindex="0"]')?.focus();
    return () => node.close();
  }, []);
  function shift(n) {
    const date = new Date(start);
    date.setUTCMonth(month - 1 + n);
    if (date.getUTCFullYear() < 1 || date.getUTCFullYear() > 9999) return;
    const dest = date.toISOString().slice(0, 10);
    setTyped("");
    setFocus(within(dest, min, max));
  }
  function move(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!step) return;
    e.preventDefault();
    const d = datePlus(focus, step);
    if (d.length !== 10 || d < min || d > max) return;
    setTyped(numeric(d));
    setFocus(d);
    requestAnimationFrame(() => ref.current?.querySelector('[tabindex="0"]')?.focus());
  }
  return createPortal(
    <dialog
      ref={ref}
      className="calendar"
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        close();
      }}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="calendar-inner">
        <div className="row spread">
          <h2>{title}</h2>
          <button className="icon" type="button" aria-label="Закрыть календарь" onClick={close}>
            <X size={20} />
          </button>
        </div>
        <div className="row manual">
          <input
            aria-label="Ввести дату"
            placeholder="ДД.ММ.ГГГГ"
            inputMode="numeric"
            value={typed}
            onFocus={(e) => e.target.select()}
            onChange={typeDate}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (valid) choose(entered);
              }
            }}
          />
          <button type="button" className="primary" disabled={!valid} onClick={() => choose(entered)}>
            Выбрать
          </button>
        </div>
        {digits.length === 8 && !valid && (
          <small role="alert">
            {!validDate(entered)
              ? "Такой даты нет."
              : entered < min
                ? "Самая ранняя дата — " + numeric(min)
                : "Последняя дата — " + numeric(max)}
          </small>
        )}
        <div className="row spread month">
          <button
            type="button"
            aria-label="Предыдущий месяц"
            className="icon"
            disabled={!prev}
            onClick={() => shift(-1)}
          >
            <ChevronLeft size={18} />
          </button>
          <strong aria-live="polite">
            {months[month - 1]} {year}
          </strong>
          <button
            type="button"
            aria-label="Следующий месяц"
            className="icon"
            disabled={!next}
            onClick={() => shift(1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <div className="calendar-days" onKeyDown={move}>
          {weekdays.map((d) => (
            <span key={d}>{d}</span>
          ))}
          {days.map((d, i) => (
            <button
              key={d}
              type="button"
              tabIndex={d === focus ? 0 : -1}
              style={i === 0 ? { gridColumn: offset + 1 } : undefined}
              aria-current={d === now ? "date" : undefined}
              aria-label={displayDate(d, true)}
              aria-pressed={d === (valid ? entered : value)}
              className={d > range[0] && d < range[1] ? "inside" : range.includes(d) ? "edge" : ""}
              disabled={d < min || d > max}
              onClick={() => choose(d)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <div className="row shortcuts">
          {!clearable && min > first && range[0] && min === datePlus(range[0], 1) && (
            <button type="button" className="link" onClick={() => choose(min)}>
              +1 ночь
            </button>
          )}
          {clearable && (
            <button className="link" type="button" onClick={() => choose("")}>
              Очистить
            </button>
          )}
        </div>
      </div>
    </dialog>,
    document.body,
  );
}

export function DayPicker({ day, change, disabled }) {
  const [show, setShow] = useState(false);
  const now = useToday();
  const max = "9999-12-30";
  return (
    <div className="day-picker row">
      <button
        className="icon"
        aria-label="Предыдущий день"
        disabled={disabled || day <= first}
        onClick={() => change(datePlus(day, -1))}
      >
        <ChevronLeft size={17} />
      </button>
      <button
        className="date"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-label={"Выбрать дату, " + displayDate(day, true)}
        onClick={() => setShow(true)}
      >
        <CalendarDays size={17} />
        {day === now ? "Сегодня, " : ""}
        {displayDate(day, true)}
        <ChevronDown size={15} />
      </button>
      <button
        className="icon"
        aria-label="Следующий день"
        disabled={disabled || day >= max}
        onClick={() => change(datePlus(day, 1))}
      >
        <ChevronRight size={17} />
      </button>
      {show && (
        <Calendar
          title="Выберите день"
          value={day}
          max={max}
          close={() => setShow(false)}
          choose={(d) => {
            setShow(false);
            change(d);
          }}
        />
      )}
    </div>
  );
}

export function DateField({
  label,
  value,
  name,
  onChange,
  min = first,
  max = last,
  range,
  required = false,
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="date-field">
      <label htmlFor={name}>{label}</label>
      <button
        id={name}
        type="button"
        className="date-entry"
        name={name}
        value={value}
        aria-label={label + ", " + (value ? displayDate(value, true) : "выбрать дату")}
        aria-haspopup="dialog"
        onClick={() => setShow(true)}
      >
        {value ? numeric(value) : "ДД.ММ.ГГГГ"}
        <CalendarDays size={17} />
      </button>
      {show && (
        <Calendar
          title={label}
          clearable={!required}
          value={value}
          range={range}
          min={min}
          max={max}
          close={() => setShow(false)}
          choose={(d) => {
            setShow(false);
            onChange(d);
          }}
        />
      )}
    </div>
  );
}

export function FilterDates({ dates, set }) {
  const [start, end] = dates;
  function setStart(value) {
    const singleDay = !end || end === start || end < value;
    set([value, value && singleDay ? value : end]);
  }
  return (
    <>
      <DateField name="from" label="С" value={start} range={dates} onChange={setStart} />
      <DateField
        name="until"
        label="По"
        value={end}
        min={start || first}
        range={dates}
        onChange={(value) => set([start, value])}
      />
    </>
  );
}

export function DateRange({ dates, set, required = false, labels = ["С", "До"], names = ["from", "until"] }) {
  const [start, end] = dates;
  const earliestEnd = start && start < last && start.length === 10 ? datePlus(start, 1) : "0001-01-02";

  function changeStart(date) {
    let nextEnd = end;
    const completeDate = date.length === 10 && date < last;
    const needsNewEnd = (required && !end) || (end && end <= date);
    if (completeDate && needsNewEnd) nextEnd = datePlus(date, 1);
    set([date, nextEnd]);
  }

  return (
    <>
      <DateField
        label={labels[0]}
        name={names[0]}
        required={required}
        value={start}
        range={dates}
        max="9999-12-30"
        onChange={changeStart}
      />
      <DateField
        label={labels[1]}
        name={names[1]}
        required={required}
        value={end}
        range={dates}
        min={earliestEnd}
        onChange={(d) => set([start, d])}
      />
    </>
  );
}
