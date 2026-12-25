import { useMemo, useState } from "react";
import { dayKey, formatDayLong, formatTimeIst, isAfternoon } from "../lib/format";
import BackButton from "./BackButton";
import DayStrip, { addDays } from "./DayStrip";

function clampKey(key, low, high) {
  if (!key || !low || !high) return key;
  if (key < low) return low;
  if (key > high) return high;
  return key;
}

export default function SlotPicker({
  appointments,
  error,
  chosen,
  onChoose,
  onContinue,
  onBack,
  onRetry,
  busy,
  selectionError,
}) {
  const days = useMemo(() => {
    const groups = new Map();
    for (const appointment of appointments || []) {
      const key = dayKey(appointment.starts_at);
      if (!groups.has(key)) groups.set(key, { key, slots: [] });
      groups.get(key).slots.push(appointment);
    }
    return Array.from(groups.values());
  }, [appointments]);
  const counts = useMemo(() => new Map(days.map((day) => [day.key, day.slots.length])), [days]);
  const firstKey = days[0]?.key;
  const lastKey = days[days.length - 1]?.key;
  const [windowStart, setWindowStart] = useState(null);
  const [selectedKey, setSelectedKey] = useState(null);

  if (error) {
    return (
      <section className="panel" aria-live="polite">
        <h1 className="headline" tabIndex={-1}>We couldn&rsquo;t load times.</h1>
        <p className="notice-text">Check your connection, then try again.</p>
        <button type="button" className="cta" onClick={onRetry}>Try again</button>
        <BackButton label="Back to services" onClick={onBack} />
      </section>
    );
  }
  if (!appointments) {
    return (
      <section className="panel" aria-busy="true">
        <h1 className="headline" tabIndex={-1}>Finding open times</h1>
        <div className="skeleton" />
        <div className="skeleton" />
        <div className="skeleton" />
      </section>
    );
  }
  if (appointments.length === 0) {
    return (
      <section className="panel">
        <h1 className="headline" tabIndex={-1}>All booked for now.</h1>
        <div className="notice">
          <p className="notice-title">No open times in the next three days</p>
          <p className="notice-text">A time reappears here if someone cancels.</p>
        </div>
        <button type="button" className="cta" onClick={onRetry}>Check again</button>
        <BackButton label="Back to services" onClick={onBack} />
      </section>
    );
  }

  const firstOverall = appointments[0];
  const shownStart = clampKey(windowStart || firstKey, firstKey, lastKey);
  const activeKey = selectedKey || firstKey;
  const activeDay = days.find((day) => day.key === activeKey);
  const activeSlots = activeDay ? activeDay.slots : [];
  const windowKeys = [0, 1, 2, 3, 4].map((offset) => addDays(shownStart, offset));
  function move(delta) {
    setWindowStart(clampKey(addDays(shownStart, delta), firstKey, lastKey));
  }

  return (
    <section className="panel">
      <h1 className="headline" tabIndex={-1}>When can you drop by?</h1>
      <DayStrip
        keys={windowKeys}
        counts={counts}
        activeKey={activeKey}
        onSelect={setSelectedKey}
        onMove={move}
        canMoveBack={shownStart > firstKey}
        canMoveForward={shownStart < lastKey}
      />
      {activeSlots.length === 0 ? (
        <div className="notice">
          <p className="notice-text">No open times on this day. Use the arrows to see other days.</p>
        </div>
      ) : (
        <div className="time-list" role="group" aria-label={`Open times on ${formatDayLong(activeSlots[0].starts_at)}`}>
          {activeSlots.map((appointment) => {
            const isChosen = chosen?.id === appointment.id;
            const tag = appointment.id === firstOverall.id ? "Earliest" : isAfternoon(appointment.starts_at) ? "Afternoon" : "";
            return (
              <button
                key={appointment.id}
                type="button"
                className="time-option"
                aria-pressed={isChosen}
                onClick={() => onChoose(appointment)}
              >
                <span className="time-label">{formatTimeIst(appointment.starts_at)}</span>
                {tag ? <span className="time-tag">{tag}</span> : null}
              </button>
            );
          })}
        </div>
      )}
      {selectionError ? <p className="field-error" role="alert">{selectionError}</p> : null}
      <button type="button" className="cta" onClick={onContinue} disabled={!chosen || busy}>
        {busy ? "Saving your choice…" : chosen ? `Continue with ${formatTimeIst(chosen.starts_at)}` : "Choose a time first"}
      </button>
      <BackButton label="Back to services" onClick={onBack} />
    </section>
  );
}