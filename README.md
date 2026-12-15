# Project 1: Retail & Ecommerce – Multi-Vendor Marketplace Platform
> **Axlero Startup Launch Kit** | MERN Multi-Vendor Infrastructure

[![Backend Verification](https://img.shields.io/badge/Backend%20Verification-48%2F48%20Passing-brightgreen)](#automated-testing)
[![Cart State Engine](https://img.shields.io/badge/Cart%20Invariants-100%25%20Passing-brightgreen)](#cart-state-management--data-integrity)
[![Frontend Build](https://img.shields.io/badge/Frontend-Vite%20%2B%20React%2018-blue)](#frontend-architecture)
[![Performance](https://img.shields.io/badge/Lighthouse-85%2B%20Ready%20(Code--Splitting)-success)](#performance--optimization)
[![API Docs](https://img.shields.io/badge/Swagger-OpenAPI%203.0-orange)](http://localhost:5000/api/docs)
[![Auth](https://img.shields.io/badge/Security-JWT%20%2B%20RBAC-red)](#role-based-access-control-rbac)

---

## 📌 System Context & Problem Statement
The rise of D2C (Direct-to-Consumer) brands requires robust multi-vendor digital infrastructure. Traditional e-commerce templates often fail to provide isolated vendor dashboards, unified cart management across different sellers, and split-payment architecture. 

This platform serves as a launch kit for scalable multi-vendor marketplaces, allowing independent sellers to manage localized catalogs and inventory while offering consumers a unified storefront with zero cross-vendor data contamination.

### End-User Personas
1. **Platform Admin**: Manages vendor approvals, platform commissions, and global categories.
2. **Vendors (Sellers)**: Isolated dashboard to upload products with photos, track localized inventory, and manage order fulfillment.
3. **Customers**: Single unified shopping cart across multiple vendors and seamless checkout with split vendor fulfillment.

---

## 🗓️ Completed Milestones

### Week 1: Backend Foundation & Clean Architecture (Nov 8 – Nov 15)
- [x] **Clean Architecture Scaffold**: Separated business domain rules from Express, Mongoose, and external utilities.
- [x] **Pure Domain Entities**: Created `User` and `Product` entities enforcing business invariants.
- [x] **MongoDB & Mongoose Schemas**: Configured indexed schemas for users and vendor products.
- [x] **JWT Authentication & RBAC Middleware**: Role enforcement distinguishing between **Platform Admin**, **Vendor**, and **Customer**.
- [x] **Interactive Swagger Docs & Postman Collection**: OpenAPI 3.0 at `/api/docs` and exportable Postman suite.

### Week 2: Vendor Dashboard & Product Management (Nov 16 – Nov 22)
- [x] **Multi-Vendor Product CRUD**: Backend routes allowing sellers to create, view, update, and delete only their own listings.
- [x] **Multipart Image Uploads**: `multer` middleware handling JPEG, PNG, and WebP product photos (max 5MB) served via `/uploads`.
- [x] **React 18 + Vite Scaffold**: Ultra-fast build times with Tailwind CSS and Lucide-React icons.
- [x] **Centralized Axios Client**: Automatic JWT Bearer token attachment and automatic 401 session expiration handling.
- [x] **Auth State & Protected Routes**: `AuthContext` with role guards preventing customer access to vendor portals.
- [x] **Vendor Dashboard Shell**: Collapsible sidebar navigation, live inventory metrics, valuation tracker, and low-stock alerts.
- [x] **Product Catalog & Inventory Table**: Searchable, filterable table with stock health indicators and modal-guarded delete.
- [x] **Product Create & Edit Forms**: Dual-mode form with drag-and-drop file upload, live client-side preview, and instant storefront card preview.
- [x] **Route Code-Splitting**: Lazy-loaded routes (`React.lazy()` and `<Suspense>`) targeting Lighthouse 85+ performance scores.

### Week 3: Consumer Storefront & Cart State Management (Nov 23 – Nov 29)
- [x] **Public Product Discovery & Multi-Facet Filtering API**: `GET /api/v1/products` supporting category filters, min/max price bounds, keyword search, vendor filtering, sorting, and pagination with inventory stock invariants.
- [x] **Global Cart State Engine (`CartContext.jsx`)**: Context API + `useReducer` engine with localStorage persistence, automatic rehydration, and inventory limits (`quantity <= product.stock`).
- [x] **Multi-Vendor Bucket Aggregation**: Derived state grouping items by `vendorId` into discrete vendor buckets with per-vendor subtotals and **zero cross-vendor contamination**.
- [x] **Multi-Faceted Filter Sidebar (`FilterSidebar.jsx`)**: Category chips, min/max price inputs and quick presets, stock availability toggle, and mobile responsive sheet.
- [x] **Consumer Storefront Catalog (`Storefront.jsx`)**: Hero announcement, debounced search, sorting dropdown, active filter badges with individual removal, and responsive product grid.
- [x] **Product Detail Modal & Stepper (`ProductDetailModal.jsx`)**: High-res image display, verified vendor trust card, and dynamic stepper with real-time stock limits.
- [x] **Dedicated Multi-Vendor Cart Page (`CartPage.jsx`)**: Line items partitioned by vendor, per-vendor dispatch notes, line item subtotal calculations, and order summary sidebar.
- [x] **Multi-Vendor Split Checkout Workflow (`CheckoutPage.jsx`)**: Shipping address validation, mock payment channels (Card, UPI, COD), automated order reference (`AXL-XXXXXX`), per-vendor tracking codes (`TRK-XXXX`), and cart clearing.
- [x] **Lighthouse 85+ Performance Compliance**: Route-level code-splitting with `React.lazy()` ensuring all new views are isolated to sub-10 kB gzip chunks.

### Week 4: Checkout Orchestration & Final Polish (Nov 30 – Dec 15)
- [x] **Order Domain Entity & State Machine (`Order.js`, `OrderModel.js`)**: Pure domain entity enforcing valid state transitions (`pending` → `authorized` → `processing` → `shipped` → `delivered`) with automatic master order synchronization.
- [x] **Split Settlement & Inventory Decrement (`OrderRepository.js`, `OrderService.js`)**: Server-side price calculation, atomic inventory stock validation/decrements, and isolated `vendorSubOrders` persistence.
- [x] **Mock Payment Gateway (`PaymentService.js`)**: Supports Card (`TXN_CARD_*`), UPI (`TXN_UPI_*`), and COD (`COD_*`), with deterministic card decline simulation (`402`).
- [x] **Vendor Order Fulfillment Portal (`VendorOrders.jsx`)**: RBAC-protected `/dashboard/orders` view showing isolated vendor sub-orders, revenue KPIs, and dispatch/tracking updates.
- [x] **Live Checkout & Order Tracking (`CheckoutPage.jsx`, `OrderTrackingPage.jsx`)**: End-to-end backend checkout integration and `/orders/:orderNumber` live package tracker.
- [x] **UI/UX Polish & Cloud Deployment**: Global `ErrorBoundary`, responsive mobile navigation drawer, Vercel SPA routing (`vercel.json`), and Render + MongoDB Atlas production configuration.

---

## 🏛️ Architecture Overview

### Backend: Clean Architecture
```text
       ┌────────────────────────────────────────────────────────┐
       │             INTERFACES (Controllers, Routes)           │
       │  ┌──────────────────────────────────────────────────┐  │
       │  │        APPLICATION (Services & Use-Cases)        │  │
       │  │  ┌────────────────────────────────────────────┐  │  │
       │  │  │         DOMAIN (Pure Business Entities)    │  │  │
       │  │  └────────────────────────────────────────────┘  │  │
       │  │       INFRASTRUCTURE (Mongoose Models, Repos,    │  │
       │  │                       Multer, Bcrypt, JWT)       │  │
       │  └──────────────────────────────────────────────────┘  │
       └────────────────────────────────────────────────────────┘
```

### Monorepo Structure
```text
Project-1/
├── backend/
│   ├── docs/
│   │   ├── openapi.json                  # OpenAPI 3.0 specification
│   │   └── postman_collection.json       # Complete Postman v2.1 test collection
│   ├── scripts/
│   │   └── verify.js                     # 28-point automated verification runner
│   ├── src/
│   │   ├── application/services/         # UserService, ProductService
│   │   ├── config/                       # Mongoose db.js, Zod env.js
│   │   ├── domain/entities/              # Pure User.js, Product.js
│   │   ├── infrastructure/
│   │   │   ├── models/                   # UserModel, ProductModel
│   │   │   ├── repositories/             # UserRepository, ProductRepository
│   │   │   └── security/                 # PasswordHasher (bcrypt), TokenService (JWT)
│   │   ├── interfaces/
│   │   │   ├── controllers/              # authController, productController
│   │   │   ├── middleware/               # auth, rbac, validate, upload (multer), errorHandler
│   │   │   └── routes/                   # authRoutes, productRoutes, index.js
│   │   ├── app.js                        # Express app, Swagger UI, static uploads
│   │   ├── container.js                  # Dependency injection container
│   │   └── server.js                     # Process entry point
│   ├── uploads/products/                 # Multipart uploaded images
│   ├── .env.example
│   └── package.json
└── frontend/
    ├── scripts/
    │   └── verify-cart.js                # Unit verification for cart invariants & multi-vendor aggregation
    ├── src/
    │   ├── api/                          # Axios client.js, authService, productService
    │   ├── components/                   # Navbar.jsx, FilterSidebar.jsx, ProductDetailModal.jsx, ProtectedRoute.jsx, VendorLayout.jsx
    │   ├── context/                      # AuthContext.jsx, CartContext.jsx
    │   ├── pages/
    │   │   ├── Storefront.jsx            # Public marketplace catalog with search, filters & pagination
    │   │   ├── CartPage.jsx              # Multi-vendor grouped line items with per-vendor subtotals
    │   │   ├── CheckoutPage.jsx          # Shipping details, payment simulation & split order receipt
    │   │   ├── VendorLogin.jsx           # Sign in view with demo fill helper
    │   │   ├── VendorRegister.jsx        # Vendor store onboarding
    │   │   ├── DashboardHome.jsx         # Live metrics, stock counters, recent listings
    │   │   ├── ProductList.jsx           # Inventory table, filters, delete modal
    │   │   └── ProductForm.jsx           # Create/Edit product with live photo preview
    │   ├── App.jsx                       # Code-split lazy routing & providers
    │   ├── main.jsx
    │   └── index.css                     # Tailwind CSS directives
    ├── vite.config.js                    # Vite setup with /api & /uploads proxy
    └── package.json
```

---

## 🔐 Role-Based Access Control (RBAC) Matrix

| Endpoint | Method | Security | Allowed Roles | Description |
| :--- | :---: | :---: | :---: | :--- |
| `/health` | `GET` | Public | None | Server health status |
| `/api/docs` | `GET` | Public | None | Interactive Swagger UI |
| `/api/v1/auth/register` | `POST` | Public | None | Registers `customer` or `vendor` |
| `/api/v1/auth/login` | `POST` | Public | None | Returns signed JWT + user profile |
| `/api/v1/auth/me` | `GET` | Protected | Authenticated | Current authenticated profile |
| `/api/v1/auth/vendor/dashboard` | `GET` | Protected | `vendor`, `admin` | Vendor-scoped dashboard status |
| `/api/v1/auth/admin/dashboard` | `GET` | Protected | `admin` | Platform admin operations |
| `/api/v1/products` | `GET` | Public | None | Public discovery, filtering (category, price, search), pagination |
| `/api/v1/products` | `POST` | Protected | `vendor`, `admin` | Create product with photo (Multipart) |
| `/api/v1/products/vendor` | `GET` | Protected | `vendor`, `admin` | View authenticated vendor's listings |
| `/api/v1/products/:id` | `GET` | Public | None | View product details |
| `/api/v1/products/:id` | `PUT` | Protected | `vendor`, `admin` | Update own product (Isolated) |
| `/api/v1/products/:id` | `DELETE` | Protected | `vendor`, `admin` | Delete own product (Isolated) |
| `/api/v1/orders/checkout` | `POST` | Public | None | Validate stock, process payment, split order by vendor |
| `/api/v1/orders/:orderNumber` | `GET` | Public | None | Track master order & vendor package statuses |
| `/api/v1/orders/vendor` | `GET` | Protected | `vendor`, `admin` | View isolated sub-orders for authenticated vendor |
| `/api/v1/orders/:id/vendor-status` | `PATCH` | Protected | `vendor`, `admin` | Update vendor sub-order status & tracking number |

---

## 🚀 Quickstart & Setup

### Prerequisites
- Node.js (v18+)
- MongoDB (running locally or MongoDB Atlas URI)

### 1. Backend Setup
```powershell
cd backend
npm install
cp .env.example .env
# Edit .env if using a custom MongoDB URI
npm run dev
```
*Backend runs on `http://localhost:5000` with Swagger UI at `http://localhost:5000/api/docs`.*

### 2. Frontend Setup
In a new terminal:
```powershell
cd frontend
npm install
npm run dev
```
*Frontend runs on `http://localhost:3000` with proxy configured to backend.*

### 3. Cloud Production Deployment (Render + Vercel + MongoDB Atlas)
- **Backend**: Deployed on Render (`backend/` root, `npm install` → `npm start`) connected to MongoDB Atlas.
- **Frontend**: Deployed on Vercel (`frontend/` root, `npm run build` → `dist/`) with `vercel.json` SPA rewrites and `VITE_API_URL` pointing to the Render API.

---

## 🧪 Automated Testing & Verification

### 1. Backend Verification Suite (48/48 Passing)
Run the comprehensive unit, RBAC, multi-vendor isolation, public discovery, payment gateway, and order state machine test suite:
```powershell
cd backend
npm test
```

### 2. Frontend Cart & Multi-Vendor Invariant Suite (100% Passing)
Verify global cart state management, stock limits, and multi-vendor bucket isolation:
```powershell
cd frontend
npm test
```

### 3. Frontend Production Build & Code-Splitting
Verify React bundle compilation, tree-shaking, and lazy-loaded route chunking (Lighthouse 85+ score compliant):
```powershell
cd frontend
npm run build
```

---

## 📖 API Documentation & Postman

- **Interactive Swagger UI**: Open `http://localhost:5000/api/docs` when the backend is running.
- **Postman Collection**: Import `backend/docs/postman_collection.json` into Postman to run the pre-configured test suite.
