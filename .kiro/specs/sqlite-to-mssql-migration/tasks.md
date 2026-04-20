# Implementation Plan: SQLite to MSSQL Migration

## Overview

Migrate the corporate canteen application from `better-sqlite3` (SQLite) to the `mssql` npm package targeting SQL Server 2012. The migration covers: installing and configuring the MSSQL driver, writing the SQL Server schema DDL, rewriting `src/db.ts` with an async connection pool and transaction helper, converting all synchronous route handlers in `server.ts` to async MSSQL calls, updating all utility scripts, and providing a one-shot data migration script. The implementation language is TypeScript throughout, matching the existing codebase.

## Tasks

- [x] 1. Install MSSQL driver and update environment configuration
  - Install `mssql` and `@types/mssql` npm packages (version compatible with SQL Server 2012 / TDS 7.4)
  - Update `.env.example` to document `MSSQL_SERVER`, `MSSQL_PORT`, `MSSQL_DATABASE`, `MSSQL_USER`, `MSSQL_PASSWORD`, `MSSQL_ENCRYPT`, `MSSQL_TRUST_SERVER_CERT` with placeholder values and descriptions
  - Do NOT remove `better-sqlite3` yet — it is still needed for the data migration script
  - _Requirements: 1.1, 1.8, 8.3_

- [x] 2. Create SQL Server 2012 schema DDL script
  - [x] 2.1 Write `schema.sql` with `IF NOT EXISTS` table creation for all seven tables: `users`, `menu_items`, `daily_menu`, `orders`, `order_items`, `inventory_logs`, `settings`
    - Use `INT IDENTITY(1,1) PRIMARY KEY` for all auto-increment PKs
    - Use `NVARCHAR` for all text columns, `DATETIME2` with `DEFAULT GETDATE()` for timestamps, `DECIMAL(10,2)` for monetary columns, `INT` for integer columns
    - Add CHECK constraints on `users.role`, `menu_items.category`, `orders.status`
    - Add UNIQUE constraint on `users.email`; `NVARCHAR(255) PRIMARY KEY` on `settings.key`
    - Add all foreign key relationships: `daily_menu.menu_item_id → menu_items.id`, `orders.user_id → users.id`, `order_items.order_id → orders.id`, `order_items.menu_item_id → menu_items.id`, `inventory_logs.menu_item_id → menu_items.id`
    - Insert default `settings` rows using `IF NOT EXISTS` guards
    - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 2.8, 2.9, 2.10, 2.11, 2.12_

- [x] 3. Rewrite `src/db.ts` for async MSSQL
  - [x] 3.1 Replace the `better-sqlite3` import and synchronous `Database` initialisation with an `mssql` connection pool
    - Read `MSSQL_SERVER`, `MSSQL_PORT` (default `1433`), `MSSQL_DATABASE`, `MSSQL_USER`, `MSSQL_PASSWORD`, `MSSQL_ENCRYPT`, `MSSQL_TRUST_SERVER_CERT` from environment variables
    - Validate that all required env vars are present at startup; log a descriptive error and `process.exit(1)` if any are missing
    - Export an async `getPool()` function that initialises the pool on first call and returns it
    - Export the `sql` object re-exported from `mssql` for use by route handlers
    - If pool connection fails on startup, log the error and exit with non-zero status
    - _Requirements: 1.3, 1.4, 1.5, 1.6, 1.7, 3.1, 3.2, 3.6, 8.1, 8.2, 8.4_
  - [x] 3.2 Implement `withTransaction(callback)` helper in `src/db.ts`
    - Begin a SQL Server transaction, pass it to the callback, commit on success, roll back and re-throw on error
    - Export the helper for use in route handlers and utility scripts
    - _Requirements: 3.4, 3.5_

