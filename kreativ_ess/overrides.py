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
    check of any kind. Any signed-in employee can pull any colleague's slip
    by name. Slip names are sequential and guessable.

    THE FIX
    -------
    Run `frappe.has_permission(..., throw=True)` first. Employees have no read
    permission on other people's Salary Slips, so ERPNext's own permission
    model does the work once it is actually consulted.
    """
    if not doctype or not name:
        frappe.throw(_("Document type and name are required"))

    frappe.has_permission(doctype, "read", doc=name, throw=True)

    from frappe.utils.pdf import get_pdf

    html = frappe.get_print(doctype, name, format, no_letterhead=no_letterhead)
    frappe.local.response.filename = "{0}.pdf".format(
        name.replace(" ", "-").replace("/", "-")
    )
    frappe.local.response.filecontent = get_pdf(html)
    frappe.local.response.type = "download"
