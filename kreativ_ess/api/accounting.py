"""Accounting module: Payment Entries and Expense Claims.

Full CRUD for employees with appropriate permissions.
"""

from __future__ import annotations

import frappe
from frappe import _
from frappe.utils import flt

from kreativ_ess.api._base import current_employee


@frappe.whitelist(methods=["GET"])
def payment_list(search: str = None, limit: int = 50) -> list[dict]:
    current_employee(["name"])
    filters = {"docstatus": 1}
    if search:
        filters["party_name"] = ["like", f"%{search}%"]
    rows = frappe.get_all(
        "Payment Entry",
        filters=filters,
        fields=["name", "party_name", "party_type", "posting_date",
                "paid_amount", "payment_type", "status"],
        order_by="posting_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "party": r.party_name or "",
        "party_type": r.party_type or "",
        "date": str(r.posting_date or ""),
        "amount": float(r.paid_amount or 0),
        "type": r.payment_type or "",
        "status": r.status or "",
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def payment_detail(name: str = None) -> dict:
    current_employee(["name"])
    if not name:
        frappe.throw(_("Payment Entry name is required"))
    doc = frappe.get_doc("Payment Entry", name)
    return {
        "name": doc.name,
        "party": doc.party_name,
        "party_type": doc.party_type,
        "date": str(doc.posting_date or ""),
        "amount": doc.paid_amount,
        "type": doc.payment_type,
        "status": doc.status,
        "mode_of_payment": doc.mode_of_payment or "",
        "reference_name": doc.reference_name or "",
        "reference_type": doc.reference_type or "",
        "remarks": doc.remarks or "",
    }


@frappe.whitelist(methods=["POST"])
def payment_create(args: dict = None) -> dict:
    """Create a new Payment Entry (Draft)."""
    current_employee(["name"])
    if not args:
        frappe.throw(_("Payment Entry data is required"))
    
    if not frappe.has_permission("Payment Entry", "create"):
        frappe.throw(_("Not permitted to create Payment Entry"), frappe.PermissionError)
    
    doc = frappe.new_doc("Payment Entry")
    doc.payment_type = args.get("payment_type") or "Receive"
    doc.party_type = args.get("party_type") or "Customer"
    doc.party = args.get("party")
    doc.posting_date = args.get("posting_date") or frappe.utils.today()
    doc.paid_amount = flt(args.get("paid_amount") or 0)
    doc.received_amount = flt(args.get("paid_amount") or 0)
    doc.mode_of_payment = args.get("mode_of_payment") or "Cash"
    doc.reference_no = args.get("reference_no")
    doc.reference_date = args.get("reference_date")
    doc.remarks = args.get("remarks")
    
    if args.get("references"):
        for ref in args["references"]:
            doc.append("references", {
                "reference_doctype": ref.get("reference_doctype"),
                "reference_name": ref.get("reference_name"),
                "allocated_amount": flt(ref.get("allocated_amount") or 0),
            })
    
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "status": "Draft", "message": "Payment Entry created successfully"}


@frappe.whitelist(methods=["PUT"])
def payment_update(name: str = None, args: dict = None) -> dict:
    """Update an existing Payment Entry (Draft only)."""
    current_employee(["name"])
    if not name or not args:
        frappe.throw(_("Payment Entry name and data are required"))
    
    doc = frappe.get_doc("Payment Entry", name)
    if doc.docstatus != 0:
        frappe.throw(_("Only draft payment entries can be edited"))
    
    if not frappe.has_permission("Payment Entry", "write", doc):
        frappe.throw(_("Not permitted to edit this Payment Entry"), frappe.PermissionError)
    
    if "party" in args:
        doc.party = args["party"]
    if "paid_amount" in args:
        doc.paid_amount = flt(args["paid_amount"])
        doc.received_amount = flt(args["paid_amount"])
    if "mode_of_payment" in args:
        doc.mode_of_payment = args["mode_of_payment"]
    if "remarks" in args:
        doc.remarks = args["remarks"]
    
    doc.save(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "message": "Payment Entry updated successfully"}


@frappe.whitelist(methods=["POST"])
def payment_submit(name: str = None) -> dict:
    """Submit a Payment Entry."""
    current_employee(["name"])
    if not name:
        frappe.throw(_("Payment Entry name is required"))
    
    doc = frappe.get_doc("Payment Entry", name)
    if not frappe.has_permission("Payment Entry", "submit", doc):
        frappe.throw(_("Not permitted to submit this Payment Entry"), frappe.PermissionError)
    
    doc.submit()
    frappe.db.commit()
    
    return {"name": doc.name, "status": doc.status, "message": "Payment submitted"}


@frappe.whitelist(methods=["GET"])
def expense_list(search: str = None, limit: int = 50) -> list[dict]:
    emp = current_employee(["name"])
    filters = {"employee": emp["name"]}
    if search:
        filters["expense_type"] = ["like", f"%{search}%"]
    rows = frappe.get_all(
        "Expense Claim",
        filters=filters,
        fields=["name", "expense_type", "posting_date", "total_claimed_amount",
                "total_amount_reimbursed", "status"],
        order_by="posting_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "type": r.expense_type or "",
        "date": str(r.posting_date or ""),
        "claimed": float(r.total_claimed_amount or 0),
        "reimbursed": float(r.total_amount_reimbursed or 0),
        "status": r.status or "",
    } for r in rows]


