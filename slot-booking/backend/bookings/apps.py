from django.apps import AppConfig  # base class for app configuration


class BookingsConfig(AppConfig):  # registers the bookings app with Django
    default_auto_field = "django.db.models.BigAutoField"  # 64-bit integer primary keys
    name = "bookings"  # the Python package name Django loads
    verbose_name = "Bookings (appointments and customers)"  # label shown in the admin sidebar
