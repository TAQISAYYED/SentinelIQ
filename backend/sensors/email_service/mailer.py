from __future__ import annotations

import logging
from pathlib import Path
import smtplib

from django.conf import settings
from django.core.mail import EmailMultiAlternatives, send_mail

logger = logging.getLogger(__name__)


def _validate_email_settings() -> tuple[bool, str]:
    if not getattr(settings, "EMAIL_HOST", ""):
        return False, "EMAIL_HOST is missing."
    if not getattr(settings, "EMAIL_HOST_USER", ""):
        return False, "EMAIL_HOST_USER/BREVO_SMTP_LOGIN is missing."
    if not getattr(settings, "EMAIL_HOST_PASSWORD", ""):
        return False, "EMAIL_HOST_PASSWORD/BREVO_SMTP_KEY is missing."
    return True, ""


def _severity_color(severity: str) -> str:
    value = str(severity or "").lower()
    if value == "critical":
        return "#ef4444"
    if value == "high":
        return "#f97316"
    if value == "medium":
        return "#facc15"
    return "#22c55e"


def _status_color(status: str) -> str:
    value = str(status or "").lower()
    if value == "critical":
        return "#ef4444"
    if value == "warning":
        return "#facc15"
    return "#22c55e"


def _temperature_summary(sensor_data: dict, report: dict) -> str:
    analysis = report.get("temperature_analysis") or {}
    if isinstance(analysis, dict) and analysis.get("summary"):
        return str(analysis["summary"])

    try:
        current_temp = float(sensor_data.get("temperature", 0))
    except Exception:
        current_temp = 0.0

    safe_temp = 90.0
    diff = current_temp - safe_temp
    direction = "ABOVE" if diff > 0 else "below"
    return (
        f"Current temperature is {current_temp:.1f}C which is {abs(diff):.1f}C "
        f"{direction} safe limit ({safe_temp:.0f}C)."
    )


def _build_html_alert_email(
    machine_id: str,
    timestamp: str,
    failure_probability: float,
    status: str,
    severity: str,
    temperature_analysis: str,
    maintenance_time_prediction: str,
    root_cause: str,
    recommended_action: str,
):
    severity_color = _severity_color(severity)
    status_color = _status_color(status)
    probability_pct = f"{failure_probability:.1%}"

    return f"""
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>SentinelIQ Alert</title>
  </head>
  <body style="margin:0;padding:0;background:#0f172a;font-family:Segoe UI,Arial,sans-serif;color:#e2e8f0;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:20px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:640px;background:#111f39;border:1px solid #223759;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:18px 20px;background:linear-gradient(130deg,#0b2b4d,#1b3c66);border-bottom:1px solid #223759;">
                <h1 style="margin:0;font-size:18px;font-weight:600;">SentinelIQ Alert - Machine Status Update</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 20px;">
                <p style="margin:0 0 14px;color:#94a3b8;">A machine risk update was detected and requires maintenance review.</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
                  <tr><td style="padding:7px 0;color:#94a3b8;">Machine ID</td><td style="padding:7px 0;text-align:right;">{machine_id}</td></tr>
                  <tr><td style="padding:7px 0;color:#94a3b8;">Timestamp</td><td style="padding:7px 0;text-align:right;">{timestamp}</td></tr>
                  <tr><td style="padding:7px 0;color:#94a3b8;">Failure Probability</td><td style="padding:7px 0;text-align:right;">{probability_pct}</td></tr>
                  <tr><td style="padding:7px 0;color:#94a3b8;">Status</td><td style="padding:7px 0;text-align:right;color:{status_color};font-weight:600;">{status.upper()}</td></tr>
                  <tr><td style="padding:7px 0;color:#94a3b8;">Alert Severity</td>
                      <td style="padding:7px 0;text-align:right;">
                        <span style="display:inline-block;padding:4px 10px;border-radius:999px;border:1px solid {severity_color};color:{severity_color};font-weight:600;">
                          {severity.upper()}
                        </span>
                      </td>
                  </tr>
                </table>
                <div style="margin-top:16px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Temperature Analysis</p>
                  <p style="margin:0;color:#cbd5e1;">{temperature_analysis}</p>
                </div>
                <div style="margin-top:12px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Maintenance Time Prediction</p>
                  <p style="margin:0;color:{status_color};font-weight:600;">{maintenance_time_prediction}</p>
                </div>
                <div style="margin-top:12px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Root Cause</p>
                  <p style="margin:0;color:#cbd5e1;">{root_cause or "N/A"}</p>
                </div>
                <div style="margin-top:12px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Recommended Action</p>
                  <p style="margin:0;color:#cbd5e1;">{recommended_action or "N/A"}</p>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
"""


