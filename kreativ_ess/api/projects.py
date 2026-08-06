"""Projects module: Tasks, Issues, ToDos, Visits.

Full CRUD for employees with appropriate permissions.
"""

from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import flt

from kreativ_ess.api._base import current_employee


@frappe.whitelist(methods=["GET"])
def task_list(search: str = None, limit: int = 50) -> list[dict]:
    emp = current_employee(["name"])
    user = frappe.session.user
    
    # Tasks assigned to current user - use _assign JSON field
    filters = {"_assign": ["like", f"%{user}%"]}
    if search:
        filters["subject"] = ["like", f"%{search}%"]
    
    rows = frappe.get_all(
        "Task",
        filters=filters,
        fields=["name", "subject", "status", "priority", "exp_end_date", "project"],
        order_by="exp_end_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "subject": r.subject or "",
        "status": r.status or "",
        "priority": r.priority or "",
        "due": str(r.exp_end_date or ""),
        "project": r.project or "",
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def task_detail(name: str = None) -> dict:
    current_employee(["name"])
    if not name:
        frappe.throw(_("Task name is required"))
    doc = frappe.get_doc("Task", name)
    return {
        "name": doc.name,
        "subject": doc.subject,
        "status": doc.status,
        "priority": doc.priority,
        "project": doc.project or "",
        "description": frappe.utils.strip_html(doc.description or ""),
        "exp_end_date": str(doc.exp_end_date or ""),
        "assigned_to": doc.assigned_to or "",
    }


@frappe.whitelist(methods=["POST"])
def task_create(args: dict = None) -> dict:
    """Create a new Task."""
    current_employee(["name"])
    if not args:
        frappe.throw(_("Task data is required"))
    
    if not frappe.has_permission("Task", "create"):
        frappe.throw(_("Not permitted to create Task"), frappe.PermissionError)
    
    doc = frappe.new_doc("Task")
    doc.subject = args.get("subject")
    doc.description = args.get("description")
    doc.status = args.get("status") or "Open"
    doc.priority = args.get("priority") or "Medium"
    doc.project = args.get("project")
    doc.exp_end_date = args.get("exp_end_date")
    doc.assigned_to = args.get("assigned_to")
    
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "status": "Open", "message": "Task created successfully"}


@frappe.whitelist(methods=["PUT"])
def task_update(name: str = None, args: dict = None) -> dict:
    """Update an existing Task."""
    current_employee(["name"])
    if not name or not args:
        frappe.throw(_("Task name and data are required"))
    
    doc = frappe.get_doc("Task", name)
    
    if not frappe.has_permission("Task", "write", doc):
        frappe.throw(_("Not permitted to edit this Task"), frappe.PermissionError)
    
    if "subject" in args:
        doc.subject = args["subject"]
    if "description" in args:
        doc.description = args["description"]
    if "status" in args:
        doc.status = args["status"]
    if "priority" in args:
        doc.priority = args["priority"]
    if "project" in args:
        doc.project = args["project"]
    if "exp_end_date" in args:
        doc.exp_end_date = args["exp_end_date"]
    if "assigned_to" in args:
        doc.assigned_to = args["assigned_to"]
    
    doc.save(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "message": "Task updated successfully"}


@frappe.whitelist(methods=["GET"])
def issue_list(search: str = None, limit: int = 50) -> list[dict]:
    emp = current_employee(["name"])
    filters = {"raised_by": emp["name"]}
    if search:
        filters["subject"] = ["like", f"%{search}%"]
    rows = frappe.get_all(
        "Issue",
        filters=filters,
        fields=["name", "subject", "status", "priority", "opening_date",
                "project"],
        order_by="opening_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "subject": r.subject or "",
        "status": r.status or "",
        "priority": r.priority or "",
        "date": str(r.opening_date or ""),
        "project": r.project or "",
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def issue_detail(name: str = None) -> dict:
    current_employee(["name"])
    if not name:
        frappe.throw(_("Issue name is required"))
    doc = frappe.get_doc("Issue", name)
    return {
        "name": doc.name,
        "subject": doc.subject,
        "status": doc.status,
        "priority": doc.priority,
        "project": doc.project or "",
        "description": frappe.utils.strip_html(doc.description or ""),
        "opening_date": str(doc.opening_date or ""),
        "raised_by": doc.raised_by or "",
    }


@frappe.whitelist(methods=["POST"])
def issue_create(args: dict = None) -> dict:
    """Create a new Issue."""
    emp = current_employee(["name"])
    if not args:
        frappe.throw(_("Issue data is required"))
    
    if not frappe.has_permission("Issue", "create"):
        frappe.throw(_("Not permitted to create Issue"), frappe.PermissionError)
    
    doc = frappe.new_doc("Issue")
    doc.subject = args.get("subject")
    doc.description = args.get("description")
    doc.status = "Open"
    doc.priority = args.get("priority") or "Medium"
    doc.project = args.get("project")
    doc.raised_by = emp["name"]
    
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "status": "Open", "message": "Issue created successfully"}


