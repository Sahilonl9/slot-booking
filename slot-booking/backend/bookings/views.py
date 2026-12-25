"""JSON API views. Each view checks the request, calls services.py and returns JSON."""

import json
import logging

from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.http import HttpResponse, JsonResponse
from django.utils import timezone
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_GET, require_POST

from catalog.models import Service
from .models import Booking
from .passes import render_pass_pdf
from .services import (
    ARRIVE_EARLY,
    BookingError,
    InvalidInput,
    SlotTaken,
    cancel_booking,
    create_booking,
    create_selection,
    get_booking_by_token,
    open_appointments,
)

logger = logging.getLogger(__name__)


def service_payload(service):
    return {
        "code": service.code,
        "name": service.name,
        "description": service.description,
        "price_inr": service.price_inr,
        "duration_minutes": service.duration_minutes,
    }


def appointment_payload(appointment):
    return {
        "id": appointment.pk,
        "starts_at": appointment.starts_at.isoformat(),
        "ends_at": appointment.ends_at.isoformat(),
        "arrive_by": (appointment.starts_at - ARRIVE_EARLY).isoformat(),
    }


def booking_payload(booking, *, include_token=False, now=None):
    now = now or timezone.now()
    starts_at = booking.appointment.starts_at
    data = {
        "reference": booking.reference,
        "status": booking.status,
        "service": service_payload(booking.service),
        "price_inr": booking.price_inr,
        "starts_at": starts_at.isoformat(),
        "ends_at": booking.appointment.ends_at.isoformat(),
        "arrive_by": (starts_at - ARRIVE_EARLY).isoformat(),
        "customer_name": booking.customer_name,
        "cancelled_at": booking.cancelled_at.isoformat() if booking.cancelled_at else None,
        "can_cancel": booking.status == Booking.CONFIRMED and starts_at > now,
    }
    if include_token:
        data["access_token"] = booking.access_token
    return data


def error_response(exc):
    body = {"error": {"code": exc.code, "message": exc.message}}
    if exc.fields:
        body["error"]["fields"] = exc.fields
    if isinstance(exc, SlotTaken):
        body["open_appointments"] = [appointment_payload(a) for a in open_appointments()]
    return JsonResponse(body, status=exc.status)


def read_json(request):
    try:
        data = json.loads(request.body or b"{}")
    except (ValueError, UnicodeDecodeError) as exc:
        raise InvalidInput("The request wasn't valid JSON.") from exc
    if not isinstance(data, dict):
        raise InvalidInput("The request must be a JSON object.")
    return data


def validated_customer(data):
    name = str(data.get("customer_name", "")).strip()
    email = str(data.get("customer_email", "")).strip()
    problems = {}
    if not name:
        problems["customer_name"] = "Enter your name."
    elif len(name) > 120:
        problems["customer_name"] = "Keep your name under 120 characters."
    try:
        validate_email(email)
    except ValidationError:
        problems["customer_email"] = "Finish the email, like asha@example.com."
    if problems:
        raise InvalidInput("Please check the highlighted details.", problems)
    return name, email


def idempotency_key(request):
    key = request.headers.get("Idempotency-Key", "").strip()
    if not (8 <= len(key) <= 64) or not all(ch.isalnum() or ch == "-" for ch in key):
        raise InvalidInput("This booking attempt has no valid key. Refresh the page and try again.")
    return key


def private_booking(request):
    token = request.headers.get("X-Booking-Token", "").strip()
    return get_booking_by_token(token)


@require_GET
def services_view(request):
    services = Service.objects.filter(is_active=True)
    return JsonResponse({"services": [service_payload(s) for s in services]})


@require_GET
def appointments_view(request):
    return JsonResponse({"appointments": [appointment_payload(a) for a in open_appointments()]})


@csrf_exempt
@require_POST
def selections_view(request):
    try:
        data = read_json(request)
        selection = create_selection(service_code=data.get("service_code"), appointment_id=data.get("appointment_id"))
    except BookingError as exc:
        return error_response(exc)
    return JsonResponse({"selection": {"id": selection.pk, "status": selection.status}}, status=201)


@csrf_exempt
@require_POST
def bookings_view(request):
    try:
        key = idempotency_key(request)
        data = read_json(request)
        name, email = validated_customer(data)
        booking, created = create_booking(
            service_code=data.get("service_code"),
            appointment_id=data.get("appointment_id"),
            customer_name=name,
            customer_email=email,
            request_key=key,
            selection_id=data.get("selection_id"),
        )
    except BookingError as exc:
        return error_response(exc)
    except Exception:
        logger.exception("Booking failed unexpectedly")
        return JsonResponse({"error": {"code": "server_error", "message": "Something went wrong on our side. Nothing was booked. Try again."}}, status=500)
    return JsonResponse({"booking": booking_payload(booking, include_token=True)}, status=201 if created else 200)


@require_GET
def my_booking_view(request):
    try:
        booking = private_booking(request)
    except BookingError as exc:
        return error_response(exc)
    response = JsonResponse({"booking": booking_payload(booking)})
    response["Cache-Control"] = "no-store"
    return response


@csrf_exempt
@require_POST
def cancel_view(request):
    try:
        booking = cancel_booking(private_booking(request))
    except BookingError as exc:
        return error_response(exc)
    response = JsonResponse({"booking": booking_payload(booking)})
    response["Cache-Control"] = "no-store"
    return response


@require_GET
def pass_pdf_view(request):
    try:
        booking = private_booking(request)
    except BookingError as exc:
        return error_response(exc)
    response = HttpResponse(render_pass_pdf(booking), content_type="application/pdf")
    response["Content-Disposition"] = f'attachment; filename="slot-booking-{booking.reference}.pdf"'
    response["Cache-Control"] = "no-store"
    return response