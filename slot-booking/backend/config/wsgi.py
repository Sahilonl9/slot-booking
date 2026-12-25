"""WSGI entry point for production-style servers such as waitress or gunicorn."""  # what this file is for
import os  # read and set environment variables
from django.core.wsgi import get_wsgi_application  # Django's WSGI adapter

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")  # use this project's settings by default
application = get_wsgi_application()  # the callable that the WSGI server runs
