"""Booking rules in one place: price and time checks, locking, retries, conflicts and cancellation."""

import secrets
from datetime import timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone

from catalog.models import Service
from .models import Appointment, Booking, Selection

ARRIVE_EARLY = timedelta(minutes=5)
REFERENCE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
OPEN_LIMIT = 40


class BookingError(Exception):
    status = 400
    code = "booking_error"

    def __init__(self, message, fields=None):
        super().__init__(message)
        self.message = message
        self.fields = fields or {}


class InvalidInput(BookingError):
    status = 422
    code = "invalid_input"


class NotFound(BookingError):
    status = 404
    code = "not_found"


class SlotTaken(BookingError):
    status = 409
    code = "slot_taken"


class SlotInPast(BookingError):
    status = 422
    code = "slot_in_past"


class RequestReused(BookingError):
    status = 409
    code = "request_reused"


class NotCancellable(BookingError):
    status = 409
    code = "not_cancellable"


def open_appointments(now=None):
    now = now or timezone.now()
    return (
        Appointment.objects.filter(starts_at__gt=now, active_booking__isnull=True)
        .order_by("starts_at")[:OPEN_LIMIT]
    )


def _as_int(value, field):
    try:
        return int(value)
    except (TypeError, ValueError) as exc:
        raise InvalidInput(f"{field} must be a whole number.", {field: "Choose a time."}) from exc


def get_service(service_code):
    if not service_code:
        raise InvalidInput("Choose a service.", {"service_code": "Choose a service."})
    try:
        return Service.objects.get(code=service_code, is_active=True)
    except Service.DoesNotExist as exc:
        raise InvalidInput("That service isn't available.", {"service_code": "That service isn't available."}) from exc


def get_future_appointment(appointment_id):
    appointment_id = _as_int(appointment_id, "appointment_id")
    try:
        appointment = Appointment.objects.get(pk=appointment_id)
    except Appointment.DoesNotExist as exc:
        raise NotFound("That time doesn't exist.") from exc
    if appointment.starts_at <= timezone.now():
        raise SlotInPast("That time has already passed. Pick another time.")
    return appointment


def create_selection(*, service_code, appointment_id):
    service = get_service(service_code)
    appointment = get_future_appointment(appointment_id)
    return Selection.objects.create(service=service, appointment=appointment)


def create_booking(*, service_code, appointment_id, customer_name, customer_email, request_key, selection_id=None):
    selection_id = _as_int(selection_id, "selection_id") if selection_id not in (None, "") else None
    existing = Booking.objects.filter(request_key=request_key).first()
    if existing:
        if existing.appointment_id != _as_int(appointment_id, "appointment_id") or existing.service.code != service_code:
            raise RequestReused("This request was already used for a different booking.")
        return existing, False
    service = get_service(service_code)
    appointment = get_future_appointment(appointment_id)
    try:
        with transaction.atomic():
            locked = Appointment.objects.select_for_update().get(pk=appointment.pk)
            same_attempt = Booking.objects.filter(request_key=request_key).first()
            if same_attempt:
                return same_attempt, False
            if locked.starts_at <= timezone.now():
                raise SlotInPast("That time has already passed. Pick another time.")
            if Booking.objects.filter(active_appointment=locked).exists():
                raise SlotTaken("That time was just booked by someone else.")
            booking = Booking.objects.create(
                reference=_new_reference(),
                service=service,
                appointment=locked,
                active_appointment=locked,
                customer_name=customer_name,
                customer_email=customer_email,
                price_inr=service.price_inr,
                status=Booking.CONFIRMED,
                access_token=secrets.token_urlsafe(32),
                request_key=request_key,
            )
            if selection_id:
                _mark_selection_booked(selection_id, booking)
    except SlotTaken:
        _remember_details(selection_id, customer_name, customer_email)
        raise
    except IntegrityError:
        existing = Booking.objects.filter(request_key=request_key).first()
        if existing:
            return existing, False
        _remember_details(selection_id, customer_name, customer_email)
        if Booking.objects.filter(active_appointment=appointment).exists():
            raise SlotTaken("That time was just booked by someone else.")
        raise
    return booking, True


def _mark_selection_booked(selection_id, booking):
    Selection.objects.filter(pk=selection_id).update(
        status=Selection.BOOKED,
        booking=booking,
        customer_name=booking.customer_name,
        customer_email=booking.customer_email,
        updated_at=timezone.now(),
    )


def _remember_details(selection_id, customer_name, customer_email):
    if selection_id:
        Selection.objects.filter(pk=selection_id).update(
            customer_name=customer_name,
            customer_email=customer_email,
            updated_at=timezone.now(),
        )


def _new_reference():
    while True:
        code = "".join(secrets.choice(REFERENCE_ALPHABET) for _ in range(4))
        reference = f"SB-{code}"
        if not Booking.objects.filter(reference=reference).exists():
            return reference


def get_booking_by_token(token):
    if not token or len(token) > 64:
        raise NotFound("This link didn't open a booking.")
    booking = (
        Booking.objects.select_related("service", "appointment")
        .filter(access_token=token)
        .first()
    )
    if booking is None:
        raise NotFound("This link didn't open a booking.")
    return booking


def cancel_booking(booking, now=None):
    now = now or timezone.now()
    with transaction.atomic():
        locked = Booking.objects.select_for_update().select_related("appointment").get(pk=booking.pk)
        if locked.status == Booking.CANCELLED:
            return locked
        if locked.appointment.starts_at <= now:
            raise NotCancellable("This appointment has already started, so it can't be cancelled here.")
        locked.status = Booking.CANCELLED
        locked.cancelled_at = now
        locked.active_appointment = None
        locked.save(update_fields=["status", "cancelled_at", "active_appointment"])
        return locked