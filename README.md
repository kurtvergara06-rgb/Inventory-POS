# Precision Commerce — Inventory & POS

Precision Commerce is a modular inventory management and point-of-sale system designed for retail and wholesale businesses. It centralizes stock control, purchasing, sales, account management, and business reporting within a single web application, supporting both single-location and multi-branch operations.

## Core Modules

| Module              | Capabilities                                                                                                                                                      |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Administration      | Account management, registration approval, role permissions, branch and register configuration, and audit logs                                                    |
| Inventory           | Product catalog, barcode management, retail and wholesale pricing, warehouses, stock movements, transfers, physical stock counts, and batch expiration monitoring |
| Purchasing          | Supplier management, purchase requests, purchase orders, approval workflows, and partial delivery receiving                                                       |
| Point of Sale       | Barcode-assisted checkout, retail and wholesale sales, held orders, payment recording, and register shifts                                                        |
| Sales & Returns     | Transaction history, customer management, manager-approved returns, refunds, and shift reconciliation                                                             |
| Reports & Analytics | Sales performance, stock levels, inventory valuation, gross profit, cost of goods sold, and branch-level reporting                                                |
| Settings            | Business configuration, payment availability, appearance, and operational preferences                                                                             |

## User Roles

- **Administrator** — Manages accounts, roles, permissions, branches, registers, and system governance.
- **Manager** — Oversees operations, pricing, purchasing and stock approvals, returns, reconciliation, and business performance.
- **Inventory Officer** — Manages catalog and warehouse operations, stock movements, physical counts, batches, and receiving.
- **Cashier** — Handles checkout, held orders, payment recording, register shifts, and permitted sales and returns.

## System Architecture

Precision Commerce uses a modular monolithic architecture. Laravel handles server-side routing, authentication, authorization, validation, and business logic. Inertia connects the Laravel backend to a React and TypeScript interface, while PostgreSQL provides persistent storage for shared business records.

Operational transactions use a shared inventory ledger, database transactions, request idempotency, and audit records to maintain consistency across inventory, purchasing, and POS workflows.

## Technology Stack

| Layer                   | Technologies                                      |
| ----------------------- | ------------------------------------------------- |
| Backend                 | PHP, Laravel 13, Laravel Fortify                  |
| Frontend                | React 19, TypeScript, Inertia 3                   |
| Database                | PostgreSQL 17                                     |
| UI & Styling            | Tailwind CSS 4, shadcn/ui, Radix UI, Lucide React |
| Data Visualization      | Recharts, TanStack Table                          |
| Motion & Feedback       | Anime.js 4, Sonner                                |
| Build & Routing         | Vite Plus, Laravel Wayfinder                      |
| Quality Assurance       | Pest, Larastan, Laravel Pint                      |
| Development Environment | Laravel Herd, Composer, npm                       |
| Deployment & CI/CD      | Docker, Render, GitHub Actions                    |

## Security & Data Integrity

- Authentication, email verification, and configurable role-based permissions.
- Server-side access enforcement and branch-scoped records.
- Transactional stock updates, purchasing receipts, sales, and refunds.
- Request idempotency, concurrency safeguards, and audited business operations.
- Historical acquisition-cost tracking for inventory valuation and gross profit reporting.
- Cash, Card, GCash, and Maya payment recording; noncash payments are manually verified, without payment-gateway integration.

## User Interface

The application uses the Graphite & Emerald design system, with role-specific dashboards, responsive layouts, light and dark appearance, searchable management tables, accessible controls, and interactive charts. Shared components maintain a consistent experience across operational and administrative workspaces.

## Deployment & Project Status

The application is configured for Docker-based staging on Render, with PostgreSQL and CI through GitHub Actions. Changes to the production-linked branch are automatically deployed after required CI checks pass.

Core business modules have PostgreSQL-backed implementations. Runtime, browser, concurrency, and release verification remain necessary before real store operations. The free staging environment uses temporary database and upload storage and is not intended for production business data.

---

**Precision Commerce** — Integrated inventory, sales, and business operations management.
