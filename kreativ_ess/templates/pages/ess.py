"""Kreativ ESS — PWA page controller."""
import frappe

no_cache = True

def get_context(context):
    context.title = "Kreativ ESS"
    context.no_breadcrumbs = True
    context.no_header = True
    context.no_footer = True
    context.full_width = True
