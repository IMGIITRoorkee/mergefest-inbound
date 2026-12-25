from django.db import models


class Sectional_Marks(models.Model):
    section = models.ForeignKey("Section", on_delete=models.CASCADE, related_name="marks_section")
    student = models.ForeignKey("Candidate", on_delete=models.CASCADE, related_name="sectional_marks_student")
    # Worked out by mainapp.marks.recalculate, except in sections without questions, where it's typed in.
    marks = models.IntegerField(null=True, blank=True)
    normalized_marks = models.FloatField(blank=True, null=True)
    comment = models.TextField(blank=True, null=True)

    class Meta:
        verbose_name_plural = "Sectional_marks"
        unique_together = ["student", "section"]

    def __str__(self):
        return f"{self.section}-{self.student}"
