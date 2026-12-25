from django.contrib import admin

from .models import Appointment, Booking, Selection


@admin.register(Appointment)
class AppointmentAdmin(admin.ModelAdmin):
    list_display = ("starts_at", "ends_at")
    ordering = ("starts_at",)


@admin.register(Booking)
class BookingAdmin(admin.ModelAdmin):
    list_display = ("reference", "customer_name", "service", "appointment", "status", "created_at")
    list_filter = ("status", "service")
    search_fields = ("reference", "customer_name", "customer_email")
    exclude = ("access_token", "request_key")

    def has_add_permission(self, request):
        return False

    def get_readonly_fields(self, request, obj=None):
        return [f.name for f in Booking._meta.fields if f.name not in ("access_token", "request_key")]


@admin.register(Selection)
class SelectionAdmin(admin.ModelAdmin):
    list_display = ("id", "service", "appointment", "status", "customer_name", "created_at")
    list_filter = ("status", "service")