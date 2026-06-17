# AETHER - E-Commerce Web Application (Task 3)

A premium, modern, and highly interactive online store built using Node.js, Express, and MongoDB (Mongoose), featuring a graceful fallback database mechanism.

## Features

- **Product Catalog**: Beautiful card-based layouts, instant Search, and category filter switching.
- **Detailed Modals**: Dynamically loaded modal cards displaying tech specs and options.
- **Interactive Cart Drawer**: Slide-out drawer with direct local state management and localStorage persistence.
- **Stock Management**: Double-checks stock levels on checkout and reduces available product stock upon purchase.
- **User Authentication**: Secure passwords powered by `bcryptjs` and active sessions managed via `express-session`.
- **Role-Based Access Control (Admin/User)**:
  - **Standard Users**: Browse catalog, manage carts, checkout, and view orders history.
  - **Administrators**: Get a purple nav button to enter the **Admin Management Portal**.
- **Admin Portal features**:
  - **Live analytics widgets**: Income tracker, order counter, catalog count, and registered users.
  - **Product management**: Create, edit, and delete products from a central catalog list.
  - **Order shipments control**: Monitor customer purchases and change delivery states (Pending, Shipped, Delivered, Cancelled).
- **Graceful DB Fallback**: If MongoDB connection is unavailable, it immediately spins up a local JSON file database (`db-fallback.json`) for zero-configuration testing.

## Getting Started

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment (Optional)**:
   A default `.env` file is prepared. Modify the `MONGO_URI` or `PORT` values as needed.

3. **Start the server**:
   ```bash
   npm start
   ```

4. **Navigate to the store**:
   Open [http://localhost:3003](http://localhost:3003) in your browser.

## Sample Accounts

- **Administrator**:
  - **Username**: `admin`
  - **Password**: `admin123`
- **Standard User**:
  - **Username**: `user`
  - **Password**: `user123`
