import io

import pytest
from django.core.management import call_command
from rest_framework.test import APIClient

from mainapp.models import User


@pytest.fixture(scope="session")
def django_db_setup(django_db_setup, django_db_blocker):
    """Seed once for the whole run. Each test still runs in its own transaction."""
    with django_db_blocker.unblock():
        call_command("seed", stdout=io.StringIO())


@pytest.fixture
def seeded(db):
    pass


def logged_in_client(username):
    client = APIClient()
    client.force_login(User.objects.get(username=username))
    return client


@pytest.fixture
def fourth_year(seeded):
    """Aarav, a 4th year: can see and change everything."""
    return logged_in_client("23114001")


@pytest.fixture
def second_year(seeded):
    """Rohan, a 2nd year: mostly read-only."""
    return logged_in_client("25119005")
