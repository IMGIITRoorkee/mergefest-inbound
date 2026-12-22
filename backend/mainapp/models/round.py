import random

from django.db import models, transaction
from mainapp.constants import ROUND_TYPE_CHOICES


class Round(models.Model):
    name = models.CharField(max_length=200)
    type = models.CharField(max_length=2, choices=ROUND_TYPE_CHOICES)
    season = models.ForeignKey("Season", on_delete=models.CASCADE, related_name="round_season")
    # Marks are shown against random codes, not names, until a 4th year turns this off. Test rounds only.
    blind_marking = models.BooleanField(default=False)

    class Meta:
        verbose_name_plural = "Rounds"

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.blind_marking:
            self.assign_blind_codes()

    @transaction.atomic
    def assign_blind_codes(self):
        """Give everyone in the round who has no code yet a random one. Codes already given never change."""
        # Lock the round, so two requests can't hand out the same code.
        Round.objects.select_for_update().get(pk=self.pk)
        infos = list(self.round_info.all())
        used = {info.blind_code for info in infos}
        missing = [info for info in infos if info.blind_code is None]
        digits = 3
        while 9 * 10 ** (digits - 1) < 2 * len(infos):
            digits += 1
        codes = [f"T-{number}" for number in range(10 ** (digits - 1), 10**digits)]
        free = [code for code in codes if code not in used]
        for info, code in zip(missing, random.SystemRandom().sample(free, len(missing))):
            info.blind_code = code
        self.round_info.bulk_update(missing, ["blind_code"])
