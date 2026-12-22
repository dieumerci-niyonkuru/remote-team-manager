import os
from pathlib import Path
from decouple import config
from datetime import timedelta
import dj_database_url
import sys

# ── Sentry — error monitoring & performance tracking ─────────────────────────
SENTRY_DSN = config('SENTRY_DSN', default='')
if SENTRY_DSN:
    import sentry_sdk
    from sentry_sdk.integrations.django import DjangoIntegration
    from sentry_sdk.integrations.celery import CeleryIntegration
    from sentry_sdk.integrations.redis import RedisIntegration
    sentry_sdk.init(
        dsn=SENTRY_DSN,
        integrations=[DjangoIntegration(), CeleryIntegration(), RedisIntegration()],
        traces_sample_rate=0.1,   # 10% of transactions for performance
        profiles_sample_rate=0.05,
        send_default_pii=False,   # Never send passwords / tokens
        environment=config('SENTRY_ENV', default='production'),
        release=config('RAILWAY_DEPLOYMENT_ID', default='local'),
    )

BASE_DIR = Path(__file__).resolve().parent.parent

# ── Gemini — powers the AI Assistant chatbot (apps.ai) ───────────────────────
GEMINI_API_KEY = config('GEMINI_API_KEY', default='')
GEMINI_MODEL = config('GEMINI_MODEL', default='gemini-3.5-flash-lite')

# =========================
# CORE SETTINGS
# =========================

# Hosting platforms announce themselves (and the app's public address) in the
# environment. On one of them, debug mode is off unless DEBUG says otherwise,
# and the platform's address is trusted without extra configuration.
_FLY_APP = config('FLY_APP_NAME', default='')
PLATFORM_HOSTS = [h for h in (
    config('RAILWAY_PUBLIC_DOMAIN', default=''),
    config('RENDER_EXTERNAL_HOSTNAME', default=''),
    f'{_FLY_APP}.fly.dev' if _FLY_APP else '',
) if h]
ON_PLATFORM = bool(PLATFORM_HOSTS or config('RAILWAY_ENVIRONMENT', default='')
                   or config('RENDER', default='') or config('DYNO', default=''))

DEBUG = config('DEBUG', default=not ON_PLATFORM, cast=bool)

_INSECURE_KEY = 'django-insecure-9!@#$%^&*()_+abcdefghijklmnopqrstuvwxyz123456'
SECRET_KEY = config('SECRET_KEY', default=_INSECURE_KEY)
if not DEBUG and SECRET_KEY in ('', _INSECURE_KEY):
    from django.core.exceptions import ImproperlyConfigured
    raise ImproperlyConfigured(
        'SECRET_KEY must be set to a long random value when DEBUG is off. '
        'Generate one with: python -c "import secrets; print(secrets.token_urlsafe(50))"'
    )

ALLOWED_HOSTS = config(
    'ALLOWED_HOSTS',
    default='localhost,127.0.0.1,testserver,remote-team-manager-production.up.railway.app'
).split(',')

# Allow all Railway subdomains automatically, and the platform's own address
ALLOWED_HOSTS += ['.railway.app', '.up.railway.app', *PLATFORM_HOSTS]
if config('DYNO', default=''):
    ALLOWED_HOSTS.append('.herokuapp.com')
# Remove duplicates
ALLOWED_HOSTS = list(set(h.strip() for h in ALLOWED_HOSTS if h.strip()))

# =========================
# INSTALLED APPS
# =========================

INSTALLED_APPS = [
    # Django core
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',

    # third-party
    'rest_framework',
    'rest_framework_simplejwt',
    'rest_framework_simplejwt.token_blacklist',
    'corsheaders',
    'channels',
    'django_celery_results',
    'django_celery_beat',

    # local apps
    'apps.accounts',
    'apps.workspaces',
    'apps.projects',
    'apps.chat',
    'apps.hr',
    'apps.notifications',
    'apps.presence',
    'apps.communications',
    'apps.okr',
    'apps.ai',
    'apps.automation',
    'apps.wiki',
    'apps.integrations',
    'apps.timetracking',
    'apps.feedback',
    'apps.events',
    'apps.meetings',
    'apps.contact',
    'apps.workplans',
    'apps.notes',
    'apps.games',
    'apps.recruitment',
    'apps.polls',
    'apps.surveys',
    'apps.trash',
]

