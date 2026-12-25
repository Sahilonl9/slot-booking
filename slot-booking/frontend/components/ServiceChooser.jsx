import { formatRupees, deviceWord } from "../lib/format";

function DeviceIcon({ code }) {
  if (code === "phone-diagnosis") {
    return (
      <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <rect x="6.5" y="2.5" width="11" height="19" rx="2.5" />
        <path d="M11 18.2h2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <rect x="4.5" y="5" width="15" height="10" rx="1.6" />
      <path d="M2.5 18.5h19" strokeLinecap="round" />
    </svg>
  );
}

export default function ServiceChooser({ services, selectedCode, onSelect, onContinue, error, onRetry }) {
  if (error) {
    return (
      <section className="panel" aria-live="polite">
        <h1 className="headline" tabIndex={-1}>We couldn&rsquo;t load prices.</h1>
        <p className="notice-text">Check your connection, then try again.</p>
        <button type="button" className="cta" onClick={onRetry}>Try again</button>
      </section>
    );
  }
  if (!services) {
    return (
      <section className="panel" aria-busy="true">
        <h1 className="headline" tabIndex={-1}>What needs fixing?</h1>
        <div className="skeleton" />
        <div className="skeleton" />
      </section>
    );
  }
  const selected = services.find((service) => service.code === selectedCode);
  return (
    <section className="panel">
      <h1 className="headline" tabIndex={-1}>What needs fixing?</h1>
      <fieldset className="service-list">
        <legend className="visually-hidden">Choose a repair service</legend>
        {services.map((service) => {
          const isSelected = service.code === selectedCode;
          return (
            <label key={service.code} className={`service-card ${isSelected ? "is-selected" : ""}`}>
              <input
                type="radio"
                name="service"
                value={service.code}
                checked={isSelected}
                onChange={() => onSelect(service.code)}
                className="visually-hidden"
              />
              <span className="service-top">
                <span className="service-icon"><DeviceIcon code={service.code} /></span>
                <span className="service-price">{formatRupees(service.price_inr)}</span>
              </span>
              <span className="service-name">{service.name}</span>
              <span className="service-desc">{service.description}. {service.duration_minutes} minutes.</span>
            </label>
          );
        })}
      </fieldset>
      <p className="notice-text">Fixed diagnostic fee, not a final repair quote. You pay nothing online.</p>
      <button type="button" className="cta" onClick={onContinue} disabled={!selected}>
        {selected ? `See ${deviceWord(selected.name)} times` : "Choose a service first"}
      </button>
    </section>
  );
}