# Requirements Document

## Introduction

This feature replaces the existing SQLite (`canteen.db`) database backend with Microsoft SQL Server 2012 in the corporate canteen food ordering application. The application is a Node.js/TypeScript backend (Express) with a React/TypeScript frontend. Currently, all database access is handled through `better-sqlite3` using synchronous APIs. The migration must preserve all existing functionality — user authentication, menu management, order processing, inventory tracking, daily menu scheduling, settings management, and reporting — while switching to an async MSSQL driver (`mssql` / `tedious`) compatible with SQL Server 2012.

## Glossary

- **Application**: The corporate canteen food ordering system consisting of the Express backend (`server.ts`) and React frontend.
- **DB_Layer**: The database abstraction module (`src/db.ts`) responsible for establishing and exporting the database connection.
- **Migration_Script**: A standalone TypeScript script that exports existing SQLite data into SQL Server 2012.
- **Schema_Script**: A SQL DDL script that creates all required tables, constraints, and indexes in SQL Server 2012.
- **Seed_Script**: The `seed_menu.ts` utility script that populates initial menu and daily menu data.
- **Admin_Script**: The `create_admin.ts` utility script that creates the initial admin user.
- **MSSQL_Driver**: The `mssql` npm package (with `tedious` as the underlying driver) used to connect to SQL Server 2012.
- **Connection_Pool**: A pool of reusable TCP connections to SQL Server managed by the MSSQL_Driver.
- **Parameterized_Query**: A SQL query that uses named or positional parameters instead of string interpolation to prevent SQL injection.
- **Soft_Delete**: A pattern where a record is marked as deleted (`is_deleted = 1`) rather than physically removed from the database.
- **Transaction**: A unit of work that is executed atomically — either all statements succeed or all are rolled back.
- **SQLite**: The current embedded database engine (`better-sqlite3`) to be replaced.
- **SQL_Server_2012**: Microsoft SQL Server version 11.x, the target database engine.
- **Environment_Config**: Runtime configuration values (connection string, credentials) supplied via environment variables or a `.env` file.
- **CHECK_Constraint**: A SQL constraint that restricts column values to a defined set; SQL Server 2012 supports these natively.
- **IDENTITY**: SQL Server's equivalent of SQLite's `AUTOINCREMENT` for auto-incrementing primary keys.

---

## Requirements

### Requirement 1: MSSQL Driver Installation and Configuration

**User Story:** As a developer, I want the application to use the `mssql` npm package to connect to SQL Server 2012, so that all database operations are routed through a supported, production-grade driver.

#### Acceptance Criteria

1. THE Application SHALL depend on the `mssql` npm package (version compatible with SQL Server 2012 / TDS protocol 7.4) and its TypeScript types (`@types/mssql`).
2. THE Application SHALL remove the `better-sqlite3` dependency from `package.json` after migration is complete.
3. THE DB_Layer SHALL read the SQL Server connection parameters — server hostname, port, database name, username, and password — exclusively from environment variables (`MSSQL_SERVER`, `MSSQL_PORT`, `MSSQL_DATABASE`, `MSSQL_USER`, `MSSQL_PASSWORD`).
4. WHERE the `MSSQL_ENCRYPT` environment variable is set to `false`, THE DB_Layer SHALL disable TLS encryption for the connection (required for on-premises SQL Server 2012 without SSL certificates).
5. WHERE the `MSSQL_TRUST_SERVER_CERT` environment variable is set to `true`, THE DB_Layer SHALL set `trustServerCertificate: true` in the connection options.
6. THE DB_Layer SHALL initialise a Connection_Pool on application startup and export it for use by all route handlers.
7. IF the Connection_Pool fails to connect during startup, THEN THE Application SHALL log the error details and exit with a non-zero status code.
8. THE `.env.example` file SHALL be updated to include all new MSSQL environment variable keys with placeholder values.

---

### Requirement 2: SQL Server 2012 Schema Definition

**User Story:** As a developer, I want a complete DDL schema script for SQL Server 2012, so that the target database can be initialised with the correct tables, types, and constraints before the application runs.

#### Acceptance Criteria

