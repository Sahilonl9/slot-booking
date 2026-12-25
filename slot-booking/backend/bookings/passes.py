"""Draws the downloadable boarding-pass PDF so it matches the on-screen ticket."""

from io import BytesIO
from pathlib import Path

from django.utils import timezone
from reportlab.graphics import renderPDF
from reportlab.graphics.barcode.qr import QrCodeWidget
from reportlab.graphics.shapes import Drawing
from reportlab.lib.colors import HexColor
from reportlab.lib.pagesizes import A6, landscape
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen import canvas

from .services import ARRIVE_EARLY

FONT_PAIRS = [
    (Path("C:/Windows/Fonts/arial.ttf"), Path("C:/Windows/Fonts/arialbd.ttf")),
    (Path("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"), Path("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf")),
]
SKY = "#CFE4EE"
WHITE = "#FFFFFF"
LIME = "#C4F04A"
INK = "#0C1322"
MUTED = "#4B5566"
LINE = "#D3DCE5"
STUB = "#E7EDF2"
ACCENT = "#2748D9"


def _fonts():
    for regular_path, bold_path in FONT_PAIRS:
        if regular_path.exists() and bold_path.exists():
            pdfmetrics.registerFont(TTFont("PassRegular", str(regular_path)))
            pdfmetrics.registerFont(TTFont("PassBold", str(bold_path)))
            return "PassRegular", "PassBold", True
    return "Helvetica", "Helvetica-Bold", False


def _fit(pdf, text, font, size, max_width):
    if pdf.stringWidth(text, font, size) <= max_width:
        return text
    while text and pdf.stringWidth(text + "…", font, size) > max_width:
        text = text[:-1]
    return text + "…"


def _draw_qr(pdf, value, x, y, size):
    widget = QrCodeWidget(value)
    left, bottom, right, top = widget.getBounds()
    drawing = Drawing(size, size, transform=[size / (right - left), 0, 0, size / (top - bottom), 0, 0])
    drawing.add(widget)
    renderPDF.draw(drawing, pdf, x, y)


def render_pass_pdf(booking):
    regular, bold, has_rupee = _fonts()
    start = timezone.localtime(booking.appointment.starts_at)
    end = timezone.localtime(booking.appointment.ends_at)
    arrive = start - ARRIVE_EARLY
    device = booking.service.name.split(" ")[0].lower()
    fee = f"₹{booking.price_inr}" if has_rupee else f"Rs {booking.price_inr}"

    buffer = BytesIO()
    page_w, page_h = landscape(A6)
    pdf = canvas.Canvas(buffer, pagesize=(page_w, page_h))
    pdf.setTitle(f"Slot Booking pass {booking.reference}")

    pdf.setFillColor(HexColor(SKY))
    pdf.rect(0, 0, page_w, page_h, stroke=0, fill=1)

    margin = 14
    x, y = margin, margin
    w, h = page_w - 2 * margin, page_h - 2 * margin
    top = y + h
    stub_w = 58
    main_w = w - stub_w
    pad = 20

    pdf.setFillColor(HexColor(STUB))
    pdf.roundRect(x, y, w, h, 12, stroke=0, fill=1)
    pdf.setFillColor(HexColor(WHITE))
    pdf.roundRect(x, y, main_w, h, 12, stroke=0, fill=1)
    pdf.setFillColor(HexColor(LIME))
    pdf.roundRect(x, top - 7, main_w, 7, 3, stroke=0, fill=1)
    pdf.setStrokeColor(HexColor(LINE))
    pdf.setDash(4, 4)
    pdf.setLineWidth(1.2)
    pdf.line(x + main_w, y + 12, x + main_w, top - 12)
    pdf.setDash()

    pdf.setFillColor(HexColor(INK))
    pdf.setFont(bold, 15)
    pdf.drawString(x + pad, top - 30, "Slot Booking")
    pill_w, pill_h = 92, 20
    pill_x, pill_y = x + main_w - pad - pill_w, top - 42
    pdf.setFillColor(HexColor(INK))
    pdf.roundRect(pill_x, pill_y, pill_w, pill_h, 10, stroke=0, fill=1)
    pdf.setFillColor(HexColor(WHITE))
    pdf.setFont(regular, 9)
    pdf.drawCentredString(pill_x + pill_w / 2, pill_y + 6.5, booking.get_status_display())

    pdf.setFillColor(HexColor(MUTED))
    pdf.setFont(regular, 8.5)
    pdf.drawString(x + pad, top - 62, "Starts IST")
    pdf.drawRightString(x + main_w - pad, top - 62, "Ends IST")

    pdf.setFillColor(HexColor(INK))
    pdf.setFont(bold, 24)
    pdf.drawString(x + pad, top - 94, start.strftime("%H:%M"))
    pdf.drawRightString(x + main_w - pad, top - 94, end.strftime("%H:%M"))
    pdf.setStrokeColor(HexColor(LINE))
    pdf.setDash(3, 3)
    pdf.line(x + pad + 92, top - 88, x + main_w - pad - 92, top - 88)
    pdf.setDash()

    pdf.setFillColor(HexColor(MUTED))
    pdf.setFont(regular, 8.5)
    pdf.drawString(x + pad, top - 118, "Date, Asia/Kolkata")
    pdf.drawString(x + pad + 130, top - 118, "Arrive by")
    pdf.drawRightString(x + main_w - pad, top - 118, "Fee")
    pdf.setFillColor(HexColor(INK))
    pdf.setFont(bold, 11)
    pdf.drawString(x + pad, top - 134, start.strftime("%a %d %b"))
    pdf.drawString(x + pad + 130, top - 134, arrive.strftime("%H:%M"))
    pdf.setFillColor(HexColor(ACCENT))
    pdf.drawRightString(x + main_w - pad, top - 134, fee)

    pdf.setStrokeColor(HexColor(LINE))
    pdf.setDash(4, 4)
    pdf.line(x + 10, top - 150, x + main_w - 10, top - 150)
    pdf.setDash()

    pdf.setFillColor(HexColor(MUTED))
    pdf.setFont(regular, 8.5)
    pdf.drawString(x + pad, top - 170, "Customer")
    pdf.drawString(x + pad + 130, top - 170, "Booking ref")
    pdf.setFillColor(HexColor(INK))
    pdf.setFont(bold, 12)
    name_room = main_w - pad - 130 - pad
    pdf.drawString(x + pad, top - 185, _fit(pdf, booking.customer_name, bold, 12, name_room))
    pdf.drawString(x + pad + 130, top - 185, booking.reference)
    pdf.setFillColor(HexColor(MUTED))
    pdf.setFont(regular, 8.5)
    pdf.drawString(x + pad + 130, top - 205, "Service")
    pdf.setFillColor(HexColor(INK))
    pdf.setFont(bold, 11)
    pdf.drawString(x + pad + 130, top - 219, booking.service.name)

    _draw_qr(pdf, booking.reference, x + pad, y + 10, 68)

    pdf.setFillColor(HexColor(MUTED))
    pdf.setFont(regular, 8.5)
    pdf.drawString(x + pad + 130, y + 40, f"Arrive by {arrive.strftime('%H:%M')} IST with your")
    pdf.drawString(x + pad + 130, y + 28, f"{device} and charger.")

    pdf.saveState()
    pdf.translate(x + main_w + stub_w / 2, y + h / 2)
    pdf.rotate(90)
    pdf.setFillColor(HexColor(MUTED))
    pdf.setFont(regular, 10)
    pdf.drawCentredString(0, -3, "diagnosis pass")
    pdf.restoreState()

    pdf.showPage()
    pdf.save()
    return buffer.getvalue()