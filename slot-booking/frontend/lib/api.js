// Small wrapper around fetch(). Every API call goes through request(), so errors look the same everywhere.
const API_BASE = process.env.NEXT_PUBLIC_API_BASE || "";  // dev: Django on port 8000; production build: "" means the same origin

export class ApiError extends Error {  // an error the screens can switch on
  constructor(kind, status, body) {  // kind is "network", "client" or "server"
    super(body?.error?.message || "Something went wrong. Try again.");  // customer-safe text from the server, or a generic line
    this.name = "ApiError";  // readable in logs
    this.kind = kind;  // which kind of failure happened
    this.status = status;  // HTTP status; 0 when no response arrived
    this.code = body?.error?.code || null;  // stable code such as slot_taken
    this.fields = body?.error?.fields || {};  // field-level messages for the form
    this.body = body;  // the whole error body (for open_appointments)
  }  // end of this block
}  // end of this block

async function request(path, { method = "GET", headers = {}, json, asBlob = false } = {}) {  // the one place fetch is called
  const options = { method, headers: { ...headers }, cache: "no-store" };  // never cache private booking data
  if (json !== undefined) {  // a JSON body was supplied
    options.headers["Content-Type"] = "application/json";  // tell Django how to read the body
    options.body = JSON.stringify(json);  // convert the object to text
  }  // end of this block
  let response;  // filled in when the request completes
  try {  // send the request; a network failure is caught below
    response = await fetch(`${API_BASE}${path}`, options);  // send the request
  } catch {  // fetch only rejects when no response came back at all
    throw new ApiError("network", 0, null);  // the phone or laptop could not reach the shop
  }  // end of this block
  if (!response.ok) {  // any 4xx or 5xx answer
    const data = await response.json().catch(() => null);  // the error body, if it is JSON
    throw new ApiError(response.status >= 500 ? "server" : "client", response.status, data);  // classify the failure
  }  // end of this block
  if (asBlob) return response.blob();  // binary file, such as the PDF pass
  return response.json().catch(() => null);  // the JSON payload
}  // end of this block

export const api = {  // every call the screens make
  services: () => request("/api/services/"),  // the price list
  appointments: () => request("/api/appointments/"),  // open future times
  createSelection: (serviceCode, appointmentId) =>  // record a pending choice (holds no slot)
    request("/api/selections/", { method: "POST", json: { service_code: serviceCode, appointment_id: appointmentId } }),  // the request that records a pending choice
  createBooking: (payload, requestKey) =>  // confirm a booking; the Idempotency-Key makes retries safe
    request("/api/bookings/", { method: "POST", headers: { "Idempotency-Key": requestKey }, json: payload }),  // the booking request, sent with the retry key
  myBooking: (token) => request("/api/my-booking/", { headers: { "X-Booking-Token": token } }),  // reopen by private link
  cancelBooking: (token) => request("/api/my-booking/cancel/", { method: "POST", headers: { "X-Booking-Token": token } }),  // cancel, no fee
  passPdf: (token) => request("/api/my-booking/pass.pdf", { headers: { "X-Booking-Token": token }, asBlob: true }),  // the PDF bytes
};  // end of this definition

export function newRequestKey() {  // a unique key for one booking attempt
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();  // standard UUID where the browser provides it
  const bytes = new Uint8Array(16);  // fallback for plain-http addresses such as a phone on the local network
  globalThis.crypto.getRandomValues(bytes);  // fill with random bytes
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");  // 32 hexadecimal characters
}  // end of this block

export function saveBlob(blob, filename) {  // starts a file download in the browser
  const url = URL.createObjectURL(blob);  // a temporary address for the file
  const link = document.createElement("a");  // an invisible link element
  link.href = url;  // point it at the file
  link.download = filename;  // suggested file name
  document.body.appendChild(link);  // some browsers need the link in the page
  link.click();  // start the download
  link.remove();  // tidy up the link
  setTimeout(() => URL.revokeObjectURL(url), 1000);  // free the temporary address after a moment
}  // end of this block
