"""Automated tests: one-slot invariant, retries, conflicts, cancellation, private links, seeding and races."""

import io
import json
import threading
import uuid
from datetime import timedelta

from django.core.management import call_command
from django.db import connection
from django.test import TestCase, TransactionTestCase, skipUnlessDBFeature
from django.utils import timezone

from catalog.models import Service
from .models import Appointment, Booking, Selection
from .services import (
    NotCancellable,
    RequestReused,
    SlotInPast,
    SlotTaken,
    cancel_booking,
    create_booking,
    open_appointments,
)


def make_service(code="laptop-diagnosis", price=499):
    return Service.objects.create(code=code, name="Laptop diagnosis", description="Test service", price_inr=price, duration_minutes=30)


def make_slot(hours=24):
    start = timezone.now() + timedelta(hours=hours)
    return Appointment.objects.create(starts_at=start, ends_at=start + timedelta(minutes=30))


def book(slot, key=None, name="Asha Rao", email="asha@example.com"):
    return create_booking(
        service_code="laptop-diagnosis",
        appointment_id=slot.pk,
        customer_name=name,
        customer_email=email,
        request_key=key or str(uuid.uuid4()),
    )


class BookingInvariantTests(TestCase):
    def setUp(self):
        make_service()
        self.slot = make_slot()

    def test_one_slot_can_be_held_by_only_one_customer(self):
        _, created = book(self.slot)
        self.assertTrue(created)
        with self.assertRaises(SlotTaken):
            book(self.slot, name="Ravi Kumar", email="ravi@example.com")
        self.assertEqual(Booking.objects.filter(status=Booking.CONFIRMED).count(), 1)

    def test_retry_with_the_same_key_returns_the_original_booking(self):
        key = str(uuid.uuid4())
        first, created_first = book(self.slot, key=key)
        second, created_second = book(self.slot, key=key)
        self.assertTrue(created_first)
        self.assertFalse(created_second)
        self.assertEqual(first.pk, second.pk)
        self.assertEqual(Booking.objects.count(), 1)

    def test_the_same_key_for_a_different_slot_is_refused(self):
        key = str(uuid.uuid4())
        book(self.slot, key=key)
        other = make_slot(hours=48)
        with self.assertRaises(RequestReused):
            book(other, key=key)

    def test_cancelling_releases_the_slot_for_another_customer(self):
        booking, _ = book(self.slot)
        cancel_booking(booking)
        self.assertIn(self.slot.pk, [a.pk for a in open_appointments()])
        _, created = book(self.slot, name="Ravi Kumar", email="ravi@example.com")
        self.assertTrue(created)
        self.assertEqual(Booking.objects.filter(status=Booking.CONFIRMED).count(), 1)

    def test_a_time_in_the_past_cannot_be_booked(self):
        past = make_slot(hours=-1)
        with self.assertRaises(SlotInPast):
            book(past)

    def test_a_booking_cannot_be_cancelled_after_its_start_time(self):
        booking, _ = book(self.slot)
        now = timezone.now()
        Appointment.objects.filter(pk=self.slot.pk).update(starts_at=now - timedelta(minutes=1), ends_at=now + timedelta(minutes=29))
        with self.assertRaises(NotCancellable):
            cancel_booking(booking)

    def test_cancelling_twice_gives_the_same_result(self):
        booking, _ = book(self.slot)
        cancel_booking(booking)
        again = cancel_booking(booking)
        self.assertEqual(again.status, Booking.CANCELLED)

    def test_a_pending_selection_holds_no_slot(self):
        selection = Selection.objects.create(service=Service.objects.get(), appointment=self.slot)
        self.assertEqual(selection.status, Selection.PENDING)
        self.assertIn(self.slot.pk, [a.pk for a in open_appointments()])
        book(self.slot)


