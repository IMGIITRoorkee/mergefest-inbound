"""Reads an uploaded CSV of candidates, and says which columns, rows and values are wrong."""

import csv
import io

from rest_framework import status
from rest_framework.exceptions import APIException

from mainapp.serializers import CandidateRowSerializer

COLUMNS = CandidateRowSerializer.Meta.fields


class InvalidFile(APIException):
    """A 400 that says what's wrong. Unlike ValidationError, it doesn't turn row numbers into text."""

    status_code = status.HTTP_400_BAD_REQUEST

    def __init__(self, detail, **extra):
        self.detail = {"detail": detail, **extra}


def read_candidates(csv_file):
    """The validated fields of each candidate in the file. Raises InvalidFile if anything in it is wrong."""
    header, *rows = _read_rows(csv_file)
    missing = [column for column in COLUMNS if column not in header]
    if missing:
        raise InvalidFile(
            f"The file is missing these columns: {', '.join(missing)}.", missing_columns=missing
        )
    repeated = [column for column in COLUMNS if header.count(column) > 1]
    if repeated:
        raise InvalidFile(f"The file has these columns more than once: {', '.join(repeated)}.")

    candidates, errors = [], []
    # Numbered as a spreadsheet numbers them: the header is row 1.
    for number, cells in enumerate(rows, start=2):
        if not any(cells):
            continue
        # A row can be shorter than the header when its last cells are empty.
        values = dict(zip(header, cells))
        serializer = CandidateRowSerializer(data={column: values.get(column) or None for column in COLUMNS})
        if serializer.is_valid():
            candidates.append(serializer.validated_data)
            continue
        errors += [
            {"row": number, "column": column, "value": values.get(column, ""), "message": str(message)}
            for column in COLUMNS
            for message in serializer.errors.get(column, [])
        ]
    if errors:
        count = "1 value needs" if len(errors) == 1 else f"{len(errors)} values need"
        raise InvalidFile(f"{count} fixing. Nothing was uploaded.", errors=errors)
    if not candidates:
        raise InvalidFile("The file has no candidates in it.")
    return candidates


def _read_rows(csv_file):
    """Every row as a list of text cells. The first is the header, and is empty for an empty file."""
    try:
        # Excel puts a byte order mark at the start, which utf-8-sig drops.
        text = csv_file.read().decode("utf-8-sig")
        rows = [[cell.strip() for cell in row] for row in csv.reader(io.StringIO(text, newline=""))]
    except (UnicodeDecodeError, csv.Error):
        raise InvalidFile("This isn't a CSV file. Save it as CSV (UTF-8) and try again.") from None
    return rows or [[]]
