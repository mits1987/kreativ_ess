"""HR extras: Holidays, Profile."""

from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import getdate, today

from kreativ_ess.api._base import current_employee


@frappe.whitelist(methods=["GET"])
def holiday_list(year: int = None) -> list[dict]:
    """Holidays for the current year (or specified year)."""
    emp = current_employee(["name", "branch"])
    if not year:
        year = getdate().year

    # Find the active holiday list
    holiday_list_name = None
    if emp.get("branch"):
        holiday_list_name = frappe.db.get_value("Branch", emp["branch"], "holiday_list")
    if not holiday_list_name:
        holiday_list_name = frappe.db.get_single_value("HR Settings", "default_holiday_list")

    if not holiday_list_name:
        return []

    rows = frappe.get_all(
        "Holiday",
        filters={"parenttype": "Holiday List", "parent": holiday_list_name,
                 "holiday_date": ["between", [f"{year}-01-01", f"{year}-12-31"]]},
        fields=["holiday_date", "description", "weekly_off"],
        order_by="holiday_date asc",
    )
    return [{
        "date": str(r.holiday_date),
        "description": r.description or "",
        "is_off": bool(r.weekly_off),
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def profile() -> dict:
    """Employee profile information."""
    emp = current_employee([
        "name", "employee_name", "designation", "department", "branch",
        "date_of_birth", "date_of_joining", "cell_number", "company",
        "image", "gender", "marital_status", "blood_group",
        "permanent_address", "current_address",
    ])
    user = frappe.get_doc("User", frappe.session.user)
    return {
        "name": emp["name"],
        "employee_name": emp.get("employee_name"),
        "designation": emp.get("designation"),
        "department": emp.get("department"),
        "branch": emp.get("branch"),
        "company": emp.get("company"),
        "date_of_birth": str(emp.get("date_of_birth") or ""),
        "date_of_joining": str(emp.get("date_of_joining") or ""),
        "cell_number": emp.get("cell_number") or "",
        "email": user.email or "",
        "image": emp.get("image"),
        "gender": emp.get("gender") or "",
        "marital_status": emp.get("marital_status") or "",
        "blood_group": emp.get("blood_group") or "",
        "permanent_address": emp.get("permanent_address") or "",
        "current_address": emp.get("current_address") or "",
    }


@frappe.whitelist(methods=["GET"])
def notifications(limit: int = 20) -> list[dict]:
    """Notification log for the current user."""
    current_employee(["name"])
    if not frappe.db.exists("DocType", "Notification Log"):
        return []
    rows = frappe.get_all(
        "Notification Log",
        filters={"for_user": frappe.session.user},
        fields=["name", "subject", "type", "email_content", "creation"],
        order_by="creation desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "subject": r.subject or "",
        "type": r.type or "",
        "message": frappe.utils.strip_html(r.email_content or "")[:200],
        "date": str(r.creation or ""),
    } for r in rows]
