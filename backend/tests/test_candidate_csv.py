"""Uploading candidates from a CSV: a good file is saved whole, and a file with a mistake saves nothing."""

from pathlib import Path

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile

from mainapp.models import Candidate, Season

HEADER = "name,email,branch,mobile_no,year,CG,enrollment_number,candidate_from"
GOOD_ROW = "Asha Verma,asha@example.com,Physics,0000012345,1,8.6,26114901,T"
SAMPLE = Path(__file__).parents[2] / "docs" / "sample-candidates.csv"


@pytest.fixture
def season(seeded):
    return Season.objects.create(name="CSV season", season_type="dev")


def upload(client, season_id, content):
    if isinstance(content, str):
        content = content.encode()
    data = {"seasonId": season_id, "csv_file": SimpleUploadedFile("candidates.csv", content)}
    return client.post("/api/candidates/upload_data_through_file/", data)


def refused(client, season, *lines):
    """Uploads a file that must be refused without saving anything, and returns the response's data."""
    before = Candidate.objects.count()
    response = upload(client, season.id, "\n".join(lines))
    assert response.status_code == 400, response.data
    assert Candidate.objects.count() == before
    return response.data


def test_the_sample_file_is_saved(fourth_year, season):
    response = upload(fourth_year, season.id, SAMPLE.read_bytes())
    assert response.status_code == 200, response.data

    fields = ["name", "email", "branch", "mobile_no", "year", "CG", "enrollment_number", "candidate_from"]
    saved = Candidate.objects.filter(season=season).order_by("id")
    assert list(saved.values_list(*fields)) == [
        (
            "Asha Verma",
            "asha.verma@example.com",
            "Computer Science and Engineering",
            "0000012345",
            1,
            8.6,
            "26114901",
            "T",
        ),
        (
            "Kabir Rao",
            "kabir.rao@example.com",
            "Electrical Engineering",
            "0000023456",
            2,
            7.45,
            "25115902",
            "P",
        ),
        ("Meher Gill", "meher.gill@example.com", None, "0000034567", 1, None, "26117903", "T"),
        ("Dev Pillai", None, "Architecture", None, 3, 9.0, None, "O"),
    ]
    assert not saved.filter(is_exterminated=True).exists()


def test_a_file_saved_by_excel_works(fourth_year, season):
    """It starts with a byte order mark, ends lines with \\r\\n and can end with rows of empty cells."""
    content = "\r\n".join([HEADER, GOOD_ROW, ",,,,,,,", ""]).encode("utf-8-sig")
    assert upload(fourth_year, season.id, content).status_code == 200
    assert Candidate.objects.get(season=season).name == "Asha Verma"


def test_columns_can_be_in_any_order_with_others_between(fourth_year, season):
    content = (
        "candidate_from,notes,year,CG,name,email,branch,mobile_no,enrollment_number\nP,hello,2,,Kabir Rao\n"
    )
    assert upload(fourth_year, season.id, content).status_code == 200
    candidate = Candidate.objects.get(season=season)
    assert (candidate.name, candidate.year, candidate.candidate_from) == ("Kabir Rao", 2, "P")


def test_missing_columns_are_all_listed(fourth_year, season):
    data = refused(fourth_year, season, "name,email,branch,mobile_no,year,candidate_from", "Asha,,,,1,T")
    assert data == {
        "detail": "The file is missing these columns: CG, enrollment_number.",
        "missing_columns": ["CG", "enrollment_number"],
    }


@pytest.mark.parametrize(
    ("row", "column", "value", "message"),
    [
        (",,,,1,,,T", "name", "", "Can't be empty."),
        ("Dev,not-an-email,,,1,,,T", "email", "not-an-email", "Enter a valid email address."),
        ("Dev,,,000001234567890,1,,,T", "mobile_no", "000001234567890", "no more than 14 characters"),
        ("Dev,,,,two,,,T", "year", "two", "Must be a whole number."),
        ("Dev,,,,0,,,T", "year", "0", "Must be 1 or more."),
        ("Dev,,,,,,,T", "year", "", "Can't be empty."),
        ("Dev,,,,1,11,,T", "CG", "11", "Must be from 0 to 10."),
        ("Dev,,,,1,-1,,T", "CG", "-1", "Must be from 0 to 10."),
        ("Dev,,,,1,high,,T", "CG", "high", "Must be a number."),
        ("Dev,,,,1,nan,,T", "CG", "nan", "Must be a number."),
        ("Dev,,,,1,,261149011,T", "enrollment_number", "261149011", "no more than 8 characters"),
        ("Dev,,,,1,,,X", "candidate_from", "X", "Must be P, T or O."),
        ("Dev,,,,1,,", "candidate_from", "", "Can't be empty."),
    ],
)
def test_a_bad_value_names_its_row_and_column(fourth_year, season, row, column, value, message):
    data = refused(fourth_year, season, HEADER, GOOD_ROW, row)
    assert data["detail"] == "1 value needs fixing. Nothing was uploaded."
    [error] = data["errors"]
    assert (error["row"], error["column"], error["value"]) == (3, column, value)
    assert message in error["message"]


def test_every_mistake_is_listed_with_the_row_a_spreadsheet_shows(fourth_year, season):
    data = refused(fourth_year, season, HEADER, "Dev,,,,two,11,,T", "", GOOD_ROW, "Kabir,,,,1,,,X")
    assert data["detail"] == "3 values need fixing. Nothing was uploaded."
    assert [(e["row"], e["column"]) for e in data["errors"]] == [
        (2, "year"),
        (2, "CG"),
        (5, "candidate_from"),
    ]


@pytest.mark.parametrize(
    ("content", "detail"),
    [
        ("", "missing these columns: name, email"),
        (HEADER, "no candidates"),
        (HEADER + ",year\n" + GOOD_ROW + ",2", "more than once: year"),
        (b"PK\x03\x04\xff\xfe", "isn't a CSV file"),
    ],
)
def test_a_file_that_cannot_be_read_says_why(fourth_year, season, content, detail):
    response = upload(fourth_year, season.id, content)
    assert response.status_code == 400
    assert detail in response.data["detail"]


@pytest.mark.parametrize("season_id", ["999999", "null"])
def test_an_unknown_season_is_refused(fourth_year, seeded, season_id):
    response = upload(fourth_year, season_id, f"{HEADER}\n{GOOD_ROW}\n")
    assert response.status_code == 400
    assert "seasonId" in response.data


def test_juniors_cannot_upload(second_year, season):
    assert upload(second_year, season.id, SAMPLE.read_bytes()).status_code == 403
    assert not Candidate.objects.filter(season=season).exists()