1. THE Schema_Script SHALL create the following tables if they do not already exist: `users`, `menu_items`, `daily_menu`, `orders`, `order_items`, `inventory_logs`, `settings`.
2. THE Schema_Script SHALL define primary keys using `INT IDENTITY(1,1) PRIMARY KEY` for all tables that previously used `INTEGER PRIMARY KEY AUTOINCREMENT` in SQLite.
3. THE Schema_Script SHALL define the `users.role` column with a CHECK constraint restricting values to `'admin'`, `'employee'`, `'vendor'`.
4. THE Schema_Script SHALL define the `menu_items.category` column with a CHECK constraint restricting values to `'breakfast'`, `'lunch'`, `'snacks'`.
5. THE Schema_Script SHALL define the `orders.status` column with a CHECK constraint restricting values to `'pending'`, `'paid'`, `'completed'`, `'cancelled'`.
6. THE Schema_Script SHALL define all foreign key relationships: `daily_menu.menu_item_id → menu_items.id`, `orders.user_id → users.id`, `order_items.order_id → orders.id`, `order_items.menu_item_id → menu_items.id`, `inventory_logs.menu_item_id → menu_items.id`.
7. THE Schema_Script SHALL use `DATETIME2` for all timestamp columns (`created_at`) with a default of `GETDATE()`.
8. THE Schema_Script SHALL use `NVARCHAR` for all text columns to support Unicode characters (e.g., currency symbol `₹`).
9. THE Schema_Script SHALL use `DECIMAL(10,2)` for all monetary columns (`price`, `total_amount`) and `INT` for integer columns (`stock`, `quantity`, `change_amount`, `is_available`, `is_deleted`).
10. THE Schema_Script SHALL insert the default `settings` rows using `IF NOT EXISTS` guards so the script is safe to re-run.
11. THE Schema_Script SHALL define a unique constraint on `users.email`.
12. THE Schema_Script SHALL define a primary key on `settings.key` using `NVARCHAR(255) PRIMARY KEY`.

---

### Requirement 3: DB_Layer Rewrite for Async MSSQL API

**User Story:** As a developer, I want `src/db.ts` rewritten to use the async `mssql` API, so that all database calls in the application are non-blocking and compatible with SQL Server 2012.

#### Acceptance Criteria

1. THE DB_Layer SHALL export an async `getPool()` function that returns the active Connection_Pool, initialising it on first call if not already connected.
2. THE DB_Layer SHALL export a `sql` object (re-exported from `mssql`) so that route handlers can use typed input parameters (`sql.NVarChar`, `sql.Int`, `sql.Decimal`, etc.).
3. WHEN a query requires parameters, THE DB_Layer SHALL use Parameterized_Query syntax (`request.input('name', type, value)`) and never construct SQL strings by concatenating user-supplied values.
4. THE DB_Layer SHALL export a `withTransaction(callback)` helper function that begins a SQL Server transaction, executes the callback, commits on success, and rolls back on any thrown error.
5. IF a transaction callback throws an error, THEN THE DB_Layer SHALL roll back the transaction and re-throw the error to the caller.
6. THE DB_Layer SHALL NOT export a synchronous database handle; all exported functions SHALL be async and return Promises.

---

### Requirement 4: Server Route Handler Migration

**User Story:** As a developer, I want all Express route handlers in `server.ts` migrated from synchronous `better-sqlite3` calls to async `mssql` calls, so that the server remains functional after the database switch.

#### Acceptance Criteria

1. THE Application SHALL convert all route handler functions that perform database operations to `async` functions using `await`.
2. WHEN inserting a new row that requires the generated primary key, THE Application SHALL use `OUTPUT INSERTED.id` in the INSERT statement to retrieve the new ID, replacing `info.lastInsertRowid`.
3. WHEN performing a soft delete of a menu item, THE Application SHALL execute the `UPDATE` and `DELETE` statements within a Transaction to preserve atomicity.
4. WHEN placing an order, THE Application SHALL execute all INSERT and stock UPDATE statements within a Transaction to preserve atomicity.
5. WHEN updating settings, THE Application SHALL use `MERGE` (upsert) syntax or equivalent to replace SQLite's `INSERT OR REPLACE` behaviour.
6. THE Application SHALL replace all `db.prepare(...).get(...)` calls with `await request.query(...)` returning `result.recordset[0]`.
7. THE Application SHALL replace all `db.prepare(...).all(...)` calls with `await request.query(...)` returning `result.recordset`.
8. THE Application SHALL replace all `db.prepare(...).run(...)` calls with `await request.query(...)` for non-returning statements.
9. WHEN a database error occurs in a route handler, THE Application SHALL catch the error, log it, and return an appropriate HTTP error response (4xx or 5xx) to the client.
10. THE Application SHALL replace the SQLite-specific `date(created_at)` function in the sales report query with the SQL Server equivalent `CAST(created_at AS DATE)`.

---

### Requirement 5: Utility Script Migration

