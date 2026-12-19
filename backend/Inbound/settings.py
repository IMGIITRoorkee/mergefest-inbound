"""
Django settings for Inbound.

Every value that differs between a laptop and the server comes from the
environment (or a `.env` file in backend/, see `.env.example`). With no
environment at all, Inbound runs in development mode: SQLite, an in-memory
channel layer, emails printed to the console and the dev login turned on.
"""

from pathlib import Path

import dj_database_url
from decouple import Csv, config
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

PRODUCTION = config("PRODUCTION", default=False, cast=bool)
DEBUG = config("DEBUG", default=not PRODUCTION, cast=bool)

if PRODUCTION:
    SECRET_KEY = config("SECRET_KEY")
else:
    SECRET_KEY = config("SECRET_KEY", default="django-insecure-local-development-only")

ALLOWED_HOSTS = config("ALLOWED_HOSTS", default="localhost,127.0.0.1", cast=Csv())

# Where the browser reaches the backend and the frontend. Both end in a slash.
BACKEND_HOST = config("BACKEND_HOST", default="http://localhost:8000/api/")
FRONTEND_HOST = config("FRONTEND_HOST", default="http://localhost:3000/")

# Channel i (Omniport) OAuth app. Only needed to log in the real way.
CLIENT_ID = config("CLIENT_ID", default="")
CLIENT_SECRET = config("CLIENT_SECRET", default="")

# Log in as any seeded user without Channel i. Never on in production.
DEV_LOGIN = config("DEV_LOGIN", default=DEBUG, cast=bool)
if DEV_LOGIN and PRODUCTION:
    raise ImproperlyConfigured("DEV_LOGIN must be off when PRODUCTION is on.")

INSTALLED_APPS = [
    "daphne",
    "channels",
    "rest_framework",
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "mainapp",
    "corsheaders",
    "django_filters",
]
AUTH_USER_MODEL = "mainapp.User"

REST_FRAMEWORK = {
    "DEFAULT_PERMISSION_CLASSES": ("rest_framework.permissions.IsAuthenticated",),
    "DEFAULT_AUTHENTICATION_CLASSES": ("rest_framework.authentication.SessionAuthentication",),
    "DEFAULT_FILTER_BACKENDS": ["django_filters.rest_framework.DjangoFilterBackend"],
}

MIDDLEWARE = [
    "corsheaders.middleware.CorsMiddleware",
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "Inbound.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.debug",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "Inbound.wsgi.application"
ASGI_APPLICATION = "Inbound.asgi.application"

# Emails are printed in the runserver terminal unless EMAIL_HOST is set.
EMAIL_HOST = config("EMAIL_HOST", default="")
if EMAIL_HOST:
    EMAIL_BACKEND = "django.core.mail.backends.smtp.EmailBackend"
    EMAIL_PORT = config("EMAIL_PORT", default=587, cast=int)
    EMAIL_USE_TLS = config("EMAIL_USE_TLS", default=True, cast=bool)
    EMAIL_HOST_USER = config("EMAIL_HOST_USER", default="")
    EMAIL_HOST_PASSWORD = config("EMAIL_HOST_PASSWORD", default="")
else:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
    EMAIL_HOST_USER = "inbound@localhost"

# SQLite in backend/db.sqlite3 unless DATABASE_URL is set, e.g.
# postgres://user:password@localhost:5432/inbound
DATABASES = {
    "default": dj_database_url.config(default=f"sqlite:///{BASE_DIR / 'db.sqlite3'}", conn_max_age=60)
}

# Redis is only needed when more than one server process has to share
# websocket messages. One `runserver` works with the in-memory layer.
REDIS_URL = config("REDIS_URL", default="")
if REDIS_URL:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {"hosts": [REDIS_URL]},
        },
    }
else:
    CHANNEL_LAYERS = {"default": {"BACKEND": "channels.layers.InMemoryChannelLayer"}}

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "en-us"
TIME_ZONE = "Asia/Kolkata"
USE_I18N = True
USE_TZ = True

STATIC_URL = "static_backend/"
STATIC_ROOT = BASE_DIR / "static_backend"

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"
AUTHENTICATION_BACKENDS = ("django.contrib.auth.backends.ModelBackend",)

# Log to the terminal. Use logging.getLogger(__name__), never print(), and never log candidates' details.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {"plain": {"format": "{levelname} {name}: {message}", "style": "{"}},
    "handlers": {"console": {"class": "logging.StreamHandler", "formatter": "plain"}},
    "root": {"handlers": ["console"], "level": config("LOG_LEVEL", default="INFO")},
}

FRONTEND_ORIGINS = config(
    "FRONTEND_ORIGINS", default="http://localhost:3000,http://127.0.0.1:3000", cast=Csv()
)
CORS_ALLOWED_ORIGINS = FRONTEND_ORIGINS
CORS_ALLOW_CREDENTIALS = True
CSRF_TRUSTED_ORIGINS = FRONTEND_ORIGINS

if PRODUCTION:
    USE_X_FORWARDED_HOST = True
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
    SESSION_COOKIE_SECURE = True
    CSRF_COOKIE_SECURE = True
