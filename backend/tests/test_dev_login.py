import pytest
from django.test import Client


def test_dev_login_lists_the_seeded_users(seeded, client):
    response = client.get("/api/dev_login/")
    assert response.status_code == 200
    assert b"Aarav Sharma" in response.content


def test_dev_login_logs_in_and_goes_to_the_dashboard(seeded, client, settings):
    response = client.get("/api/dev_login/", {"username": "23114001"})
    assert response.status_code == 302
    assert response["Location"] == f"{settings.FRONTEND_HOST}dashboard"
    assert client.get("/api/check_login/").json()["Logged_In"] is True


def test_dev_login_unknown_user_is_404(seeded, client):
    assert client.get("/api/dev_login/", {"username": "nobody"}).status_code == 404


def test_login_button_goes_to_dev_login_when_it_is_on(seeded, client):
    response = client.get("/api/send_token_request/")
    assert response.status_code == 302
    assert response["Location"].endswith("/api/dev_login/")


@pytest.fixture
def dev_login_off(settings):
    settings.DEV_LOGIN = False


def test_dev_login_is_404_when_off(seeded, dev_login_off):
    client = Client()
    assert client.get("/api/dev_login/").status_code == 404
    assert client.get("/api/dev_login/", {"username": "23114001"}).status_code == 404
    assert client.get("/api/check_login/").json()["Logged_In"] is False


def test_login_button_goes_to_channel_i_when_dev_login_is_off(seeded, dev_login_off, client):
    response = client.get("/api/send_token_request/")
    assert response["Location"].startswith("https://channeli.in/oauth/authorise/")
