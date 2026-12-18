import Profile from "./Profile";
import { useEffect, useRef, useState } from "react";
import {
  LayoutGrid,
  CalendarDays,
  BedDouble,
  Users,
  LogOut,
  ChevronDown,
  Search,
  CheckCircle2,
  RefreshCw,
  Plus,
  RotateCcw,
  X,
  ShieldCheck,
  CircleUser,
  LoaderCircle,
} from "lucide-react";
import { api } from "./api";
import { demo, today, displayDate, initials } from "./lib";
import { Overview } from "./Overview";
import { Editor } from "./Forms";
import { Bookings, Rooms, Guests } from "./Lists";

const sections = {
  home: ["Обзор", LayoutGrid, "Обзор отеля", "Новая бронь", "reserve"],
  bookings: ["Бронирования", CalendarDays, "Бронирования", "Новая бронь", "reserve"],
  rooms: ["Номера", BedDouble, "Номера", "Добавить номер", "room"],
  guests: ["Гости", Users, "Гости", "Добавить гостя", "guest"],
};
function Brand() {
  return (
    <div className="brand row">
      <div className="mark">
        <i />
        <i />
        <i />
        <i />
      </div>
      ZEVS
    </div>
  );
}
function Login({ message, signIn }) {
  const [busy, setBusy] = useState(false);
  async function submit(values) {
    setBusy(true);
    await signIn(values);
    setBusy(false);
  }
  return (
    <main className="welcome">
      <div className="card login">
        <Brand />
        <h1>Вход в отель</h1>
        {demo ? (
          <div className="stack">
            <p>Деморежим · учебные данные в этом браузере</p>
            {["Анна Белова", "Иван Серов"].map((name, i) => (
              <button
                key={name}
                className={i ? "" : "primary"}
                disabled={busy}
                onClick={() => submit(new URLSearchParams({ username: name }))}
              >
                {i ? "Сотрудник стойки" : "Администратор"}
              </button>
            ))}
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(new URLSearchParams(new FormData(e.currentTarget)));
            }}
          >
            <label>
              Логин
              <input
                autoComplete="username"
                name="username"
                required
                autoFocus
                placeholder="Логин сотрудника"
              />
            </label>
            <label>
              Пароль
              <input
                autoComplete="current-password"
                name="password"
                type="password"
                required
                placeholder="Введите пароль"
              />
            </label>
            <button className="primary" disabled={busy}>
              {busy ? "Проверяем…" : "Войти"}
            </button>
          </form>
        )}
        {message && (
          <p className="error" role="alert">
            {message}
          </p>
        )}
      </div>
    </main>
  );
}

