app_name = "kreativ_ess"
app_title = "Kreativ ESS"
app_publisher = "Kreativ Gravures"
app_description = "Employee Self Service PWA for Kreativ Gravures"
app_email = "admin@kreativgravures.com"
app_license = "MIT"

# No app_version here. Frappe reads kreativ_ess/__init__.py __version__, and
# declaring it twice guaranteed the drift we had: hooks said 0.0.2 while
# __init__.py and setup.py said 0.0.1.

# ---------------------------------------------------------------------------
# Dependencies
#
# kreativ_attendance: has_active_lock() and KG Employee Attendance Shift.
# employee_self_service is NOT required — this app no longer calls it. It is
# only referenced by the override below, which is a no-op when absent.
# ---------------------------------------------------------------------------
required_apps = ["frappe", "erpnext", "hrms", "kreativ_attendance"]

# ---------------------------------------------------------------------------
# Website routes
# ---------------------------------------------------------------------------
website_route_rules = [
    {"from_route": "/ess/<path:app_path>", "to_route": "ess"},
]

# ---------------------------------------------------------------------------
# Security override
#
# Closes an IDOR in employee_self_service: its `download_pdf` is whitelisted
# with no permission check, letting any signed-in employee fetch any
# colleague's salary slip by name. See overrides.py.
#
# Harmless if employee_self_service is not installed — Frappe only applies the
# override when the target method resolves.
# ---------------------------------------------------------------------------
override_whitelisted_methods = {
    "employee_self_service.mobile.v1.ess.download_pdf": "kreativ_ess.overrides.download_pdf",
    "employee_self_service.mobile.ess.download_pdf": "kreativ_ess.overrides.download_pdf",
}

# ---------------------------------------------------------------------------
# Install
# ---------------------------------------------------------------------------
after_install = "kreativ_ess.install.after_install"
after_migrate = "kreativ_ess.install.after_install"

patches = [
    "kreativ_ess.patches.v1_0.add_ess_fields",
    "kreativ_ess.patches.v1_0.add_ess_page_permission",
]

# ---------------------------------------------------------------------------
# Assets
#
# Deliberately NO app_include_css / app_include_js. Those inject into every
# desk page for every logged-in user, and the ESS stylesheet contains a global
# reset plus a 480px body clamp — it flattened the whole ERPNext back office to
# phone width.
#
# templates/pages/ess.html loads the bundles through include_script() /
# include_style(), which resolve the content-hashed filename from
# sites/assets/assets.json. That is cache-busting for free, so unlike
# gravures_custom there is no ?v= date to remember to bump.
#
# Do not add a custom esbuild/postcss step. Naming a *source* file
# `*.bundle.js` makes it an entry point for Frappe's own bundler too; pointing
# a second bundler at the same filename is what wrapped the source in 25 nested
# IIFEs and destroyed it.
# ---------------------------------------------------------------------------
