"""ESS Page Permission DocType controller.

Admin creates one record per user, toggling which ESS pages they can see.
The API reads this to return the allowed_pages list on login.
"""

import frappe
from frappe.model.document import Document


class ESSPagePermission(Document):
    def validate(self):
        if not self.enabled:
            return
        # Ensure at least one page is enabled
        pages = self.get_allowed_pages()
        if not pages:
            frappe.throw("Enable at least one page for this user.")

    def get_allowed_pages(self) -> list[str]:
        """Return list of page names this user can access."""
        if not self.enabled:
            return ["dashboard"]  # fallback: at least dashboard
        allowed = []
        for field in self.meta.get_table_fields():
            if field.fieldname.startswith("page_"):
                page_name = field.fieldname.replace("page_", "")
                if self.get(field.fieldname):
                    allowed.append(page_name)
        return allowed or ["dashboard"]


def get_user_allowed_pages(user: str) -> list[str]:
    """Get allowed pages for a user. Returns minimal access if no permission record exists."""
    # Administrator and System Manager see everything
    if user == "Administrator" or "System Manager" in frappe.get_roles(user):
        return _all_pages()

    # Check if there's a permission record
    perm = frappe.db.get_value(
        "ESS Page Permission",
        {"user": user, "enabled": 1},
        "*",
        as_dict=True,
    )
    if not perm:
        # No record = minimal access (dashboard + attendance only)
        return ["dashboard", "attendance"]

    allowed = []
    meta = frappe.get_meta("ESS Page Permission")
    for field in meta.get_table_fields():
        if field.fieldname.startswith("page_") and perm.get(field.fieldname):
            allowed.append(field.fieldname.replace("page_", ""))

    return allowed or ["dashboard", "attendance"]


def _all_pages() -> list[str]:
    """All available ESS pages."""
    return [
        "dashboard", "attendance", "leave", "salary", "holidays",
        "directory", "quotations", "orders", "payments", "expenses",
        "tasks", "issues", "todos", "profile", "approvals",
    ]
