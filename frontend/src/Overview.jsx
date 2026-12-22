import { FreeRooms } from "./FreeRooms";
import { useMemo, useState } from "react";
import { BedDouble, DoorOpen, LogIn, LogOut, ChevronDown } from "lucide-react";
import { datePlus, displayDate, summary } from "./lib";

function curve(values, width, height, ceiling) {
  const step = width / (values.length - 1);
  const ys = values.map((value) => height * (1 - value / ceiling));

  // В точке разворота наклон равен нулю: линия не выходит за пределы данных.
  const slopes = ys.map((y, i) => {
    if (i === 0) return ys[1] - y;
    if (i === ys.length - 1) return y - ys[i - 1];
    const left = y - ys[i - 1];
    const right = ys[i + 1] - y;
    if (left * right <= 0) return 0;
    return (2 * left * right) / (left + right);
  });

  let path = "M0 " + ys[0];
  for (let i = 1; i < ys.length; i++) {
    const x1 = (i - 2 / 3) * step;
    const y1 = ys[i - 1] + slopes[i - 1] / 3;
    const x2 = (i - 1 / 3) * step;
    const y2 = ys[i] - slopes[i] / 3;
    path += ` C ${x1} ${y1} ${x2} ${y2} ${i * step} ${ys[i]}`;
  }
  return path;
}
function periodLabel(days) {
  const start = days[0].date;
  const end = days.at(-1).date;
  if (start.slice(0, 7) === end.slice(0, 7)) {
    return Number(start.slice(-2)) + "–" + displayDate(end, true);
  }
  const crossYear = start.slice(0, 4) !== end.slice(0, 4);
  return displayDate(start, crossYear) + " – " + displayDate(end, true);
}

