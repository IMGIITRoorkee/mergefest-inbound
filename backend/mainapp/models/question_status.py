from django.db import models


class Question_Status(models.Model):
    question = models.ForeignKey("Question", on_delete=models.CASCADE, related_name="question_info")
    student = models.ForeignKey("Candidate", on_delete=models.CASCADE, related_name="question_student_info")
    marks = models.IntegerField(blank=True, null=True)
    normalized_marks = models.FloatField(null=True, blank=True)
    comment = models.TextField(blank=True, null=True)
    # Who last changed the mark or comment, and when. mainapp.marking uses marked_at to spot collisions.
    marked_by = models.ForeignKey(
        "User", on_delete=models.SET_NULL, null=True, blank=True, related_name="marked_answers"
    )
    marked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name_plural = "Question_Status"
        unique_together = ["student", "question"]

    def __str__(self):
        return f"{self.student}-{self.question}"
