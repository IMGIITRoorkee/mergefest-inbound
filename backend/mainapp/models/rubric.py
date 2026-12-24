from django.db import models


class RubricLine(models.Model):
    """One thing a question is marked on. A question's lines add up to its max marks."""

    question = models.ForeignKey("Question", on_delete=models.CASCADE, related_name="rubric")
    text = models.TextField()
    max_marks = models.PositiveIntegerField()
    order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["order", "id"]

    def __str__(self):
        return self.text


class RubricMark(models.Model):
    """An answer's marks for one rubric line. A line that isn't marked has no row."""

    line = models.ForeignKey("RubricLine", on_delete=models.CASCADE, related_name="line_marks")
    answer = models.ForeignKey("Question_Status", on_delete=models.CASCADE, related_name="rubric_marks")
    marks = models.PositiveIntegerField()

    class Meta:
        unique_together = ["line", "answer"]

    def __str__(self):
        return f"{self.line}: {self.marks}"