# =========================
# MIDDLEWARE
# =========================

MIDDLEWARE = [
    'apps.auth.rate_limit.RateLimitMiddleware',
    'corsheaders.middleware.CorsMiddleware',
    'apps.auth.security_headers.SecurityHeadersMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'whitenoise.middleware.WhiteNoiseMiddleware',

    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',

    'apps.auth.middleware.RoleMiddleware',

    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'

# =========================
# TEMPLATES
# =========================

TEMPLATES = [
    {
        'BACKEND': 'django.template.backends.django.DjangoTemplates',
        'DIRS': [],
        'APP_DIRS': True,
        'OPTIONS': {
            'context_processors': [
                'django.template.context_processors.debug',
                'django.template.context_processors.request',
                'django.contrib.auth.context_processors.auth',
                'django.contrib.messages.context_processors.messages',
            ],
        },
    },
]

WSGI_APPLICATION = 'config.wsgi.application'
ASGI_APPLICATION = 'config.asgi.application'

# =========================
# DATABASE
# =========================

DATABASE_URL = config('DATABASE_URL', default=None)

if DATABASE_URL:
    DATABASES = {
        'default': dj_database_url.parse(DATABASE_URL)
    }
else:
    DATABASES = {
        'default': {
            'ENGINE': 'django.db.backends.sqlite3',
            'NAME': BASE_DIR / 'db.sqlite3',
            # Wait up to 20 s for another request's write instead of failing
            # with "database is locked" (local development only).
            'OPTIONS': {'timeout': 20},
        }
    }

# =========================
# AUTH
# =========================

AUTH_USER_MODEL = 'accounts.User'

AUTH_PASSWORD_VALIDATORS = [
    {'NAME': 'django.contrib.auth.password_validation.UserAttributeSimilarityValidator'},
    {'NAME': 'django.contrib.auth.password_validation.MinimumLengthValidator'},
    {'NAME': 'django.contrib.auth.password_validation.CommonPasswordValidator'},
    {'NAME': 'django.contrib.auth.password_validation.NumericPasswordValidator'},
]

# =========================
# CUSTOM AUTHENTICATION BACKEND (allow login with email or username)
# =========================

AUTHENTICATION_BACKENDS = [
    'apps.accounts.backends.EmailOrUsernameBackend',
    'django.contrib.auth.backends.ModelBackend',
]

# =========================
# INTERNATIONALIZATION
# =========================

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True

# =========================
# STATIC / MEDIA
# =========================

STATIC_URL = '/static/'
STATIC_ROOT = BASE_DIR / 'staticfiles'

MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'
# Candidate documents (TalentVerify AI) live outside MEDIA_ROOT: they are
# personal data, so they are never served by path, only through the API
# after a permission check.
PRIVATE_MEDIA_ROOT = config('PRIVATE_MEDIA_ROOT', default=str(BASE_DIR / 'private_media'))

# ── Optional S3-compatible object storage for uploads ────────────────────────
# Local disk (MEDIA_ROOT above) is the default and is fine for local dev, but
# Railway's container filesystem is ephemeral — every uploaded file (chat/task
# attachments, avatars) is lost on the next deploy or restart. Setting these
# env vars switches uploads to any S3-compatible bucket: real AWS S3, or
# Cloudflare R2 / DigitalOcean Spaces / Backblaze B2 via AWS_S3_ENDPOINT_URL.
# Leaving AWS_STORAGE_BUCKET_NAME unset keeps today's local-disk behavior
# unchanged. Only affects MEDIA — STATICFILES_STORAGE (WhiteNoise) is separate.
AWS_STORAGE_BUCKET_NAME = config('AWS_STORAGE_BUCKET_NAME', default='')
if AWS_STORAGE_BUCKET_NAME:
    DEFAULT_FILE_STORAGE = 'storages.backends.s3.S3Storage'
    AWS_ACCESS_KEY_ID = config('AWS_ACCESS_KEY_ID', default='')
    AWS_SECRET_ACCESS_KEY = config('AWS_SECRET_ACCESS_KEY', default='')
    AWS_S3_ENDPOINT_URL = config('AWS_S3_ENDPOINT_URL', default='') or None  # unset = real AWS S3
    AWS_S3_REGION_NAME = config('AWS_S3_REGION_NAME', default='auto')
    AWS_DEFAULT_ACL = None  # bucket policy decides public/private, not per-object ACLs
    AWS_S3_FILE_OVERWRITE = False
    AWS_QUERYSTRING_AUTH = False  # plain URLs; set True instead if the bucket is private

# ── Serve the compiled React SPA via WhiteNoise ───────────────────────────────
# The production Dockerfile copies the Vite build output to dist/.
# WHITENOISE_ROOT tells WhiteNoise to serve every file in dist/ at the URL
# root (dist/index.html → /, dist/assets/main.js → /assets/main.js, etc.).
# Requests for unknown paths (React Router routes like /dashboard) fall through
# to the Django SPA catch-all view in config/urls.py which returns index.html.
_FRONTEND_DIST = BASE_DIR / 'dist'
if _FRONTEND_DIST.exists():
    WHITENOISE_ROOT = str(_FRONTEND_DIST)
    WHITENOISE_INDEX_FILE = True  # Serve index.html for directory requests (/)
    WHITENOISE_AUTOREFRESH = not config('DEBUG', default=True, cast=bool)

# =========================
# DRF CONFIG
# =========================

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': (
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ),
    'DEFAULT_PERMISSION_CLASSES': (
        'rest_framework.permissions.AllowAny',
    ),
    'DEFAULT_RENDERER_CLASSES': (
        'rest_framework.renderers.JSONRenderer',
    ) if ('pytest' in sys.modules or (len(sys.argv) > 1 and sys.argv[1] == 'test')) else (
        'rest_framework.renderers.JSONRenderer',
        'rest_framework.renderers.BrowsableAPIRenderer',
    ),
    # Guarantee JSON for ALL errors — including unhandled Python exceptions.
    # DRF's default handler only catches APIException; this one catches everything
    # and prevents Django's HTML 500 page from leaking to the frontend.
    'EXCEPTION_HANDLER': 'config.exception_handler.custom_exception_handler',
    'DEFAULT_THROTTLE_CLASSES': [
        'rest_framework.throttling.AnonRateThrottle',
        'rest_framework.throttling.UserRateThrottle'
    ],
    # Per-minute limits: they stop abuse (password guessing, scripts) without
    # locking out a normal workday. The old 1000/day per user ran out just from
    # the notification bell checking every 30 seconds.
    'DEFAULT_THROTTLE_RATES': {
        'anon': '40/min',
        'user': '300/min'
    }
}

