import { useState, useRef, useEffect } from "react";
import { useFormChanges, useUnsaved } from "./Unsaved";
import { api } from "./api";
import PhoneField from "./PhoneField";
import { initials } from "./lib";

export default function Profile({ user, close, done, expire }) {
  const dialog = useRef(null);
  const [photo, setPhoto] = useState(user.avatar || "");
  const [changed, setChanged] = useState(false);
  const form = useFormChanges(setChanged);
  const { requestClose, confirmation } = useUnsaved(changed || photo !== (user.avatar || ""));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => {
    const node = dialog.current;
    node.showModal();
    return () => node.close();
  }, []);
  async function pick(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    if (file.size > 10 * 1024 * 1024 || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setError("Выберите JPG, PNG или WebP до 10 МБ.");
      return;
    }
    const url = URL.createObjectURL(file);
    setBusy(true);
    setError("");
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 256;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#D2CEC7";
      ctx.fillRect(0, 0, 256, 256);
      const w = img.naturalWidth,
        h = img.naturalHeight,
        size = Math.min(w, h);
      ctx.drawImage(img, (w - size) / 2, (h - size) / 2, size, size, 0, 0, 256, 256);
      setPhoto(canvas.toDataURL("image/jpeg", 0.9));
    } catch {
      setError("Не удалось открыть фото. Попробуйте другой файл.");
    } finally {
      URL.revokeObjectURL(url);
      setBusy(false);
    }
  }
  async function save(e) {
    e.preventDefault();
    const values = Object.fromEntries(new FormData(e.currentTarget));
    setBusy(true);
    setError("");
    try {
      done(await api("/auth/me", { ...values, avatar: photo }, "PUT"));
    } catch (err) {
      if (err.status === 401) return expire();
      setError(err.message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-label="Мой профиль"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) requestClose(close);
      }}
      onClick={(e) => {
        if (!busy && e.target === dialog.current) requestClose(close);
      }}
    >
      <div className="editor">
        <div className="row spread">
          <h2>Мой профиль</h2>
          <small>{user.username}</small>
        </div>
        <form ref={form} onSubmit={save}>
          <div className="row">
            <i className="portrait big-avatar">
              {photo ? <img alt="Фото профиля" src={photo} /> : initials(user.displayName || user.username)}
            </i>
            <div>
              <label className="photo-pick">
                Выбрать фото
                <input disabled={busy} type="file" accept="image/jpeg,image/png,image/webp" onChange={pick} />
              </label>
              <small>JPG, PNG, WebP до 10 МБ</small>
              {photo && (
                <button disabled={busy} className="link" type="button" onClick={() => setPhoto("")}>
                  Удалить фото
                </button>
              )}
            </div>
          </div>
          <label>
            ФИО
            <input
              name="displayName"
              defaultValue={user.displayName}
              placeholder="Фамилия, имя, отчество"
              maxLength={100}
            />
          </label>
          <PhoneField initial={user.phone} />
          <label>
            Электронная почта
            <input name="email" type="email" defaultValue={user.email} maxLength={160} />
          </label>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
          <div className="pair">
            <button type="button" disabled={busy} onClick={() => requestClose(close)}>
              Отмена
            </button>
            <button disabled={busy} className="primary">
              Сохранить
            </button>
          </div>
        </form>
        {confirmation}
      </div>
    </dialog>
  );
}
