"""Shared plumbing for every ESS endpoint.

RESPONSE SHAPE
--------------
Every endpoint here returns a plain Python object. Frappe wraps it as
`{"message": <your object>}` and that is the ONLY envelope the client has to
understand.

This is deliberately different from upstream `employee_self_service`, whose
`gen_response()` puts the payload in `data` and a human string in `message`.
Mixing the two conventions in one client is how you end up rendering
"Salary slip details get successfully" as a table. Do not call gen_response
from this package.

ERRORS
------
Raise. `frappe.throw()` / `frappe.PermissionError` produce a real HTTP status
with `exc_type` at the top level, which the client checks via `res.ok`.
Never return a dict that merely describes a failure — the client cannot tell
that apart from data, and silent failure is the bug class this codebase keeps
paying for.
"""

from __future__ import annotations

import frappe
from frappe import _


def current_employee(fields: list[str] | None = None) -> dict:
    """The Employee record linked to the logged-in user.

    Every read in this package is scoped through this function. If it is not
    called, the endpoint is not scoped, and an employee can read a colleague's
    data by passing their id.
    """
    if frappe.session.user in ("Guest", None):
        raise frappe.PermissionError(_("Not signed in"))

    fields = fields or ["name", "employee_name"]
    if "name" not in fields:
        fields = ["name", *fields]

    row = frappe.db.get_value(
        "Employee",
        {"user_id": frappe.session.user, "status": "Active"},
        fields,
        as_dict=True,
    )
    if not row:
        frappe.throw(
            _("No active Employee record is linked to this login. Ask HR to set "
              "the User ID on your Employee record."),
            frappe.PermissionError,
        )
    return row


def employee_id() -> str:
    return current_employee()["name"]


def own_doc_or_403(doctype: str, name: str, employee: str) -> None:
    """Confirm `name` belongs to `employee`, else 403.

    Used before anything that renders or returns a document the employee did
    not create — salary slips above all.
    """
    owner = frappe.db.get_value(doctype, name, "employee")
    if owner != employee:
        raise frappe.PermissionError(
            _("You do not have access to this {0}").format(_(doctype))
        )


def local_date_str(value) -> str | None:
    """`YYYY-MM-DD` in the site's timezone.

    Never build a date from an ISO-8601 UTC string. In IST (UTC+5:30) anything
    between 00:00 and 05:30 local falls on the previous UTC day, which silently
    shifts a night-shift worker's whole view by one day.
    """
    if not value:
        return None
    return frappe.utils.getdate(value).strftime("%Y-%m-%d")


def hhmm(seconds: int) -> str:
    """Seconds -> 'H:MM'. Negative input returns '0:00' rather than garbage.

    Guarding the sign matters: naive first-IN/last-OUT pairing on a calendar
    day produces negative durations for night shifts, and an unguarded
    f"{h:02d}:{m:02d}" renders those as nonsense instead of flagging them.
    """
    seconds = int(seconds or 0)
    if seconds <= 0:
        return "0:00"
    return f"{seconds // 3600}:{(seconds % 3600) // 60:02d}"
