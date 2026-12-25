#!/usr/bin/env python  # lets the file run directly with the Python interpreter
"""Django's command-line entry point: runserver, migrate, createsuperuser, seed_demo and test."""  # what this file is for
import os  # read and set environment variables
import sys  # read the command typed after manage.py


def main():  # starts whichever Django command was typed
    os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")  # use this project's settings file
    try:  # import inside try so a missing install gives a clear message
        from django.core.management import execute_from_command_line  # Django's command dispatcher
    except ImportError as exc:  # Django is missing, usually because the venv is not active
        raise ImportError("Couldn't import Django. Activate the venv, then run: pip install -r requirements.txt") from exc  # plain-language fix
    execute_from_command_line(sys.argv)  # run the command the user typed


if __name__ == "__main__":  # only run when this file is executed directly
    main()  # start the command
