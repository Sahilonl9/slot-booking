from django.apps import AppConfig  # base class for app configuration


class CatalogConfig(AppConfig):  # registers the catalog app with Django
    default_auto_field = "django.db.models.BigAutoField"  # 64-bit integer primary keys
    name = "catalog"  # the Python package name Django loads
    verbose_name = "Catalog (services and prices)"  # label shown in the admin sidebar
