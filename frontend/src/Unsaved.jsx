import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function fields(form) {
  return JSON.stringify(Array.from(new FormData(form).entries()));
}

export function useFormChanges(setChanged) {
  const ref = useRef(null);
  useEffect(() => {
    const form = ref.current;
    const initial = fields(form);
    const check = () => setChanged(fields(form) !== initial);
    form.addEventListener("input", check);
    form.addEventListener("change", check);
    return () => {
      form.removeEventListener("input", check);
      form.removeEventListener("change", check);
    };
  }, [setChanged]);
  return ref;
}

export function useUnsaved(changed) {
  const [pending, setPending] = useState(null);

  useEffect(() => {
    if (!changed) return;
    function warn(event) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [changed]);

  function requestClose(action, shouldAsk = changed) {
    if (shouldAsk) setPending(() => action);
    else action();
  }
  const confirmation = pending && (
    <DiscardDialog
      cancel={() => setPending(null)}
      discard={() => {
        setPending(null);
        pending();
      }}
    />
  );
  return { requestClose, confirmation };
}

function DiscardDialog({ cancel, discard }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      className="discard-dialog"
      aria-labelledby="discard-title"
      onCancel={(e) => {
        e.preventDefault();
        e.stopPropagation();
        cancel();
      }}
      onClick={(e) => {
        e.stopPropagation();
        if (e.target === ref.current) cancel();
      }}
    >
      <div className="editor stack">
        <h2 id="discard-title">Закрыть без сохранения?</h2>
        <p>Введённые изменения будут потеряны.</p>
        <button type="button" className="primary" onClick={cancel}>
          Продолжить редактирование
        </button>
        <button type="button" className="danger" onClick={discard}>
          Закрыть без сохранения
        </button>
      </div>
    </dialog>,
    document.body,
  );
}
