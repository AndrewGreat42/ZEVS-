import { useState } from "react";
import { put } from "./api";
import { roleOf, ROLES } from "./domain";
import { Avatar, Button, ErrorBox, Field, PageHeader, useAction } from "./components";

export default function Profile({ user, onUpdated, onExpired }) {
  const customer = roleOf(user) === "CUSTOMER";
  const [photo, setPhoto] = useState(user.avatar || "");
  const [processing, setProcessing] = useState(false);
  const action = useAction(onExpired);
  async function pick(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024 || !["image/jpeg","image/png","image/webp"].includes(file.type)) {
      action.setError("Выберите JPG, PNG или WebP до 10 МБ."); return;
    }
    const url = URL.createObjectURL(file);
    setProcessing(true); action.setError(null);
    try {
      const image = new Image(); image.src = url; await image.decode();
      const canvas = document.createElement("canvas"); canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d"); ctx.fillStyle = "#e5f1e8"; ctx.fillRect(0,0,256,256);
      const size = Math.min(image.naturalWidth, image.naturalHeight);
      ctx.drawImage(image,(image.naturalWidth-size)/2,(image.naturalHeight-size)/2,size,size,0,0,256,256);
      setPhoto(canvas.toDataURL("image/jpeg",.9));
    } catch { action.setError("Не удалось открыть выбранное фото."); }
    finally { URL.revokeObjectURL(url); setProcessing(false); }
  }
  function save(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    action.run(() => put("/auth/me", { ...values, avatar: photo }), onUpdated);
  }
  return <>
    <PageHeader title="Мой профиль" description="Данные вашей учётной записи."/>
    <section className="panel profile-panel">
      <div className="profile-identity"><Avatar large name={user.displayName || user.username} avatar={photo}/><div><h2>{user.displayName || user.username}</h2><p className="muted">{ROLES[roleOf(user)]} · {user.username}</p></div>
        {!customer && <div className="photo-actions"><label className="button secondary file-input">Выбрать фото<input disabled={action.busy || processing} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick}/></label>{photo && <Button variant="ghost" disabled={processing || action.busy} onClick={() => setPhoto("")}>Удалить</Button>}</div>}
      </div>
      {customer ? <div className="profile-info"><div><small>ФИО</small><strong>{user.displayName}</strong></div><div><small>Электронная почта</small><strong>{user.email || "—"}</strong></div><div><small>Телефон</small><strong>{user.phone || "—"}</strong></div><p className="muted">Для изменения данных гостя обратитесь к сотруднику отеля.</p></div> :
        <form className="form-stack" onSubmit={save} key={user.username}>
          <div className="form-grid two"><Field label="Имя и фамилия" name="displayName" defaultValue={user.displayName} maxLength={100}/><Field label="Электронная почта" name="email" type="email" defaultValue={user.email} maxLength={160}/></div>
          <Field label="Телефон" name="phone" type="tel" defaultValue={user.phone} maxLength={40}/>
          <ErrorBox error={action.error}/><div className="modal-actions"><Button type="submit" disabled={action.busy || processing}>{action.busy ? "Сохраняем…" : "Сохранить изменения"}</Button></div>
        </form>}
    </section>
  </>;
}
