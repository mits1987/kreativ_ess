"""Sales module: Quotations and Sales Orders.

Full CRUD for employees with Sales permissions.
"""

from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import flt

from kreativ_ess.api._base import current_employee


@frappe.whitelist(methods=["GET"])
def quotation_list(search: str = None, limit: int = 50) -> list[dict]:
    current_employee(["name"])
    filters = {"docstatus": 1}
    if search:
        filters["party_name"] = ["like", f"%{search}%"]
    rows = frappe.get_all(
        "Quotation",
        filters=filters,
        fields=["name", "party_name", "transaction_date", "grand_total", "status"],
        order_by="transaction_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "party": r.party_name or "",
        "date": str(r.transaction_date or ""),
        "amount": float(r.grand_total or 0),
        "status": r.status or "",
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def quotation_detail(name: str = None) -> dict:
    current_employee(["name"])
    if not name:
        frappe.throw(_("Quotation name is required"))
    doc = frappe.get_doc("Quotation", name)
    items = []
    for item in doc.items:
        items.append({
            "item_code": item.item_code,
            "item_name": item.item_name,
            "qty": item.qty,
            "rate": item.rate,
            "amount": item.amount,
            "uom": item.uom,
        })
    return {
        "name": doc.name,
        "party": doc.party_name,
        "date": str(doc.transaction_date or ""),
        "grand_total": doc.grand_total,
        "status": doc.status,
        "items": items,
        "terms": frappe.utils.strip_html(doc.terms or "") if doc.terms else "",
    }


@frappe.whitelist(methods=["POST"])
def quotation_create(args: dict = None) -> dict:
    """Create a new Quotation (Draft). Requires Sales User role."""
    current_employee(["name"])
    if not args:
        frappe.throw(_("Quotation data is required"))
    
    # Check permission
    if not frappe.has_permission("Quotation", "create"):
        frappe.throw(_("Not permitted to create Quotation"), frappe.PermissionError)
    
    doc = frappe.new_doc("Quotation")
    doc.party_name = args.get("party_name")
    doc.transaction_date = args.get("transaction_date") or frappe.utils.today()
    doc.valid_till = args.get("valid_till")
    
    for item in args.get("items", []):
        doc.append("items", {
            "item_code": item.get("item_code"),
            "item_name": item.get("item_name"),
            "qty": flt(item.get("qty") or 1),
            "rate": flt(item.get("rate") or 0),
            "uom": item.get("uom") or "Nos",
        })
    
    if args.get("terms"):
        doc.terms = args.get("terms")
    
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "status": "Draft", "message": "Quotation created successfully"}


@frappe.whitelist(methods=["PUT"])
def quotation_update(name: str = None, args: dict = None) -> dict:
    """Update an existing Quotation (Draft only)."""
    current_employee(["name"])
    if not name or not args:
        frappe.throw(_("Quotation name and data are required"))
    
    doc = frappe.get_doc("Quotation", name)
    if doc.docstatus != 0:
        frappe.throw(_("Only draft quotations can be edited"))
    
    if not frappe.has_permission("Quotation", "write", doc):
        frappe.throw(_("Not permitted to edit this Quotation"), frappe.PermissionError)
    
    if "party_name" in args:
        doc.party_name = args["party_name"]
    if "transaction_date" in args:
        doc.transaction_date = args["transaction_date"]
    if "valid_till" in args:
        doc.valid_till = args["valid_till"]
    if "terms" in args:
        doc.terms = args["terms"]
    
    if "items" in args:
        doc.items = []
        for item in args["items"]:
            doc.append("items", {
                "item_code": item.get("item_code"),
                "item_name": item.get("item_name"),
                "qty": flt(item.get("qty") or 1),
                "rate": flt(item.get("rate") or 0),
                "uom": item.get("uom") or "Nos",
            })
    
    doc.save(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "message": "Quotation updated successfully"}


@frappe.whitelist(methods=["POST"])
def quotation_submit(name: str = None) -> dict:
    """Submit a Quotation."""
    current_employee(["name"])
    if not name:
        frappe.throw(_("Quotation name is required"))
    
    doc = frappe.get_doc("Quotation", name)
    if not frappe.has_permission("Quotation", "submit", doc):
        frappe.throw(_("Not permitted to submit this Quotation"), frappe.PermissionError)
    
    doc.submit()
    frappe.db.commit()
    
    return {"name": doc.name, "status": doc.status, "message": "Quotation submitted"}


