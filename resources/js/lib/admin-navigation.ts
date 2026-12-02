export const adminSections = [
    {
        "title": "User Management",
        "href": "/team",
        "tabs": [
            {
                "label": "Users",
                "href": "/team"
            },
            {
                "label": "Pending Requests",
                "href": "/team/pending"
            },
            {
                "label": "Roles & Permissions",
                "href": "/team/roles"
            }
        ]
    },
    {
        "title": "Branches",
        "href": "/branches",
        "tabs": [
            {
                "label": "Branches",
                "href": "/branches"
            },
            {
                "label": "POS Registers",
                "href": "/branches/registers"
            },
            {
                "label": "Register Sessions",
                "href": "/branches/sessions"
            }
        ]
    },
    {
        "title": "Reports",
        "href": "/sales-reports",
        "tabs": [
            {
                "label": "Sales",
                "href": "/sales-reports"
            },
            {
                "label": "Inventory",
                "href": "/inventory-reports"
            },
            {
                "label": "Profit",
                "href": "/profit-reports"
            }
        ]
    },
    {
        "title": "Audit Logs",
        "href": "/audit-logs",
        "tabs": [
            {
                "label": "All Activity",
                "href": "/audit-logs"
            },
            {
                "label": "Account Activity",
                "href": "/audit-logs/accounts"
            },
            {
                "label": "Record Changes",
                "href": "/audit-logs/records"
            }
        ]
    },
    {
        "title": "Business Settings",
        "href": "/business-settings",
        "tabs": [
            {
                "label": "General",
                "href": "/business-settings"
            },
            {
                "label": "Business",
                "href": "/business-settings/business"
            },
            {
                "label": "Tax",
                "href": "/business-settings/tax"
            },
            {
                "label": "Payments",
                "href": "/business-settings/payments"
            },
            {
                "label": "Receipt",
                "href": "/business-settings/receipt"
            },
            {
                "label": "POS Configuration",
                "href": "/business-settings/pos"
            },
            {
                "label": "Inventory Configuration",
                "href": "/business-settings/inventory"
            },
            {
                "label": "Notifications",
                "href": "/business-settings/notifications"
            },
            {
                "label": "System & Backup",
                "href": "/business-settings/system"
            }
        ]
    }
];
export const operationGroups = [
    {
        "title": "Point of Sale",
        "description": "Cashier terminal and checkout",
        "links": [
            {
                "label": "Open terminal",
                "href": "/pos"
            }
        ]
    },
    {
        "title": "Sales",
        "description": "Transactions, returns and customers",
        "links": [
            {
                "label": "Transactions",
                "href": "/sales"
            },
            {
                "label": "Returns & Refunds",
                "href": "/returns"
            },
            {
                "label": "Customers",
                "href": "/customers"
            }
        ]
    },
    {
        "title": "Inventory",
        "description": "Products, stock and warehouses",
        "links": [
            {
                "label": "Products",
                "href": "/products"
            },
            {
                "label": "Stock Management",
                "href": "/inventory"
            },
            {
                "label": "Stock Movements",
                "href": "/stock-movements"
            },
            {
                "label": "Warehouses",
                "href": "/warehouses"
            }
        ]
    },
    {
        "title": "Purchasing",
        "description": "Orders, receiving and suppliers",
        "links": [
            {
                "label": "Purchase Orders",
                "href": "/purchase-orders"
            },
            {
                "label": "Receiving",
                "href": "/receiving"
            },
            {
                "label": "Suppliers",
                "href": "/suppliers"
            }
        ]
    }
];
export function adminSection(path:string) { return adminSections.find(section=>section.tabs.some(tab=>tab.href===path)); }
export function isOperation(path:string) { return path==='/business-operations'||path==='/approvals'||operationGroups.some(group=>group.links.some(link=>link.href===path)); }
