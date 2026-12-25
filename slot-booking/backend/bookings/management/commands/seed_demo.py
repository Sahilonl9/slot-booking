from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from bookings.models import Appointment
from catalog.models import Service

SHOP_TZ = ZoneInfo("Asia/Kolkata")
DEFAULT_DAYS = 3
DAILY_STARTS = [time(11, 0), time(16, 30)]
SERVICES = [
    {"code": "laptop-diagnosis", "name": "Laptop diagnosis", "description": "We find why it's slow or won't start", "price_inr": 499, "duration_minutes": 30},
    {"code": "phone-diagnosis", "name": "Phone diagnosis", "description": "We check screen, battery and charging", "price_inr": 299, "duration_minutes": 30},
]


class Command(BaseCommand):
    help = "Create the services and appointments for a number of days (safe to run again)."

    def add_arguments(self, parser):
        parser.add_argument(
            "--start-date",
            default=None,
            help="First day to seed, as YYYY-MM-DD in Asia/Kolkata time, for example 2026-12-26.",
        )
        parser.add_argument(
            "--days",
            type=int,
            default=DEFAULT_DAYS,
            help="How many days to seed, with two slots each. Use 6 to cover 26 to 31 December.",
        )

    def handle(self, *args, **options):
        days = options["days"]
        if days < 1:
            raise CommandError("--days must be at least 1.")
        for row in SERVICES:
            fields = {key: value for key, value in row.items() if key != "code"}
            Service.objects.update_or_create(code=row["code"], defaults=fields)
        first_day = self._first_day(options["start_date"])
        created = 0
        for offset in range(days):
            day = first_day + timedelta(days=offset)
            for start_time in DAILY_STARTS:
                starts_at = datetime.combine(day, start_time, tzinfo=SHOP_TZ)
                _, was_created = Appointment.objects.get_or_create(
                    starts_at=starts_at,
                    defaults={"ends_at": starts_at + timedelta(minutes=30)},
                )
                created += int(was_created)
        last_day = first_day + timedelta(days=days - 1)
        total = Appointment.objects.count()
        self.stdout.write(
            self.style.SUCCESS(
                f"Services ready. Seeded {first_day:%d %b} to {last_day:%d %b %Y}: "
                f"added {created} appointment(s); {total} exist in total."
            )
        )

    def _first_day(self, text):
        if text is None:
            return timezone.now().astimezone(SHOP_TZ).date() + timedelta(days=1)
        try:
            return date.fromisoformat(text)
        except ValueError as exc:
            raise CommandError("--start-date must look like 2026-12-26.") from exc