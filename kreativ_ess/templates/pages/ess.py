"""Kreativ ESS — PWA page controller.

Serves the single-page shell at /ess. All data comes from whitelisted API
endpoints called by the bundle; this controller only supplies the values the
inline bootstrap script needs.
"""

import frappe

no_cache = True


def get_context(context):
    context.title = "Kreativ ESS"
    context.no_breadcrumbs = True
    context.no_header = True
    context.no_footer = True
    context.no_sidebar = True
    context.full_width = True

    # ------------------------------------------------------------------
    # CSRF token.
    #
    # The bundle authenticates via the httpOnly `sid` cookie
    # (credentials: "include"), so every non-GET request needs a CSRF token
    # or Frappe rejects it. Previously the client read `frappe.csrf_token`,
    # but nothing ever set it — the inline script does `window.frappe = {}`,
    # so the header was always empty and CSRF protection was effectively
    # off. Expose it here and have the client send it.
    #
    # IMPORTANT: this token belongs to the session that requested the page.
    # After a successful login the session changes, so ess_api.login must
    # return a fresh csrf_token and the client must swap it in. Otherwise
    # the first post-login POST fails.
    # ------------------------------------------------------------------
    context.csrf_token = frappe.sessions.get_csrf_token()

    # Already-authenticated users (e.g. someone logged into the desk on the
    # same browser) shouldn't have to retype credentials. The client can use
    # this to skip straight to the dashboard.
    context.session_user = frappe.session.user
    context.is_guest = frappe.session.user == "Guest"

    # These were previously read off the `frappe` module inside Jinja
    # (`frappe.socketio_port`, `frappe.local.site`). Neither is a module
    # attribute exposed to the website sandbox, so they rendered empty and
    # produced `window.socketio_port = ;` — a SyntaxError that killed the
    # whole inline <script> block. Resolve them in Python instead.
    context.socketio_port = frappe.conf.get("socketio_port") or 9000
    context.site_name = frappe.local.site
