"""ESS attendance: check-in/out and the employee's own punch history.

THE WRITE PATH IS THE RISK
--------------------------
Everything else in this package reads. This module creates `Employee Checkin`
rows, which feed `pairing.py` -> `KG Employee Attendance Shift` ->
`KG Monthly Attendance Summary` -> the Salary Slip. A bad row here becomes
wrong pay.

Five guards, in order:

  1. OPT-IN.  `ess_checkin_enabled` on Employee, default 0. Floor staff stay on
     ZKTeco. A phone button that anyone can press from anywhere is not an
     acceptable substitute for a biometric terminal when hours drive pay.
  2. SERVER-SIDE GEOFENCE.  Upstream ESS enforces its geofence in the Flutter
     app only — `create_employee_log` stores whatever `location` string it is
     handed and never measures anything. A geofence a client enforces is not a
     geofence. This one runs here.
  3. SERVER TIME ONLY.  No `log_time` parameter exists. Upstream's
     `create_employee_log` accepts one and trusts it, which makes back-dating a
     punch into a closed month a one-line curl.
  4. PAYROLL LOCK.  Refuse any punch landing in a locked period.
  5. CROSS-SOURCE DEDUP.  A punch within DEDUP_WINDOW_MINUTES of an existing
     one — from the app or the terminal — is rejected. Without this, an employee
     who taps the app and then the biometric produces IN, IN, which pairing.py
     records as `unpaired_current_IN`, which blocks the quality gate, which
     silently fails the 02:30 monthly close on the 1st.
"""

from __future__ import annotations

import math
from datetime import timedelta

import frappe
from frappe import _
from frappe.utils import get_datetime, getdate, now_datetime

from kreativ_ess.api._base import current_employee, hhmm, local_date_str

# Marks every punch this module creates. pairing.py and quality.py can key off
# this to tell app punches from terminal punches; the dedup query below relies
# on it too. Keep the prefix stable.
ESS_DEVICE_PREFIX = "ESS"

# A punch this close to an existing one is treated as the same event. Five
# minutes is wide enough to absorb an employee tapping the app on the way to
# the terminal, and narrow enough not to swallow a genuine short break.
DEDUP_WINDOW_MINUTES = 5

EARTH_RADIUS_M = 6371000.0


# ---------------------------------------------------------------------------
# Geofence
# ---------------------------------------------------------------------------

def _haversine_m(lat1, lon1, lat2, lon2) -> float:
    """Great-circle distance in metres."""
    p1, p2 = math.radians(float(lat1)), math.radians(float(lat2))
    dp = math.radians(float(lat2) - float(lat1))
    dl = math.radians(float(lon2) - float(lon1))
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * EARTH_RADIUS_M * math.asin(math.sqrt(a))


def _branch_fence(branch: str | None) -> tuple[float, float, float] | None:
    """(lat, lon, radius_m) for a Branch, or None if not configured.

    latitude / longitude / radius are Custom Fields that upstream ESS adds to
    Branch. If they're blank the fence is off for that branch — deliberately,
    so a half-configured site fails open rather than locking everyone out on
    the morning you deploy.
    """
    if not branch:
        return None
    row = frappe.db.get_value(
        "Branch", branch, ["latitude", "longitude", "radius"], as_dict=True
    )
    if not row or not row.get("latitude") or not row.get("longitude"):
        return None
    return float(row["latitude"]), float(row["longitude"]), float(row.get("radius") or 200)


def _check_fence(emp: dict, latitude, longitude) -> tuple[str, float | None]:
    """Return (location_string, distance_m). Throws if outside the fence.

    Stored as a single "lat,long" string to match the `location` Custom Field
    upstream ESS defines — there are no separate latitude/longitude columns on
    Employee Checkin, whatever the old client's history table assumed.
    """
    fence = _branch_fence(emp.get("branch"))

    if latitude in (None, "") or longitude in (None, ""):
        if fence:
            frappe.throw(
                _("Location is required to check in. Allow location access and "
                  "try again. If you are indoors, step outside for a moment."),
                title=_("Location needed"),
            )
        return "", None

    try:
        lat, lon = float(latitude), float(longitude)
    except (TypeError, ValueError):
        frappe.throw(_("Could not read your location. Try again."))

    location = f"{lat},{lon}"
    if not fence:
        return location, None

    flat, flon, radius = fence
    distance = _haversine_m(lat, lon, flat, flon)
    if distance > radius:
        frappe.throw(
            _("You are about {0} m from {1}. Check in from site, or ask your "
              "supervisor to record this punch.").format(int(distance), emp["branch"]),
            title=_("Too far from site"),
        )
    return location, distance


