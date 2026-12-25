"""Main URL table: admin, the JSON API, and the built Next.js site for every other path."""
from django.contrib import admin
from django.urls import include, path, re_path

from .views import serve_frontend

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include("bookings.urls")),
    re_path(r"^(?P<path>.*)$", serve_frontend),
]