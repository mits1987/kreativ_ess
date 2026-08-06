"""ESS authentication.

DESIGN
------
The browser already has a perfectly good session mechanism: Frappe's `sid`
cookie, which is httpOnly and therefore unreadable by JavaScript. This module
uses it and nothing else.

What it deliberately does NOT do:

  * It does not return `sid` in the response body. The previous build did, and
    the client copied it into localStorage — which throws away the httpOnly
    protection that was the entire point, and hands any XSS a full session.
  * It does not return `key_details` (an api_key/api_secret pair). Upstream ESS
    does, via `generate_key()`, which REUSES the user's existing api_secret if
    one is set. For a user who doubles as an integration account that leaks a
    long-lived server credential to a phone.
  * It does not send `Authorization: token <sid>`. That header is not valid
    Frappe auth (Frappe expects `key:secret`), so it never authenticated
    anything — it just leaked the session id into nginx and Cloudflare logs.

It DOES keep `LoginManager`, so Frappe's consecutive-failed-login throttle and
the Activity Log entry both still happen. A hand-rolled `check_password()` call
skips both, and this endpoint is internet-facing.
"""

from __future__ import annotations

import frappe
from frappe import _
from frappe.auth import LoginManager

from kreativ_ess.api._base import current_employee
from kreativ_ess.doctype.ess_page_permission.ess_page_permission import get_user_allowed_pages


@frappe.whitelist(allow_guest=True, methods=["POST"])
def login(usr: str = None, pwd: str = None) -> dict:
    """Sign in and start a session.

    Returns the identity the UI needs plus a fresh CSRF token. The session
    itself travels as an httpOnly cookie that Frappe sets on `post_login()`.
    """
    if not usr or not pwd:
        frappe.throw(_("Enter your user ID and password"), frappe.AuthenticationError)

    # LoginManager (not check_password) so throttling + Activity Log still run.
    lm = LoginManager()
    lm.authenticate(user=usr, pwd=pwd)
    lm.post_login()

    # Authenticated — but ESS is for employees, so an ERPNext login without a
    # linked Employee record must not get a session here. current_employee()
    # raises PermissionError, which rolls back the login response.
    emp = current_employee(["name", "employee_name", "designation", "department", "image"])

    # The session changed, so the CSRF token the page was served with is stale.
    # Hand back a fresh one; the client must swap it in before its next POST.
    allowed_pages = get_user_allowed_pages(frappe.session.user)
    is_admin = frappe.session.user == "Administrator" or "System Manager" in frappe.get_roles(frappe.session.user)
    return {
        "user": frappe.session.user,
        "full_name": frappe.utils.get_fullname(frappe.session.user),
        "employee": emp["name"],
        "employee_name": emp.get("employee_name"),
        "designation": emp.get("designation"),
        "department": emp.get("department"),
        "image": emp.get("image"),
        "csrf_token": frappe.sessions.get_csrf_token(),
        "allowed_pages": allowed_pages,
        "is_admin": is_admin,
    }


@frappe.whitelist(methods=["POST"])
def logout() -> dict:
    """End the session server-side.

    The previous build only cleared localStorage, which left the session valid
    on the server — a "logged out" phone could still make authenticated calls.
    """
    frappe.local.login_manager.logout()
    frappe.db.commit()
    return {"ok": True}


@frappe.whitelist(methods=["GET"])
def whoami() -> dict:
    """Cheap session probe, called on boot.

    The client used to trust localStorage and jump straight to the dashboard,
    so a revoked or expired session produced a screen of empty panels with no
    route back to login. One call fixes that.
    """
    emp = current_employee(["name", "employee_name", "designation", "department", "image"])
    allowed_pages = get_user_allowed_pages(frappe.session.user)
    is_admin = frappe.session.user == "Administrator" or "System Manager" in frappe.get_roles(frappe.session.user)
    return {
        "user": frappe.session.user,
        "full_name": frappe.utils.get_fullname(frappe.session.user),
        "employee": emp["name"],
        "employee_name": emp.get("employee_name"),
        "designation": emp.get("designation"),
        "department": emp.get("department"),
        "image": emp.get("image"),
        "csrf_token": frappe.sessions.get_csrf_token(),
        "allowed_pages": allowed_pages,
        "is_admin": is_admin,
    }
