// A button-style "back" control with an arrow. Used to return to the previous step.
export default function BackButton({ label, onClick, disabled = false }) {  // label such as "Back to services"
  return (
    <button  // a button that returns to the previous step
      type="button"  // a plain button, so it never submits a form
      className="back-button"  // styling: outlined pill with an arrow
      onClick={onClick}  // the parent's function that changes the step
      disabled={disabled}  // blocked while a save is running
    >  {/* the arrow and the label go inside the button */}
      <svg  // the left-pointing arrow
        width="18"  // icon width in pixels
        height="18"  // icon height in pixels
        viewBox="0 0 24 24"  // the drawing area of the icon
        fill="none"  // no fill: the arrow is drawn with lines
        stroke="currentColor"  // the line takes the button's text colour
        strokeWidth="2"  // thickness of the lines
        strokeLinecap="round"  // rounded line ends
        strokeLinejoin="round"  // rounded corners where lines meet
        aria-hidden="true"  // decorative, so screen readers skip it
      >  {/* the drawing goes inside the icon */}
        <path d="M19 12H5" />  {/* the shaft of the arrow */}
        <path d="M11 6l-6 6 6 6" />  {/* the head of the arrow */}
      </svg>  {/* end of the icon */}
      <span>{label}</span>  {/* the visible words, such as Back to services */}
    </button>  // end of the button
  );  // the markup this component returns
}  // end of the component
