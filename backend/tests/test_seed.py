import io

import pytest
from django.core.management import CommandError, call_command

from mainapp.models import Candidate, Question_Status, Round_Info, Season, Sectional_Marks, User


def test_seed_makes_a_full_season(seeded):
    assert Season.objects.count() == 3
    assert User.objects.count() == 6
    assert Candidate.objects.count() == 52
    # Every candidate in a round has a row for each section and question of that round.
    for info in Round_Info.objects.all():
        sections = info.round.section_round.all()
        assert Sectional_Marks.objects.filter(student=info.student, section__in=sections).count() == len(
            sections
        )
        questions = sum(s.question_section.count() for s in sections)
        assert (
            Question_Status.objects.filter(student=info.student, question__section__in=sections).count()
            == questions
        )


def test_seed_refuses_to_run_twice(seeded):
    with pytest.raises(CommandError):
        call_command("seed")


def test_seed_reset_replaces_the_data(seeded):
    call_command("seed", "--reset", stdout=io.StringIO())
    assert Season.objects.count() == 3
    assert User.objects.count() == 6


def test_seed_uses_only_made_up_contact_details(seeded):
    for email in Candidate.objects.values_list("email", flat=True):
        assert email.endswith("@example.com")
    for mobile in Candidate.objects.values_list("mobile_no", flat=True):
        assert mobile.startswith("00000")