function Workspace({ user, end, setUser }) {
  const [editing, setEditing] = useState(false);
  const [section, setSection] = useState("home");
  const [day, setDay] = useState(today);
  const [q, search] = useState("");
  const [modal, setModal] = useState(null);
  const [profile, setProfile] = useState(false);
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const box = useRef(),
    menu = useRef(),
    version = useRef(0);
  const admin = user.roles.some((r) => r.authority === "ROLE_ADMIN");
  const home = section === "home";
  const role = admin ? "Администратор" : "Сотрудник стойки";
  const [, , title, action, type] = sections[section];
  const open = (type, record) => {
    setProfile(false);
    setModal({ type, id: record?.id });
  };
  function navigate(key, keep = false) {
    if (!keep) search("");
    setProfile(false);
    setSection(key);
    window.scrollTo(0, 0);
  }
  async function refresh(date = day) {
    const request = ++version.current;
    setRefreshing(true);
    setError("");
    try {
      const [rooms, guests, bookings, stats] = await Promise.all(
        ["/rooms", "/guests", "/bookings", "/dashboard?date=" + date].map((path) => api(path)),
      );
      if (request === version.current) {
        setData({ rooms, guests, bookings, stats, admin, people: new Map(guests.map((g) => [g.id, g])) });
        setDay(date);
        return true;
      }
    } catch (err) {
      if (request === version.current) {
        if (err.status === 401) end("Сеанс завершён. Войдите снова.");
        else setError(err.message);
      }
    } finally {
      if (request === version.current) setRefreshing(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  useEffect(() => {
    function shortcut(e) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        box.current?.focus();
      }
      if (e.key === "Escape") setProfile(false);
    }
    const outside = (e) => {
      if (!menu.current?.contains(e.target)) setProfile(false);
    };
    document.addEventListener("keydown", shortcut);
    document.addEventListener("pointerdown", outside);
    return () => {
      document.removeEventListener("keydown", shortcut);
      document.removeEventListener("pointerdown", outside);
    };
  }, []);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 2700);
    return () => clearTimeout(timeout);
  }, [notice]);
  async function mutate(path, body, message, method) {
    try {
      const saved = await api(path, body, method);
      const updated = await refresh();
      if (updated && path === "/bookings") open("detail", saved);
      else if (updated && /^\/bookings\/\d+\/(confirm|check-in)$/.test(path))
        open("detail", { id: modal.id });
      else setModal(null);
      search("");
      setNotice(message);
    } catch (err) {
      if (err.status === 401) return end("Сеанс завершён. Войдите снова.");
      if (err.status === 409 || err.status === 404) await refresh();
      throw err;
    }
  }
  async function logout() {
    try {
      await api("/auth/logout", {});
      end("");
    } catch (err) {
      if (err.status === 401) end("");
      else setError(err.message);
    }
  }
  const listProps = { data, open, q: q.trim().toLowerCase(), navigate };
  return (
    <div className="shell">
      <aside>
        <Brand />
        <nav>
          {Object.entries(sections).map(([key, [name, Icon]]) => (
            <button
              key={key}
              aria-current={section === key ? "page" : undefined}
              onClick={() => navigate(key)}
            >
              <i>
                <Icon />
              </i>
              {name}
            </button>
          ))}
        </nav>
        <div className="foot">
          {demo && (
            <button className="demo" onClick={() => open("reset")}>
              <RotateCcw size={15} />
              Деморежим
            </button>
          )}
          <button className="exit" onClick={logout}>
            <i>
              <LogOut />
            </i>
            Выйти
          </button>
        </div>
      </aside>
      <main className="desk">
        <header className="row">
          <div className="search row">
            <Search size={19} />
            <input
              type="search"
              aria-label="Поиск"
              ref={box}
              value={q}
              onChange={(e) => search(e.target.value)}
              placeholder={
                section === "rooms"
                  ? "Номер или категория"
                  : section === "guests"
                    ? "ФИО, телефон или почта"
                    : "Поиск по гостям и номерам"
              }
            />
            {!q && <kbd>Ctrl K</kbd>}
          </div>
          <button
            className="icon"
            disabled={refreshing}
            aria-label="Обновить данные"
            title="Обновить данные"
            onClick={() => refresh()}
          >
            <RefreshCw className={refreshing ? "spin" : ""} size={18} />
          </button>
          <div className="profile" ref={menu}>
            <button
              className="account"
              onClick={() => setProfile(!profile)}
              aria-expanded={profile}
              aria-label="Профиль"
            >
              <i className="portrait">
                {user.avatar ? <img src={user.avatar} alt="" /> : initials(user.displayName || user.username)}
              </i>
              <span>
                <b>{user.displayName || user.username}</b>
                <small>{role}</small>
              </span>
              <ChevronDown size={15} />
            </button>
            {profile && (
              <div className="dropdown card">
                <div className="row">
                  {admin ? <ShieldCheck /> : <CircleUser />}
                  <div>
                    {user.username}
                    <small>{role}</small>
                  </div>
                </div>
                {demo && (
                  <button onClick={() => open("reset")}>
                    <RotateCcw size={17} />
                    Сбросить демоданные
                  </button>
                )}
                {!demo && (
                  <button
                    onClick={() => {
                      setProfile(false);
                      setEditing(true);
                    }}
                  >
                    <CircleUser size={17} />
                    Мой профиль
                  </button>
                )}
                <button onClick={logout}>
                  <LogOut size={17} />
                  Выйти
                </button>
              </div>
            )}
          </div>
        </header>
        {editing && (
          <Profile
            user={user}
            close={() => setEditing(false)}
            done={(u) => {
              setUser(u);
              setEditing(false);
              setNotice("Профиль сохранён");
            }}
          />
        )}
        <div className="row heading">
          <h1>{title}</h1>
          {demo && (
            <button className="mobile-tag" onClick={() => open("reset")}>
              Деморежим
            </button>
          )}
          {home && (
            <label className="date row">
              <CalendarDays size={17} />
              {displayDate(day, true)}
              <ChevronDown size={15} />
              <input
                type="date"
                value={day}
                aria-label="Дата обзора"
                onChange={(e) => {
                  if (e.target.value) refresh(e.target.value);
                }}
              />
            </label>
          )}
          {(type !== "room" || admin) && (
            <button className="primary" disabled={!data} onClick={() => open(type)}>
              <Plus size={19} />
              {action}
            </button>
          )}
        </div>
        {error && (
          <p className="error row spread" role="alert">
            {error}
            <button onClick={() => refresh()}>Повторить</button>
          </p>
        )}
        {!data && !error && <LoaderCircle className="spin" />}
        {data && (
          <>
            {home && !q && <Overview data={data} day={day} />}
            {(home || section === "bookings") && <Bookings key={section} home={home} {...listProps} />}
            {section === "rooms" && <Rooms {...listProps} />}
            {section === "guests" && <Guests {...listProps} />}
            {modal && (
              <Editor
                key={modal.type}
                modal={modal}
                close={() => setModal(null)}
                open={open}
                data={data}
                day={day}
                mutate={mutate}
              />
            )}
          </>
        )}
      </main>
      {notice && !modal && (
        <button className="toast" role="status" onClick={() => setNotice("")}>
          <CheckCircle2 size={18} />
          {notice}
          <X size={16} />
        </button>
      )}
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(undefined);
  const [message, setMessage] = useState("");
  function end(text) {
    setUser(null);
    setMessage(text);
    if (!demo) history.replaceState(null, "", "/login");
  }
  async function identify(body) {
    try {
      if (body) await api("/auth/login", body);
      const user = await api("/auth/me");
      setUser(user);
      if (!demo) history.replaceState(null, "", "/");
    } catch (err) {
      end(!body && err.status === 401 ? "" : err.message);
    }
  }
  useEffect(() => {
    identify();
  }, []);
  if (user === undefined)
    return (
      <main className="welcome">
        <LoaderCircle className="spin" />
      </main>
    );
  return user ? (
    <Workspace user={user} setUser={setUser} end={end} />
  ) : (
    <Login message={message} signIn={identify} />
  );
}
