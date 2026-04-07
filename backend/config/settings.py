import os
from pathlib import Path
from datetime import timedelta
from dotenv import load_dotenv

load_dotenv()
BASE_DIR = Path(__file__).resolve().parent.parent
SECRET_KEY = os.getenv('SECRET_KEY', 'fallback-key')
DEBUG = True
ALLOWED_HOSTS = ['*']

INSTALLED_APPS = [
    'django.contrib.admin',
    'django.contrib.auth',
    'django.contrib.contenttypes',
    'django.contrib.sessions',
    'django.contrib.messages',
    'django.contrib.staticfiles',
    'rest_framework',
    'rest_framework_simplejwt',
    'corsheaders',
    'sensors',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    'django.middleware.security.SecurityMiddleware',
    'django.contrib.sessions.middleware.SessionMiddleware',
    'django.middleware.common.CommonMiddleware',
    'django.middleware.csrf.CsrfViewMiddleware',
    'django.contrib.auth.middleware.AuthenticationMiddleware',
    'django.contrib.messages.middleware.MessageMiddleware',
    'django.middleware.clickjacking.XFrameOptionsMiddleware',
]

ROOT_URLCONF = 'config.urls'
WSGI_APPLICATION = 'config.wsgi.application'

TEMPLATES = [{'BACKEND': 'django.template.backends.django.DjangoTemplates',
               'DIRS': [], 'APP_DIRS': True,
               'OPTIONS': {'context_processors': [
                   'django.template.context_processors.debug',
                   'django.template.context_processors.request',
                   'django.contrib.auth.context_processors.auth',
                   'django.contrib.messages.context_processors.messages',
               ]}}]

DATABASES = {
    'default': {
        'ENGINE': 'django.db.backends.postgresql',
        'NAME': os.getenv('DB_NAME', 'sentineliq_db'),
        'USER': os.getenv('DB_USER', 'postgres'),
        'PASSWORD': os.getenv('DB_PASSWORD', ''),
        'HOST': os.getenv('DB_HOST', 'localhost'),
        'PORT': os.getenv('DB_PORT', '5432'),
    }
}

LANGUAGE_CODE = 'en-us'
TIME_ZONE = 'UTC'
USE_I18N = True
USE_TZ = True
STATIC_URL = 'static/'
MEDIA_URL = '/media/'
MEDIA_ROOT = BASE_DIR / 'media'
DEFAULT_AUTO_FIELD = 'django.db.models.BigAutoField'

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': ('rest_framework_simplejwt.authentication.JWTAuthentication',),
    'DEFAULT_PERMISSION_CLASSES': ('rest_framework.permissions.IsAuthenticated',),
}

SIMPLE_JWT = {
    'ACCESS_TOKEN_LIFETIME': timedelta(hours=24),
    'REFRESH_TOKEN_LIFETIME': timedelta(days=7),
    'ROTATE_REFRESH_TOKENS': True,
}

CORS_ALLOWED_ORIGINS = [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
]
CORS_ALLOW_CREDENTIALS = True
CORS_EXPOSE_HEADERS = ['Content-Disposition']


def _env_bool(name: str, default: bool) -> bool:
    return os.getenv(name, str(default)).strip().lower() in {'1', 'true', 'yes', 'on'}


def _env_int(name: str, default: int) -> int:
    try:
        return int(os.getenv(name, str(default)).strip())
    except (TypeError, ValueError):
        return default


EMAIL_BACKEND = os.getenv('EMAIL_BACKEND', 'django.core.mail.backends.smtp.EmailBackend')
EMAIL_PROVIDER = os.getenv('EMAIL_PROVIDER', 'brevo').strip().lower()
if EMAIL_PROVIDER == 'brevo':
    EMAIL_HOST = os.getenv('EMAIL_HOST', 'smtp-relay.brevo.com')
    EMAIL_PORT = _env_int('EMAIL_PORT', 587)
    EMAIL_USE_TLS = _env_bool('EMAIL_USE_TLS', True)
    EMAIL_USE_SSL = _env_bool('EMAIL_USE_SSL', False)
    EMAIL_TIMEOUT = _env_int('EMAIL_TIMEOUT', 20)
    EMAIL_HOST_USER = os.getenv('BREVO_SMTP_LOGIN', os.getenv('EMAIL_HOST_USER', '')).strip()
    EMAIL_HOST_PASSWORD = os.getenv('BREVO_SMTP_KEY', os.getenv('EMAIL_HOST_PASSWORD', '')).strip()
    DEFAULT_FROM_EMAIL = os.getenv(
        'DEFAULT_FROM_EMAIL',
        os.getenv('BREVO_FROM_EMAIL', EMAIL_HOST_USER or 'no-reply@sentineliq.local'),
    ).strip()
else:
    EMAIL_HOST = os.getenv('EMAIL_HOST', 'smtp.gmail.com')
    EMAIL_PORT = _env_int('EMAIL_PORT', 587)
    EMAIL_USE_TLS = _env_bool('EMAIL_USE_TLS', True)
    EMAIL_USE_SSL = _env_bool('EMAIL_USE_SSL', False)
    EMAIL_TIMEOUT = _env_int('EMAIL_TIMEOUT', 20)
    EMAIL_HOST_USER = os.getenv('EMAIL_HOST_USER', '').strip()
    _raw_email_password = os.getenv('EMAIL_HOST_PASSWORD', '')
    _compact_email_password = _raw_email_password.replace(' ', '')
    if 'gmail.com' in EMAIL_HOST.lower() and len(_compact_email_password) == 16:
        # Gmail app-passwords are often pasted with spaces ("xxxx xxxx xxxx xxxx").
        EMAIL_HOST_PASSWORD = _compact_email_password
    else:
        EMAIL_HOST_PASSWORD = _raw_email_password
    DEFAULT_FROM_EMAIL = os.getenv('DEFAULT_FROM_EMAIL', EMAIL_HOST_USER or 'no-reply@sentineliq.local').strip()

ADMIN_EMAIL = os.getenv('ADMIN_EMAIL', '')
FRONTEND_URL = os.getenv('FRONTEND_URL', 'http://localhost:5173')
GROQ_API_KEY = os.getenv('GROQ_API_KEY', '')
