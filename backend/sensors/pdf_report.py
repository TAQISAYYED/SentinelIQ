from __future__ import annotations

from datetime import datetime
from pathlib import Path
from textwrap import wrap

from django.conf import settings


def _pdf_escape(text: str) -> str:
    sanitized = str(text).replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
    return sanitized.encode("latin-1", errors="replace").decode("latin-1")


def _build_text_lines(report, prediction, reading) -> list[str]:
    created_at = report.created_at.isoformat() if report.created_at else datetime.utcnow().isoformat()
    scheduled = (
        report.scheduled_maintenance.isoformat()
        if report.scheduled_maintenance
        else "Not scheduled"
    )

    lines = [
        "SentinelIQ Maintenance Report",
        "",
        f"Report ID: {report.id}",
        f"Machine ID: {reading.machine_id}",
        f"Generated At: {created_at}",
        f"Prediction Status: {prediction.status.upper()}",
        f"Failure Probability: {float(prediction.ensemble_probability) * 100:.2f}%",
        "",
        "Sensor Values",
        f"Temperature: {float(reading.temperature):.2f} C",
        f"Pressure: {float(reading.pressure):.2f}",
        f"Vibration: {float(reading.vibration):.4f}",
        f"Flow Rate: {float(reading.flow_rate):.2f}",
        f"Humidity: {float(reading.humidity):.2f}",
        "",
        "Root Cause",
        str(report.root_cause or ""),
        "",
        "Recommended Action",
        str(report.recommended_action or ""),
        "",
        "Maintenance Schedule",
        scheduled,
        "",
        "Full Report",
    ]

    full_report = str(report.full_report or "")
    if full_report:
        lines.extend(full_report.splitlines())
    else:
        lines.append("No full report body available.")

    wrapped: list[str] = []
    for line in lines:
        if not line:
            wrapped.append("")
            continue
        chunks = wrap(line, width=92) or [line]
        wrapped.extend(chunks)

    return wrapped


def _render_pdf_bytes(lines: list[str]) -> bytes:
    stream_lines = ["BT", "/F1 11 Tf", "50 780 Td"]
    line_height = 14
    max_lines = 52

    for idx, line in enumerate(lines[:max_lines]):
        escaped = _pdf_escape(line)
        if idx == 0:
            stream_lines.append(f"({escaped}) Tj")
        else:
            stream_lines.append(f"0 -{line_height} Td")
            stream_lines.append(f"({escaped}) Tj")

    stream_lines.append("ET")
    stream = "\n".join(stream_lines).encode("latin-1", errors="replace")

    objects: list[bytes] = []
    objects.append(b"<< /Type /Catalog /Pages 2 0 R >>")
    objects.append(b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>")
    objects.append(
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>"
    )
    objects.append(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    objects.append(
        f"<< /Length {len(stream)} >>\nstream\n".encode("latin-1")
        + stream
        + b"\nendstream"
    )

    pdf = b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n"
    offsets = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(pdf))
        pdf += f"{idx} 0 obj\n".encode("latin-1")
        pdf += obj + b"\nendobj\n"

    xref_pos = len(pdf)
    pdf += f"xref\n0 {len(objects) + 1}\n".encode("latin-1")
    pdf += b"0000000000 65535 f \n"
    for offset in offsets[1:]:
        pdf += f"{offset:010d} 00000 n \n".encode("latin-1")

    pdf += (
        f"trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n"
        f"startxref\n{xref_pos}\n%%EOF\n"
    ).encode("latin-1")
    return pdf


def generate_report_pdf(report, prediction, reading) -> str:
    media_root = Path(getattr(settings, "MEDIA_ROOT", Path(settings.BASE_DIR) / "media"))
    reports_dir = media_root / "reports"
    reports_dir.mkdir(parents=True, exist_ok=True)

    file_name = f"maintenance_report_{report.id}.pdf"
    file_path = reports_dir / file_name

    pdf_bytes = _render_pdf_bytes(_build_text_lines(report, prediction, reading))
    file_path.write_bytes(pdf_bytes)

    relative_path = (Path("reports") / file_name).as_posix()
    return relative_path