**User Story:** As a developer, I want the utility scripts (`seed_menu.ts`, `create_admin.ts`, `migrate_soft_delete.ts`, `cleanup_duplicates.ts`) updated to use the MSSQL driver, so that they remain usable after the SQLite database is removed.

#### Acceptance Criteria

1. THE Seed_Script SHALL be rewritten to use the MSSQL_Driver and Parameterized_Query syntax for all INSERT and SELECT statements.
2. THE Seed_Script SHALL use `IF NOT EXISTS` guards or `MERGE` syntax to avoid inserting duplicate menu items on re-runs, replacing SQLite's `INSERT OR IGNORE`.
3. THE Admin_Script SHALL be rewritten to use the MSSQL_Driver and Parameterized_Query syntax for the admin user INSERT statement.
4. THE Admin_Script SHALL use `IF NOT EXISTS` (checking `users.email`) before inserting to avoid duplicate admin creation.
5. THE `migrate_soft_delete.ts` script SHALL be updated to use `IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id = OBJECT_ID('menu_items') AND name = 'is_deleted')` before attempting to add the column, replacing the SQLite try/catch approach.
6. THE `cleanup_duplicates.ts` script SHALL be rewritten to use the MSSQL_Driver with async queries and Parameterized_Query syntax.
7. WHEN a utility script completes successfully, THE script SHALL close the Connection_Pool before exiting.
8. IF a utility script encounters a fatal database error, THEN THE script SHALL log the error and exit with a non-zero status code.

---

### Requirement 6: Data Migration from SQLite to SQL Server

**User Story:** As an operator, I want a migration script that transfers all existing data from `canteen.db` to SQL Server 2012, so that no historical data is lost during the transition.

#### Acceptance Criteria

1. THE Migration_Script SHALL read all rows from the SQLite `canteen.db` file using `better-sqlite3`.
2. THE Migration_Script SHALL connect to the target SQL Server 2012 instance using the MSSQL_Driver and Environment_Config.
3. THE Migration_Script SHALL migrate tables in dependency order: `users` → `menu_items` → `daily_menu` → `orders` → `order_items` → `inventory_logs` → `settings`.
4. WHEN migrating each table, THE Migration_Script SHALL use `SET IDENTITY_INSERT <table> ON` before inserting rows with explicit `id` values, and `SET IDENTITY_INSERT <table> OFF` after, to preserve original primary key values.
5. THE Migration_Script SHALL wrap each table's migration in a Transaction so that a failure in one table does not leave partial data.
6. WHEN a row already exists in the target table (identified by primary key), THE Migration_Script SHALL skip that row and log a warning rather than failing.
7. AFTER migrating all tables, THE Migration_Script SHALL log a summary showing the count of rows migrated per table.
8. THE Migration_Script SHALL be executable as a standalone script via `tsx migrate_to_mssql.ts` without modifying the running application.

---

### Requirement 7: SQL Injection Prevention

**User Story:** As a security engineer, I want all database queries to use parameterized inputs, so that the application is protected against SQL injection attacks after the migration.

#### Acceptance Criteria

1. THE Application SHALL use `request.input()` with explicit `mssql` type declarations for every user-supplied or externally-sourced value passed to a SQL query.
2. THE Application SHALL NOT construct SQL query strings by concatenating or interpolating values from `req.body`, `req.params`, or `req.query`.
3. WHEN querying by table name (e.g., the `db-export` endpoint), THE Application SHALL validate the table name against a hardcoded allowlist before including it in a query string.
4. THE DB_Layer SHALL use `NVarChar` type for all string parameters and `Int` or `Decimal` for numeric parameters to enforce type safety at the driver level.

---

### Requirement 8: Environment and Configuration Management

**User Story:** As a developer, I want all SQL Server connection details managed through environment variables, so that credentials are never hardcoded in source files and the application can connect to different SQL Server instances across environments.

#### Acceptance Criteria

1. THE Application SHALL read SQL Server connection parameters exclusively from environment variables at startup.
2. IF any required environment variable (`MSSQL_SERVER`, `MSSQL_DATABASE`, `MSSQL_USER`, `MSSQL_PASSWORD`) is missing at startup, THEN THE Application SHALL log a descriptive error message identifying the missing variable and exit with a non-zero status code.
3. THE `.env.example` file SHALL document all required and optional MSSQL environment variables with descriptions and example values.
4. THE Application SHALL support a `MSSQL_PORT` environment variable with a default value of `1433` when not specified.
5. THE `canteen.db` SQLite file SHALL be listed in `.gitignore` (it already is) and the application SHALL NOT reference it after migration is complete.
