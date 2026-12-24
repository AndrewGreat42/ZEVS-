import { useState } from "react";
import { Brand, Button, ErrorBox, Field, Icon } from "./components";
import { post, get } from "./api";

export default function Auth({ onLogin, message, initialError }) {
  const [mode, setMode] = useState("login");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError || null);
  const [notice, setNotice] = useState(message || "");
  const [showPassword, setShowPassword] = useState(false);
  function changeMode(next) { setMode(next); setError(null); setNotice(""); setShowPassword(false); }
  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true); setError(null); setNotice("");
    let registered = false;
    try {
      if (mode === "register") {
        await post("/auth/register", {
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          phone: values.phone.trim(),
          password: values.password
        });
        registered = true;
      }
      await post("/auth/login", {
        username: (values.username || values.email).trim(),
        password: values.password
      });
      onLogin(await get("/auth/me"));
    } catch (err) {
      if (registered) { setMode("login"); setNotice("Аккаунт создан. Войдите по электронной почте и паролю."); }
      setError(err);
    } finally { setBusy(false); }
  }
  return <main className="auth-page">
    <section className="auth-brand-panel">
      <Brand light/>
      <div className="auth-visual"><div className="architectural-grid"><div/><div/><div/><div/><div/><div/><div/><div/><div/></div>
        <div className="auth-visual-content"><div className="auth-line"/><h1>Бронирование номеров<br/>и управление отелем.</h1><p>Личный кабинет гостя, рабочее место стойки и панель администратора.</p></div>
      </div>
      <div className="auth-footer"><span>ZEVS Hotel CRM</span><span>Система бронирования</span></div>
    </section>
    <section className="auth-form-panel">
      <div className="auth-form-wrap">
        <div className="mobile-brand"><Brand/></div>
        <div className="auth-tabs" aria-label="Вход или регистрация">
          <button type="button" className={mode === "login" ? "selected" : ""} onClick={() => changeMode("login")} disabled={busy}>Вход</button>
          <button type="button" className={mode === "register" ? "selected" : ""} onClick={() => changeMode("register")} disabled={busy}>Регистрация</button>
        </div>
        <h2>{mode === "login" ? "Добро пожаловать" : "Создать аккаунт"}</h2>
        <p className="muted">{mode === "login" ? "Войдите в личный кабинет гостя или сотрудника." : "Зарегистрируйтесь, чтобы выбрать номер и оформить бронь."}</p>
        <form className="form-stack" onSubmit={submit} key={mode}>
          {mode === "register" ? <>
            <Field label="Фамилия, имя, отчество" name="fullName" placeholder="Иванов Иван Иванович" autoComplete="name" required maxLength={160}/>
            <Field label="Электронная почта" name="email" type="email" placeholder="name@example.com" autoComplete="email" required maxLength={160}/>
            <Field label="Телефон (необязательно)" name="phone" type="tel" placeholder="+7 900 000-00-00" autoComplete="tel" maxLength={40}/>
          </> : <Field label="Почта или логин" name="username" placeholder="name@example.com" autoComplete="username" required maxLength={160}/>}
          <Field label="Пароль"><div className="password-field"><input name="password" type={showPassword ? "text" : "password"} placeholder={mode === "register" ? "Не менее 8 символов" : "Введите пароль"} minLength={mode === "register" ? 8 : undefined} maxLength={72} autoComplete={mode === "register" ? "new-password" : "current-password"} required/><button type="button" onClick={() => setShowPassword(value => !value)}>{showPassword ? "Скрыть" : "Показать"}</button></div></Field>
          {notice && <p className="notice-inline"><Icon name="check" size={17}/>{notice}</p>}
          <ErrorBox error={error}/>
          <Button type="submit" disabled={busy} className="auth-submit">{busy ? "Подождите…" : mode === "login" ? "Войти" : "Зарегистрироваться"}<Icon name="arrow" size={18}/></Button>
        </form>
        <p className="auth-note">{mode === "login" ? "Нет аккаунта?" : "Уже зарегистрированы?"} <button type="button" className="text-button" disabled={busy} onClick={() => changeMode(mode === "login" ? "register" : "login")}>{mode === "login" ? "Создать аккаунт" : "Войти"}</button></p>
      </div>
    </section>
  </main>;
}