class ApiTests(TestCase):
    def setUp(self):
        self.service = make_service()
        self.slot = make_slot()
        self.other_slot = make_slot(hours=30)

    def post(self, path, payload, key=None, token=None):
        headers = {}
        if key:
            headers["HTTP_IDEMPOTENCY_KEY"] = key
        if token:
            headers["HTTP_X_BOOKING_TOKEN"] = token
        return self.client.post(path, data=json.dumps(payload), content_type="application/json", **headers)

    def booking_payload(self, **overrides):
        payload = {"service_code": "laptop-diagnosis", "appointment_id": self.slot.pk, "customer_name": "Asha Rao", "customer_email": "asha@example.com"}
        payload.update(overrides)
        return payload

    def test_a_booking_id_alone_does_not_open_a_booking(self):
        booking, _ = book(self.slot)
        self.assertEqual(self.client.get("/api/my-booking/").status_code, 404)
        self.assertEqual(self.client.get("/api/my-booking/", HTTP_X_BOOKING_TOKEN=str(booking.pk)).status_code, 404)

    def test_a_valid_token_opens_the_booking(self):
        booking, _ = book(self.slot)
        response = self.client.get("/api/my-booking/", HTTP_X_BOOKING_TOKEN=booking.access_token)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["booking"]["reference"], booking.reference)

    def test_the_server_ignores_a_price_sent_by_the_browser(self):
        response = self.post("/api/bookings/", self.booking_payload(price_inr=1), key=str(uuid.uuid4()))
        self.assertEqual(response.status_code, 201)
        self.assertEqual(response.json()["booking"]["price_inr"], 499)

    def test_a_double_post_with_the_same_key_creates_one_booking(self):
        key = str(uuid.uuid4())
        first = self.post("/api/bookings/", self.booking_payload(), key=key)
        second = self.post("/api/bookings/", self.booking_payload(), key=key)
        self.assertEqual(first.status_code, 201)
        self.assertEqual(second.status_code, 200)
        self.assertEqual(first.json()["booking"]["reference"], second.json()["booking"]["reference"])
        self.assertEqual(Booking.objects.count(), 1)

    def test_a_booking_without_an_idempotency_key_is_refused(self):
        response = self.post("/api/bookings/", self.booking_payload())
        self.assertEqual(response.status_code, 422)
        self.assertEqual(Booking.objects.count(), 0)

    def test_an_invalid_email_returns_a_message_for_that_field(self):
        response = self.post("/api/bookings/", self.booking_payload(customer_email="asha@"), key=str(uuid.uuid4()))
        self.assertEqual(response.status_code, 422)
        self.assertEqual(response.json()["error"]["fields"]["customer_email"], "Finish the email, like asha@example.com.")

    def test_a_slot_conflict_returns_open_times_and_keeps_the_typed_details(self):
        book(self.slot)
        selection = Selection.objects.create(service=self.service, appointment=self.slot)
        response = self.post("/api/bookings/", self.booking_payload(selection_id=selection.pk), key=str(uuid.uuid4()))
        self.assertEqual(response.status_code, 409)
        body = response.json()
        self.assertEqual(body["error"]["code"], "slot_taken")
        self.assertIn(self.other_slot.pk, [item["id"] for item in body["open_appointments"]])
        selection.refresh_from_db()
        self.assertEqual(selection.customer_name, "Asha Rao")
        self.assertEqual(selection.status, Selection.PENDING)

    def test_a_pending_selection_is_completed_by_the_booking(self):
        created = self.post("/api/selections/", {"service_code": "laptop-diagnosis", "appointment_id": self.slot.pk})
        self.assertEqual(created.status_code, 201)
        selection_id = created.json()["selection"]["id"]
        response = self.post("/api/bookings/", self.booking_payload(selection_id=selection_id), key=str(uuid.uuid4()))
        self.assertEqual(response.status_code, 201)
        selection = Selection.objects.get(pk=selection_id)
        self.assertEqual(selection.status, Selection.BOOKED)
        self.assertIsNotNone(selection.booking_id)

    def test_cancelling_over_the_api_frees_the_slot(self):
        booking, _ = book(self.slot)
        response = self.post("/api/my-booking/cancel/", {}, token=booking.access_token)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["booking"]["status"], "cancelled")
        open_ids = [item["id"] for item in self.client.get("/api/appointments/").json()["appointments"]]
        self.assertIn(self.slot.pk, open_ids)

    def test_the_pass_pdf_is_only_given_to_the_token_holder(self):
        booking, _ = book(self.slot)
        self.assertEqual(self.client.get("/api/my-booking/pass.pdf").status_code, 404)
        response = self.client.get("/api/my-booking/pass.pdf", HTTP_X_BOOKING_TOKEN=booking.access_token)
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/pdf")
        self.assertTrue(response.content.startswith(b"%PDF"))

    def test_an_unknown_api_address_returns_json_not_html(self):
        response = self.client.get("/api/does-not-exist/")
        self.assertEqual(response.status_code, 404)
        self.assertEqual(response.json()["error"]["code"], "not_found")

    def test_the_services_endpoint_returns_the_fixed_prices(self):
        Service.objects.create(code="phone-diagnosis", name="Phone diagnosis", description="x", price_inr=299, duration_minutes=30)
        response = self.client.get("/api/services/")
        prices = {s["code"]: s["price_inr"] for s in response.json()["services"]}
        self.assertEqual(prices, {"laptop-diagnosis": 499, "phone-diagnosis": 299})


