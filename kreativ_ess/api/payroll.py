"""Salary slips for the logged-in employee.

Submitted slips only. A draft slip is HR's working copy — an employee seeing a
figure that later changes generates exactly the payroll dispute this system was
built to end.

See also `kreativ_ess/overrides.py`: upstream ESS ships a whitelisted
`download_pdf(doctype, name, ...)` with no permission check at all, which lets
any signed-in employee pull any colleague's slip by name. That endpoint is
wrapped, not merely avoided — leaving it reachable while adding a safe one here
would fix nothing.
"""

from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import flt, getdate

from kreativ_ess.api._base import current_employee, own_doc_or_403


@frappe.whitelist(methods=["GET"])
def salary_slips(limit: int = 24) -> list[dict]:
    """Submitted slips, newest first."""
    emp = current_employee(["name"])
    rows = frappe.get_all(
        "Salary Slip",
        filters={"employee": emp["name"], "docstatus": 1},
        fields=["name", "start_date", "end_date", "posting_date",
                "gross_pay", "total_deduction", "net_pay",
                "payment_days", "total_working_days"],
        order_by="start_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "period": getdate(r.start_date).strftime("%B %Y") if r.start_date else r.name,
        "posting_date": str(r.posting_date) if r.posting_date else None,
        "gross_pay": flt(r.gross_pay, 2),
        "total_deduction": flt(r.total_deduction, 2),
        # No `net_pay or total_deduction` fallback. The old client had one, so a
        # zero net slip displayed the deduction total as though it were pay.
        "net_pay": flt(r.net_pay, 2),
        "payment_days": flt(r.payment_days, 2),
        "total_working_days": flt(r.total_working_days, 2),
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def salary_slip_detail(name: str = None) -> dict:
    """Earnings and deductions for one of the employee's own slips."""
    if not name:
        frappe.throw(_("Salary slip is required"))
    emp = current_employee(["name"])
    own_doc_or_403("Salary Slip", name, emp["name"])

    doc = frappe.get_doc("Salary Slip", name)
    if doc.docstatus != 1:
        raise frappe.PermissionError(_("This salary slip is not finalised yet"))

    return {
        "name": doc.name,
        "period": getdate(doc.start_date).strftime("%B %Y") if doc.start_date else doc.name,
        "payment_days": flt(doc.payment_days, 2),
        "total_working_days": flt(doc.total_working_days, 2),
        "earnings": [
            {"label": r.salary_component, "amount": flt(r.amount, 2)}
            for r in doc.earnings if flt(r.amount)
        ],
        "deductions": [
            {"label": r.salary_component, "amount": flt(r.amount, 2)}
            for r in doc.deductions if flt(r.amount)
        ],
        "gross_pay": flt(doc.gross_pay, 2),
        "total_deduction": flt(doc.total_deduction, 2),
        "net_pay": flt(doc.net_pay, 2),
    }


@frappe.whitelist(methods=["GET"])
def download_salary_slip(name: str = None):
    """Stream one of the employee's own slips as a PDF."""
    if not name:
        frappe.throw(_("Salary slip is required"))
    emp = current_employee(["name"])
    own_doc_or_403("Salary Slip", name, emp["name"])

    if frappe.db.get_value("Salary Slip", name, "docstatus") != 1:
        raise frappe.PermissionError(_("This salary slip is not finalised yet"))

    print_format = (
        frappe.db.get_single_value("KG Attendance Settings", "salary_slip_print_format")
        or None
    )

    # Synchronous render on the request path. Acceptable here because it is one
    # slip on an explicit tap, unlike the submit hook where it is a whole payroll
    # run — that one stays enqueued. If Chromium cold-start makes this feel slow,
    # cache to a private File keyed on the slip name rather than moving it to a
    # job; the employee is waiting on the result.
    pdf = frappe.get_print("Salary Slip", name, print_format=print_format, as_pdf=True)

    frappe.local.response.filename = f"{name.replace(' ', '-').replace('/', '-')}.pdf"
    frappe.local.response.filecontent = pdf
    frappe.local.response.type = "download"
