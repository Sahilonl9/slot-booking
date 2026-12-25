// Formatting helpers. Every time shown to a customer is in the shop timezone (IST), whatever the visitor's own clock says.
const SHOP_TZ = "Asia/Kolkata";  // the shop's timezone name in the IANA database

const timeFormat = new Intl.DateTimeFormat("en-US", { timeZone: SHOP_TZ, hour: "numeric", minute: "2-digit", hour12: true });  // "11:00 AM"
const dayShortFormat = new Intl.DateTimeFormat("en-GB", { timeZone: SHOP_TZ, weekday: "short", day: "numeric" });  // "Thu 24"
const dayLongFormat = new Intl.DateTimeFormat("en-GB", { timeZone: SHOP_TZ, weekday: "short", day: "numeric", month: "short" });  // "Thu 24 Dec"
const dayKeyFormat = new Intl.DateTimeFormat("en-CA", { timeZone: SHOP_TZ, year: "numeric", month: "2-digit", day: "2-digit" });  // "2026-12-24", used for grouping
const hourFormat = new Intl.DateTimeFormat("en-GB", { timeZone: SHOP_TZ, hour: "2-digit", hour12: false });  // "16" for 4 PM
const clockFormat = new Intl.DateTimeFormat("en-GB", { timeZone: SHOP_TZ, hour: "2-digit", minute: "2-digit", hour12: false });  // "11:00" or "16:30"

export function formatClock(iso) {  // "11:00" for the big numbers on the ticket
  return clockFormat.format(new Date(iso));  // 24-hour IST clock
}  // end of this block

export function formatTime(iso) {  // "11:00 AM"
  return timeFormat.format(new Date(iso));  // convert the stored UTC time to IST
}  // end of this block

export function formatTimeIst(iso) {  // "11:00 AM IST"
  return `${formatTime(iso)} IST`;  // the label removes any doubt about the timezone
}  // end of this block

export function formatDayShort(iso) {  // "Thu 24"
  return dayShortFormat.format(new Date(iso));  // used on the day buttons
}  // end of this block

export function formatDayLong(iso) {  // "Thu 24 Dec"
  return dayLongFormat.format(new Date(iso));  // used on the ticket
}  // end of this block

export function dayKey(iso) {  // "2026-12-24"
  return dayKeyFormat.format(new Date(iso));  // a stable key for grouping times by IST day
}  // end of this block

export function isAfternoon(iso) {  // true from 12:00 IST onwards
  return Number(hourFormat.format(new Date(iso))) >= 12;  // compare the IST hour with noon
}  // end of this block

export function formatRupees(amount) {  // "₹499"
  return `₹${amount}`;  // rupee sign and whole-rupee amount
}  // end of this block

const EMAIL_SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;  // a rough shape check; the server does the real validation

export function looksLikeEmail(text) {  // true when the text has the shape of an email address
  return EMAIL_SHAPE.test((text || "").trim());  // trim first so a stray space does not fail it
}  // end of this block

export function deviceWord(serviceName) {  // "laptop" from "Laptop diagnosis"
  return (serviceName || "device").split(" ")[0].toLowerCase();  // the first word, lower-cased, for sentences
}  // end of this block
