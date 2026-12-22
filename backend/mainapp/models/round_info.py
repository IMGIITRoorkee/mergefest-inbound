from django.db import models


class Round_Info(models.Model):
    student = models.ForeignKey("Candidate", on_delete=models.CASCADE, related_name="round_student_info")
    round = models.ForeignKey("Round", on_delete=models.CASCADE, related_name="round_info")
    time_start = models.DateTimeField(blank=True, null=True)
    duration = models.DurationField(blank=True, null=True)
    # _marks_obtained and normalized_marks are worked out by mainapp.marks.recalculate.
    _marks_obtained = models.IntegerField(default=0, blank=True, null=True)
    remarks = models.TextField(blank=True, null=True)
    panel = models.ForeignKey(
        "Interview_Panel", on_delete=models.CASCADE, blank=True, null=True, related_name="round_panel"
    )
    submission_link = models.URLField(max_length=300, blank=True, null=True)
    normalized_marks = models.FloatField(blank=True, null=True)
    # Stands in for the name while the round is marked blind. Only /api/rounds/<id>/blind_codes/ links the two.
    blind_code = models.CharField(max_length=12, blank=True, null=True, editable=False)

    class Meta:
        verbose_name_plural = "Round_Info"
        verbose_name = "Round_Info"
        unique_together = ["student", "round"]
        constraints = [
            models.UniqueConstraint(fields=["round", "blind_code"], name="unique_blind_code_in_round"),
        ]

    def __str__(self):
        return f"{self.student}-{self.round}"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        if self.blind_code is None and self.round.blind_marking:
            self.round.assign_blind_codes()
            self.refresh_from_db(fields=["blind_code"])
