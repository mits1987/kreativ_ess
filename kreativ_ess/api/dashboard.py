"""Dashboard: one call, whole screen.

The previous client fetched `api_ui.get_attendance_details_dashboard` AND
`ess_api.get_dashboard` on every attendance load and merged them client-side —
two round trips, two sources of truth, and the merge is where daily and monthly
figures got stirred together under a "This Month" heading. One endpoint, one
shape.
"""

from __future__ import annotations

import frappe
from frappe.utils import getdate, today

from kreativ_ess.api._base import current_employee
from kreativ_ess.api.attendance import checkin_status, month_shifts


@frappe.whitelist(methods=["GET"])
def summary() -> dict:
    emp = current_employee(["name", "employee_name", "designation", "department", "image"])
    d = getdate()
    month = month_shifts(d.year, d.month)

    return {
        "employee": {
            "id": emp["name"],
            # The old dashboard greeted people with the company name. Use theirs.
            "name": emp.get("employee_name"),
            "designation": emp.get("designation"),
            "department": emp.get("department"),
            "image": emp.get("image"),
        },
        "checkin": checkin_status(),
        "month": {
            "label": month["label"],
            "days_worked": month["days_worked"],
            "total_hours": month["total_hours"],
            "overtime_hours": month["overtime_hours"],
            "anomalies": month["anomalies"],
        },
        "notices": _notices(emp["name"]),
        "leave": _leave_balance(emp["name"]),
    }


def _notices(employee: str) -> list[dict]:
    """Current Notice Board entries. Empty list if the doctype isn't installed."""
    if not frappe.db.exists("DocType", "Notice Board"):
        return []
    try:
        rows = frappe.get_all(
            "Notice Board",
            filters=[
                ["from_date", "<=", today()],
                ["to_date", ">=", today()],
                ["apply_for", "=", "All Employee"],
            ],
            fields=["notice_title as title", "message", "from_date"],
            order_by="from_date desc",
            limit=10,
        )
    except Exception:
        return []
    return [{
        "title": r.title,
        # Plain text only. This string lands in the DOM, and the client escapes
        # it — but HR pasting rich text should degrade to readable text rather
        # than showing raw tags.
        "message": frappe.utils.strip_html(r.message or "").strip(),
        "date": str(r.from_date),
    } for r in rows]


def _leave_balance(employee: str) -> list[dict]:
    """Remaining leave per type for the current allocation period."""
    if not frappe.db.exists("DocType", "Leave Allocation"):
        return []
    try:
        rows = frappe.db.sql("""
            SELECT leave_type,
                   SUM(total_leaves_allocated) AS allocated
            FROM `tabLeave Allocation`
            WHERE employee = %s AND docstatus = 1
              AND %s BETWEEN from_date AND to_date
            GROUP BY leave_type
        """, (employee, today()), as_dict=True)
    except Exception:
        return []

    out = []
    for r in rows:
        taken = frappe.db.sql("""
            SELECT COALESCE(SUM(total_leave_days), 0)
            FROM `tabLeave Application`
            WHERE employee = %s AND leave_type = %s
              AND docstatus = 1 AND status = 'Approved'
              AND from_date >= (
                  SELECT MIN(from_date) FROM `tabLeave Allocation`
                  WHERE employee = %s AND leave_type = %s AND docstatus = 1
                    AND %s BETWEEN from_date AND to_date
              )
        """, (employee, r.leave_type, employee, r.leave_type, today()))[0][0]
        allocated = float(r.allocated or 0)
        out.append({
            "leave_type": r.leave_type,
            "allocated": allocated,
            "taken": float(taken or 0),
            "remaining": max(0.0, allocated - float(taken or 0)),
        })
    return out


@frappe.whitelist(methods=["GET"])
def leave_applications(limit: int = 20) -> list[dict]:
    """The employee's own leave applications."""
    emp = current_employee(["name"])
    if not frappe.db.exists("DocType", "Leave Application"):
        return []
    rows = frappe.get_all(
        "Leave Application",
        filters={"employee": emp["name"]},
        fields=["name", "leave_type", "from_date", "to_date",
                "total_leave_days", "status"],
        order_by="from_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "leave_type": r.leave_type,
        "from_date": str(r.from_date),
        "to_date": str(r.to_date),
        "days": float(r.total_leave_days or 0),
        "status": r.status,
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def directory(search: str = None, limit: int = 200) -> list[dict]:
    """Colleague directory.

    Personal mobile numbers are NOT included. `cell_number` is the same number
    the notification stack sends salary slips to; publishing it to every
    colleague is a privacy decision, not a UI one. If HR wants a reachable
    number here, add a dedicated work-contact field and surface that instead.
    """
    current_employee(["name"])
    filters = {"status": "Active"}
    if search:
        filters["employee_name"] = ["like", f"%{search}%"]

    rows = frappe.get_all(
        "Employee",
        filters=filters,
        fields=["name", "employee_name", "designation", "department", "branch", "image"],
        order_by="employee_name asc",
        limit=int(limit),
    )
    return [{
        "id": r.name,
        "name": r.employee_name,
        "designation": r.designation or "",
        "department": r.department or "",
        "branch": r.branch or "",
        "image": r.image or None,
    } for r in rows]