- [x] 4. Migrate `server.ts` route handlers — auth and user management
  - [x] 4.1 Convert `POST /api/auth/register` to async MSSQL
    - Use `getPool()`, parameterized `INSERT` with `OUTPUT INSERTED.id`, `sql.NVarChar` / `sql.Int` types
    - Catch duplicate-email errors and return HTTP 400
    - _Requirements: 4.1, 4.2, 4.9, 7.1, 7.2, 7.4_
  - [x] 4.2 Convert `POST /api/auth/login` to async MSSQL
    - Replace `db.prepare(...).get(email)` with a parameterized `SELECT` returning `result.recordset[0]`
    - _Requirements: 4.1, 4.6, 7.1, 7.4_
  - [x] 4.3 Convert user management routes (`GET /api/users`, `PUT /api/users/:id/role`, `PUT /api/users/:id/password`, `DELETE /api/users/:id`) to async MSSQL
    - Use parameterized queries with `sql.Int` for `id` parameters
    - _Requirements: 4.1, 4.6, 4.7, 4.8, 7.1, 7.4_

- [x] 5. Migrate `server.ts` route handlers — menu management
  - [x] 5.1 Convert `GET /api/menu` and `GET /api/menu/today` to async MSSQL
    - Replace `.all()` calls with `result.recordset`
    - _Requirements: 4.1, 4.7_
  - [x] 5.2 Convert `POST /api/menu` (create menu item) to async MSSQL
    - Use `OUTPUT INSERTED.id` to retrieve the new row ID
    - _Requirements: 4.1, 4.2, 7.1, 7.4_
  - [x] 5.3 Convert `PUT /api/menu/:id` (update menu item) to async MSSQL
    - Use parameterized `UPDATE` with typed inputs
    - _Requirements: 4.1, 4.8, 7.1, 7.4_
  - [x] 5.4 Convert `DELETE /api/menu/:id` (soft/hard delete) to async MSSQL using `withTransaction`
    - Wrap the `DELETE daily_menu` + `UPDATE/DELETE menu_items` statements in a transaction
    - Replace SQLite FK error code check with MSSQL error number handling
    - _Requirements: 4.1, 4.3, 4.8, 4.9, 7.1, 7.4_
  - [x] 5.5 Convert `POST /api/menu/import-csv` to async MSSQL using `withTransaction`
    - Replace `db.transaction(...)()` with `withTransaction(async (transaction) => { ... })`
    - Use parameterized `SELECT` and `INSERT` statements inside the transaction
    - _Requirements: 4.1, 4.4, 7.1, 7.4_

- [x] 6. Migrate `server.ts` route handlers — orders and reports
  - [x] 6.1 Convert `POST /api/orders` (place order) to async MSSQL using `withTransaction`
    - Use `OUTPUT INSERTED.id` for the order INSERT; wrap all order item INSERTs and stock UPDATEs in a transaction
    - _Requirements: 4.1, 4.2, 4.4, 7.1, 7.4_
  - [x] 6.2 Convert `GET /api/orders/my` and `GET /api/orders/all` to async MSSQL
    - Replace nested `.all()` calls with async queries; use `result.recordset`
    - _Requirements: 4.1, 4.7_
  - [x] 6.3 Convert `POST /api/orders/:id/complete` and `POST /api/orders/verify-qr` to async MSSQL
    - Use parameterized queries with `sql.NVarChar` for QR code and `sql.Int` for order ID
    - _Requirements: 4.1, 4.8, 7.1, 7.4_
  - [x] 6.4 Convert `GET /api/reports/sales` to async MSSQL
    - Replace SQLite `date(created_at)` with SQL Server `CAST(created_at AS DATE)`
    - _Requirements: 4.1, 4.7, 4.10_

- [x] 7. Migrate `server.ts` route handlers — settings and admin endpoints
  - [x] 7.1 Convert `GET /api/settings`, `PUT /api/settings`, `GET /api/settings/db-stats` to async MSSQL
    - Replace `INSERT OR REPLACE` in settings update with `MERGE` (upsert) syntax
    - Use `withTransaction` for the bulk settings update
    - _Requirements: 4.1, 4.5, 4.7, 4.8_
  - [x] 7.2 Convert `GET /api/settings/db-export` to async MSSQL
    - Validate table names against the hardcoded allowlist `['users', 'menu_items', 'orders', 'order_items', 'inventory_logs', 'settings']` before including in query string
    - _Requirements: 4.1, 4.7, 7.3_

