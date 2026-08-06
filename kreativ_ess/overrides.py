"""Overrides for third-party endpoints that are unsafe as shipped.

Wired via `override_whitelisted_methods` in hooks.py.
"""

from __future__ import annotations

import frappe
from frappe import _


def download_pdf(doctype=None, name=None, format=None, doc=None, no_letterhead=0):
    """Permission-checked replacement for
    `employee_self_service.mobile.v1.ess.download_pdf`.

    THE PROBLEM
    -----------
    Upstream ships this as a bare `@frappe.whitelist()` with no permission
    check of any kind:

        @frappe.whitelist()
        def download_pdf(doctype, name, format=None, doc=None, no_letterhead=0):
            html = frappe.get_print(doctype, name, format, doc=doc, ...)

    `download_salary_slip` does verify ownership before calling it — but
    `download_pdf` is separately whitelisted, so the check is trivially skipped
    by calling it directly. `frappe.get_print` resolves the document via
    `frappe.get_doc`, which does not enforce read permission (that normally
    happens at the API layer). So any signed-in employee can run:

        /api/method/employee_self_service.mobile.v1.ess.download_pdf
            ?doctype=Salary%20Slip&name=Sal%20Slip/HR-EMP-00042/00001

    and receive a colleague's salary slip. Slip names are sequential and
    guessable. The same call works for any other doctype.

    THE FIX
    -------
    Run `frappe.has_permission(..., throw=True)` first. Employees have no read
    permission on other people's Salary Slips, so ERPNext's own permission
    model does the work once it is actually consulted.

    Kept as an override rather than simply not calling it: the endpoint stays
    reachable whether or not our client uses it. Removing our own use of it
    would fix nothing.

    Worth upstreaming — it is a two-line change to a GPL repo that accepts PRs.
    """
    if not doctype or not name:
        frappe.throw(_("Document type and name are required"))

    frappe.has_permission(doctype, "read", doc=name, throw=True)

    # `doc` is dropped on purpose. Upstream forwards a caller-supplied document
    # object straight into get_print, which would let a caller hand over an
    # object the permission check above never saw.
    from frappe.utils.pdf import get_pdf

    html = frappe.get_print(doctype, name, format, no_letterhead=no_letterhead)
    frappe.local.response.filename = "{0}.pdf".format(
        name.replace(" ", "-").replace("/", "-")
    )
    frappe.local.response.filecontent = get_pdf(html)
    frappe.local.response.type = "download"
