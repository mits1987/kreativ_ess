"""Install / migrate hook: ensure the custom fields ESS relies on exist."""

import frappe

from kreativ_ess.patches.v1_0.add_ess_fields import execute as _add_fields


def after_install():
    _add_fields()
