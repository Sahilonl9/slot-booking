import { useCallback, useEffect, useRef, useState } from "react";
import { api, saveBlob } from "../lib/api";
import { deviceWord, formatTimeIst } from "../lib/format";
import PassTicket from "./PassTicket";

export default function SavedBooking({ token, initialBooking, justBooked, onStartOver, notice, onStatus }) {
  const [booking, setBooking] = useState(initialBooking || null);
  const [loadError, setLoadError] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const [cancelBusy, setCancelBusy] = useState(false);
  const [cancelError, setCancelError] = useState("");
  const [info, setInfo] = useState("");
  const headingRef = useRef(null);

  const load = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await api.myBooking(token);
      setBooking(data.booking);
    } catch (error) {
      setLoadError(error.kind === "network" ? "network" : error.status === 404 ? "missing" : "server");
    }
  }, [token]);

  useEffect(() => {
    if (!initialBooking) load();
  }, [initialBooking, load]);

  useEffect(() => {
    if (booking?.status === "cancelled") headingRef.current?.focus();
  }, [booking?.status]);

  useEffect(() => {
    if (booking) onStatus?.(booking.status);
  }, [booking?.status]);

  async function cancel() {
    setCancelBusy(true);
    setCancelError("");
    try {
      const data = await api.cancelBooking(token);
      setBooking(data.booking);
      setConfirming(false);
    } catch (error) {
      setCancelError(error.kind === "network" ? "We couldn’t reach the shop. Nothing was cancelled yet. Try again." : error.message);
    } finally {
      setCancelBusy(false);
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setInfo("Link copied. Anyone with it can view or cancel this booking.");
    } catch {
      setInfo("Couldn’t copy automatically. Copy the link from the address bar.");
    }
  }

  async function download() {
    try {
      saveBlob(await api.passPdf(token), `slot-booking-${booking.reference}.pdf`);
      setInfo("");
    } catch {
      setInfo("We couldn’t download the pass. Try again.");
    }
  }

  if (loadError === "missing") {
    return (
      <section className="panel">
        <h1 className="headline" tabIndex={-1}>This link didn’t open a booking.</h1>
        <div className="notice">
          <p className="notice-title">Check that you copied the whole link</p>
          <p className="notice-text">We can’t show details without the full private link.</p>
        </div>
        <button type="button" className="cta" onClick={onStartOver}>Start a new booking</button>
      </section>
    );
  }
  if (loadError) {
    return (
      <section className="panel" aria-live="polite">
        <h1 className="headline" tabIndex={-1}>We couldn’t reach the shop.</h1>
        <p className="notice-text">Check your connection, then try again. Your booking is safe.</p>
        <button type="button" className="cta" onClick={load}>Try again</button>
      </section>
    );
  }
  if (!booking) {
    return (
      <section className="panel" aria-busy="true">
        <h1 className="headline" tabIndex={-1}>Finding your booking</h1>
        <div className="skeleton tall" />
      </section>
    );
  }

  const cancelled = booking.status === "cancelled";
  const device = deviceWord(booking.service.name);
  const headline = cancelled ? "Booking cancelled." : justBooked ? "You’re booked." : "Your saved booking";

  return (
    <section className="panel">
      <h1 className="headline" tabIndex={-1} ref={headingRef}>
        {justBooked && !cancelled ? <span className="check" aria-hidden="true">✓ </span> : null}
        {headline}
      </h1>
      <p className="notice-text">
        {cancelled
          ? `No fee. ${formatTimeIst(booking.starts_at)} is open again for another customer.`
          : `Arrive by ${formatTimeIst(booking.arrive_by)} with your ${device} and charger. Anyone with your private link can view or cancel this booking.`}
      </p>
      <PassTicket
        status={cancelled ? "Cancelled" : "Confirmed"}
        tone={cancelled ? "cancelled" : "confirmed"}
        serviceName={booking.service.name}
        priceInr={booking.price_inr}
        startsAt={booking.starts_at}
        endsAt={booking.ends_at}
        arriveBy={booking.arrive_by}
        customerName={booking.customer_name}
        reference={cancelled ? null : booking.reference}
      />
      {notice ? <p className="notice-text" role="status">{notice}</p> : null}
      {!cancelled ? <button type="button" className="cta" onClick={download}>Download pass</button> : null}
      {!cancelled ? (
        <div className="button-row">
          <button type="button" className="secondary" onClick={copyLink}>Copy private link</button>
          {booking.can_cancel ? (
            <button type="button" className="secondary" onClick={() => setConfirming(true)} disabled={confirming}>Cancel, no fee</button>
          ) : null}
        </div>
      ) : null}
      {!cancelled && !booking.can_cancel ? (
        <p className="notice-text">This appointment has already started, so it can’t be cancelled here.</p>
      ) : null}
      {confirming ? (
        <div className="notice confirm-panel" role="group" aria-labelledby="confirm-question">
          <p id="confirm-question" className="notice-title">Cancel this booking? No fee.</p>
          <div className="button-row">
            <button type="button" className="secondary" autoFocus onClick={() => setConfirming(false)} disabled={cancelBusy}>Keep it</button>
            <button type="button" className="danger" onClick={cancel} disabled={cancelBusy}>{cancelBusy ? "Cancelling…" : "Yes, cancel"}</button>
          </div>
          {cancelError ? <p className="field-error" role="alert">{cancelError}</p> : null}
        </div>
      ) : null}
      {info ? <p className="notice-text" role="status">{info}</p> : null}
      {cancelled ? <button type="button" className="cta" onClick={onStartOver}>Book another time</button> : null}
    </section>
  );
}