def send_failure_alert_email(
    user_email: str,
    machine_id: str,
    sensor_data: dict,
    prediction: dict,
    report: dict,
    scheduled_maintenance: str,
    timestamp: str,
    status: str,
    severity: str,
):
    """
    Send failure alert email.
    Returns: (success: bool, detail: str)
    """
    if not user_email:
        return False, "User email missing."
    ok, config_error = _validate_email_settings()
    if not ok:
        return False, f"SMTP not configured: {config_error}"

    try:
        probability = float(prediction.get("ensemble_probability", 0.0))
        subject = "\U0001F6A8 SentinelIQ Alert - Machine Status Update"

        temperature_analysis = _temperature_summary(sensor_data, report)
        maintenance_time_prediction = (
            report.get("maintenance_time_prediction")
            or "Maintenance time prediction unavailable. Prioritize inspection."
        )
        root_cause = report.get("root_cause", "N/A")
        recommended_action = report.get("recommended_action", "N/A")

        text_message = (
            "SentinelIQ machine status update.\n\n"
            f"Machine ID: {machine_id}\n"
            f"Timestamp: {timestamp}\n"
            f"Failure Probability: {probability:.1%}\n"
            f"Status: {status}\n"
            f"Alert Severity: {severity}\n"
            f"Temperature Analysis: {temperature_analysis}\n"
            f"Maintenance Time Prediction: {maintenance_time_prediction}\n"
            f"Root Cause: {root_cause}\n"
            f"Recommended Action: {recommended_action}\n"
            f"Maintenance Schedule: {scheduled_maintenance}\n"
        )

        html_message = _build_html_alert_email(
            machine_id=machine_id,
            timestamp=timestamp,
            failure_probability=probability,
            status=status,
            severity=severity,
            temperature_analysis=temperature_analysis,
            maintenance_time_prediction=maintenance_time_prediction,
            root_cause=root_cause,
            recommended_action=recommended_action,
        )

        email = EmailMultiAlternatives(
            subject=subject,
            body=text_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[user_email],
        )
        email.attach_alternative(html_message, "text/html")
        email.send(fail_silently=False)

        logger.info("Failure alert email sent", extra={"machine_id": machine_id, "recipient": user_email})
        return True, "Email sent."
    except Exception as exc:
        logger.exception("Failure alert email failed", extra={"machine_id": machine_id, "recipient": user_email})
        return False, _friendly_email_error(exc)


def _build_html_report_email(
    machine_id: str,
    timestamp: str,
    probability: float,
    status: str,
    report: dict,
) -> str:
    status_color = _status_color(status)
    probability_pct = f"{probability:.1%}"
    root_cause = report.get("root_cause") or "N/A"
    recommended_action = report.get("recommended_action") or "N/A"
    maintenance_time = report.get("maintenance_time_prediction") or "Not available"
    schedule = report.get("maintenance_schedule") or "Not scheduled"
    final_summary = report.get("final_status_summary") or "Status reviewed."

    return f"""
<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width,initial-scale=1" />
    <title>SentinelIQ Maintenance Report</title>
  </head>
  <body style="margin:0;padding:0;background:#0f172a;font-family:Segoe UI,Arial,sans-serif;color:#e2e8f0;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:20px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:680px;background:#111f39;border:1px solid #223759;border-radius:12px;overflow:hidden;">
            <tr>
              <td style="padding:18px 20px;background:linear-gradient(130deg,#0b2b4d,#1b3c66);border-bottom:1px solid #223759;">
                <h1 style="margin:0;font-size:18px;font-weight:600;">SentinelIQ Maintenance Report</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:18px 20px;">
                <p style="margin:0 0 14px;color:#94a3b8;">Please find your latest machine report attached as PDF.</p>
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;">
                  <tr><td style="padding:7px 0;color:#94a3b8;">Machine ID</td><td style="padding:7px 0;text-align:right;">{machine_id}</td></tr>
                  <tr><td style="padding:7px 0;color:#94a3b8;">Timestamp</td><td style="padding:7px 0;text-align:right;">{timestamp}</td></tr>
                  <tr><td style="padding:7px 0;color:#94a3b8;">Failure Probability</td><td style="padding:7px 0;text-align:right;">{probability_pct}</td></tr>
                  <tr><td style="padding:7px 0;color:#94a3b8;">Status</td><td style="padding:7px 0;text-align:right;color:{status_color};font-weight:600;">{status.upper()}</td></tr>
                </table>
                <div style="margin-top:12px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Root Cause</p>
                  <p style="margin:0;color:#cbd5e1;">{root_cause}</p>
                </div>
                <div style="margin-top:12px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Recommended Action</p>
                  <p style="margin:0;color:#cbd5e1;">{recommended_action}</p>
                </div>
                <div style="margin-top:12px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Maintenance Time Prediction</p>
                  <p style="margin:0;color:#cbd5e1;">{maintenance_time}</p>
                </div>
                <div style="margin-top:12px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Maintenance Schedule</p>
                  <p style="margin:0;color:#cbd5e1;">{schedule}</p>
                </div>
                <div style="margin-top:12px;padding:12px;border-radius:10px;background:#0b162b;border:1px solid #223759;">
                  <p style="margin:0 0 8px;font-weight:600;">Summary</p>
                  <p style="margin:0;color:#cbd5e1;">{final_summary}</p>
                </div>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
"""


