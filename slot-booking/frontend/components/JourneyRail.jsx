import { useState } from "react";

const STEPS = [
  { label: "Choose service", explain: "Pick Phone or Laptop diagnosis. It is a fixed fee, not a repair quote, and you pay nothing online." },
  { label: "Available slot", explain: "See real times in IST before we ask for any details. A time is only held once you confirm." },
  { label: "Enter details", explain: "Add your name and email. Nothing is booked until you confirm, and what you typed is kept if a time is taken." },
  { label: "Confirm", explain: "Your slot is held. Keep the private link or download the pass to reopen your booking later." },
  { label: "Cancel if needed", explain: "Cancel any time before your appointment starts. There is no fee." },
];

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="5 12 10 17 19 7" />
    </svg>
  );
}

export default function JourneyRail({ stage, cancelled }) {
  const [openIndex, setOpenIndex] = useState(null);
  return (
    <nav className="journey" aria-label="Booking journey">
      <ol className="journey-list">
        {STEPS.map((step, index) => {
          const isDone = index < stage || (cancelled && index === STEPS.length - 1);
          const isCurrent = !isDone && index === stage;
          const state = isDone ? "done" : isCurrent ? "current" : "upcoming";
          const isOpen = openIndex === index;
          const edge = index === 0 ? "is-first" : index === STEPS.length - 1 ? "is-last" : "";
          const word = isDone ? "done" : isCurrent ? "current" : "not started";
          return (
            <li key={step.label} className={`journey-item is-${state} ${edge} ${isOpen ? "is-open" : ""}`}>
              <button
                type="button"
                className="journey-dot"
                aria-label={`Step ${index + 1} of 5: ${step.label}, ${word}`}
                aria-describedby={`journey-tip-${index}`}
                aria-expanded={isOpen}
                onClick={() => setOpenIndex(isOpen ? null : index)}
              >
                {isDone ? <CheckIcon /> : index + 1}
              </button>
              <span className="journey-label">{step.label}</span>
              <span role="tooltip" id={`journey-tip-${index}`} className="journey-tip">{step.explain}</span>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}