@frappe.whitelist(methods=["GET"])
def order_list(search: str = None, limit: int = 50) -> list[dict]:
    current_employee(["name"])
    filters = {"docstatus": 1}
    if search:
        filters["customer"] = ["like", f"%{search}%"]
    rows = frappe.get_all(
        "Sales Order",
        filters=filters,
        fields=["name", "customer", "transaction_date", "grand_total", "status",
                "delivery_date"],
        order_by="transaction_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "customer": r.customer or "",
        "date": str(r.transaction_date or ""),
        "delivery": str(r.delivery_date or ""),
        "amount": float(r.grand_total or 0),
        "status": r.status or "",
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def order_detail(name: str = None) -> dict:
    current_employee(["name"])
    if not name:
        frappe.throw(_("Sales Order name is required"))
    doc = frappe.get_doc("Sales Order", name)
    items = []
    for item in doc.items:
        items.append({
            "item_code": item.item_code,
            "item_name": item.item_name,
            "qty": item.qty,
            "rate": item.rate,
            "amount": item.amount,
            "uom": item.uom,
            "delivery_date": str(item.delivery_date or ""),
        })
    return {
        "name": doc.name,
        "customer": doc.customer,
        "date": str(doc.transaction_date or ""),
        "delivery_date": str(doc.delivery_date or ""),
        "grand_total": doc.grand_total,
        "status": doc.status,
        "items": items,
    }


@frappe.whitelist(methods=["POST"])
def order_create(args: dict = None) -> dict:
    """Create a new Sales Order (Draft)."""
    current_employee(["name"])
    if not args:
        frappe.throw(_("Sales Order data is required"))
    
    if not frappe.has_permission("Sales Order", "create"):
        frappe.throw(_("Not permitted to create Sales Order"), frappe.PermissionError)
    
    doc = frappe.new_doc("Sales Order")
    doc.customer = args.get("customer")
    doc.transaction_date = args.get("transaction_date") or frappe.utils.today()
    doc.delivery_date = args.get("delivery_date")
    
    for item in args.get("items", []):
        doc.append("items", {
            "item_code": item.get("item_code"),
            "item_name": item.get("item_name"),
            "qty": flt(item.get("qty") or 1),
            "rate": flt(item.get("rate") or 0),
            "uom": item.get("uom") or "Nos",
            "delivery_date": item.get("delivery_date"),
        })
    
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "status": "Draft", "message": "Sales Order created successfully"}


@frappe.whitelist(methods=["PUT"])
def order_update(name: str = None, args: dict = None) -> dict:
    """Update an existing Sales Order (Draft only)."""
    current_employee(["name"])
    if not name or not args:
        frappe.throw(_("Sales Order name and data are required"))
    
    doc = frappe.get_doc("Sales Order", name)
    if doc.docstatus != 0:
        frappe.throw(_("Only draft orders can be edited"))
    
    if not frappe.has_permission("Sales Order", "write", doc):
        frappe.throw(_("Not permitted to edit this Order"), frappe.PermissionError)
    
    if "customer" in args:
        doc.customer = args["customer"]
    if "transaction_date" in args:
        doc.transaction_date = args["transaction_date"]
    if "delivery_date" in args:
        doc.delivery_date = args["delivery_date"]
    
    if "items" in args:
        doc.items = []
        for item in args["items"]:
            doc.append("items", {
                "item_code": item.get("item_code"),
                "item_name": item.get("item_name"),
                "qty": flt(item.get("qty") or 1),
                "rate": flt(item.get("rate") or 0),
                "uom": item.get("uom") or "Nos",
                "delivery_date": item.get("delivery_date"),
            })
    
    doc.save(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "message": "Sales Order updated successfully"}


@frappe.whitelist(methods=["POST"])
def order_submit(name: str = None) -> dict:
    """Submit a Sales Order."""
    current_employee(["name"])
    if not name:
        frappe.throw(_("Sales Order name is required"))
    
    doc = frappe.get_doc("Sales Order", name)
    if not frappe.has_permission("Sales Order", "submit", doc):
        frappe.throw(_("Not permitted to submit this Order"), frappe.PermissionError)
    
    doc.submit()
    frappe.db.commit()
    
    return {"name": doc.name, "status": doc.status, "message": "Order submitted"}
