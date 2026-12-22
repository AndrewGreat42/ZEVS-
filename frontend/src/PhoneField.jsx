import { useId, useState } from "react";

const digits = (value) => value.replace(/\D/g, "");

function format(value) {
  const number = digits(value);
  const plus = value.trimStart().startsWith("+");
  if (!number) return plus ? "+" : "";
  if (plus && !number.startsWith("7")) return "+" + number;
  const local = !plus && (number.length === 10 || !/^[78]/.test(number)) ? number : number.slice(1);
  let result = "+7";
  if (local.length) result += " (" + local.slice(0, 3);
  if (local.length > 3) result += ") " + local.slice(3, 6);
  if (local.length > 6) result += "-" + local.slice(6, 8);
  if (local.length > 8) result += "-" + local.slice(8);
  return result;
}

function validation(value) {
  if (!value) return "";
  if (value.startsWith("+7")) return digits(value).length === 11 ? "" : "После +7 нужно ввести 10 цифр.";
  return /^\+[1-9]\d{6,14}$/.test(value) ? "" : "Укажите код страны и номер, от 7 до 15 цифр.";
}

export default function PhoneField({ initial = "", required = false, guests, guestId }) {
  const id = useId();
  const [value, setValue] = useState(() => {
    const original = initial ?? "";
    const formatted = format(original);
    return formatted.startsWith("+7") && !validation(formatted) ? formatted : original;
  });
  const [warning, setWarning] = useState("");
  const [showError, setShowError] = useState(false);
  const duplicate =
    value && !validation(value) && guests?.find((g) => g.id !== guestId && format(g.phone) === value);

  function change(e) {
    const input = e.currentTarget;
    const raw = input.value;
    const formatted = format(raw);
    const tail = digits(raw.slice(input.selectionStart)).length;
    const message = validation(formatted);
    input.setCustomValidity(message);
    setValue(formatted);
    setWarning(message);
    if (!message) setShowError(false);
    // Сохраняем положение курсора при форматировании номера.
    let cursor = formatted.length;
    for (let n = tail; n && cursor > 0; ) {
      if (/\d/.test(formatted[--cursor])) n--;
    }
    input.value = formatted;
    input.setSelectionRange(cursor, cursor);
  }

  function skipSeparator(e) {
    const input = e.currentTarget;
    if (input.selectionStart !== input.selectionEnd || e.ctrlKey || e.metaKey || e.altKey) return;
    const pos = input.selectionStart;
    if (e.key === "Backspace" && pos > 0) {
      let i = pos;
      while (i > 0 && /[() -]/.test(input.value[i - 1])) i--;
      if (i !== pos) input.setSelectionRange(Math.max(0, i - 1), pos);
    } else if (e.key === "Delete") {
      let i = pos;
      while (i < input.value.length && /[() -]/.test(input.value[i])) i++;
      if (i !== pos) input.setSelectionRange(pos, i + 1);
    }
  }

  return (
    <div className="phone-field">
      <label htmlFor={id}>Телефон</label>
      <input
        id={id}
        type="tel"
        name="phone"
        autoComplete="tel"
        placeholder="+7 (___) ___-__-__"
        value={value}
        required={required}
        maxLength={40}
        onChange={change}
        onKeyDown={skipSeparator}
        onBlur={() => setShowError(true)}
        onInvalid={() => setShowError(true)}
        aria-invalid={Boolean(warning && showError)}
        aria-describedby={warning && showError ? id + "-error" : undefined}
      />
      {duplicate && (
        <small className="phone-match" role="status">
          Этот телефон уже указан в карточке «{duplicate.fullName}». Проверьте, нужна ли ещё одна карточка.
        </small>
      )}
      {showError && warning && (
        <small id={id + "-error"} role="alert">
          {warning}
        </small>
      )}
    </div>
  );
}