# =========================
# JWT
# =========================

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(days=1),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    # Each refresh token is single-use: refreshing issues a new one and
    # blacklists the old, so a stolen refresh token stops working the next
    # time the real user refreshes, instead of staying valid for 7 days.
    'ROTATE_REFRESH_TOKENS': True,
    'BLACKLIST_AFTER_ROTATION': True,
}

# Reset links are advertised to the user as expiring in 24 hours
# (apps/accounts/views_auth.py) — without this, Django's own default
# (3 days) silently overrides that promise.
PASSWORD_RESET_TIMEOUT = 86400

# =========================
# CORS
# =========================

_cors_raw = config(
    'CORS_ALLOWED_ORIGINS',
    default='http://localhost:3000,http://localhost:5173,http://localhost:5174'
)
CORS_ALLOWED_ORIGINS = [o.strip() for o in _cors_raw.split(',') if o.strip()]

# When deployed to Railway as a combined image, same-origin calls need no CORS.
# But we also allow all Railway subdomains so preview deployments work.
CORS_ALLOWED_ORIGIN_REGEXES = [
    r'^https://.*\.railway\.app$',
    r'^https://.*\.up\.railway\.app$',
    r'^https://.*\.netlify\.app$',   # Netlify frontend deployments
]

# Nothing here needs cookie-based cross-origin auth — the API is JWT-only
# (Authorization header, sent by the frontend's own axios instance, never
# fetch/XHR credentials) and the frontend never sets withCredentials. Leaving
# this True while CORS_ALLOWED_ORIGIN_REGEXES matches all of *.railway.app and
# *.netlify.app — shared hosting platforms, not domains this app controls —
# would let any other app hosted there make credentialed requests and ride a
# visitor's Django session/CSRF cookie (e.g. from being logged into /admin/).
CORS_ALLOW_CREDENTIALS = False