def send_maintenance_report_email(
    user_email: str,
    machine_id: str,
    timestamp: str,
    prediction_probability: float,
    status: str,
    report: dict,
    pdf_file_path: str | None = None,
):
    """
    Send report email to user and attach report PDF when available.
    Returns: (success: bool, detail: str)
    """
    if not user_email:
        return False, "User email missing."
    ok, config_error = _validate_email_settings()
    if not ok:
        return False, f"SMTP not configured: {config_error}"

    try:
        probability = float(prediction_probability or 0.0)
        subject = f"SentinelIQ Maintenance Report - {machine_id}"
        text_message = (
            "SentinelIQ maintenance report.\n\n"
            f"Machine ID: {machine_id}\n"
            f"Timestamp: {timestamp}\n"
            f"Failure Probability: {probability:.1%}\n"
            f"Status: {status}\n"
            f"Root Cause: {report.get('root_cause') or 'N/A'}\n"
            f"Recommended Action: {report.get('recommended_action') or 'N/A'}\n"
            f"Maintenance Time Prediction: {report.get('maintenance_time_prediction') or 'Not available'}\n"
            f"Maintenance Schedule: {report.get('maintenance_schedule') or 'Not scheduled'}\n"
        )
        html_message = _build_html_report_email(
            machine_id=machine_id,
            timestamp=timestamp,
            probability=probability,
            status=status,
            report=report,
        )

        email = EmailMultiAlternatives(
            subject=subject,
            body=text_message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            to=[user_email],
        )
        email.attach_alternative(html_message, "text/html")

        if pdf_file_path:
            pdf_path = Path(pdf_file_path)
            if pdf_path.exists() and pdf_path.is_file():
                email.attach_file(str(pdf_path), mimetype="application/pdf")

        email.send(fail_silently=False)
        logger.info("Maintenance report email sent", extra={"machine_id": machine_id, "recipient": user_email})
        return True, "Report email sent."
    except Exception as exc:
        logger.exception("Maintenance report email failed", extra={"machine_id": machine_id, "recipient": user_email})
        return False, _friendly_email_error(exc)


def _friendly_email_error(exc: Exception) -> str:
    if isinstance(exc, smtplib.SMTPAuthenticationError):
        provider = str(getattr(settings, "EMAIL_PROVIDER", "")).lower()
        if provider == "brevo":
            return (
                "Email authentication failed. Check BREVO_SMTP_LOGIN and BREVO_SMTP_KEY "
                "(or EMAIL_HOST_USER and EMAIL_HOST_PASSWORD if you mapped them manually)."
            )
        return (
            "Email authentication failed. Check EMAIL_HOST_USER and EMAIL_HOST_PASSWORD "
            "(for Gmail, use a 16-character App Password with 2FA enabled)."
        )
    if isinstance(exc, smtplib.SMTPConnectError):
        return "Unable to connect to the SMTP server. Check EMAIL_HOST/EMAIL_PORT/network access."
    return str(exc)


def send_password_reset_email(recipient_email: str, reset_url: str):
    """
    Sends a password reset email with a reset URL.
    Returns: (success: bool, detail: str)
    """
    try:
        subject = "SentinelIQ Password Reset"
        message = (
            "You requested a password reset for your SentinelIQ account.\n\n"
            f"Reset URL: {reset_url}\n\n"
            "If you did not request this, you can ignore this email."
        )
        send_mail(
            subject=subject,
            message=message,
            from_email=settings.DEFAULT_FROM_EMAIL,
            recipient_list=[recipient_email],
            fail_silently=False,
        )
        logger.info("Password reset email sent", extra={"recipient": recipient_email})
        return True, "Email sent."
    except Exception as exc:
        logger.exception("Password reset email failed", extra={"recipient": recipient_email})
        return False, str(exc)