- [x] 8. Checkpoint — verify server compiles and all routes are migrated
  - Run `tsc --noEmit` to confirm no TypeScript errors in `server.ts` and `src/db.ts`
  - Ensure all `db.prepare(...)` references have been removed from `server.ts`
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Migrate utility scripts to MSSQL
  - [x] 9.1 Rewrite `seed_menu.ts` to use MSSQL driver
    - Use `MERGE` or `IF NOT EXISTS` guards to avoid duplicate menu items (replacing `INSERT OR IGNORE`)
    - Use parameterized queries with typed inputs for all INSERT and SELECT statements
    - Close the connection pool before exiting; exit with non-zero code on fatal error
    - _Requirements: 5.1, 5.2, 5.7, 5.8_
  - [x] 9.2 Rewrite `create_admin.ts` to use MSSQL driver
    - Check `IF NOT EXISTS (SELECT 1 FROM users WHERE email = @email)` before inserting
    - Use parameterized query with `sql.NVarChar` for all string inputs
    - Close the connection pool before exiting; exit with non-zero code on fatal error
    - _Requirements: 5.3, 5.4, 5.7, 5.8_
  - [x] 9.3 Rewrite `migrate_soft_delete.ts` to use MSSQL driver
    - Replace the try/catch approach with `IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('menu_items') AND name = 'is_deleted')` before `ALTER TABLE`
    - Close the connection pool before exiting
    - _Requirements: 5.5, 5.7, 5.8_
  - [x] 9.4 Rewrite `cleanup_duplicates.ts` to use MSSQL driver with async queries
    - Replace synchronous `db.prepare(...).all()` calls with async parameterized queries
    - Close the connection pool before exiting; exit with non-zero code on fatal error
    - _Requirements: 5.6, 5.7, 5.8_

- [x] 10. Write data migration script `migrate_to_mssql.ts`
  - [x] 10.1 Implement SQLite read phase
    - Open `canteen.db` with `better-sqlite3` and read all rows from each table in dependency order: `users` → `menu_items` → `daily_menu` → `orders` → `order_items` → `inventory_logs` → `settings`
    - _Requirements: 6.1, 6.3_
  - [x] 10.2 Implement SQL Server write phase with identity insert
    - Connect to SQL Server using `getPool()` and environment config
    - For each table, execute `SET IDENTITY_INSERT <table> ON`, insert all rows with explicit `id` values using parameterized queries, then `SET IDENTITY_INSERT <table> OFF`
    - Wrap each table's migration in a `withTransaction` call; skip rows that already exist (by PK) and log a warning
    - After all tables, log a per-table row count summary
    - Close the connection pool before exiting
    - _Requirements: 6.2, 6.3, 6.4, 6.5, 6.6, 6.7, 6.8_

- [x] 11. Remove `better-sqlite3` dependency and clean up
  - Remove `better-sqlite3` from `package.json` dependencies (after confirming `migrate_to_mssql.ts` is the only remaining consumer, move it to `devDependencies` or remove it)
  - Remove the `import db from './src/db.js'` SQLite import from `server.ts` if any remnant exists
  - Confirm `canteen.db` is listed in `.gitignore` and no source file references it outside the migration script
  - Run `tsc --noEmit` to confirm the full project compiles cleanly
  - _Requirements: 1.2, 8.5_

- [x] 12. Final checkpoint — full compile and integration verification
  - Run `tsc --noEmit` across the entire project and resolve any remaining type errors
  - Verify all `better-sqlite3` API calls (`db.prepare`, `.get`, `.all`, `.run`, `.transaction`) have been removed from `server.ts` and all utility scripts
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- The `better-sqlite3` package must remain installed until task 10 (data migration script) is complete; only remove it in task 11
- All SQL parameters must use `request.input('name', sql.Type, value)` — never string concatenation with user-supplied values
- The `db-export` endpoint table name allowlist (task 7.2) is a security requirement, not optional
- SQL Server 2012 does not support `TRY_CAST` in all contexts; use `CAST` and handle errors at the application layer
- The `MERGE` statement for settings upsert requires a unique key on `settings.key`, which is guaranteed by the schema PRIMARY KEY constraint
