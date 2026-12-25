import "./globals.css";  // the one stylesheet for the whole app
import "./motion.css";  // extra styles used only by the three animations

export const metadata = {  // title and description shown in the browser tab and search results
  title: "Slot Booking",  // the product name
  description: "Choose a repair diagnosis, see real times in IST, and book without paying anything online.",  // one-sentence summary
};  // end of metadata

export const viewport = {  // how the page scales on phones
  width: "device-width",  // use the phone's real width
  initialScale: 1,  // no zoom on first load
};  // end of viewport

export default function RootLayout({ children }) {  // wraps every page
  return (
    // This comment sits above <html> on purpose: a space before a comment inside <html> becomes a text node that React rejects
    <html lang="en-IN">{/* the page language is English as used in India */}
      <body>{children}</body>{/* the app is rendered inside body */}
    </html>  // end of the document
  );  // the document this layout returns
}  // end of RootLayout