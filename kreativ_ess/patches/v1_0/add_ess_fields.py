"""Custom fields required by Kreativ ESS.

Idempotent — safe to run on every migrate.

Employee.ess_checkin_enabled
    The opt-in gate for app check-in. Default 0: floor staff stay on the
    ZKTeco terminal, and only employees HR explicitly ticks can punch from a
    phone. Hours drive pay here, so a button anyone can press from anywhere is
    not an acceptable substitute for a biometric terminal.

Branch.latitude / longitude / radius
    The geofence, enforced server-side in kreativ_ess.api.attendance. These are
    the same fieldnames employee_self_service creates, so if that app is
    installed these are no-ops and the two share one configuration. If radius
    is blank the fence is off for that branch — a half-configured site should
    fail open rather than lock everyone out on deploy morning.
"""

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields

FIELDS = {
    "Employee": [
        {
            "fieldname": "ess_section",
            "label": "Employee Self Service",
            "fieldtype": "Section Break",
            "insert_after": "attendance_device_id",
            "collapsible": 1,
        },
        {
            "fieldname": "ess_checkin_enabled",
            "label": "Allow check-in from the ESS app",
            "fieldtype": "Check",
            "default": "0",
            "insert_after": "ess_section",
            "description": (
                "Off by default. Leave off for anyone who uses a biometric "
                "terminal — two sources of punches for one person creates "
                "duplicate IN/OUT pairs that block the monthly payroll close. "
                "Tick only for field staff with no terminal access."
            ),
        },
    ],
    "Branch": [
        {
            "fieldname": "ess_geofence_section",
            "label": "Check-in Geofence",
            "fieldtype": "Section Break",
            "insert_after": "branch",
            "collapsible": 1,
        },
        {
            "fieldname": "latitude",
            "label": "Latitude",
            "fieldtype": "Float",
            "precision": "6",
            "insert_after": "ess_geofence_section",
        },
        {
            "fieldname": "longitude",
            "label": "Longitude",
            "fieldtype": "Float",
            "precision": "6",
            "insert_after": "latitude",
        },
        {
            "fieldname": "radius",
            "label": "Allowed Radius (m)",
            "fieldtype": "Int",
            "default": "200",
            "insert_after": "longitude",
            "description": (
                "App check-ins further than this from the coordinates above "
                "are refused. Leave latitude or longitude blank to disable "
                "the fence for this branch."
            ),
        },
    ],
}


def execute():
    create_custom_fields(FIELDS, ignore_validate=True, update=False)
    frappe.db.commit()
