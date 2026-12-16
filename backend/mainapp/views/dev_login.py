"""Log in as a seeded user without Channel i, for local development only.

Turned on by settings.DEV_LOGIN, which defaults to DEBUG and can never be on
in production (settings.py refuses to start). When it's off, both URLs 404.
"""

from django.conf import settings
from django.contrib.auth import login
from django.http import Http404
from django.shortcuts import redirect, render

from mainapp.models import User


def dev_login(request):
    if not settings.DEV_LOGIN:
        raise Http404

    username = request.GET.get("username")
    if username:
        try:
            user = User.objects.get(username=username)
        except User.DoesNotExist:
            raise Http404(f"No user called {username!r}. Run `python manage.py seed` first.")
        login(request, user, backend="django.contrib.auth.backends.ModelBackend")
        return redirect(f"{settings.FRONTEND_HOST}dashboard")

    users = User.objects.order_by("-year", "username")
    return render(request, "mainapp/dev_login.html", {"users": users})
