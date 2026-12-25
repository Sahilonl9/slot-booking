import { useRef, useState } from "react";
import { api } from "../lib/api";
import { formatClock, formatTime, looksLikeEmail } from "../lib/format";
import PassTicket from "./PassTicket";
import BackButton from "./BackButton";

function validate({ name, email }) {
  const problems = {};
  if (!name.trim()) problems.customer_name = "Enter your name.";
  if (!email.trim()) problems.customer_email = "Enter your email.";
  else if (!looksLikeEmail(email)) problems.customer_email = "Finish the email, like asha@example.com.";
  return problems;
}

export default function BookingForm({
  service,
  chosen,
  selectionId,
  requestKey,
  details,
  setDetails,
  onBooked,
  onSlotTaken,
  onBack,
  takenSlot,
  alternatives,
  onBookAlternative,
  onSeeTimes,
}) {
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  const inFlight = useRef(false);

  if (takenSlot) {
    const firstAlternative = alternatives?.[0];
    return (
      <section className="panel">
        <h1 className="headline" tabIndex={-1}>{formatClock(takenSlot.starts_at)} just got taken.</h1>
        <div className="notice">
          <p className="notice-text">You have not been booked. <strong>Your name and email are saved.</strong></p>
        </div>
        <PassTicket
          status="Time taken"
          tone="taken"
          serviceName={service?.name}
          priceInr={service?.price_inr}
          startsAt={takenSlot.starts_at}
          endsAt={takenSlot.ends_at}
          arriveBy={takenSlot.arrive_by}
          customerName={details.name}
        />
        {firstAlternative ? (
          <button type="button" className="cta" onClick={() => onBookAlternative(firstAlternative)}>
            Book {formatTime(firstAlternative.starts_at)} IST instead
          </button>
        ) : null}
        <button type="button" className="link-button-block" onClick={onSeeTimes}>See all open times</button>
      </section>
    );
  }

  async function submit() {
    if (inFlight.current) return;
    const problems = validate(details);
    setErrors(problems);
    if (Object.keys(problems).length > 0) {
      setStatus("idle");
      return;
    }
    inFlight.current = true;
    setStatus("saving");
    setMessage("");
    try {
      const data = await api.createBooking(
        {
          service_code: service.code,
          appointment_id: chosen.id,
          customer_name: details.name.trim(),
          customer_email: details.email.trim(),
          selection_id: selectionId,
        },
        requestKey,
      );
      onBooked(data.booking);
    } catch (error) {
      if (error.code === "slot_taken") {
        onSlotTaken(error.body?.open_appointments || []);
      } else if (error.code === "invalid_input" && Object.keys(error.fields).length > 0) {
        setErrors(error.fields);
        setStatus("idle");
      } else if (error.code === "slot_in_past" || error.code === "request_reused") {
        setStatus("stale");
        setMessage(error.message);
      } else {
        setStatus(error.kind === "network" ? "network" : "server");
      }
    } finally {
      inFlight.current = false;
    }
  }

  const problemCount = Object.keys(errors).length;
  const headline = problemCount === 0 ? "Who should we expect?" : problemCount === 1 ? "Check one detail." : "Check two details.";
  const saving = status === "saving";

  return (
    <form className="panel" noValidate onSubmit={(event) => { event.preventDefault(); submit(); }}>
      <h1 className="headline" tabIndex={-1}>{headline}</h1>
      <div className="field">
        <label htmlFor="customer-name">Your name</label>
        <input
          id="customer-name"
          name="customer_name"
          autoComplete="name"
          value={details.name}
          onChange={(event) => setDetails({ ...details, name: event.target.value })}
          aria-invalid={Boolean(errors.customer_name)}
          aria-describedby={errors.customer_name ? "customer-name-error" : undefined}
          disabled={saving}
        />
        {errors.customer_name ? <p id="customer-name-error" className="field-error">{errors.customer_name}</p> : null}
      </div>
      <div className="field">
        <label htmlFor="customer-email">Email</label>
        <input
          id="customer-email"
          name="customer_email"
          type="email"
          autoComplete="email"
          inputMode="email"
          value={details.email}
          onChange={(event) => setDetails({ ...details, email: event.target.value })}
          aria-invalid={Boolean(errors.customer_email)}
          aria-describedby={errors.customer_email ? "customer-email-error" : undefined}
          disabled={saving}
        />
        {errors.customer_email ? <p id="customer-email-error" className="field-error">{errors.customer_email}</p> : null}
      </div>
      {status === "network" ? (
        <div className="notice is-error" role="alert">
          <p className="notice-title">We couldn&rsquo;t reach the shop.</p>
          <p className="notice-text">Your booking may or may not have gone through. <strong>Trying again is safe and won&rsquo;t book twice.</strong></p>
        </div>
      ) : null}
      {status === "server" ? (
        <div className="notice is-error" role="alert">
          <p className="notice-title">We couldn&rsquo;t finish that booking.</p>
          <p className="notice-text">Nothing was booked. Try again in a moment.</p>
        </div>
      ) : null}
      {status === "stale" ? (
        <div className="notice is-error" role="alert">
          <p className="notice-title">That attempt is out of date.</p>
          <p className="notice-text">{message}</p>
        </div>
      ) : null}
      <p className="notice-text" aria-live="polite">{saving ? "Please wait. Pressing again won’t book twice." : "Nothing to pay now."}</p>
      <button type="submit" className="cta" disabled={saving}>
        {saving ? "Booking…" : status === "network" || status === "server" ? "Try again" : "Confirm booking"}
      </button>
      <BackButton label="Back to times" onClick={onBack} disabled={saving} />
    </form>
  );
}