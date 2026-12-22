import { ArrowRight } from "lucide-react";
import { datePlus, money, occupiedOn, roomStatus } from "./lib";

function byCategory(rooms) {
  const groups = new Map();
  for (const room of rooms) {
    if (!groups.has(room.category)) groups.set(room.category, []);
    groups.get(room.category).push(room);
  }
  const result = [];
  for (const [name, list] of groups) {
    const rates = list.map((room) => Number(room.pricePerNight));
    const minRate = Math.min(...rates);
    const multiple = rates.some((rate) => rate !== minRate);
    result.push({ name, list, minRate, multiple });
  }
  return result.sort((a, b) => a.minRate - b.minRate || a.name.localeCompare(b.name, "ru"));
}

export function FreeRooms({ data, day, open, navigate, refreshing }) {
  const occupied = occupiedOn(data.bookings, day);
  const vacant = data.rooms
    .filter((room) => roomStatus(room, occupied.get(room.id)) === "free")
    .sort((a, b) => a.number.localeCompare(b.number, "ru", { numeric: true }));

  function reserve(roomId) {
    open("reserve", null, { roomId, checkIn: day, checkOut: datePlus(day, 1) });
  }

  return (
    <section className="card free-rooms" aria-labelledby="free-heading">
      <div className="row spread">
        <h2 id="free-heading">Свободные номера</h2>
        <span className="vacancy-count">{vacant.length}</span>
      </div>
      {vacant.length ? (
        <div className="vacancy-groups">
          {byCategory(vacant).map(({ name, list, minRate, multiple }) => (
            <div className="vacancy-group" key={name}>
              <div className="row spread">
                <b>{name}</b>
                <span>
                  {multiple && "от "}
                  {money(minRate)} / ночь
                </span>
              </div>
              <div className="room-keys">
                {list.map((room) => (
                  <button
                    key={room.id}
                    aria-label={`Выбрать номер ${room.number}, ${name}, ${money(room.pricePerNight)} за ночь`}
                    title={`№ ${room.number} · ${money(room.pricePerNight)} / ночь`}
                    disabled={refreshing}
                    onClick={() => reserve(room.id)}
                  >
                    {room.number}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="empty">
          {!data.rooms.length ? (
            <>
              <b>Номера ещё не добавлены</b>
              {data.admin ? (
                <button className="primary" onClick={() => open("room")}>
                  Добавить первый номер
                </button>
              ) : (
                <span>Попросите администратора добавить номера.</span>
              )}
            </>
          ) : !data.stats.activeRooms ? (
            <span>
              Все номера закрыты для бронирования.{" "}
              {data.admin ? "Откройте нужный номер в разделе «Номера»." : "Обратитесь к администратору."}
            </span>
          ) : (
            <span>На эту дату нет свободных номеров. Выберите другой день в календаре.</span>
          )}
        </div>
      )}
      <button className="link" aria-label="Все номера отеля" onClick={() => navigate("rooms")}>
        Все номера <ArrowRight size={16} aria-hidden="true" />
      </button>
    </section>
  );
}
