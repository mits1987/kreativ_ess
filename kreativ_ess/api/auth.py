"""ESS authentication.

DESIGN
------
The browser already has a perfectly good session mechanism: Frappe's `sid`
cookie, which is httpOnly and therefore unreadable by JavaScript. This module
uses it and nothing else.

What it deliberately does NOT do:

  * It does not return `sid` in the response body.
  * It does not return `key_details` (an api_key/api_secret pair).
  * It does not send `Authorization: token <sid>`.

It DOES keep `LoginManager`, so Frappe's consecutive-failed-login throttle
and the Activity Log entry both still happen.
"""

from __future__ import annotations

import frappe
from frappe import _
from frappe.auth import LoginManager

from kreativ_ess.api._base import current_employee


@frappe.whitelist(allow_guest=True, methods=["POST"])
def login(usr: str = None, pwd: str = None) -> dict:
    """Sign in and start a session.

    Returns the identity the UI needs plus a fresh CSRF token. The session
    itself travels as an httpOnly cookie that Frappe sets on `post_login()`.
    """
    if not usr or not pwd:
        frappe.throw(_("Enter your user ID and password"), frappe.AuthenticationError)

    lm = LoginManager()
    lm.authenticate(user=usr, pwd=pwd)
    lm.post_login()

    emp = current_employee(["name", "employee_name", "designation", "department", "image"])

    return {
        "user": frappe.session.user,
        "full_name": frappe.utils.get_fullname(frappe.session.user),
        "employee": emp["name"],
        "employee_name": emp.get("employee_name"),
        "designation": emp.get("designation"),
        "department": emp.get("department"),
        "image": emp.get("image"),
        "csrf_token": frappe.sessions.get_csrf_token(),
    }


@frappe.whitelist(methods=["POST"])
def logout() -> dict:
    """End the session server-side."""
    frappe.local.login_manager.logout()
    frappe.db.commit()
    return {"ok": True}


@frappe.whitelist(methods=["GET"])
def whoami() -> dict:
    """Cheap session probe, called on boot."""
    emp = current_employee(["name", "employee_name", "designation", "department", "image"])
    return {
        "user": frappe.session.user,
        "full_name": frappe.utils.get_fullname(frappe.session.user),
        "employee": emp["name"],
        "employee_name": emp.get("employee_name"),
        "designation": emp.get("designation"),
        "department": emp.get("department"),
        "image": emp.get("image"),
        "csrf_token": frappe.sessions.get_csrf_token(),
    }
