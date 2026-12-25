from django.db import models


class Service(models.Model):
    code = models.SlugField(max_length=40, unique=True)
    name = models.CharField(max_length=80)
    description = models.CharField(max_length=160)
    price_inr = models.PositiveIntegerField()
    duration_minutes = models.PositiveSmallIntegerField(default=30)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["price_inr"]

    def __str__(self):
        return f"{self.name} (₹{self.price_inr})"