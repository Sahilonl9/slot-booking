from django.urls import path

from . import views

urlpatterns = [
    path("services/", views.services_view),
    path("appointments/", views.appointments_view),
    path("selections/", views.selections_view),
    path("bookings/", views.bookings_view),
    path("my-booking/", views.my_booking_view),
    path("my-booking/cancel/", views.cancel_view),
    path("my-booking/pass.pdf", views.pass_pdf_view),
]