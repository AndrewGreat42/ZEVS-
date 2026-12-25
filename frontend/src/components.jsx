import { useEffect, useRef, useState } from "react";
import { STATES, initials, phoneDigits, today, datePlus, validDates } from "./domain";

// Small interface icons, kept local so the UI does not load an external font or icon service.
const paths = {
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  calendar: "M5 5h14a2 2 0 0 1 2 2v13H3V7a2 2 0 0 1 2-2z M7 3v4 M17 3v4 M3 10h18 M7 14h2 M15 14h2 M7 17h2",
  bed: "M3 18V8 M21 18v-6a3 3 0 0 0-3-3H9v7 M3 16h18 M5 10h4",
  users: "M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2 M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8 M22 21v-2a4 4 0 0 0-3-4 M16 3a4 4 0 0 1 0 8",
  lock: "M5 10h14v11H5z M8 10V7a4 4 0 0 1 8 0v3 M12 14v3",
  shield: "M12 3 21 7v5c0 5-5 8-9 10-4-2-9-5-9-10V7z M8 12l3 3 5-6",
  user: "M12 12a5 5 0 1 0 0-10 5 5 0 0 0 0 10 M3 22v-3a5 5 0 0 1 5-5h8a5 5 0 0 1 5 5v3",
  exit: "M10 4H4v16h6 M9 12h12 M17 8l4 4-4 4",
  plus: "M12 5v14 M5 12h14",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14 M16 16l5 5",
  refresh: "M20 5v6h-6 M4 19v-6h6 M20 11a8 8 0 0 0-13-7 M4 13a8 8 0 0 0 13 7",
  close: "M6 6l12 12 M18 6 6 18",
  arrow: "M5 12h14 M13 6l6 6-6 6",
  check: "M5 12l4 4L19 6",
  edit: "M4 20l5-1 11-11-5-5L4 14z M13 5l5 5",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  door: "M5 21h14 M7 21V3l11 3v15 M14 12h1",
  wallet: "M3 6h18v14H3z M3 6V4h15v2 M15 11h6v5h-6z",
  alert: "M12 3l10 18H2z M12 9v5 M12 17v1",
  chevron: "M9 5l7 7-7 7"
};
export function Icon({ name, size = 20, className = "" }) {
  return <svg className={className} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name] || paths.grid}/></svg>;
}

export function Brand({ light = false }) {
  return <div className={"brand" + (light ? " brand-light" : "")}><div className="brand-mark"><span>Z</span></div><div><strong>ZEVS</strong><small>HOTEL CRM</small></div></div>;
}

export function Button({ icon, children, variant = "primary", className = "", type = "button", ...props }) {
  return <button type={type} className={"button " + variant + " " + className} {...props}>{icon && <Icon name={icon} size={18}/>} {children}</button>;
}
export function Status({ status, label }) { return <span className={"status status-" + String(status).toLowerCase()}><span className="status-dot"/>{label || STATES[status] || status}</span>; }
export function Avatar({ name, avatar, large = false }) {
  return <span className={"avatar" + (large ? " avatar-large" : "")}>{avatar ? <img src={avatar} alt=""/> : initials(name)}</span>;
}
export function ErrorBox({ error, onRetry }) {
  if (!error) return null;
  return <div className="error-box" role="alert"><Icon name="alert" size={18}/><span>{error?.message || error}</span>{onRetry && <Button variant="ghost" onClick={onRetry}>Повторить</Button>}</div>;
}
export function Loading({ text = "Загружаем данные…" }) { return <div className="loading" role="status"><span className="spinner"/>{text}</div>; }
export function Empty({ icon = "calendar", title = "Нет записей", text, action }) {
  return <div className="empty"><div className="empty-icon"><Icon name={icon} size={26}/></div><strong>{title}</strong>{text && <p>{text}</p>}{action}</div>;
}

export function Field({ label, children, className = "", ...props }) {
  return <label className={"field " + className}><span>{label}</span>{children || <input {...props}/>}</label>;
}

