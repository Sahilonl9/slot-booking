const weekdayFormat = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
const monthFormat = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });

export function addDays(key, count) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + count)).toISOString().slice(0, 10);
}

function labelFor(key) {
  const [year, month, day] = key.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return { weekday: weekdayFormat.format(date), day: date.getUTCDate(), month: monthFormat.format(date) };
}

function Chevron({ direction }) {
  const points = direction === "left" ? "15 6 9 12 15 18" : "9 6 15 12 9 18";
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points={points} />
    </svg>
  );
}

export default function DayStrip({ keys, counts, activeKey, onSelect, onMove, canMoveBack, canMoveForward }) {
  return (
    <div
      className="day-strip"
      role="group"
      aria-label="Choose a day"
    >
      <button
        type="button"
        className="strip-arrow"
        onClick={() => onMove(-1)}
        disabled={!canMoveBack}
        aria-label="Show earlier days"
      >
        <Chevron direction="left" />
      </button>
      {keys.map((key) => {
        const { weekday, day, month } = labelFor(key);
        const count = counts.get(key) || 0;
        return (
          <button
            key={key}
            type="button"
            className="day-tab"
            aria-pressed={activeKey === key}
            onClick={() => onSelect(key)}
            aria-label={`${weekday} ${day} ${month}, ${count} open`}
          >
            <span className="day-name">{weekday}</span>
            <span className="day-number">{day}</span>
            <span className="day-count">{count ? `${count} open` : "None"}</span>
          </button>
        );
      })}
      <button
        type="button"
        className="strip-arrow"
        onClick={() => onMove(1)}
        disabled={!canMoveForward}
        aria-label="Show later days"
      >
        <Chevron direction="right" />
      </button>
    </div>
  );
}