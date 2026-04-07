# Brevo Email Setup (SentinelIQ)

This project now supports provider-based email settings.  
Set `EMAIL_PROVIDER=brevo` in `.env` and configure Brevo SMTP values.

## 1) Required `.env` keys

```env
EMAIL_PROVIDER=brevo
EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
EMAIL_HOST=smtp-relay.brevo.com
EMAIL_PORT=587
EMAIL_USE_TLS=true
EMAIL_USE_SSL=false
EMAIL_TIMEOUT=20
BREVO_SMTP_LOGIN=REPLACE_WITH_BREVO_SMTP_LOGIN
BREVO_SMTP_KEY=REPLACE_WITH_BREVO_SMTP_KEY
BREVO_FROM_EMAIL=REPLACE_WITH_VERIFIED_SENDER_EMAIL
DEFAULT_FROM_EMAIL=REPLACE_WITH_VERIFIED_SENDER_EMAIL
```

## 2) What each term means

- `EMAIL_PROVIDER`:
  Selects email configuration mode in Django settings.  
  `brevo` uses Brevo-first variables.

- `EMAIL_BACKEND`:
  Django module used to send emails.  
  `django.core.mail.backends.smtp.EmailBackend` means standard SMTP delivery.

- `EMAIL_HOST`:
  SMTP server hostname.  
  For Brevo: `smtp-relay.brevo.com`.

- `EMAIL_PORT`:
  SMTP server port number.  
  `587` is the standard port for SMTP with TLS start.

- `EMAIL_USE_TLS`:
  Enables TLS encryption during SMTP connection (recommended `true`).

- `EMAIL_USE_SSL`:
  Enables implicit SSL mode. Keep `false` when using TLS on port 587.

- `EMAIL_TIMEOUT`:
  Connection timeout (seconds) before SMTP request fails.

- `BREVO_SMTP_LOGIN`:
  Brevo SMTP username/login value from Brevo SMTP settings.

- `BREVO_SMTP_KEY`:
  Brevo SMTP key/password from Brevo SMTP settings.

- `BREVO_FROM_EMAIL`:
  Sender address that must be verified in Brevo.

- `DEFAULT_FROM_EMAIL`:
  Default sender used by Django when building outgoing emails.

## 3) Report Email Flow

1. User clicks **Email Report**.
2. Frontend calls `POST /api/report/<id>/email/`.
3. Backend loads report + generates PDF (if missing).
4. Backend sends email to logged-in user with report PDF attached.
5. `email_sent` is updated when send succeeds.

## 4) New/Updated Backend Resources

- `backend/sensors/pdf_report.py`:
  Generates and stores report PDFs in `backend/media/reports/`.

- `backend/sensors/views.py`:
  - `GET /api/report/<id>/download/` for PDF download
  - `POST /api/report/<id>/email/` sends report email with attachment

- `backend/sensors/email_service/mailer.py`:
  SMTP send logic + friendly SMTP error messages.

- `backend/config/settings.py`:
  Provider-aware email settings (`brevo` mode and environment parsing).

## 5) Troubleshooting

- Error: `SMTP not configured: ... missing`
  - Missing `.env` value. Fill the missing key and restart backend.

- Error: authentication failed
  - Check Brevo login/key values and sender verification.

- Email API returns success but no inbox mail:
  - Check spam folder and Brevo transactional logs.

## 6) Restart Required

After changing `.env`, restart Django server so new settings are loaded.

