import { useEffect, useState } from "react";
import { post, restoreSession } from "./api";
import { roleOf, ROLES } from "./domain";
import { Avatar, Brand, Button, ErrorBox, Icon, Loading } from "./components";
import Auth from "./Auth";
import Staff from "./Staff";
import Customer from "./Customer";
import Profile from "./Profile";

const staffNav = [
  ["overview", "grid", "Обзор"], ["bookings", "calendar", "Бронирования"],
  ["rooms", "bed", "Номерной фонд"], ["guests", "users", "Гости"]
];
const adminNav = [["blocks", "lock", "Блокировки"], ["employees", "shield", "Сотрудники"]];
const customerNav = [["catalog", "bed", "Выбрать номер"], ["my-bookings", "calendar", "Мои бронирования"]];

function Shell({ user, onLogout, onExpired, onUpdate }) {
  const role = roleOf(user);
  const isCustomer = role === "CUSTOMER";
  const nav = isCustomer ? customerNav : [...staffNav, ...(role === "ADMIN" ? adminNav : [])];
  const [section, setSection] = useState(isCustomer ? "catalog" : "overview");
  const [mobile, setMobile] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState(null);
  const [logoutBusy, setLogoutBusy] = useState(false);
  function navigate(next) { setSection(next); setMobile(false); window.scrollTo({ top: 0, behavior: "instant" }); }
  function notify(message) { setNotice(message); setRefresh(value => value + 1); }
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3800);
    return () => clearTimeout(timer);
  }, [notice]);
  async function logout() {
    setLogoutBusy(true); setError(null);
    try { await post("/auth/logout"); onLogout(); }
    catch (err) { if (err.status === 401) onLogout(); else setError(err); }
    finally { setLogoutBusy(false); }
  }
  const label = section === "profile" ? "Профиль" : nav.find(item => item[0] === section)?.[2];
  return <div className="app-shell">
    {mobile && <button className="mobile-overlay" onClick={() => setMobile(false)} aria-label="Закрыть меню"/>}
    <aside className={"sidebar" + (mobile ? " sidebar-open" : "")}>
      <Brand light/>
      <div className="side-label">{isCustomer ? "ЛИЧНЫЙ КАБИНЕТ" : "РАБОЧЕЕ ПРОСТРАНСТВО"}</div>
      <nav aria-label="Основное меню">
        {nav.map(([key, icon, name]) => <button key={key} className={"nav-item" + (section === key ? " active" : "")} aria-current={section === key ? "page" : undefined} onClick={() => navigate(key)}><Icon name={icon}/><span>{name}</span>{section === key && <span className="nav-indicator"/>}</button>)}
      </nav>
      <div className="sidebar-bottom">
        <div className="sidebar-divider"/>
        <button className={"nav-item" + (section === "profile" ? " active" : "")} onClick={() => navigate("profile")} aria-current={section === "profile" ? "page" : undefined}><Icon name="user"/><span>Мой профиль</span></button>
        <button className="nav-item" disabled={logoutBusy} onClick={logout}><Icon name="exit"/><span>{logoutBusy ? "Выход…" : "Выйти"}</span></button>
        <div className="sidebar-account"><Avatar name={user.displayName || user.username} avatar={user.avatar}/><div><strong>{user.displayName || user.username}</strong><small>{ROLES[role]}</small></div></div>
      </div>
    </aside>
    <div className="main-shell">
      <header className="topbar">
        <div className="topbar-left"><button className="icon-button menu-button" onClick={() => setMobile(value => !value)} aria-label="Меню"><Icon name="menu"/></button><span className="crumb">ZEVS</span><Icon name="chevron" size={14}/><strong>{label}</strong></div>
        <div className="topbar-right"><button className="icon-button" title="Обновить данные" aria-label="Обновить данные" onClick={() => setRefresh(value => value + 1)}><Icon name="refresh"/></button>
          <button className="topbar-user" onClick={() => navigate("profile")} title="Мой профиль"><Avatar name={user.displayName || user.username} avatar={user.avatar}/><span><strong>{user.displayName || user.username}</strong><small>{ROLES[role]}</small></span><Icon name="chevron" size={16}/></button>
        </div>
      </header>
      <main className="workspace">
        <ErrorBox error={error} onRetry={() => setError(null)}/>
        {section === "profile" ? <Profile user={user} onUpdated={info => { onUpdate(info); notify("Профиль сохранён"); }} onExpired={onExpired}/> :
          isCustomer ? <Customer section={section} navigate={navigate} refresh={refresh} notify={notify} onExpired={onExpired}/> :
            <Staff section={section} role={role} navigate={navigate} refresh={refresh} notify={notify} onExpired={onExpired}/>}
      </main>
    </div>
    {notice && <div className="toast" role="status"><div className="toast-icon"><Icon name="check" size={19}/></div>{notice}<button className="icon-button" aria-label="Закрыть уведомление" onClick={() => setNotice("")}><Icon name="close" size={16}/></button></div>}
  </div>;
}
export default function App() {
  const [user, setUser] = useState(undefined);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(null);
  async function identify() {
    setError(null);
    try { setUser(await restoreSession()); }
    catch (err) { if (err.status === 401) setUser(null); else { setError(err); setUser(null); } }
  }
  useEffect(() => { identify(); }, []);
  function expire() { setUser(null); setMessage("Сеанс завершён. Войдите снова."); }
  function login(info) { setError(null); setMessage(""); setUser(info); }
  if (user === undefined) return <div className="boot"><Brand/><Loading text="Проверяем сессию…"/></div>;
  if (!user || !roleOf(user)) return <Auth key={message} onLogin={login} message={message} initialError={error}/>;
  return <Shell key={user.username} user={user} onUpdate={setUser} onLogout={() => { setMessage(""); setUser(null); }} onExpired={expire}/>;
}
