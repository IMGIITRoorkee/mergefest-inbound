"""Who can do what. It all depends on the user's year: docs/how-it-works.md has the full table."""

from datetime import date

from django.db.models import Q
from rest_framework.permissions import SAFE_METHODS, BasePermission

FOURTH_YEAR = "4th year"
THIRD_YEAR = "3rd year"
JUNIOR = "1st or 2nd year"


def role(user):
    """The user's role, or None when logged out."""
    if not user.is_authenticated:
        return None
    if user.year >= 4:
        return FOURTH_YEAR
    if user.year == 3:
        return THIRD_YEAR
    return JUNIOR


def is_senior(user):
    return role(user) in (THIRD_YEAR, FOURTH_YEAR)


def oldest_season_hidden_from_3rd_years():
    """3rd years see marks only from seasons at least two years old."""
    return date.today().year - 1


def can_see_marks(user, season):
    if role(user) == FOURTH_YEAR:
        return True
    if role(user) == THIRD_YEAR:
        return season.session < oldest_season_hidden_from_3rd_years()
    return False


def with_visible_marks(user, queryset, season):
    """Filter a queryset to the rows whose marks the user can see. `season` is the lookup path to the season."""
    if role(user) == FOURTH_YEAR:
        return queryset
    if role(user) == THIRD_YEAR:
        return queryset.filter(**{f"{season}__session__lt": oldest_season_hidden_from_3rd_years()})
    return queryset.none()


def is_blind(rnd):
    """Whether the round is being marked without names.

    If it is, no response has its marks together with a candidate's name or id.
    """
    return rnd.blind_marking and rnd.type == "T"


def blind_rounds(rnd):
    """is_blind() as a filter. `rnd` is the lookup path to the round."""
    return Q(**{f"{rnd}__blind_marking": True, f"{rnd}__type": "T"})


class FourthYearsOnly(BasePermission):
    """4th years only."""

    def has_permission(self, request, view):
        return role(request.user) == FOURTH_YEAR


class SeniorsOnly(BasePermission):
    """3rd and 4th years only."""

    def has_permission(self, request, view):
        return is_senior(request.user)


class SeniorsChangeEveryoneReads(BasePermission):
    """Any logged-in member can read; only 3rd and 4th years can change anything."""

    def has_permission(self, request, view):
        if request.method in SAFE_METHODS:
            return role(request.user) is not None
        return is_senior(request.user)


class MarksPermission(BasePermission):
    """3rd and 4th years, and for a 3rd year only marks they can see. The view must define season_of(obj)."""

    def has_permission(self, request, view):
        return is_senior(request.user)

    def has_object_permission(self, request, view, obj):
        return can_see_marks(request.user, view.season_of(obj))
