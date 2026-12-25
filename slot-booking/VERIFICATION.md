## 1. Automated backend tests

Command: `python manage.py test bookings`

- SQLite (development fallback): 24 tests. 22 pass and 2 are skipped. The two simultaneous-request tests are skipped because SQLite locks the whole database. Before that change, they failed intermittently when threads wrote at the same time; in ten runs with a file database, nine failed.
- MySQL: the two simultaneous-request tests run here. Result: [fill in after running them on MySQL].