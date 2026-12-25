export const AUTO_DOWNLOAD = true; // false = the pass downloads only when the button is pressed
export const SUCCESS_MS = 1800;
export const PDF_SAVE_MS = 2700; // the file saves as the PDF icon lands in the tray
export const PDF_MS = 3100;
export const TOSS_MS = 2600;

export const prefersReducedMotion = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));