export function PhoneField({ label = "Телефон", defaultValue, required = false }) {
  const initial = phoneDigits(defaultValue);
  const [digits, setDigits] = useState(initial ?? "");
  const [error, setError] = useState(initial === null ? "Проверьте сохранённый номер: " + defaultValue : "");

  function change(value) {
    setDigits(value);
    setError("");
  }

  function paste(event) {
    event.preventDefault();
    const input = event.currentTarget;
    const text = event.clipboardData.getData("text");
    const part = phoneDigits(text);
    const { selectionStart, selectionEnd } = input;
    if (part === null || digits.length - (selectionEnd - selectionStart) + part.length > 10) {
      setError("Введите 10 цифр после +7.");
      return;
    }
    change(digits.slice(0, selectionStart) + part + digits.slice(selectionEnd));
  }

  return <Field label={label}>
    <div className="phone-field">
      <span>+7</span>
      <input type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="9001234567"
        required={required} maxLength={10} pattern="[0-9]{10}" title="Введите 10 цифр после +7"
        value={digits} onChange={e => change(e.target.value.replace(/\D/g, ""))} onPaste={paste}
        onKeyDown={e => { if (!digits && ["Backspace", "Delete"].includes(e.key)) setError(""); }}
        ref={input => { if (input) input.setCustomValidity(error); }}/>
      <input type="hidden" name="phone" value={digits ? "+7" + digits : ""}/>
    </div>
    {error && <small role="alert">{error}</small>}
  </Field>;
}

export function DateFields({ from, to, setFrom, setTo, min, required = true }) {
  const earliestStart = min && (!from || from < min) ? min : from;
  function changeStart(value) {
    setFrom(value);
    if (value && (!to || value >= to)) setTo(datePlus(value, 1));
  }
  return <div className="form-grid two">
    <Field label="Заезд" type="date" value={from} min={min} required={required} onChange={event => changeStart(event.target.value)}/>
    <Field label="Выезд" type="date" value={to} min={earliestStart ? datePlus(earliestStart, 1) : undefined} required={required} onChange={event => setTo(event.target.value)}/>
  </div>;
}
export function useDates(initial = today(), end = datePlus(initial, 1)) {
  const [from, setFrom] = useState(initial);
  const [to, setTo] = useState(end);
  return { from, to, setFrom, setTo, valid: validDates(from, to) };
}
export function useBookingDates(day = today(), booking) {
  const min = today();
  const start = booking?.checkIn ?? (day > min ? day : min);
  const dates = useDates(start, booking?.checkOut);
  const past = dates.from && dates.from < min;
  return { ...dates, min, valid: dates.valid && !past,
    error: past ? "Дата заезда не может быть в прошлом." : "Дата выезда должна быть позже даты заезда." };
}
export function Modal({ title, children, onClose, busy = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const element = ref.current;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return <dialog ref={ref} className="modal" aria-label={title} onCancel={event => { event.preventDefault(); if (!busy) onClose(); }}
    onClick={event => { if (event.target === ref.current && !busy) onClose(); }}>
    <div className="modal-inner">
      <div className="modal-heading"><h2>{title}</h2><button className="icon-button" aria-label="Закрыть" disabled={busy} onClick={onClose}><Icon name="close"/></button></div>
      {children}
    </div>
  </dialog>;
}

export function useAsync(factory, deps, onExpired) {
  const [state, setState] = useState({ data: null, error: null, loading: true });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState(current => ({ ...current, loading: true, error: null }));
    Promise.resolve().then(() => factory(controller.signal)).then(data => {
      if (!controller.signal.aborted) setState({ data, loading: false, error: null });
    }).catch(error => {
      if (controller.signal.aborted) return;
      if (error.status === 401 && onExpired) onExpired();
      else setState(current => ({ ...current, loading: false, error }));
    });
    return () => controller.abort();
  }, [...deps, revision]);
  return { ...state, refresh: () => setRevision(value => value + 1) };
}
export function useAction(onExpired) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const locked = useRef(false);
  async function run(task, done) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError(null);
    try { const result = await task(); done?.(result); }
    catch (err) { if (err.status === 401 && onExpired) onExpired(); else setError(err); }
    finally { locked.current = false; setBusy(false); }
  }
  return { busy, error, run, setError };
}

export function Table({ headers, children, label = "Таблица" }) {
  return <div className="table-scroll"><table aria-label={label}><thead><tr>{headers.map((header, i) => <th key={i} scope="col">{header}</th>)}</tr></thead><tbody>{children}</tbody></table></div>;
}
export function Search({ value, onChange, placeholder = "Поиск…" }) {
  return <div className="search-field"><Icon name="search" size={18}/><input aria-label={placeholder} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)}/>{value && <button className="icon-button tiny" aria-label="Очистить поиск" onClick={() => onChange("")}><Icon name="close" size={15}/></button>}</div>;
}
export function PageHeader({ title, description, children }) {
  return <div className="page-heading"><div><h1>{title}</h1>{description && <p>{description}</p>}</div><div className="heading-actions">{children}</div></div>;
}
