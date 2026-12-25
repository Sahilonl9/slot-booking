import { QRCodeSVG } from "qrcode.react";
import { formatClock, formatDayLong, formatRupees } from "../lib/format";

export default function PassTicket({
  status,
  tone = "building",
  serviceName,
  priceInr,
  startsAt,
  endsAt,
  arriveBy,
  customerName,
  reference,
}) {
  const struck = tone === "cancelled" || tone === "taken";
  return (
    <article className={`ticket tone-${tone}`} aria-label={`Booking ticket: ${status}`}>
      <div className="ticket-main">
        <div className="ticket-head">
          <span className="ticket-title">Slot Booking</span>
          <span className="pill">{status}</span>
        </div>
        <div className="ticket-times">
          <div className="time-block">
            <span className="label">Starts IST</span>
            <span className={`time-value ${struck ? "is-struck" : ""}`}>{startsAt ? formatClock(startsAt) : "--:--"}</span>
          </div>
          <span className="ticket-dash" aria-hidden="true" />
          <div className="time-block time-block-end">
            <span className="label">Ends IST</span>
            <span className={`time-value ${struck ? "is-struck" : ""}`}>{endsAt ? formatClock(endsAt) : "--:--"}</span>
          </div>
        </div>
        <div className="ticket-row">
          <div className="ticket-cell">
            <span className="label">Date, Asia/Kolkata</span>
            <span className="value">{startsAt ? formatDayLong(startsAt) : "Pick a day"}</span>
          </div>
          <div className="ticket-cell">
            <span className="label">Arrive by</span>
            <span className="value">{arriveBy ? formatClock(arriveBy) : "--"}</span>
          </div>
          <div className="ticket-cell ticket-cell-end">
            <span className="label">Fee</span>
            <span className="value fee">{priceInr ? formatRupees(priceInr) : "--"}</span>
          </div>
        </div>
        <div className="ticket-perf" aria-hidden="true" />
        <div className="ticket-bottom">
          <div className="ticket-customer">
            <span className="label">Customer</span>
            <span className="value">{customerName || "Add your name"}</span>
            {reference ? (
              <>
                <span className="label">Booking ref</span>
                <span className="value">{reference}</span>
                <span className="label">Service</span>
                <span className="value">{serviceName}</span>
              </>
            ) : null}
          </div>
          {reference ? (
            <div className="ticket-qr" role="img" aria-label={`QR code for booking ${reference}`}>
              <QRCodeSVG value={reference} size={76} />
            </div>
          ) : (
            <div className="ticket-qr ticket-qr-placeholder" aria-hidden="true" />
          )}
        </div>
      </div>
      <div className="ticket-stub">
        <span>diagnosis pass</span>
      </div>
    </article>
  );
}