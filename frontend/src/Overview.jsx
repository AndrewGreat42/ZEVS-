import { useMemo, useState, useId } from "react";
import { BedDouble, DoorOpen, LogIn, LogOut, ChevronDown } from "lucide-react";
import { datePlus, displayDate, summary } from "./lib";

// A horizontal tangent at extrema prevents overshooting 0–100%.
function curve(values, width, height, ceiling) {
  const step = width / (values.length - 1);
  const ys = values.map((v) => height * (1 - v / ceiling));
  const slopes = ys.map((v, i) => {
    const a = v - ys[i - 1],
      b = ys[i + 1] - v;
    return i === 0 ? b : i === ys.length - 1 ? a : a * b > 0 ? (2 * a * b) / (a + b) : 0;
  });
  return ys.reduce(
    (d, y, i) =>
      i
        ? d +
          ` C ${(i - 2 / 3) * step} ${ys[i - 1] + slopes[i - 1] / 3} ${(i - 1 / 3) * step} ${y - slopes[i] / 3} ${i * step} ${y}`
        : "M0 " + y,
    "",
  );
}
function Spark({ values }) {
  const id = useId();
  const line = curve(values, 92, 32, Math.max(1, ...values));
  return (
    <svg className="spark" viewBox="0 -3 92 39" aria-hidden="true">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".45" />
          <stop offset="1" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path fill={`url(#${id})`} d={line + " L92 36 H0Z"} />
      <path d={line} fill="none" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  );
}
const metrics = [
  ["Свободно", DoorOpen, "free", "#bfaaff"],
  ["Занято", BedDouble, "occupiedRooms", "#a4b8ff"],
  ["Заезды", LogIn, "arrivals", "#8eddd4"],
  ["Выезды", LogOut, "departures", "#deb1ea"],
];
export function Overview({ data, day }) {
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
        {metrics.map(([title, Icon, key, color]) => (
          <article className="card metric" key={key}>
            <div className="row">
              <Icon size={19} />
              {title}
            </div>
            <div className="row spread">
              <strong>
                {current.at(-1)[key]}
                {key === "occupiedRooms" && <small> из {data.stats.activeRooms}</small>}
              </strong>
              <div style={{ color }}>
                <Spark values={series.slice(-10).map((x) => x[key])} />
              </div>
            </div>
          </article>
        ))}
      </section>
      <section className="card chart">
        <div className="row spread chart-top">
          <h2>Загрузка отеля</h2>
          <div className="row legend">
            <span>Этот период</span>
            <span>Прошлый период</span>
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
                <stop stopColor="#baa8ff" stopOpacity=".38" />
                <stop offset="1" stopColor="#a58bfb" stopOpacity=".025" />
              </linearGradient>
              <pattern id="stripe" width="7" height="180" patternUnits="userSpaceOnUse">
                <path d="M1 0V180" stroke="#cbb7ff" opacity=".16" />
              </pattern>
            </defs>
            <path d={line + " V180 H0Z"} fill="url(#light)" />
            <path d={line + " V180 H0Z"} fill="url(#stripe)" />
            <path
              d={previous}
              fill="none"
              stroke="#dbd5ed"
              opacity=".78"
              strokeWidth="1.2"
              strokeDasharray="4 4"
              vectorEffect="non-scaling-stroke"
            />
            <path
              d={line}
              fill="none"
              stroke="#c6b6ff"
              strokeWidth="2.6"
              vectorEffect="non-scaling-stroke"
              style={{ filter: "drop-shadow(0 0 6px #b299fc70)" }}
            />
          </svg>
          {current.map(
            (p, i) =>
              (i === period - 1 || (i < period - 2 && i % Math.ceil((period - 1) / 7) === 0)) && (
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
                {displayDate(focus.date)}
                <b>{focus.percent}%</b>
              </div>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