# Trust Railway HTTPS origins for CSRF — also auto-add RAILWAY_PUBLIC_DOMAIN
_railway_domain = config('RAILWAY_PUBLIC_DOMAIN', default='')
_csrf_raw = config(
    'CSRF_TRUSTED_ORIGINS',
    default='https://*.railway.app,https://*.up.railway.app,https://*.netlify.app'
)
CSRF_TRUSTED_ORIGINS = [o.strip() for o in _csrf_raw.split(',') if o.strip()]
for _host in {_railway_domain, *PLATFORM_HOSTS} - {''}:
    _origin = f'https://{_host}'
    if _origin not in CSRF_TRUSTED_ORIGINS:
        CSRF_TRUSTED_ORIGINS.append(_origin)

# =========================
# CHANNEL LAYERS (FIXED)
# =========================

REDIS_URL = config('REDIS_URL', default=None) or config('REDISCLOUD_URL', default=None)

if REDIS_URL:
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels_redis.core.RedisChannelLayer",
            "CONFIG": {
                "hosts": [REDIS_URL],
            },
        },
    }
else:
    # Fallback to in-memory channel layer (single-process only; WebSockets limited to 1 replica)
    CHANNEL_LAYERS = {
        "default": {
            "BACKEND": "channels.layers.InMemoryChannelLayer",
        },
    }

# Cache: use Redis if available, else in-memory
if REDIS_URL:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.redis.RedisCache",
            "LOCATION": REDIS_URL,
        }
    }
else:
    CACHES = {
        "default": {
            "BACKEND": "django.core.cache.backends.locmem.LocMemCache",
        }
    }

# =========================
# DEFAULT AUTO FIELD
# =========================

DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'
# ============================================================
# PRODUCTION SECURITY HARDENING
# ============================================================

# ============================================================
# PRODUCTION SECURITY HARDENING
# ============================================================

# Railway terminates SSL at its edge proxy — never redirect internally
# (the app always sees HTTP from Railway's proxy, not HTTPS directly)
SECURE_SSL_REDIRECT = False
# Trust Railway's forwarded proto header so Django knows the request arrived over HTTPS
SECURE_PROXY_SSL_HEADER = ('HTTP_X_FORWARDED_PROTO', 'https')

SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG

# HSTS — only enable in production
SECURE_HSTS_SECONDS = 31536000 if not DEBUG else 0
SECURE_HSTS_INCLUDE_SUBDOMAINS = not DEBUG
SECURE_HSTS_PRELOAD = not DEBUG

# Browser security headers (production-only)
if not DEBUG:
    SECURE_BROWSER_XSS_FILTER = True
    SECURE_CONTENT_TYPE_NOSNIFF = True
    X_FRAME_OPTIONS = 'DENY'

SECURE_REFERRER_POLICY = 'strict-origin-when-cross-origin'

