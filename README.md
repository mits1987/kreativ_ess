# Kreativ ESS (Employee Self Service)

Employee Self Service portal for Kreativ Gravures.

## Overview

Employee Self Service (ESS) portal allowing employees to:
- View payslips
- Apply for leave
- View attendance
- Update personal information
- Submit expense claims
- Access company documents

## Installation

```bash
cd /home/mitesh/frappe-bench-v16
bench get-app kreativ_ess
bench --site <site> install-app kreativ_ess
```

## Configuration

1. Enable in Portal Settings
2. Configure Employee Self Service Settings
3. Set up Employee Portal homepage
4. Configure permissions for Employee role

## Features

- **Dashboard**: Personal info, leave balance, attendance summary
- **Leave Management**: Apply, cancel, view leave history
- **Attendance**: View attendance records, check-in/out
- **Payroll**: View/download payslips, tax declarations
- **Profile**: Update personal info, bank details, emergency contacts
- **Expenses**: Submit, track expense claims

## Dependencies

- `erpnext` (required)
- `hrms` (for payroll/leave integration)

## Portal Setup

1. Enable "Employee Self Service" in Portal Settings
2. Set "Employee Self Service" as default portal for Employee role
3. Configure `portal_desk_redirect` in site_config.json:
   ```json
   "portal_desk_redirect": 1
   ```

## Integration

- Integrates with ERPNext HRMS modules
- Uses OpenWA for WhatsApp notifications (via kreativ_notification)
- Attendance sync via kreativ_attendance (ZKTeco devices)

## Development

```bash
bench get-app kreativ_ess
bench --site <site> install-app kreativ_ess
bench --site <site> migrate
bench --site <site> clear-cache
bench restart
```

## Files

- `kreativ_ess/` - Main app
- `kreativ_ess/public/` - Public assets
- `kreativ_ess/www/` - Web pages
- `kreativ_ess/hooks.py` - App hooks

## Links

- Main repo: https://github.com/kreativgravures/kreativ_ess
- Issues: GitHub Issues

---

*Last updated: 2026-12-16*