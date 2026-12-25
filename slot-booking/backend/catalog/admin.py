from django.contrib import admin

from .models import Service


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ("code", "name", "price_inr", "duration_minutes", "is_active")
    search_fields = ("code", "name")