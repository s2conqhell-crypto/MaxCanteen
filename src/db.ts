import dotenv from 'dotenv';
import mssql from 'mssql';

dotenv.config();

// ── Environment variable validation ─────────────────────────────────────────

const requiredEnvVars = [
  'MSSQL_SERVER',
  'MSSQL_DATABASE',
  'MSSQL_USER',
  'MSSQL_PASSWORD',
] as const;

for (const envVar of requiredEnvVars) {
  if (!process.env[envVar]) {
    console.error(
      `[db] Missing required environment variable: ${envVar}. ` +
        'Please set it in your .env file or environment before starting the application.'
    );
    process.exit(1);
  }
}

// ── Connection pool configuration ────────────────────────────────────────────

const parseBoolean = (value: string | undefined, defaultValue: boolean): boolean => {
  if (value === undefined || value === '') return defaultValue;
  return value.toLowerCase() === 'true';
};

const poolConfig: mssql.config = {
  server: process.env.MSSQL_SERVER!,
  // When using a named instance, do NOT specify port - let SQL Browser resolve it
  ...(process.env.MSSQL_INSTANCE ? {} : { port: process.env.MSSQL_PORT ? parseInt(process.env.MSSQL_PORT, 10) : 1433 }),
  database: process.env.MSSQL_DATABASE!,
  user: process.env.MSSQL_USER!,
  password: process.env.MSSQL_PASSWORD!,
  // Timeouts: 15s to establish a connection, 30s per query
  connectionTimeout: 15000,
  requestTimeout: 30000,
  pool: {
    // Keep at least 2 connections alive so the first request after idle doesn't wait
    min: 2,
    max: 10,
    // Destroy idle connections after 30s to avoid stale sockets
    idleTimeoutMillis: 30000,
  },
  options: {
    encrypt: parseBoolean(process.env.MSSQL_ENCRYPT, false),
    trustServerCertificate: parseBoolean(process.env.MSSQL_TRUST_SERVER_CERT, false),
    // Return datetime columns as local time, not UTC.
    // SQL Server stores datetimes without timezone info — treating them as UTC
    // causes a wrong offset when displayed in the browser.
    useUTC: false,
    ...(process.env.MSSQL_INSTANCE ? { instanceName: process.env.MSSQL_INSTANCE } : {}),
  },
};

// ── Lazy singleton pool ───────────────────────────────────────────────────────

let pool: mssql.ConnectionPool | null = null;
// Shared promise so concurrent callers during startup all wait for the same connect
let connectingPromise: Promise<mssql.ConnectionPool> | null = null;

/**
 * Returns the active MSSQL connection pool, initialising it on the first call.
 * Concurrent callers during startup share a single connect attempt.
 * If the pool has dropped, it is recreated transparently.
 */
export async function getPool(): Promise<mssql.ConnectionPool> {
  // Fast path: pool is healthy
  if (pool && pool.connected) {
    return pool;
  }

  // If another caller is already connecting, wait for that instead of creating a second pool
  if (connectingPromise) {
    return connectingPromise;
  }

  // Tear down a broken pool before creating a new one
  if (pool) {
    try { await pool.close(); } catch { /* ignore */ }
    pool = null;
  }

  connectingPromise = (async () => {
    try {
      const newPool = new mssql.ConnectionPool(poolConfig);

      // When the pool itself emits an error (e.g. network drop), mark it for recreation
      newPool.on('error', err => {
        console.error('[db] Connection pool error:', err.message);
        pool = null;
        connectingPromise = null;
      });

      await newPool.connect();
      console.log('[db] Connected to SQL Server successfully.');
      pool = newPool;
      return pool;
    } catch (err) {
      console.error('[db] Failed to connect to SQL Server:', err);
      pool = null;
      throw err;
    } finally {
      // Always clear the in-flight promise so the next call can retry
      connectingPromise = null;
    }
  })();

  return connectingPromise;
}

// ── Retry wrapper ─────────────────────────────────────────────────────────────

const RETRYABLE_CODES = new Set(['ECONNCLOSED', 'ECONNRESET', 'ESOCKET', 'ETIMEOUT']);
const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 500;

/**
 * Executes `fn` and retries up to MAX_RETRIES times on transient connection errors.
 * On each retry the pool is reset so a fresh connection is established.
 */
export async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn();
    } catch (err: any) {
      lastErr = err;
      const isRetryable =
        RETRYABLE_CODES.has(err?.code) ||
        err?.message?.includes('Connection is closed') ||
        err?.message?.includes('Connection lost');

      if (!isRetryable || attempt === MAX_RETRIES) throw err;

      console.warn(`[db] Transient error (${err.code ?? err.message}), retrying in ${RETRY_DELAY_MS}ms… (attempt ${attempt + 1}/${MAX_RETRIES})`);
      // Force pool recreation on next getPool() call
      if (pool) {
        try { await pool.close(); } catch { /* ignore */ }
        pool = null;
        connectingPromise = null;
      }
      await new Promise(resolve => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
  throw lastErr;
}

// ── Transaction helper ────────────────────────────────────────────────────────

/**
 * Executes `callback` inside a SQL Server transaction.
 * Commits on success; rolls back and re-throws on any error.
 */
export async function withTransaction<T>(
  callback: (transaction: mssql.Transaction) => Promise<T>
): Promise<T> {
  return withRetry(async () => {
    const p = await getPool();
    const transaction = p.transaction();
    await transaction.begin();
    try {
      const result = await callback(transaction);
      await transaction.commit();
      return result;
    } catch (err) {
      try { await transaction.rollback(); } catch { /* ignore rollback errors */ }
      throw err;
    }
  });
}

// ── Re-export sql for typed parameters in route handlers ─────────────────────

export { mssql as sql };