@frappe.whitelist(methods=["GET"])
def expense_detail(name: str = None) -> dict:
    emp = current_employee(["name"])
    if not name:
        frappe.throw(_("Expense Claim name is required"))
    doc = frappe.get_doc("Expense Claim", name)
    if doc.employee != emp["name"]:
        raise frappe.PermissionError(_("You do not have access to this Expense Claim"))
    items = []
    for item in doc.expenses:
        items.append({
            "expense_type": item.expense_type,
            "description": item.description or "",
            "amount": item.amount,
            "claim_date": str(item.claim_date or ""),
        })
    return {
        "name": doc.name,
        "type": doc.expense_type,
        "date": str(doc.posting_date or ""),
        "claimed": doc.total_claimed_amount,
        "reimbursed": doc.total_amount_reimbursed,
        "status": doc.status,
        "items": items,
        "remarks": doc.remarks or "",
    }


@frappe.whitelist(methods=["POST"])
def expense_create(args: dict = None) -> dict:
    """Create a new Expense Claim (Draft)."""
    emp = current_employee(["name"])
    if not args:
        frappe.throw(_("Expense Claim data is required"))
    
    if not frappe.has_permission("Expense Claim", "create"):
        frappe.throw(_("Not permitted to create Expense Claim"), frappe.PermissionError)
    
    doc = frappe.new_doc("Expense Claim")
    doc.employee = emp["name"]
    doc.expense_type = args.get("expense_type")
    doc.posting_date = args.get("posting_date") or frappe.utils.today()
    doc.remarks = args.get("remarks")
    
    for item in args.get("expenses", []):
        doc.append("expenses", {
            "expense_type": item.get("expense_type"),
            "description": item.get("description"),
            "amount": flt(item.get("amount") or 0),
            "claim_date": item.get("claim_date") or frappe.utils.today(),
        })
    
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "status": "Draft", "message": "Expense Claim created successfully"}


@frappe.whitelist(methods=["PUT"])
def expense_update(name: str = None, args: dict = None) -> dict:
    """Update an existing Expense Claim (Draft only)."""
    emp = current_employee(["name"])
    if not name or not args:
        frappe.throw(_("Expense Claim name and data are required"))
    
    doc = frappe.get_doc("Expense Claim", name)
    if doc.employee != emp["name"]:
        raise frappe.PermissionError(_("You do not have access to this Expense Claim"))
    if doc.docstatus != 0:
        frappe.throw(_("Only draft expense claims can be edited"))
    
    if not frappe.has_permission("Expense Claim", "write", doc):
        frappe.throw(_("Not permitted to edit this Expense Claim"), frappe.PermissionError)
    
    if "expense_type" in args:
        doc.expense_type = args["expense_type"]
    if "posting_date" in args:
        doc.posting_date = args["posting_date"]
    if "remarks" in args:
        doc.remarks = args["remarks"]
    
    if "expenses" in args:
        doc.expenses = []
        for item in args["expenses"]:
            doc.append("expenses", {
                "expense_type": item.get("expense_type"),
                "description": item.get("description"),
                "amount": flt(item.get("amount") or 0),
                "claim_date": item.get("claim_date") or frappe.utils.today(),
            })
    
    doc.save(ignore_permissions=True)
    frappe.db.commit()
    
    return {"name": doc.name, "message": "Expense Claim updated successfully"}


@frappe.whitelist(methods=["POST"])
def expense_submit(name: str = None) -> dict:
    """Submit an Expense Claim."""
    emp = current_employee(["name"])
    if not name:
        frappe.throw(_("Expense Claim name is required"))
    
    doc = frappe.get_doc("Expense Claim", name)
    if doc.employee != emp["name"]:
        raise frappe.PermissionError(_("You do not have access to this Expense Claim"))
    
    if not frappe.has_permission("Expense Claim", "submit", doc):
        frappe.throw(_("Not permitted to submit this Expense Claim"), frappe.PermissionError)
    
    doc.submit()
    frappe.db.commit()
    
    return {"name": doc.name, "status": doc.status, "message": "Expense Claim submitted"}


@frappe.whitelist(methods=["GET"])
def petty_list(limit: int = 50) -> list[dict]:
    """Petty expenses - returns Expense Claims with small amounts as a proxy."""
    emp = current_employee(["name"])
    rows = frappe.get_all(
        "Expense Claim",
        filters={"employee": emp["name"], "total_claimed_amount": ["<=", 1000]},
        fields=["name", "expense_type", "posting_date", "total_claimed_amount", "status"],
        order_by="posting_date desc",
        limit=int(limit),
    )
    return [{
        "name": r.name,
        "type": r.expense_type or "",
        "date": str(r.posting_date or ""),
        "amount": float(r.total_claimed_amount or 0),
        "status": r.status or "",
    } for r in rows]
