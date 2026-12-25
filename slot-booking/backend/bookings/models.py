"""Tables for appointments, bookings and pending selections."""

from django.db import models
from django.utils import timezone

from catalog.models import Service


class Appointment(models.Model):
    starts_at = models.DateTimeField(unique=True)
    ends_at = models.DateTimeField()

    class Meta:
        ordering = ["starts_at"]

    def __str__(self):
        return timezone.localtime(self.starts_at).strftime("%a %d %b, %I:%M %p IST")


class Booking(models.Model):
    CONFIRMED = "confirmed"
    CANCELLED = "cancelled"
    STATUS_CHOICES = [(CONFIRMED, "Confirmed"), (CANCELLED, "Cancelled")]

    reference = models.CharField(max_length=12, unique=True)
    service = models.ForeignKey(Service, on_delete=models.PROTECT)
    appointment = models.ForeignKey(Appointment, on_delete=models.PROTECT, related_name="bookings")
    active_appointment = models.OneToOneField(
        Appointment,
        on_delete=models.PROTECT,
        related_name="active_booking",
        null=True,
        blank=True,
        unique=True,
    )
    customer_name = models.CharField(max_length=120)
    customer_email = models.EmailField(max_length=254)
    price_inr = models.PositiveIntegerField()
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default=CONFIRMED)
    access_token = models.CharField(max_length=64, unique=True)
    request_key = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(default=timezone.now)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.reference} {self.customer_name} ({self.status})"


class Selection(models.Model):
    PENDING = "pending"
    BOOKED = "booked"
    STATUS_CHOICES = [(PENDING, "Pending"), (BOOKED, "Booked")]

    service = models.ForeignKey(Service, on_delete=models.PROTECT)
    appointment = models.ForeignKey(Appointment, on_delete=models.PROTECT, related_name="selections")
    customer_name = models.CharField(max_length=120, blank=True)
    customer_email = models.EmailField(max_length=254, blank=True)
    status = models.CharField(max_length=12, choices=STATUS_CHOICES, default=PENDING)
    booking = models.OneToOneField(
        Booking,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="selection",
    )
    created_at = models.DateTimeField(default=timezone.now)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"Selection {self.pk} ({self.status})"