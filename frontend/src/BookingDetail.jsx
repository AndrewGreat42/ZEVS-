import { useState } from "react";
import { post } from "./api";
import { canChange, dateLabel, money, nights, today } from "./domain";
import { Button, ErrorBox, Icon, Modal, Status, useAction } from "./components";

const transitions = {
  PENDING: ["confirm", "Подтвердить бронь", "Бронь подтверждена"],
  CONFIRMED: ["check-in", "Заселить гостя", "Гость заселён"],
  CHECKED_IN: ["check-out", "Оформить выезд", "Выезд оформлен"]
};
export default function BookingDetail({ booking, customer = false, onClose, onMove, onDone, onExpired }) {
  const action = useAction(onExpired);
  const [confirm, setConfirm] = useState(false);
  const transition = !customer && transitions[booking.status];
  const checkInAllowed = booking.checkIn <= today() && today() < booking.checkOut;
  function change(key, message) { action.run(() => post("/bookings/" + booking.id + "/" + key), () => { onClose(); onDone(message); }); }
  return <Modal title={"Бронирование № " + booking.id} onClose={onClose} busy={action.busy}>
    <div className="form-stack">
      <div className="detail-top"><div><small>Номер</small><strong>№ {booking.number}</strong></div><Status status={booking.status}/></div>
      {!customer && <div className="detail-row"><span>Гость</span><strong>{booking.fullName}</strong></div>}
      <div className="detail-row"><span>Заезд</span><strong>{dateLabel(booking.checkIn, true)}</strong></div>
      <div className="detail-row"><span>Выезд</span><strong>{dateLabel(booking.checkOut, true)}</strong></div>
      <div className="bill"><div><small>Стоимость проживания</small><span>{nights(booking.checkIn, booking.checkOut)} ноч. × {money(booking.nightlyRate)}</span></div><strong>{money(booking.totalAmount)}</strong></div>
      <ErrorBox error={action.error}/>
      {confirm ? <div className="confirm-box"><strong>Отменить бронирование?</strong><p>Номер освободится для других гостей. Запись останется в истории.</p><div className="modal-actions"><Button variant="secondary" disabled={action.busy} onClick={() => setConfirm(false)}>Назад</Button><Button variant="danger" disabled={action.busy} onClick={() => change("cancel", "Бронирование отменено")}>Да, отменить</Button></div></div> :
        <>
          {transition && <><Button disabled={action.busy || (transition[0] === "check-in" && !checkInAllowed)} onClick={() => change(transition[0], transition[2])} icon="check">{transition[1]}</Button>{transition[0] === "check-in" && !checkInAllowed && <small className="muted">Заселение доступно только в период проживания.</small>}</>}
          {canChange(booking) && <div className="modal-actions">{!customer && <Button variant="secondary" icon="edit" disabled={action.busy} onClick={() => onMove(booking)}>Перенести</Button>}<Button variant="danger-outline" disabled={action.busy} onClick={() => setConfirm(true)}>Отменить бронь</Button></div>}
          {!transition && !canChange(booking) && <Button variant="secondary" onClick={onClose}>Закрыть</Button>}
        </>}
    </div>
  </Modal>;
}