@frappe.whitelist(methods=["PUT"])
def issue_update(name: str = None, args: dict = None) -> dict:
    """Update an existing Issue."""
    current_employee(["name"])
    if not name or not args:
        frappe.throw(_("Issue name and data are required"))
    
    doc = frappe.get_doc("Issue", name)
    
    if not frappe.has_permission("Issue", "write", doc):
        frappe.throw(_("Not permitted to edit this Issue"), frappe.PermissionError)
    
    if "subject" in args:
        doc.subject = args["subject"]
    if "description" in args:
        doc.description = args["description"]
    if "status" in args:
        doc.status = args["status"]
    if "priority" in args:
        doc.priority = args["priority"]
    if "project" in args:
        doc.project = args["project"]
    
    doc.save(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "message": "Issue updated successfully"}


@frappe.whitelist(methods=["GET"])
def todo_list(search: str = None, limit: int = 50) -> list[dict]:
    emp = current_employee(["name"])
    filters = {"assigned_by": emp["name"]}
    if search:
        filters["description"] = ["like", f"%{search}%"]
    rows = frappe.get_all(
        "ToDo",
        filters=filters,
        fields=["name", "description", "status", "priority", "date",
                "assigned_to"],
        order_by="date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "description": frappe.utils.strip_html(r.description or "")[:100],
        "status": r.status or "",
        "priority": r.priority or "",
        "date": str(r.date or ""),
        "assigned_to": r.assigned_to or "",
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def todo_detail(name: str = None) -> dict:
    current_employee(["name"])
    if not name:
        frappe.throw(_("ToDo name is required"))
    doc = frappe.get_doc("ToDo", name)
    return {
        "name": doc.name,
        "description": doc.description,
        "status": doc.status,
        "priority": doc.priority,
        "date": str(doc.date or ""),
        "assigned_to": doc.assigned_to or "",
        "assigned_by": doc.assigned_by or "",
    }


@frappe.whitelist(methods=["POST"])
def todo_create(args: dict = None) -> dict:
    """Create a new ToDo."""
    emp = current_employee(["name"])
    if not args:
        frappe.throw(_("ToDo data is required"))
    
    if not frappe.has_permission("ToDo", "create"):
        frappe.throw(_("Not permitted to create ToDo"), frappe.PermissionError)
    
    doc = frappe.new_doc("ToDo")
    doc.description = args.get("description")
    doc.status = args.get("status") or "Open"
    doc.priority = args.get("priority") or "Medium"
    doc.date = args.get("date") or frappe.utils.today()
    doc.assigned_to = args.get("assigned_to")
    doc.assigned_by = emp["name"]
    
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "status": "Open", "message": "ToDo created successfully"}


@frappe.whitelist(methods=["PUT"])
def todo_update(name: str = None, args: dict = None) -> dict:
    """Update an existing ToDo."""
    current_employee(["name"])
    if not name or not args:
        frappe.throw(_("ToDo name and data are required"))
    
    doc = frappe.get_doc("ToDo", name)
    
    if not frappe.has_permission("ToDo", "write", doc):
        frappe.throw(_("Not permitted to edit this ToDo"), frappe.PermissionError)
    
    if "description" in args:
        doc.description = args["description"]
    if "status" in args:
        doc.status = args["status"]
    if "priority" in args:
        doc.priority = args["priority"]
    if "date" in args:
        doc.date = args["date"]
    if "assigned_to" in args:
        doc.assigned_to = args["assigned_to"]
    
    doc.save(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "message": "ToDo updated successfully"}


@frappe.whitelist(methods=["GET"])
def visit_list(limit: int = 50) -> list[dict]:
    """Visits — proxy using ToDo with 'Visit' in description."""
    emp = current_employee(["name"])
    rows = frappe.get_all(
        "ToDo",
        filters={"assigned_to": emp["name"], "reference_type": "Visit"},
        fields=["name", "description", "status", "date"],
        order_by="date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "description": frappe.utils.strip_html(r.description or "")[:100],
        "status": r.status or "",
        "date": str(r.date or ""),
    } for r in rows]