class SeedTests(TestCase):
    def test_seed_creates_six_non_overlapping_slots_over_three_days_and_can_be_repeated(self):
        call_command("seed_demo", stdout=io.StringIO())
        call_command("seed_demo", stdout=io.StringIO())
        slots = list(Appointment.objects.order_by("starts_at"))
        self.assertEqual(len(slots), 6)
        self.assertEqual(sorted({timezone.localtime(s.starts_at).strftime("%H:%M") for s in slots}), ["11:00", "16:30"])
        for earlier, later in zip(slots, slots[1:]):
            self.assertLessEqual(earlier.ends_at, later.starts_at)
        self.assertTrue(all(s.starts_at > timezone.now() for s in slots))
        self.assertEqual(len({timezone.localtime(s.starts_at).date() for s in slots}), 3)
        self.assertEqual(Service.objects.count(), 2)

    def test_start_date_option_seeds_three_days_from_the_chosen_day(self):
        call_command("seed_demo", start_date="2030-01-05", stdout=io.StringIO())
        days = sorted({timezone.localtime(s.starts_at).date() for s in Appointment.objects.all()})
        self.assertEqual([d.isoformat() for d in days], ["2030-01-05", "2030-01-06", "2030-01-07"])


class SimultaneousRequestTests(TransactionTestCase):
    @skipUnlessDBFeature("has_select_for_update")
    def test_two_simultaneous_requests_for_one_slot_book_exactly_once(self):
        make_service()
        slot = make_slot()
        barrier = threading.Barrier(2)
        outcomes = []
        lock = threading.Lock()

        def attempt(name):
            try:
                barrier.wait()
                book(slot, name=name, email=f"{name.lower()}@example.com")
                result = "booked"
            except SlotTaken:
                result = "slot_taken"
            except Exception as exc:
                result = f"error: {exc!r}"
            finally:
                connection.close()
            with lock:
                outcomes.append(result)

        threads = [threading.Thread(target=attempt, args=(name,)) for name in ("Asha", "Ravi")]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual(sorted(outcomes), ["booked", "slot_taken"])
        self.assertEqual(Booking.objects.filter(status=Booking.CONFIRMED).count(), 1)

    @skipUnlessDBFeature("has_select_for_update")
    def test_two_simultaneous_retries_with_the_same_key_make_one_booking(self):
        make_service()
        slot = make_slot()
        key = str(uuid.uuid4())
        barrier = threading.Barrier(2)
        references = []
        lock = threading.Lock()

        def attempt():
            try:
                barrier.wait()
                booking, _ = book(slot, key=key)
                with lock:
                    references.append(booking.reference)
            finally:
                connection.close()

        threads = [threading.Thread(target=attempt) for _ in range(2)]
        for thread in threads:
            thread.start()
        for thread in threads:
            thread.join()
        self.assertEqual(len(references), 2)
        self.assertEqual(references[0], references[1])
        self.assertEqual(Booking.objects.count(), 1)