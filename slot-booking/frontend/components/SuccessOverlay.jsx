"use client";

import { useEffect, useRef } from "react";
import { SUCCESS_MS } from "../lib/motion";

const COLORS = ["#c6f94e", "#ff8fbd", "#9d8bff", "#ffc27a", "#ffffff"];

export default function SuccessOverlay({ detail, onDone }) {
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const timer = setTimeout(() => done.current(), SUCCESS_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className="mo-success" onClick={() => done.current()}>
      <div className="mo-badge" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => {
          const angle = (i / 24) * Math.PI * 2;
          const style = {
            background: COLORS[i % COLORS.length],
            "--x": `${Math.round(Math.cos(angle) * (110 + (i % 3) * 45))}px`,
            "--y": `${Math.round(Math.sin(angle) * (150 + (i % 4) * 45))}px`,
          };
          return <i key={i} className="mo-confetti" style={style} />;
        })}
        <span className="mo-ring" />
        <span className="mo-ring mo-late" />
        <svg className="mo-tick" viewBox="0 0 130 130">
          <circle cx="65" cy="65" r="65" fill="#fff" />
          <path d="M38 68l19 19 36-40" fill="none" stroke="#0f7a43" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div className="mo-success-text" role="status">
        <strong>Booking successful!</strong>
        <span>{detail}</span>
        <small>Tap to skip</small>
      </div>
    </div>
  );
}