# ---------------------------------------------------------------------------
# Check-in
# ---------------------------------------------------------------------------

def _next_log_type(employee: str) -> str:
    """IN or OUT, from the employee's most recent punch.

    Deliberately not scoped to the calendar day: a night-shift worker's last
    punch before a 06:00 check-out was yesterday's IN, and resetting to IN at
    midnight would produce IN, IN.
    """
    last = frappe.db.get_value(
        "Employee Checkin",
        {"employee": employee},
        "log_type",
        order_by="time desc",
    )
    return "OUT" if last == "IN" else "IN"


def _assert_not_locked(employee: str, when) -> None:
    from kreativ_attendance.attendance.service import has_active_lock

    d = getdate(when)
    if has_active_lock(employee, d.year, d.month):
        frappe.throw(
            _("Payroll for {0} is closed. Ask HR to record this punch.").format(
                d.strftime("%B %Y")
            ),
            title=_("Period closed"),
        )


def _assert_no_recent_punch(employee: str, when) -> None:
    """Reject a punch that duplicates one already recorded, from any source."""
    window_start = when - timedelta(minutes=DEDUP_WINDOW_MINUTES)
    recent = frappe.db.get_value(
        "Employee Checkin",
        [
            ["employee", "=", employee],
            ["time", ">=", str(window_start)],
            ["time", "<=", str(when)],
        ],
        ["name", "time", "log_type", "device_id"],
        as_dict=True,
        order_by="time desc",
    )
    if recent:
        source = (
            "the app"
            if str(recent.device_id or "").startswith(ESS_DEVICE_PREFIX)
            else "the biometric terminal"
        )
        frappe.throw(
            _("A {0} punch was already recorded at {1} from {2}.").format(
                recent.log_type,
                frappe.utils.format_datetime(recent.time, "HH:mm"),
                source,
            ),
            title=_("Already punched"),
        )


@frappe.whitelist(methods=["POST"])
def checkin(latitude=None, longitude=None) -> dict:
    """Record one punch for the logged-in employee. Server decides the time.

    Note there is no `log_type` parameter either. Direction is derived from the
    employee's own history, which removes a whole class of user error (tapping
    CHECK IN twice) that pairing.py would otherwise have to absorb as an
    anomaly.
    """
    emp = current_employee(["name", "employee_name", "branch", "ess_checkin_enabled"])

    if not emp.get("ess_checkin_enabled"):
        frappe.throw(
            _("App check-in is not enabled for you. Use the biometric terminal."),
            title=_("Not enabled"),
        )

    when = now_datetime().replace(microsecond=0)
    log_type = _next_log_type(emp["name"])

    _assert_not_locked(emp["name"], when)
    _assert_no_recent_punch(emp["name"], when)
    location, distance = _check_fence(emp, latitude, longitude)

    doc = frappe.get_doc({
        "doctype": "Employee Checkin",
        "employee": emp["name"],
        "log_type": log_type,
        "time": when,
        "device_id": f"{ESS_DEVICE_PREFIX} ({frappe.session.user})",
        "location": location or None,
        "skip_auto_attendance": 0,
    })
    doc.insert(ignore_permissions=True)
    frappe.db.commit()

    return {
        "log_type": log_type,
        "time": str(when),
        "time_display": frappe.utils.format_datetime(when, "HH:mm"),
        "distance_m": int(distance) if distance is not None else None,
        "checkin": doc.name,
    }


