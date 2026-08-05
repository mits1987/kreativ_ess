app_name = "kreativ_ess"
app_title = "Kreativ ESS"
app_publisher = "Kreativ Gravures"
app_description = "Employee Self Service for Kreativ Gravures"
app_version = "0.0.1"

# Website route rules
website_route_rules = [
    {
        "from_route": "/ess/<path:app_path>",
        "to_route": "ess",
    },
    {
        "from_route": "/ess",
        "to_route": "ess",
    },
]

# Includes
app_include_css = "/assets/kreativ_ess/css/kreativ_ess.bundle.css"
app_include_js = "/assets/kreativ_ess/js/kreativ_ess.bundle.js"

# No git hooks needed for now
