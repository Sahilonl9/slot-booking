"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { api, newRequestKey, saveBlob } from "../lib/api";
import { looksLikeEmail } from "../lib/format";
import ServiceChooser from "./ServiceChooser";
import SlotPicker from "./SlotPicker";
import BookingForm from "./BookingForm";
import PassTicket from "./PassTicket";
import SavedBooking from "./SavedBooking";
import JourneyRail from "./JourneyRail";

const STAGE_BY_STEP = { service: 0, time: 1, details: 2 };
const LINK_PATTERN = /^#\/b\/([A-Za-z0-9_-]{16,128})$/;

function readTokenFromHash() {
  const match = window.location.hash.match(LINK_PATTERN);
  return match ? match[1] : null;
}

export default function SlotBookingApp() {
  const [theme, setTheme] = useState("light");
  const [token, setToken] = useState(undefined);
  const [services, setServices] = useState(null);
  const [servicesError, setServicesError] = useState(false);
  const [appointments, setAppointments] = useState(null);
  const [appointmentsError, setAppointmentsError] = useState(false);
  const [step, setStep] = useState("service");
  const [serviceCode, setServiceCode] = useState("laptop-diagnosis");
  const [chosen, setChosen] = useState(null);
  const [selectionId, setSelectionId] = useState(null);
  const [requestKey, setRequestKey] = useState(null);
  const [details, setDetails] = useState({ name: "", email: "" });
  const [takenSlot, setTakenSlot] = useState(null);
  const [booking, setBooking] = useState(null);
  const [justBooked, setJustBooked] = useState(false);
  const [notice, setNotice] = useState("");
  const [cancelled, setCancelled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [selectionError, setSelectionError] = useState("");
  const firstRender = useRef(true);

  const loadServices = useCallback(async () => {
    setServicesError(false);
    try {
      const data = await api.services();
      setServices(data.services);
    } catch {
      setServicesError(true);
    }
  }, []);

  const loadAppointments = useCallback(async () => {
    setAppointmentsError(false);
    try {
      const data = await api.appointments();
      setAppointments(data.appointments);
    } catch {
      setAppointmentsError(true);
    }
  }, []);

  useEffect(() => {
    setToken(readTokenFromHash());
    const stored = window.localStorage.getItem("slot-booking-theme");
    if (stored === "dark" || stored === "light") setTheme(stored);
    else if (window.matchMedia("(prefers-color-scheme: dark)").matches) setTheme("dark");
    loadServices();
    loadAppointments();
    const onHashChange = () => setToken(readTokenFromHash());
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [loadServices, loadAppointments]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    document.querySelector(".column h1")?.focus();
  }, [step, token]);

  function changeTheme(next) {
    setTheme(next);
    window.localStorage.setItem("slot-booking-theme", next);
  }

  const selectedService = useMemo(() => services?.find((s) => s.code === serviceCode) || null, [services, serviceCode]);

  async function reserve(appointment) {
    setBusy(true);
    setSelectionError("");
    try {
      const data = await api.createSelection(serviceCode, appointment.id);
      setSelectionId(data.selection.id);
      setChosen(appointment);
      setRequestKey(newRequestKey());
      setTakenSlot(null);
      setStep("details");
    } catch (error) {
      setSelectionError(error.kind === "network" ? "We couldn’t reach the shop. Check your connection and try again." : error.message);
      if (error.code === "slot_in_past") loadAppointments();
    } finally {
      setBusy(false);
    }
  }

  function handleSlotTaken(openTimes) {
    setTakenSlot(chosen);
    setChosen(null);
    setRequestKey(null);
    setAppointments(openTimes);
  }

  function handleBooked(newBooking) {
    setBooking(newBooking);
    setJustBooked(true);
    setCancelled(false);
    setToken(newBooking.access_token);
    window.history.replaceState(null, "", `#/b/${newBooking.access_token}`);
    setNotice("");
    downloadPass(newBooking);
  }

  async function downloadPass(confirmed) {
    try {
      saveBlob(await api.passPdf(confirmed.access_token), `slot-booking-${confirmed.reference}.pdf`);
    } catch {
      setNotice("The pass didn’t download automatically. Use Download pass below.");
    }
  }

  function startOver() {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    setToken(null);
    setBooking(null);
    setJustBooked(false);
    setCancelled(false);
    setNotice("");
    setStep("service");
    setChosen(null);
    setSelectionId(null);
    setRequestKey(null);
    setTakenSlot(null);
    setDetails({ name: "", email: "" });
    setSelectionError("");
    loadAppointments();
  }

  function seeAllTimes() {
    setTakenSlot(null);
    setChosen(null);
    setStep("time");
    loadAppointments();
  }

  const canBook = details.name.trim() !== "" && looksLikeEmail(details.email);
  const previewTone = step === "details" && canBook ? "ready" : "building";
  const previewStatus = step === "details" && canBook ? "Ready to book" : "Building your pass";
  const showingSaved = typeof token === "string";
  const journeyStage = showingSaved ? 4 : STAGE_BY_STEP[step];

  let content = null;
  if (showingSaved) {
    content = (
      <SavedBooking
        key={token}
        token={token}
        initialBooking={booking && booking.access_token === token ? booking : null}
        justBooked={justBooked}
        onStartOver={startOver}
        onStatus={(status) => setCancelled(status === "cancelled")}
        notice={notice}
      />
    );
  } else if (step === "service") {
    content = (
      <ServiceChooser
        services={services}
        selectedCode={serviceCode}
        onSelect={setServiceCode}
        onContinue={() => setStep("time")}
        error={servicesError}
        onRetry={loadServices}
      />
    );
  } else if (step === "time") {
    content = (
      <SlotPicker
        appointments={appointments}
        error={appointmentsError}
        chosen={chosen}
        onChoose={setChosen}
        onContinue={() => reserve(chosen)}
        onBack={() => setStep("service")}
        onRetry={loadAppointments}
        busy={busy}
        selectionError={selectionError}
      />
    );
  } else if (selectedService && (chosen || takenSlot)) {
    content = (
      <BookingForm
        service={selectedService}
        chosen={chosen}
        selectionId={selectionId}
        requestKey={requestKey}
        details={details}
        setDetails={setDetails}
        onBooked={handleBooked}
        onSlotTaken={handleSlotTaken}
        onBack={() => setStep("time")}
        takenSlot={takenSlot}
        alternatives={appointments || []}
        onBookAlternative={reserve}
        onSeeTimes={seeAllTimes}
      />
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <span className="wordmark">Slot Booking</span>
        <div className="topbar-right">
          <div className="theme-toggle" role="group" aria-label="Colour theme">
            <button type="button" aria-pressed={theme === "light"} onClick={() => changeTheme("light")}>Light</button>
            <button type="button" aria-pressed={theme === "dark"} onClick={() => changeTheme("dark")}>Dark</button>
          </div>
        </div>
      </header>
      <JourneyRail stage={journeyStage} cancelled={cancelled} />
      <main className={`layout ${showingSaved || takenSlot ? "is-single" : ""}`}>
        <div className="column">
          {content}
          {selectionError && step === "details" && !showingSaved ? <p className="field-error" role="alert">{selectionError}</p> : null}
        </div>
        {!showingSaved && !takenSlot ? (
          <aside className="stage" aria-label="Your booking so far">
            <PassTicket
              status={previewStatus}
              tone={previewTone}
              serviceName={selectedService?.name}
              priceInr={selectedService?.price_inr}
              startsAt={chosen?.starts_at}
              endsAt={chosen?.ends_at}
              arriveBy={chosen?.arrive_by}
              customerName={details.name.trim()}
            />
          </aside>
        ) : null}
      </main>
    </div>
  );
}