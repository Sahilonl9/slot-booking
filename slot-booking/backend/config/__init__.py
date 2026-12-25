"""Project package for the Slot Booking backend."""  # what this package is
import pymysql  # pure-Python MySQL driver: no C compiler needed on Windows
pymysql.install_as_MySQLdb()  # lets Django's MySQL backend talk to MySQL through PyMySQL