export function Overview({ data, day, open, navigate, refreshing }) {
  const [period, setPeriod] = useState(14);
  const [hover, setHover] = useState(null);
  const series = useMemo(() => {
    return Array.from({ length: period * 2 }, (_, i) => {
      const date = datePlus(day, i - period * 2 + 1);
      const s = date === day ? data.stats : summary(data.rooms, data.bookings, date);
      return {
        ...s,
        date,
        free: s.activeRooms - s.occupiedRooms,
        percent: s.activeRooms ? Math.round((100 * s.occupiedRooms) / s.activeRooms) : 0,
      };
    });
  }, [data, day, period]);
  const current = series.slice(period);
  const last = current.at(-1);
  const hasRooms = last.activeRooms > 0;
  const metrics = [
    ["Свободно", DoorOpen, last.free, hasRooms && "из " + last.activeRooms],
    ["Занято", BedDouble, last.occupiedRooms, hasRooms && "из " + last.activeRooms],
    ["Заезды", LogIn, last.arrivals, "по плану"],
    ["Выезды", LogOut, last.departures, "по плану"],
  ];
  const line = curve(
    current.map((x) => x.percent),
    1000,
    180,
    100,
  );
  const previous = curve(
    series.slice(0, period).map((x) => x.percent),
    1000,
    180,
    100,
  );
  const pick = (i) => setHover(Math.max(0, Math.min(period - 1, i)));
  const focus = current[hover];
  return (
    <>
      <section className="metrics">
        {metrics.map(([title, Icon, count, note]) => (
          <article className="card metric" key={title}>
            <div>
              <span>{title}</span>
              <strong>
                {count}
                {note && <small> {note}</small>}
              </strong>
            </div>
            <i aria-hidden="true">
              <Icon size={21} />
            </i>
          </article>
        ))}
      </section>
      <div className="analysis-grid">
        <section className="card chart">
          {!hasRooms ? (
            <>
              <h2>Загрузка отеля</h2>
              <div className="empty no-inventory">
                <BedDouble size={32} aria-hidden="true" />
                <b>Нет данных о загрузке</b>
                <span>Для расчёта нужен хотя бы один активный номер.</span>
              </div>
            </>
          ) : (
            <>
              <div className="row spread chart-top">
                <div>
                  <h2>
                    Загрузка отеля <span className="percent">{last.percent}%</span>
                  </h2>
                  <small>На {displayDate(day, true)}</small>
                </div>
                <div className="choose">
                  <select
                    aria-label="Период графика"
                    value={period}
                    onChange={(e) => {
                      setPeriod(Number(e.target.value));
                      setHover(null);
                    }}
                  >
                    {[7, 14, 30].map((n) => (
                      <option key={n} value={n}>
                        За {n} дней
                      </option>
                    ))}
                  </select>
                  <ChevronDown />
                </div>
              </div>
              <div
                className="plot"
                tabIndex="0"
                role="group"
                aria-label={`Загрузка на ${displayDate(day)} — ${current.at(-1).percent}%. Используйте стрелки для выбора дня.`}
                onFocus={() => pick(period - 1)}
                onBlur={() => setHover(null)}
                onKeyDown={(e) => {
                  if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
                    e.preventDefault();
                    pick((hover ?? period - 1) + (e.key === "ArrowRight" ? 1 : -1));
                  }
                }}
                onPointerMove={(e) => {
                  const box = e.currentTarget.getBoundingClientRect();
                  pick(Math.round(((e.clientX - box.left) * (period - 1)) / box.width));
                }}
                onPointerLeave={() => setHover(null)}
              >
                {[100, 75, 50, 25, 0].map((n) => (
                  <div key={n} className="grid-line" style={{ top: 100 - n + "%" }}>
                    <span>{n}%</span>
                  </div>
                ))}
                <svg viewBox="0 0 1000 180" preserveAspectRatio="none" aria-hidden="true">
                  <defs>
                    <linearGradient id="light" x2="0" y2="1">
                      <stop stopColor="#e44238" stopOpacity=".24" />
                      <stop offset="1" stopColor="#A11A17" stopOpacity=".025" />
                    </linearGradient>
                    <pattern id="stripe" width="7" height="180" patternUnits="userSpaceOnUse">
                      <path d="M1 0V180" stroke="#f15950" opacity=".16" />
                    </pattern>
                  </defs>
                  <path d={line + " V180 H0Z"} fill="url(#light)" />
                  <path d={line + " V180 H0Z"} fill="url(#stripe)" />
                  <path
                    d={previous}
                    fill="none"
                    stroke="#686362"
                    opacity=".78"
                    strokeWidth="1.2"
                    strokeDasharray="4 4"
                    vectorEffect="non-scaling-stroke"
                  />
                  <path
                    d={line}
                    fill="none"
                    stroke="#de1a16"
                    strokeWidth="2.6"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                {current.map(
                  (p, i) =>
                    (i === period - 1 || (i < period - 2 && i % Math.ceil((period - 1) / 5) === 0)) && (
                      <span className="tick" style={{ left: (i / (period - 1)) * 100 + "%" }} key={p.date}>
                        {displayDate(p.date)}
                      </span>
                    ),
                )}
                {focus && (
                  <div className="guide" style={{ left: (100 * hover) / (period - 1) + "%" }}>
                    <i style={{ top: 100 - focus.percent + "%" }} />
                    <div
                      role="status"
                      style={{
                        top: Math.min(95, Math.max(5, 100 - focus.percent)) + "%",
                        [hover < period / 2 ? "left" : "right"]: 12,
                      }}
                    >
                      {displayDate(focus.date, true)}
                      <b>{focus.percent}%</b>
                      {focus.occupiedRooms} из {focus.activeRooms}
                      <small>
                        {displayDate(series[hover].date, true)} · {series[hover].percent}%
                      </small>
                    </div>
                  </div>
                )}
              </div>
              <div className="row legend">
                <span aria-label={"Выбранный период, " + periodLabel(current)}>{periodLabel(current)}</span>
                <span aria-label={"Прошлый период, " + periodLabel(series.slice(0, period))}>
                  {periodLabel(series.slice(0, period))}
                </span>
              </div>
            </>
          )}
        </section>
        <FreeRooms data={data} day={day} open={open} navigate={navigate} refreshing={refreshing} />
      </div>
    </>
  );
}
