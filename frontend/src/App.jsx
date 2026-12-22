import { Brand, Facade } from "./Brand";
import Profile from "./Profile";
import { useCallback, useEffect, useRef, useState } from "react";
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
import { DayPicker } from "./Calendar";
import { demo, practice, switchDemo, today, initials } from "./lib";
import { Overview } from "./Overview";
import { Editor } from "./Forms";
import { Bookings, Rooms, Guests } from "./Lists";

const sections = {
  home: { title: "Главная", Icon: LayoutGrid },
  bookings: {
    title: "Бронирования",
    Icon: CalendarDays,
    action: "Новая бронь",
    type: "reserve",
  },
  rooms: {
    title: "Номера",
    Icon: BedDouble,
    action: "Добавить номер",
    type: "room",
  },
  guests: {
    title: "Гости",
    Icon: Users,
    action: "Добавить гостя",
    type: "guest",
  },
};
function sectionFromUrl() {
  const name = window.location.hash.slice(1);
  return Object.hasOwn(sections, name) ? name : "home";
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
        <h1>Вход для сотрудников</h1>
        {demo ? (
          <div className="stack">
            <p>{practice ? "Тренировка · своя гостиница" : "Деморежим · учебные данные в этом браузере"}</p>
            <small>
              Стойка работает с гостями и бронями. Администратор также управляет номерами и тарифами.
            </small>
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
            <small>Логин и пароль выдаёт ответственный за доступ к системе.</small>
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
  const expire = useCallback(() => end("Сеанс завершён. Войдите снова."), [end]);
  const [editing, setEditing] = useState(false);
  const [section, setSection] = useState(sectionFromUrl);
  const [day, setDay] = useState(today);
  const [q, search] = useState("");
  const [modal, setModal] = useState(null);
  const [profile, setProfile] = useState(false);
  const [data, setData] = useState(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const failedDay = useRef();
  const box = useRef();
  const menu = useRef();
  const version = useRef(0);
  const admin = user.roles.some((r) => r.authority === "ROLE_ADMIN");
  const home = section === "home";
  const role = admin ? "Администратор" : "Сотрудник стойки";
  const { title, action, type } = sections[section];
  const open = (type, record, draft) => {
    setProfile(false);
    setModal({ type, id: record?.id, draft });
  };
  function navigate(key, keep = false) {
    if (!keep) search("");
    setProfile(false);
    if (key !== section) history.pushState(null, "", "#" + key);
    setSection(key);
    window.scrollTo(0, 0);
  }
  useEffect(() => {
    function restoreSection() {
      const dialog = Array.from(document.querySelectorAll("dialog[open]")).at(-1);
      if (dialog) {
        history.pushState(null, "", "#" + section);
        dialog.dispatchEvent(new Event("cancel", { cancelable: true }));
        return;
      }
      setSection(sectionFromUrl());
      search("");
      setModal(null);
      setEditing(false);
      setProfile(false);
    }
    window.addEventListener("popstate", restoreSection);
    return () => window.removeEventListener("popstate", restoreSection);
  }, [section]);
  async function refresh(date = day) {
    failedDay.current = date;
    const request = ++version.current;
    setRefreshing(true);
    setError("");
    try {
      const [rooms, guests, bookings, stats] = await Promise.all([
        api("/rooms"),
        api("/guests"),
        api("/bookings"),
        api("/dashboard?date=" + date),
      ]);
      // При быстрой смене даты используем ответ только последнего запроса.
      if (request === version.current) {
        setData({
          rooms,
          guests,
          bookings,
          stats,
          admin,
          canDeleteGuests: user.canDeleteGuests === true,
          stayActions: user.stayActions === true,
          people: new Map(guests.map((g) => [g.id, g])),
        });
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
      if (!updated) {
        setModal(null);
        setError("Операция выполнена, но список не обновился. Обновите данные перед следующим действием.");
      } else if (path === "/bookings") {
        open("detail", saved);
      } else if (modal.draft && (path === "/guests" || path === "/rooms")) {
        const draft = { ...modal.draft };
        if (path === "/rooms") {
          draft.roomId = saved.id;
        } else {
          draft.guestId = saved.id;
          draft.query = "";
        }
        open("reserve", null, draft);
      } else if (
        (path.endsWith("/stay") && ["extend", "undo-check-in"].includes(body.action)) ||
        path === `/bookings/${modal.id}/confirm` ||
        path === `/bookings/${modal.id}/check-in`
      ) {
        setModal({ type: "detail", id: modal.id, revision: (modal.revision ?? 0) + 1 });
      } else {
        setModal(null);
      }
      if (method !== "DELETE") search("");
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
  let back = null;
  if (modal?.type === "move") {
    back = () => open("detail", { id: modal.id });
  } else if (modal?.draft && ["guest", "room"].includes(modal.type)) {
    back = () => open("reserve", null, modal.draft);
  }
  const listProps = {
    data,
    day,
    changeDay: refresh,
    refreshing,
    open,
    expire,
    q: q.trim().toLowerCase(),
    navigate,
  };
  return (
    <div className="shell">
      <aside>
        <Brand />
        <nav>
          {Object.entries(sections).map(([key, { title, Icon }]) => (
            <button
              key={key}
              aria-current={section === key ? "page" : undefined}
              onClick={() => navigate(key)}
            >
              <i>
                <Icon />
              </i>
              {title}
            </button>
          ))}
        </nav>
        <Facade />
        <div className="foot">
          {demo && (
            <button className="demo" onClick={() => open("demoSettings")}>
              <RotateCcw size={15} />
              {practice ? "Тренировка" : "Деморежим"}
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
                    : "Гость, телефон или номер"
              }
            />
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
                    {practice ? "Очистить тренировку" : "Сбросить демоданные"}
                  </button>
                )}
                {demo && (
                  <button onClick={switchDemo}>
                    <BedDouble size={17} />
                    {practice ? "Вернуться к примеру" : "Своя гостиница с нуля"}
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
            expire={expire}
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
            <button className="mobile-tag" onClick={() => open("demoSettings")}>
              {practice ? "Тренировка" : "Деморежим"}
            </button>
          )}
          {home && <DayPicker day={day} change={refresh} disabled={refreshing} />}
          {action && (type !== "room" || admin) && (
            <button className="primary" disabled={!data} onClick={() => open(type)}>
              <Plus size={19} />
              {action}
            </button>
          )}
        </div>
        {error && (
          <p className="error row spread" role="alert">
            {error}
            <button onClick={() => refresh(failedDay.current)}>Повторить</button>
          </p>
        )}
        {!data && !error && <LoaderCircle className="spin" />}
        {data && (
          <>
            {home && !q.trim() && <Overview {...listProps} />}
            {(home || section === "bookings") && <Bookings key={section} home={home} {...listProps} />}
            {section === "rooms" && <Rooms {...listProps} />}
            {section === "guests" && <Guests {...listProps} />}
            {modal && (
              <Editor
                key={modal.type + (modal.revision ?? 0)}
                modal={modal}
                close={() => setModal(null)}
                back={back}
                expire={expire}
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
  const end = useCallback((text) => {
    setUser(null);
    setMessage(text);
    if (!demo) history.replaceState(null, "", "/login");
    else if (location.hash) history.replaceState(null, "", location.href.split("#")[0]);
  }, []);
  async function identify(body) {
    try {
      if (body) await api("/auth/login", body);
      const user = await api("/auth/me");
      setUser(user);
      if (!demo) history.replaceState(null, "", "/" + location.hash);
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