# Permissions-Policy
SECURE_CROSS_ORIGIN_OPENER_POLICY = 'same-origin'

# Static files
STATICFILES_STORAGE = 'whitenoise.storage.CompressedManifestStaticFilesStorage'

# File upload security
FILE_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # 10 MB
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_UPLOAD_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.pdf', '.doc', '.docx', '.xls', '.xlsx']

# Logging — structured JSON-style logging
LOGGING = {
    'version': 1,
    'disable_existing_loggers': False,
    'formatters': {
        'json': {
            '()': 'django.utils.log.ServerFormatter',
            'format': '[%(asctime)s] %(levelname)s %(name)s %(message)s',
        },
    },
    'handlers': {
        'console': {
            'class': 'logging.StreamHandler',
            'formatter': 'json',
        },
    },
    'root': {
        'handlers': ['console'],
        'level': 'INFO',
    },
    'loggers': {
        'django': {'handlers': ['console'], 'level': 'WARNING', 'propagate': False},
        'apps': {'handlers': ['console'], 'level': 'INFO', 'propagate': False},
    },
}

# Frontend and Email settings
# Links in emails (invitations, password resets) point here. On a platform the
# combined image serves the site itself, so its own address is the default.
FRONTEND_URL = config('FRONTEND_URL', default=f'https://{PLATFORM_HOSTS[0]}' if PLATFORM_HOSTS else 'http://localhost:5173')
# Connected apps (Slack, webhooks, email) get team events on a background
# thread; tests send them inline so they can be checked.
INTEGRATIONS_SEND_INLINE = 'pytest' in sys.modules
DEFAULT_FROM_EMAIL = config('EMAIL_HOST_USER', default='noreply@remoteteam.app')

# =========================
# EMAIL (SMTP)
# =========================
EMAIL_BACKEND = config('EMAIL_BACKEND', default='django.core.mail.backends.console.EmailBackend')
EMAIL_HOST = config('EMAIL_HOST', default='smtp.gmail.com')
EMAIL_PORT = config('EMAIL_PORT', default=587, cast=int)
EMAIL_USE_TLS = config('EMAIL_USE_TLS', default=True, cast=bool)
EMAIL_HOST_USER = config('EMAIL_HOST_USER', default='')
EMAIL_HOST_PASSWORD = config('EMAIL_HOST_PASSWORD', default='')

# =========================
# CELERY
# =========================
_celery_redis = REDIS_URL or 'redis://localhost:6379/0'
CELERY_BROKER_URL = _celery_redis
CELERY_RESULT_BACKEND = _celery_redis
CELERY_ACCEPT_CONTENT = ['json']
CELERY_TASK_SERIALIZER = 'json'
CELERY_RESULT_SERIALIZER = 'json'
CELERY_TIMEZONE = TIME_ZONE
CELERY_TASK_TRACK_STARTED = True
CELERY_TASK_TIME_LIMIT = 30 * 60  # 30 minutes
CELERY_WORKER_PREFETCH_MULTIPLIER = 1
CELERY_ACKS_LATE = True

# Celery Beat — periodic tasks
from celery.schedules import crontab
CELERY_BEAT_SCHEDULE = {
    'daily-digest': {
        'task': 'apps.notifications.tasks.send_daily_digest',
        'schedule': crontab(hour=8, minute=0),  # 8 AM every day
    },
    # Time tracker reminders (long timers, start of day, goals). The app
    # also checks while it's open, so this only matters with a worker.
    'time-reminders': {
        'task': 'apps.timetracking.tasks.send_time_reminders',
        'schedule': crontab(minute='*/5'),
    },
}

# Email
DEFAULT_FROM_EMAIL = config('DEFAULT_FROM_EMAIL', default='noreply@remoteteam.app')
CONTACT_RECIPIENT_EMAIL = config('CONTACT_RECIPIENT_EMAIL', default='dieumercin21@gmail.com')
