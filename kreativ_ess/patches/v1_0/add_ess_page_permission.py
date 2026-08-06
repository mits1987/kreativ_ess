"""Patch to create ESS Page Permission DocType for per-user page access control."""

import frappe
from frappe.custom.doctype.custom_field.custom_field import create_custom_fields


def execute():
    """Create ESS Page Permission DocType."""
    
    # The DocType is now defined in the app's doctype directory and will be synced via migrate
    # This patch just ensures the module is properly registered
    
    # Ensure the module is registered
    if not frappe.db.exists("Module Def", "Kreativ ESS"):
        frappe.get_doc({
            "doctype": "Module Def",
            "module_name": "Kreativ ESS",
            "app_name": "kreativ_ess",
            "label": "Kreativ ESS",
            "category": "Kreativ ESS",
            "icon": "octicon octicon-people",
            "type": "module",
        }).insert(ignore_permissions=True)
    
    # The ESS Page Permission DocType will be synced automatically via migrate
    # since it's defined in kreativ_ess/kreativ_ess/doctype/ess_page_permission/
    
    frappe.db.commit()
    print("ESS Page Permission patch applied")