@frappe.whitelist(methods=["GET"])
def checkin_status() -> dict:
    """Whether the button should say CHECK IN or CHECK OUT, and since when."""
    emp = current_employee(["name", "ess_checkin_enabled"])
    last = frappe.db.get_value(
        "Employee Checkin",
        {"employee": emp["name"]},
        ["log_type", "time"],
        as_dict=True,
        order_by="time desc",
    )
    return {
        "enabled": bool(emp.get("ess_checkin_enabled")),
        "next_action": "OUT" if (last and last.log_type == "IN") else "IN",
        "last_log_type": last.log_type if last else None,
        "last_time": str(last.time) if last else None,
        "last_time_display": (
            frappe.utils.format_datetime(last.time, "dd MMM, HH:mm") if last else None
        ),
    }


# ---------------------------------------------------------------------------
# History
# ---------------------------------------------------------------------------

@frappe.whitelist(methods=["GET"])
def day_punches(date: str = None) -> dict:
    """Raw punches for one calendar day, for the logged-in employee only.

    Deliberately NOT `api_ui.daily_checkins`, which is the HR console endpoint:
    it is `only_for(HR roles)`, it iterates every active employee, and it pairs
    first-IN with last-OUT inside one calendar day — which for a night shift
    pairs a 06:00 check-out against a 20:00 check-in and yields a negative
    duration.

    Pairing is not attempted here at all. `KG Employee Attendance Shift` is the
    paired view and it already handles the month/night-boundary rules; this is
    just the punch tape.
    """
    emp = current_employee(["name"])
    d = getdate(date) if date else getdate()

    rows = frappe.get_all(
        "Employee Checkin",
        filters=[
            ["employee", "=", emp["name"]],
            ["time", ">=", f"{d} 00:00:00"],
            ["time", "<=", f"{d} 23:59:59"],
        ],
        fields=["name", "time", "log_type", "device_id", "location"],
        order_by="time asc",
    )

    punches = []
    for r in rows:
        punches.append({
            "name": r.name,
            "time": str(r.time),
            "time_display": frappe.utils.format_datetime(r.time, "HH:mm"),
            "log_type": r.log_type,
            "source": (
                "App"
                if str(r.device_id or "").startswith(ESS_DEVICE_PREFIX)
                else (r.device_id or "Terminal")
            ),
            "location": r.location or None,
        })

    return {"date": str(d), "punches": punches}


@frappe.whitelist(methods=["GET"])
def month_shifts(year: int = None, month: int = None) -> dict:
    """The employee's own paired shifts for a month, from the payroll source.

    Reads `KG Employee Attendance Shift` rather than recomputing from punches,
    so what the employee sees is what payroll will use. If they disagree, the
    employee is looking at a bug, not a second opinion.
    """
    emp = current_employee(["name"])
    today = getdate()
    year = int(year or today.year)
    month = int(month or today.month)

    start = getdate(f"{year}-{month:02d}-01")
    end = frappe.utils.get_last_day(start)

    rows = frappe.get_all(
        "KG Employee Attendance Shift",
        filters=[
            ["employee", "=", emp["name"]],
            ["shift_date", ">=", str(start)],
            ["shift_date", "<=", str(end)],
        ],
        fields=["shift_date", "check_in", "check_out", "worked_hours",
                "overtime_hours", "worked_seconds", "overtime_seconds",
                "status", "anomaly_reason"],
        order_by="shift_date asc, check_in asc",
    )

    worked_days, anomalies = set(), 0
    total_worked = total_ot = 0
    for r in rows:
        if r.status == "Anomaly":
            anomalies += 1
            continue
        worked_days.add(str(r.shift_date))
        total_worked += int(r.worked_seconds or 0)
        total_ot += int(r.overtime_seconds or 0)

    return {
        "year": year,
        "month": month,
        "label": start.strftime("%B %Y"),
        # Days with at least one completed pair. NOT "is the last punch an IN",
        # which the old client used — that marked every employee who finished
        # their shift as absent.
        "days_worked": len(worked_days),
        "total_hours": hhmm(total_worked),
        "overtime_hours": hhmm(total_ot),
        "anomalies": anomalies,
        "shifts": [{
            "date": local_date_str(r.shift_date),
            "check_in": frappe.utils.format_datetime(r.check_in, "HH:mm") if r.check_in else None,
            "check_out": frappe.utils.format_datetime(r.check_out, "HH:mm") if r.check_out else None,
            "worked": r.worked_hours or "",
            "overtime": r.overtime_hours or "",
            "status": r.status,
            "note": r.anomaly_reason or "",
        } for r in rows],
    }
