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

    class Meta:
        verbose_name_plural = "Round_Info"
        verbose_name = "Round_Info"
        unique_together = ["student", "round"]

    def __str__(self):
        return f"{self.student}-{self.round}"
