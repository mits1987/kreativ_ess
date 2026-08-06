import frappe

# Create the DocType using Frappe's API
if not frappe.db.exists('DocType', 'ESS Page Permission'):
    doc = frappe.get_doc({
        'doctype': 'DocType',
        'name': 'ESS Page Permission',
        'module': 'ess_page_permission',
        'naming_rule': 'By fieldname',
        'autoname': 'field:user',
        'engine': 'InnoDB',
        'is_submittable': 0,
        'istable': 0,
        'is_tree': 0,
        'editable_grid': 1,
        'track_changes': 0,
        'allow_rename': 0,
        'fields': [
            {'fieldname': 'user', 'fieldtype': 'Link', 'label': 'User', 'options': 'User', 'reqd': 1, 'unique': 1, 'in_list_view': 1, 'in_standard_filter': 1},
            {'fieldname': 'employee', 'fieldtype': 'Link', 'label': 'Employee', 'options': 'Employee', 'read_only': 1, 'in_list_view': 1},
            {'fieldname': 'column_break_1', 'fieldtype': 'Column Break'},
            {'fieldname': 'enabled', 'fieldtype': 'Check', 'label': 'Enabled', 'default': '1', 'in_list_view': 1},
            {'fieldname': 'section_break_pages', 'fieldtype': 'Section Break', 'label': 'Allowed Pages'},
            {'fieldname': 'page_dashboard', 'fieldtype': 'Check', 'label': 'Dashboard (Home)', 'default': '1'},
            {'fieldname': 'page_attendance', 'fieldtype': 'Check', 'label': 'Attendance', 'default': '1'},
            {'fieldname': 'page_leave', 'fieldtype': 'Check', 'label': 'Leave'},
            {'fieldname': 'page_salary', 'fieldtype': 'Check', 'label': 'Salary Slips'},
            {'fieldname': 'page_holidays', 'fieldtype': 'Check', 'label': 'Holidays'},
            {'fieldname': 'page_directory', 'fieldtype': 'Check', 'label': 'Directory'},
            {'fieldname': 'col_break_sales', 'fieldtype': 'Column Break'},
            {'fieldname': 'page_quotations', 'fieldtype': 'Check', 'label': 'Quotations'},
            {'fieldname': 'page_orders', 'fieldtype': 'Check', 'label': 'Sales Orders'},
            {'fieldname': 'page_payments', 'fieldtype': 'Check', 'label': 'Payment Entries'},
            {'fieldname': 'page_expenses', 'fieldtype': 'Check', 'label': 'Expense Claims'},
            {'fieldname': 'page_tasks', 'fieldtype': 'Check', 'label': 'Tasks'},
            {'fieldname': 'page_issues', 'fieldtype': 'Check', 'label': 'Issues'},
            {'fieldname': 'page_todos', 'fieldtype': 'Check', 'label': 'To-Dos'},
            {'fieldname': 'page_profile', 'fieldtype': 'Check', 'label': 'Profile'},
        ],
        'permissions': [
            {'role': 'System Manager', 'read': 1, 'write': 1, 'create': 1, 'delete': 1},
            {'role': 'HR Manager', 'read': 1, 'write': 1, 'create': 1},
        ],
    })
    doc.insert(ignore_permissions=True)
    frappe.db.commit()
    print('DocType created successfully')
else:
    print('DocType already exists')