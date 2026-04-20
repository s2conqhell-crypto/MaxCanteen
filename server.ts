import express, { Request, Response, NextFunction } from 'express';
import { createServer as createViteServer } from 'vite';
import https from 'https';
import http from 'http';
import path from 'path';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { getPool, sql, withTransaction, withRetry } from './src/db.js';
import multer from 'multer';
import fs from 'fs';
import { parse } from 'csv-parse/sync';
import forge from 'node-forge';
import webpush from 'web-push';


interface AuthRequest extends Request {
  user?: any;
  file?: Express.Multer.File;
}

const app = express();
const JWT_SECRET = process.env.JWT_SECRET || 'canteen-secret-key';

// ── Web Push (VAPID) setup ────────────────────────────────────────────────────
if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
  webpush.setVapidDetails(
    process.env.VAPID_EMAIL || 'mailto:admin@maxcanteen.com',
    process.env.VAPID_PUBLIC_KEY,
    process.env.VAPID_PRIVATE_KEY,
  );
}

/**
 * Send a push notification to all subscriptions for a given user.
 * Silently removes expired/invalid subscriptions from the database.
 */
async function sendPushToUser(
  userId: number,
  payload: { title: string; body: string; tag?: string; url?: string },
): Promise<void> {
  if (!process.env.VAPID_PUBLIC_KEY) return; // push not configured

  try {
    const pool = await getPool();
    const req = pool.request();
    req.input('user_id', sql.Int, userId);
    const result = await req.query(
      'SELECT id, endpoint, p256dh, auth FROM push_subscriptions WHERE user_id = @user_id',
    );

    const message = JSON.stringify({
      title: payload.title,
      body: payload.body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      tag: payload.tag ?? 'max-canteen',
      data: { url: payload.url ?? '/' },
    });

    for (const row of result.recordset) {
      const subscription = {
        endpoint: row.endpoint,
        keys: { p256dh: row.p256dh, auth: row.auth },
      };
      try {
        await webpush.sendNotification(subscription, message);
      } catch (err: any) {
        // 410 Gone = subscription expired; remove it
        if (err.statusCode === 410 || err.statusCode === 404) {
          const delReq = pool.request();
          delReq.input('id', sql.Int, row.id);
          await delReq.query('DELETE FROM push_subscriptions WHERE id = @id');
        }
      }
    }
  } catch (err) {
    console.error('[push] sendPushToUser error:', err);
  }
}

/**
 * Format a Date from mssql as a local ISO string (no Z suffix).
 * With useUTC:false in the pool config, mssql returns datetime values
 * already in local time — stripping the UTC marker prevents the browser
 * from re-applying a timezone offset when parsing the string.
 * e.g. "2026-04-18T15:23:00" instead of "2026-04-18T15:23:00.000Z"
 */
function toLocalISOString(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return String(date);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

app.use(express.json());

// Configure Multer for image uploads
const uploadDir = path.join(process.cwd(), 'public', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  }
});

const upload = multer({ 
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB limit
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only images are allowed'));
    }
  }
});

// Multer instance for CSV uploads (no mimetype restriction — browsers report CSV inconsistently)
const csvUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => cb(null, uploadDir),
    filename: (req, file, cb) => {
      const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
      cb(null, uniqueSuffix + '.csv');
    }
  }),
  limits: { fileSize: 2 * 1024 * 1024 }, // 2MB limit
});

app.use('/uploads', express.static(uploadDir));

// Auth Middleware
const authenticate = (req: AuthRequest, res: Response, next: NextFunction) => {
  const token = req.headers.authorization?.split(' ')[1];
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.user = decoded;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Invalid token' });
  }
};

const authorize = (roles: string[]) => (req: AuthRequest, res: Response, next: NextFunction) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ error: 'Forbidden' });
  }
  next();
};

// --- API Routes ---

// Auth
app.post('/api/auth/register', authenticate, authorize(['admin']), async (req, res) => {
  const { email, password, name, role } = req.body;
  if (!email || !password || !name || !role) {
    return res.status(400).json({ error: 'Email, password, name, and role are required' });
  }
  const validRoles = ['admin', 'employee', 'vendor'];
  if (!validRoles.includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('email', sql.NVarChar(255), email);
    request.input('password', sql.NVarChar(255), hashedPassword);
    request.input('name', sql.NVarChar(255), name);
    request.input('role', sql.NVarChar(50), role);
    const result = await request.query(
      'INSERT INTO users (email, password, name, role) OUTPUT INSERTED.id VALUES (@email, @password, @name, @role)'
    );
    res.json({ id: result.recordset[0].id });
  } catch (err: any) {
    // MSSQL error number 2627 = unique constraint violation
    if (err.number === 2627) {
      return res.status(400).json({ error: 'Email already exists' });
    }
    console.error('Register error:', err);
    res.status(500).json({ error: 'Failed to register user' });
  }
});

// ── Health check endpoint ──────────────────────────────────────────────────

app.get('/api/health', async (req, res) => {
  try {
    const pool = await getPool();
    res.json({ status: 'ok', database: 'connected' });
  } catch (err: any) {
    console.error('Health check failed:', err);
    res.status(500).json({ status: 'error', database: 'disconnected', error: err.message });
  }
});

// ── Push Notification Endpoints ────────────────────────────────────────────

/** Return the VAPID public key so the frontend can subscribe */
app.get('/api/push/vapid-public-key', (req, res) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY ?? '' });
});

/** Save a push subscription for the authenticated user */
app.post('/api/push/subscribe', authenticate, async (req: AuthRequest, res: Response) => {
  const { endpoint, keys } = req.body;
  if (!endpoint || !keys?.p256dh || !keys?.auth) {
    return res.status(400).json({ error: 'Invalid subscription object' });
  }
  try {
    const pool = await getPool();
    // Upsert: update if endpoint exists, insert if not
    const request = pool.request();
    request.input('user_id',  sql.Int,          req.user.id);
    request.input('endpoint', sql.NVarChar(500), endpoint);
    request.input('p256dh',   sql.NVarChar(500), keys.p256dh);
    request.input('auth',     sql.NVarChar(200), keys.auth);
    await request.query(`
      MERGE push_subscriptions AS target
      USING (SELECT @endpoint AS endpoint) AS source ON target.endpoint = source.endpoint
      WHEN MATCHED THEN
        UPDATE SET user_id = @user_id, p256dh = @p256dh, auth = @auth, updated_at = GETDATE()
      WHEN NOT MATCHED THEN
        INSERT (user_id, endpoint, p256dh, auth) VALUES (@user_id, @endpoint, @p256dh, @auth);
    `);
    res.json({ success: true });
  } catch (err: any) {
    console.error('[push] subscribe error:', err);
    res.status(500).json({ error: 'Failed to save subscription' });
  }
});

/** Remove a push subscription */
app.post('/api/push/unsubscribe', authenticate, async (req: AuthRequest, res: Response) => {
  const { endpoint } = req.body;
  if (!endpoint) return res.status(400).json({ error: 'endpoint required' });
  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('endpoint', sql.NVarChar(500), endpoint);
    request.input('user_id',  sql.Int,           req.user.id);
    await request.query(
      'DELETE FROM push_subscriptions WHERE endpoint = @endpoint AND user_id = @user_id',
    );
    res.json({ success: true });
  } catch (err: any) {
    console.error('[push] unsubscribe error:', err);
    res.status(500).json({ error: 'Failed to remove subscription' });
  }
});

/** Admin: send a test notification to yourself */
app.post('/api/push/test', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  await sendPushToUser(req.user.id, {
    title: 'Max Canteen 🔔',
    body: 'Push notifications are working!',
    tag: 'test',
    url: '/',
  });
  res.json({ success: true });
});

app.post('/api/auth/login', async (req, res) => {
  const { email, password, rememberMe } = req.body;
  console.log('[auth] Login attempt for:', email);
  
  try {
    if (!email || !password) {
      console.log('[auth] Missing email or password');
      return res.status(400).json({ error: 'Email and password are required' });
    }

    console.log('[auth] Getting database pool...');
    const pool = await getPool();
    console.log('[auth] Pool obtained, querying user...');
    
    const request = pool.request();
    request.input('email', sql.NVarChar(255), email);
    const result = await request.query('SELECT * FROM users WHERE email = @email');
    
    console.log('[auth] Query result:', { recordsetLength: result.recordset?.length });
    
    if (!result || !result.recordset) {
      console.error('[auth] No recordset returned from database');
      return res.status(500).json({ error: 'Database query failed' });
    }

    const user: any = result.recordset[0];
    if (!user) {
      console.log('[auth] User not found');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    console.log('[auth] User found, comparing password...');
    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      console.log('[auth] Password mismatch');
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    console.log('[auth] Password matched, generating token...');
    // Token expires in 30 days if "Remember Me", otherwise 24 hours
    const expiresIn = rememberMe ? '30d' : '24h';
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn }
    );

    const responseData = {
      token,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        name: user.name
      }
    };

    console.log('[auth] Sending response:', { userId: user.id, email: user.email });
    res.setHeader('Content-Type', 'application/json');
    res.json(responseData);
  } catch (err: any) {
    console.error('[auth] Login error:', err.message, err.stack);
    res.status(500).json({ error: err.message || 'Login failed' });
  }
});

// Menu
app.get('/api/menu', async (req, res) => {
  try {
    const pool = await getPool();
    const request = pool.request();
    const result = await request.query('SELECT * FROM menu_items WHERE is_deleted = 0');
    res.json(result.recordset);
  } catch (err: any) {
    console.error('Get menu error:', err);
    res.status(500).json({ error: 'Failed to retrieve menu items' });
  }
});

app.get('/api/menu/today', async (req, res) => {
  try {
    const now = new Date();
    const today = now.toISOString().split('T')[0];
    const dayOfWeek = now.getDay(); // 0=Sun, 6=Sat
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const timeInMinutes = hours * 60 + minutes;

    // Saturday time-slot rules:
    //   Breakfast: 09:00 – 11:30  (540 – 690 min)
    //   Lunch:     12:00 – 15:00  (720 – 900 min)
    //   Outside those windows → canteen is closed
    const isSaturday = dayOfWeek === 6;
    const BREAKFAST_START = 9 * 60;        // 09:00
    const BREAKFAST_END   = 11 * 60 + 30;  // 11:30
    const LUNCH_START     = 12 * 60;       // 12:00
    const LUNCH_END       = 15 * 60;       // 15:00

    if (isSaturday) {
      const inBreakfast = timeInMinutes >= BREAKFAST_START && timeInMinutes <= BREAKFAST_END;
      const inLunch     = timeInMinutes >= LUNCH_START     && timeInMinutes <= LUNCH_END;

      // Outside both windows — canteen is closed on Saturday
      if (!inBreakfast && !inLunch) {
        return res.json([]);
      }

      const allowedCategory = inBreakfast ? 'breakfast' : 'lunch';
      const pool = await getPool();
      const request = pool.request();
      request.input('today', sql.NVarChar(10), today);
      request.input('category', sql.NVarChar(50), allowedCategory);

      const result = await request.query(`
        SELECT mi.*
        FROM menu_items mi
        JOIN daily_menu dm ON mi.id = dm.menu_item_id
        WHERE dm.date = @today
          AND mi.category = @category
          AND mi.is_available = 1
          AND mi.is_deleted = 0
      `);

      // Fallback: if no daily_menu entries for today, return all items of that category
      if (result.recordset.length === 0) {
        const fbReq = pool.request();
        fbReq.input('category', sql.NVarChar(50), allowedCategory);
        const fbResult = await fbReq.query(
          'SELECT * FROM menu_items WHERE category = @category AND is_available = 1 AND is_deleted = 0'
        );
        return res.json(fbResult.recordset);
      }

      return res.json(result.recordset);
    }

    // ── Non-Saturday: original behaviour ──────────────────────────────────
    const pool = await getPool();
    const request = pool.request();
    request.input('today', sql.NVarChar(10), today);
    const result = await request.query(`
      SELECT mi.* 
      FROM menu_items mi
      JOIN daily_menu dm ON mi.id = dm.menu_item_id
      WHERE dm.date = @today AND mi.is_available = 1 AND mi.is_deleted = 0
    `);

    // If no specific daily menu is set, return all available items as fallback
    if (result.recordset.length === 0) {
      const fbReq = pool.request();
      const fbResult = await fbReq.query(
        'SELECT * FROM menu_items WHERE is_available = 1 AND is_deleted = 0'
      );
      return res.json(fbResult.recordset);
    }

    res.json(result.recordset);
  } catch (err: any) {
    console.error('Get today menu error:', err);
    res.status(500).json({ error: 'Failed to retrieve today\'s menu' });
  }
});

app.post('/api/menu/import-csv', authenticate, authorize(['admin']), upload.single('file'), async (req: AuthRequest, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const fileContent = fs.readFileSync(req.file.path, 'utf-8');
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    const results = {
      added: 0,
      errors: [] as string[]
    };

    await withTransaction(async (transaction) => {
      for (const record of records as any[]) {
        const { date, item_name } = record;

        if (!date || !item_name) {
          results.errors.push(`Missing date or item_name in record: ${JSON.stringify(record)}`);
          continue;
        }

        // Find the menu item by name
        const findRequest = transaction.request();
        findRequest.input('item_name', sql.NVarChar(255), item_name);
        const findResult = await findRequest.query(
          'SELECT id FROM menu_items WHERE name = @item_name AND is_deleted = 0'
        );
        const item = findResult.recordset[0] as { id: number } | undefined;

        if (!item) {
          results.errors.push(`Menu item not found: ${item_name}`);
          continue;
        }

        try {
          const insertRequest = transaction.request();
          insertRequest.input('date', sql.NVarChar(10), date);
          insertRequest.input('menu_item_id', sql.Int, item.id);
          await insertRequest.query(
            'INSERT INTO daily_menu (date, menu_item_id) VALUES (@date, @menu_item_id)'
          );
          results.added++;
        } catch (err: any) {
          results.errors.push(`Failed to add ${item_name} for ${date}: ${err.message}`);
        }
      }
    });

    // Clean up the uploaded file
    fs.unlinkSync(req.file.path);

    res.json({
      success: true,
      added: results.added,
      errors: results.errors
    });
  } catch (err: any) {
    console.error('CSV Import error:', err);
    res.status(500).json({ error: 'Failed to process CSV file', details: err.message });
  }
});

app.post('/api/upload', authenticate, authorize(['admin']), upload.single('image'), (req: AuthRequest, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }
  const imageUrl = `/uploads/${req.file.filename}`;
  res.json({ imageUrl });
});

app.post('/api/menu', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  const { name, description, price, category, stock, image_url } = req.body;
  if (!name || price === undefined || !category) {
    return res.status(400).json({ error: 'Name, price, and category are required' });
  }
  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('name', sql.NVarChar(255), name);
    request.input('description', sql.NVarChar(sql.MAX), description || '');
    request.input('price', sql.Decimal(10, 2), price);
    request.input('category', sql.NVarChar(50), category);
    request.input('stock', sql.Int, stock || 0);
    request.input('image_url', sql.NVarChar(500), image_url || null);
    const result = await request.query(
      'INSERT INTO menu_items (name, description, price, category, stock, image_url) OUTPUT INSERTED.id VALUES (@name, @description, @price, @category, @stock, @image_url)'
    );
    res.json({ id: result.recordset[0].id });
  } catch (err: any) {
    console.error('Create menu item error:', err);
    res.status(500).json({ error: 'Failed to create menu item' });
  }
});

app.put('/api/menu/:id', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  const { name, description, price, category, stock, is_available, image_url } = req.body;
  if (!name || price === undefined || !category) {
    return res.status(400).json({ error: 'Name, price, and category are required' });
  }
  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('name', sql.NVarChar(255), name);
    request.input('description', sql.NVarChar(sql.MAX), description || '');
    request.input('price', sql.Decimal(10, 2), price);
    request.input('category', sql.NVarChar(50), category);
    request.input('stock', sql.Int, stock || 0);
    request.input('is_available', sql.Int, is_available ? 1 : 0);
    request.input('image_url', sql.NVarChar(500), image_url || null);
    request.input('id', sql.Int, parseInt(req.params.id, 10));
    await request.query(
      'UPDATE menu_items SET name=@name, description=@description, price=@price, category=@category, stock=@stock, is_available=@is_available, image_url=@image_url WHERE id=@id'
    );
    res.json({ success: true });
  } catch (err: any) {
    console.error('Update menu item error:', err);
    res.status(500).json({ error: 'Failed to update menu item' });
  }
});

app.delete('/api/menu/:id', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id, 10);
  try {
    const pool = await getPool();

    // First check if there are any orders for this item
    const checkRequest = pool.request();
    checkRequest.input('id', sql.Int, id);
    const checkResult = await checkRequest.query(
      'SELECT COUNT(*) as count FROM order_items WHERE menu_item_id = @id'
    );
    const orderCount = checkResult.recordset[0] as { count: number };

    if (orderCount.count > 0) {
      // Perform soft delete if there is order history
      await withTransaction(async (transaction) => {
        // Remove from daily_menu for today/future
        const delDailyReq = transaction.request();
        delDailyReq.input('id', sql.Int, id);
        await delDailyReq.query('DELETE FROM daily_menu WHERE menu_item_id = @id');

        // Mark as deleted
        const softDelReq = transaction.request();
        softDelReq.input('id', sql.Int, id);
        await softDelReq.query('UPDATE menu_items SET is_deleted = 1, is_available = 0 WHERE id = @id');
      });
      return res.json({ success: true, message: 'Item soft-deleted due to order history' });
    }

    // Hard delete — remove from related tables first, then the item itself
    await withTransaction(async (transaction) => {
      // Delete from daily_menu first as it's a direct reference
      const delDailyReq = transaction.request();
      delDailyReq.input('id', sql.Int, id);
      await delDailyReq.query('DELETE FROM daily_menu WHERE menu_item_id = @id');

      // Delete from inventory_logs
      const delInvReq = transaction.request();
      delInvReq.input('id', sql.Int, id);
      await delInvReq.query('DELETE FROM inventory_logs WHERE menu_item_id = @id');

      // Finally delete the item
      const delItemReq = transaction.request();
      delItemReq.input('id', sql.Int, id);
      await delItemReq.query('DELETE FROM menu_items WHERE id = @id');
    });

    res.json({ success: true });
  } catch (err: any) {
    console.error('Delete error:', err);
    // MSSQL error number 547 = FK constraint violation
    if (err.number === 547) {
      // Fallback to soft delete if hard delete fails due to FK
      try {
        const pool = await getPool();
        const softDelReq = pool.request();
        softDelReq.input('id', sql.Int, id);
        await softDelReq.query('UPDATE menu_items SET is_deleted = 1, is_available = 0 WHERE id = @id');
        res.json({ success: true, message: 'Item soft-deleted due to constraints' });
      } catch (softErr: any) {
        console.error('Soft delete fallback error:', softErr);
        res.status(500).json({ error: 'Failed to delete item' });
      }
    } else {
      res.status(500).json({ error: 'Failed to delete item' });
    }
  }
});

// Daily Menu Assignment
app.post('/api/daily-menu', authenticate, authorize(['admin', 'vendor']), async (req: AuthRequest, res: Response) => {
  const { date, menuItemIds } = req.body;

  // Validate inputs
  if (!date || !menuItemIds || !Array.isArray(menuItemIds)) {
    return res.status(400).json({ error: 'Date and menuItemIds array are required' });
  }

  if (menuItemIds.length === 0) {
    return res.status(400).json({ error: 'At least one menu item must be provided' });
  }

  try {
    // Parse the date and check if it's Saturday
    const dateObj = new Date(date);
    if (isNaN(dateObj.getTime())) {
      return res.status(400).json({ error: 'Invalid date format' });
    }

    const dayOfWeek = dateObj.getDay();
    const isSaturday = dayOfWeek === 6;

    const errors: string[] = [];
    let assigned = 0;

    await withTransaction(async (transaction) => {
      for (const itemId of menuItemIds) {
        // Fetch the menu item to check its category
        const itemReq = transaction.request();
        itemReq.input('id', sql.Int, itemId);
        const itemResult = await itemReq.query(
          'SELECT id, name, category FROM menu_items WHERE id = @id AND is_deleted = 0'
        );
        const menuItem = itemResult.recordset[0] as { id: number; name: string; category: string } | undefined;

        if (!menuItem) {
          errors.push(`Menu item ${itemId} not found`);
          continue;
        }

        // Saturday-specific validation
        if (isSaturday) {
          // Reject snacks category
          if (menuItem.category === 'snacks') {
            errors.push(`Cannot assign snacks to Saturday: ${menuItem.name}`);
            continue;
          }

          // Only allow breakfast and lunch categories
          if (menuItem.category !== 'breakfast' && menuItem.category !== 'lunch') {
            errors.push(`Invalid category for Saturday: ${menuItem.name} (${menuItem.category})`);
            continue;
          }
        }

        // Insert into daily_menu table
        try {
          const insertReq = transaction.request();
          insertReq.input('date', sql.NVarChar(10), date);
          insertReq.input('menu_item_id', sql.Int, itemId);
          await insertReq.query(
            'INSERT INTO daily_menu (date, menu_item_id) VALUES (@date, @menu_item_id)'
          );
          assigned++;
        } catch (err: any) {
          // Handle duplicate entries (if the same item is already assigned to this date)
          if (err.number === 2627 || err.message?.includes('duplicate')) {
            errors.push(`${menuItem.name} is already assigned to this date`);
          } else {
            errors.push(`Failed to assign ${menuItem.name}: ${err.message}`);
          }
        }
      }
    });

    res.json({
      success: true,
      assigned,
      errors: errors.length > 0 ? errors : undefined
    });
  } catch (err: any) {
    console.error('Daily menu assignment error:', err);
    res.status(500).json({ error: 'Failed to assign menu items' });
  }
});

// Get Daily Menu for a specific date
app.get('/api/daily-menu/:date', authenticate, async (req: AuthRequest, res: Response) => {
  const { date } = req.params;

  // Validate date format
  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) {
    return res.status(400).json({ error: 'Invalid date format' });
  }

  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('date', sql.NVarChar(10), date);

    // Join daily_menu with menu_items to get full item details
    const result = await request.query(`
      SELECT 
        dm.id,
        dm.menu_item_id,
        mi.name,
        mi.description,
        mi.price,
        mi.category,
        mi.image_url,
        mi.is_available,
        mi.stock
      FROM daily_menu dm
      JOIN menu_items mi ON dm.menu_item_id = mi.id
      WHERE dm.date = @date
        AND mi.is_deleted = 0
      ORDER BY mi.category, mi.name
    `);

    res.json({
      date,
      items: result.recordset
    });
  } catch (err: any) {
    console.error('Get daily menu error:', err);
    res.status(500).json({ error: 'Failed to retrieve daily menu' });
  }
});

// Delete Daily Menu for a specific date
app.delete('/api/daily-menu/:date', authenticate, authorize(['admin', 'vendor']), async (req: AuthRequest, res: Response) => {
  const { date } = req.params;

  // Validate date format
  const dateObj = new Date(date);
  if (isNaN(dateObj.getTime())) {
    return res.status(400).json({ error: 'Invalid date format' });
  }

  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('date', sql.NVarChar(10), date);

    // Delete all daily_menu entries for the specified date
    const result = await request.query(`
      DELETE FROM daily_menu 
      WHERE date = @date
    `);

    res.json({
      success: true,
      deleted: result.rowsAffected[0]
    });
  } catch (err: any) {
    console.error('Delete daily menu error:', err);
    res.status(500).json({ error: 'Failed to delete daily menu' });
  }
});

// Users
app.get('/api/users', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const pool = await getPool();
    const request = pool.request();
    const result = await request.query('SELECT id, email, name, role, created_at FROM users');
    res.json(result.recordset);
  } catch (err: any) {
    console.error('Get users error:', err);
    res.status(500).json({ error: 'Failed to retrieve users' });
  }
});

app.put('/api/users/:id/role', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  const { role } = req.body;
  const validRoles = ['admin', 'employee', 'vendor'];
  if (!role || !validRoles.includes(role)) {
    return res.status(400).json({ error: 'Invalid role' });
  }
  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('role', sql.NVarChar(50), role);
    request.input('id', sql.Int, parseInt(req.params.id, 10));
    await request.query('UPDATE users SET role = @role WHERE id = @id');
    res.json({ success: true });
  } catch (err: any) {
    console.error('Update role error:', err);
    res.status(500).json({ error: 'Failed to update role' });
  }
});

app.put('/api/users/:id/password', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  const { password } = req.body;
  if (!password || password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters' });
  }
  const hashedPassword = await bcrypt.hash(password, 10);
  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('password', sql.NVarChar(255), hashedPassword);
    request.input('id', sql.Int, parseInt(req.params.id, 10));
    await request.query('UPDATE users SET password = @password WHERE id = @id');
    res.json({ success: true });
  } catch (err: any) {
    console.error('Update password error:', err);
    res.status(500).json({ error: 'Failed to update password' });
  }
});

app.delete('/api/users/:id', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  const targetId = parseInt(req.params.id, 10);
  if (targetId === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own account' });
  }
  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('id', sql.Int, targetId);
    await request.query('DELETE FROM users WHERE id = @id');
    res.json({ success: true });
  } catch (err: any) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Failed to delete user' });
  }
});

// Import users from CSV
// Expected CSV columns: name, email, password, role
app.post('/api/users/import-csv', authenticate, authorize(['admin']), csvUpload.single('file'), async (req: AuthRequest, res: Response) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  try {
    const fileContent = fs.readFileSync(req.file.path, 'utf-8');
    const records = parse(fileContent, {
      columns: true,
      skip_empty_lines: true,
      trim: true
    });

    const results = { added: 0, skipped: 0, errors: [] as string[] };
    const validRoles = ['admin', 'employee', 'vendor'];

    for (const record of records as any[]) {
      const { name, email, password, role } = record;

      if (!name || !email || !password || !role) {
        results.errors.push(`Row missing required fields (name, email, password, role): ${JSON.stringify(record)}`);
        continue;
      }

      if (!validRoles.includes(role)) {
        results.errors.push(`Invalid role "${role}" for ${email} — must be admin, employee, or vendor`);
        continue;
      }

      try {
        const hashedPassword = await bcrypt.hash(password, 10);
        const pool = await getPool();
        const request = pool.request();
        request.input('email', sql.NVarChar(255), email);
        request.input('password', sql.NVarChar(255), hashedPassword);
        request.input('name', sql.NVarChar(255), name);
        request.input('role', sql.NVarChar(50), role);
        await request.query(
          'INSERT INTO users (email, password, name, role) VALUES (@email, @password, @name, @role)'
        );
        results.added++;
      } catch (err: any) {
        if (err.number === 2627) {
          results.errors.push(`Email already exists: ${email}`);
          results.skipped++;
        } else {
          results.errors.push(`Failed to create user ${email}: ${err.message}`);
        }
      }
    }

    // Clean up uploaded file
    fs.unlinkSync(req.file.path);

    res.json({ success: true, added: results.added, skipped: results.skipped, errors: results.errors });
  } catch (err: any) {
    console.error('User CSV import error:', err);
    res.status(500).json({ error: 'Failed to process CSV file', details: err.message });
  }
});

// Orders
app.post('/api/orders', authenticate, async (req: AuthRequest, res: Response) => {
  const { items, totalAmount } = req.body;

  // Validate inputs
  if (!items || !Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Order must contain at least one item' });
  }
  if (totalAmount === undefined || totalAmount <= 0) {
    return res.status(400).json({ error: 'Invalid total amount' });
  }

  // Saturday meal period validation
  const now = new Date();
  const dayOfWeek = now.getDay();
  const isSaturday = dayOfWeek === 6;

  if (isSaturday) {
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const timeInMinutes = hours * 60 + minutes;

    const BREAKFAST_START = 9 * 60;        // 09:00
    const BREAKFAST_END   = 11 * 60 + 30;  // 11:30
    const LUNCH_START     = 12 * 60;       // 12:00
    const LUNCH_END       = 15 * 60;       // 15:00

    const inBreakfast = timeInMinutes >= BREAKFAST_START && timeInMinutes <= BREAKFAST_END;
    const inLunch     = timeInMinutes >= LUNCH_START     && timeInMinutes <= LUNCH_END;

    // Reject orders during closed windows
    if (!inBreakfast && !inLunch) {
      return res.status(400).json({ 
        error: 'Canteen is closed. Orders can only be placed during meal periods.' 
      });
    }

    const currentMealPeriod = inBreakfast ? 'breakfast' : 'lunch';

    // Validate all items match current meal period category
    try {
      const pool = await getPool();
      for (const item of items as Array<{ id: number; quantity: number; price: number }>) {
        const categoryReq = pool.request();
        categoryReq.input('id', sql.Int, item.id);
        const categoryResult = await categoryReq.query(
          'SELECT name, category FROM menu_items WHERE id = @id AND is_deleted = 0'
        );
        const menuItem = categoryResult.recordset[0] as { name: string; category: string } | undefined;
        
        if (!menuItem) {
          return res.status(400).json({ error: `Menu item ${item.id} not found` });
        }
        
        if (menuItem.category !== currentMealPeriod) {
          return res.status(400).json({ 
            error: `Cannot order ${menuItem.name} during ${currentMealPeriod} period.` 
          });
        }
      }
    } catch (err: any) {
      console.error('Saturday validation error:', err);
      return res.status(500).json({ error: 'Failed to validate order items' });
    }
  }

  try {
    const orderId = await withTransaction(async (transaction) => {
      // Check stock availability for all items before inserting
      for (const item of items as Array<{ id: number; quantity: number; price: number }>) {
        const stockReq = transaction.request();
        stockReq.input('id', sql.Int, item.id);
        const stockResult = await stockReq.query('SELECT stock, name FROM menu_items WHERE id = @id AND is_deleted = 0');
        const menuItem = stockResult.recordset[0];
        if (!menuItem) {
          throw new Error(`Menu item ${item.id} not found`);
        }
        if (menuItem.stock < item.quantity) {
          throw new Error(`Insufficient stock for "${menuItem.name}". Available: ${menuItem.stock}`);
        }
      }

      const qrCode = `ORD-${Date.now()}-${req.user.id}`;

      // Insert the order and retrieve the generated ID
      const orderReq = transaction.request();
      orderReq.input('user_id', sql.Int, req.user.id);
      orderReq.input('total_amount', sql.Decimal(10, 2), totalAmount);
      orderReq.input('status', sql.NVarChar(50), 'paid');
      orderReq.input('qr_code', sql.NVarChar(255), qrCode);
      const orderResult = await orderReq.query(
        'INSERT INTO orders (user_id, total_amount, status, qr_code) OUTPUT INSERTED.id VALUES (@user_id, @total_amount, @status, @qr_code)'
      );
      const newOrderId: number = orderResult.recordset[0].id;

      // Insert each order item and decrement stock
      for (const item of items as Array<{ id: number; quantity: number; price: number }>) {
        const itemReq = transaction.request();
        itemReq.input('order_id', sql.Int, newOrderId);
        itemReq.input('menu_item_id', sql.Int, item.id);
        itemReq.input('quantity', sql.Int, item.quantity);
        itemReq.input('price', sql.Decimal(10, 2), item.price);
        await itemReq.query(
          'INSERT INTO order_items (order_id, menu_item_id, quantity, price) VALUES (@order_id, @menu_item_id, @quantity, @price)'
        );

        const stockReq = transaction.request();
        stockReq.input('quantity', sql.Int, item.quantity);
        stockReq.input('id', sql.Int, item.id);
        await stockReq.query('UPDATE menu_items SET stock = stock - @quantity WHERE id = @id');
      }

      return newOrderId;
    });

    res.json({ orderId });

    // Notify all vendors about the new order (fire-and-forget)
    try {
      const pool = await getPool();
      const vendorReq = pool.request();
      const vendorResult = await vendorReq.query(
        "SELECT id FROM users WHERE role = 'vendor'",
      );
      for (const vendor of vendorResult.recordset) {
        sendPushToUser(vendor.id, {
          title: '🛒 New Order!',
          body: `Order #ORD-${orderId} has been placed. Tap to view.`,
          tag: `new-order-${orderId}`,
          url: '/',
        }).catch(() => {});
      }
    } catch { /* non-critical */ }
  } catch (err: any) {
    console.error('Place order error:', err);
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/orders/my', authenticate, async (req: AuthRequest, res: Response) => {
  try {
    const ordersWithItems = await withRetry(async () => {
      const pool = await getPool();
      const request = pool.request();
      request.input('user_id', sql.Int, req.user.id);
      const ordersResult = await request.query(
        'SELECT * FROM orders WHERE user_id = @user_id ORDER BY created_at DESC'
      );
      const orders: any[] = ordersResult.recordset;

      return Promise.all(
        orders.map(async (order) => {
          const itemsReq = pool.request();
          itemsReq.input('order_id', sql.Int, order.id);
          const itemsResult = await itemsReq.query(`
            SELECT oi.*, mi.name
            FROM order_items oi
            JOIN menu_items mi ON oi.menu_item_id = mi.id
            WHERE oi.order_id = @order_id
          `);
          return { ...order, created_at: toLocalISOString(order.created_at), items: itemsResult.recordset };
        })
      );
    });

    res.json(ordersWithItems);
  } catch (err: any) {
    console.error('Get my orders error:', err);
    res.status(500).json({ error: 'Failed to retrieve orders' });
  }
});

app.get('/api/orders/all', authenticate, authorize(['admin', 'vendor']), async (req: AuthRequest, res: Response) => {
  try {
    const ordersWithItems = await withRetry(async () => {
      const pool = await getPool();

      // Fetch all orders joined with user names
      const ordersReq = pool.request();
      const ordersResult = await ordersReq.query(`
        SELECT o.*, u.name as user_name
        FROM orders o
        JOIN users u ON o.user_id = u.id
        ORDER BY o.created_at DESC
      `);
      const orders: any[] = ordersResult.recordset;

      // For each order, fetch its items
      return Promise.all(
        orders.map(async (order) => {
          const itemsReq = pool.request();
          itemsReq.input('order_id', sql.Int, order.id);
          const itemsResult = await itemsReq.query(`
            SELECT oi.*, mi.name
            FROM order_items oi
            JOIN menu_items mi ON oi.menu_item_id = mi.id
            WHERE oi.order_id = @order_id
          `);
          return { ...order, created_at: toLocalISOString(order.created_at), items: itemsResult.recordset };
        })
      );
    });

    res.json(ordersWithItems);
  } catch (err: any) {
    console.error('Get all orders error:', err);
    res.status(500).json({ error: 'Failed to retrieve orders' });
  }
});

// Vendor: Fulfill Order via QR (must be before /:id routes)
app.post('/api/orders/verify-qr', authenticate, authorize(['vendor', 'admin']), async (req: AuthRequest, res: Response) => {
  const { qrCode } = req.body;
  if (!qrCode) return res.status(400).json({ error: 'QR Code is required' });

  try {
    const pool = await getPool();

    // Look up the order by QR code
    const findReq = pool.request();
    findReq.input('qr_code', sql.NVarChar(255), qrCode);
    const findResult = await findReq.query(`
      SELECT o.*, u.name as user_name
      FROM orders o
      JOIN users u ON o.user_id = u.id
      WHERE o.qr_code = @qr_code
    `);
    const order: any = findResult.recordset[0];

    if (!order) {
      return res.status(404).json({ error: 'Order not found' });
    }

    if (order.status === 'completed') {
      return res.status(400).json({ error: 'Order already completed', order });
    }

    if (order.status !== 'paid') {
      return res.status(400).json({ error: 'Order not paid yet', order });
    }

    // Automatically complete it if found and valid
    const updateReq = pool.request();
    updateReq.input('id', sql.Int, order.id);
    await updateReq.query("UPDATE orders SET status = 'completed' WHERE id = @id");

    res.json({ success: true, order });
  } catch (err: any) {
    console.error('Verify QR error:', err);
    res.status(500).json({ error: 'Failed to verify QR code' });
  }
});

// Vendor: Fulfill Order
app.post('/api/orders/:id/complete', authenticate, authorize(['vendor', 'admin']), async (req: AuthRequest, res: Response) => {
  try {
    const pool = await getPool();
    const request = pool.request();
    request.input('id', sql.Int, parseInt(req.params.id, 10));
    await request.query("UPDATE orders SET status = 'completed' WHERE id = @id");

    // Send push notification to the employee who placed the order
    const orderReq = pool.request();
    orderReq.input('id', sql.Int, parseInt(req.params.id, 10));
    const orderResult = await orderReq.query(
      'SELECT user_id, id FROM orders WHERE id = @id',
    );
    const order = orderResult.recordset[0];
    if (order) {
      sendPushToUser(order.user_id, {
        title: '✅ Order Ready!',
        body: `Your order #ORD-${order.id} is ready for pickup. Come collect it now!`,
        tag: `order-ready-${order.id}`,
        url: '/',
      }).catch(() => {}); // fire-and-forget
    }

    res.json({ success: true });
  } catch (err: any) {
    console.error('Complete order error:', err);
    res.status(500).json({ error: 'Failed to complete order' });
  }
});

// Reports
app.get('/api/reports/sales', authenticate, authorize(['admin']), async (req: AuthRequest, res: Response) => {
  try {
    const pool = await getPool();
    const request = pool.request();
    const result = await request.query(`
      SELECT CAST(created_at AS DATE) as date, SUM(total_amount) as total
      FROM orders
      WHERE status IN ('paid', 'completed')
      GROUP BY CAST(created_at AS DATE)
    `);
    res.json(result.recordset);
  } catch (err: any) {
    console.error('Sales report error:', err);
    res.status(500).json({ error: 'Failed to retrieve sales report' });
  }
});

// Settings
app.get('/api/settings', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const pool = await getPool();
    const request = pool.request();
    const result = await request.query('SELECT * FROM settings');
    const settingsMap = result.recordset.reduce((acc: any, curr: any) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});
    res.json(settingsMap);
  } catch (err: any) {
    console.error('Get settings error:', err);
    res.status(500).json({ error: 'Failed to retrieve settings' });
  }
});

app.put('/api/settings', authenticate, authorize(['admin']), async (req, res) => {
  const updates = req.body;
  try {
    await withTransaction(async (transaction) => {
      for (const [key, value] of Object.entries(updates)) {
        const mergeReq = transaction.request();
        mergeReq.input('key', sql.NVarChar(255), key);
        mergeReq.input('value', sql.NVarChar(sql.MAX), String(value));
        await mergeReq.query(`
          MERGE settings AS target
          USING (SELECT @key AS [key], @value AS value) AS source ON target.[key] = source.[key]
          WHEN MATCHED THEN UPDATE SET target.value = source.value
          WHEN NOT MATCHED THEN INSERT ([key], value) VALUES (source.[key], source.value);
        `);
      }
    });
    res.json({ success: true });
  } catch (err: any) {
    console.error('Update settings error:', err);
    res.status(500).json({ error: 'Failed to update settings' });
  }
});

app.get('/api/settings/db-stats', authenticate, authorize(['admin']), async (req, res) => {
  try {
    const pool = await getPool();

    const usersReq = pool.request();
    const usersResult = await usersReq.query('SELECT COUNT(*) as count FROM users');

    const menuReq = pool.request();
    const menuResult = await menuReq.query('SELECT COUNT(*) as count FROM menu_items');

    const ordersReq = pool.request();
    const ordersResult = await ordersReq.query('SELECT COUNT(*) as count FROM orders');

    const invReq = pool.request();
    const invResult = await invReq.query('SELECT COUNT(*) as count FROM inventory_logs');

    const stats = {
      users: usersResult.recordset[0].count,
      menu_items: menuResult.recordset[0].count,
      orders: ordersResult.recordset[0].count,
      inventory_logs: invResult.recordset[0].count,
    };
    res.json(stats);
  } catch (err: any) {
    console.error('Get db-stats error:', err);
    res.status(500).json({ error: 'Failed to retrieve database stats' });
  }
});

app.get('/api/settings/db-export', authenticate, authorize(['admin']), async (req, res) => {
  const allowedTables = ['users', 'menu_items', 'orders', 'order_items', 'inventory_logs', 'settings'];
  try {
    const pool = await getPool();
    const data: any = {};
    for (const table of allowedTables) {
      // Table name is safe — validated against the hardcoded allowlist above
      const tableReq = pool.request();
      const tableResult = await tableReq.query(`SELECT * FROM ${table}`);
      data[table] = tableResult.recordset;
    }
    res.json(data);
  } catch (err: any) {
    console.error('DB export error:', err);
    res.status(500).json({ error: 'Failed to export database' });
  }
});

// --- Vite Middleware ---
async function startServer() {
  // ── Ensure push_subscriptions table exists ──────────────────────────────
  try {
    const pool = await getPool();
    await pool.request().query(`
      IF NOT EXISTS (
        SELECT 1 FROM INFORMATION_SCHEMA.TABLES
        WHERE TABLE_NAME = 'push_subscriptions'
      )
      BEGIN
        CREATE TABLE push_subscriptions (
          id          INT IDENTITY(1,1) PRIMARY KEY,
          user_id     INT NOT NULL,
          endpoint    NVARCHAR(500) NOT NULL UNIQUE,
          p256dh      NVARCHAR(500) NOT NULL,
          auth        NVARCHAR(200) NOT NULL,
          created_at  DATETIME DEFAULT GETDATE(),
          updated_at  DATETIME DEFAULT GETDATE(),
          FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
        )
      END
    `);
    console.log('[db] push_subscriptions table ready.');
  } catch (err) {
    console.error('[db] Failed to create push_subscriptions table:', err);
  }

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const HTTP_PORT = 3000;
  const HTTPS_PORT = 3443;

  // Generate a self-signed certificate with proper SANs for Chrome compatibility
  const certPath = path.join(process.cwd(), '.cert');
  const keyFile = path.join(certPath, 'key.pem');
  const certFile = path.join(certPath, 'cert.pem');

  if (!fs.existsSync(certPath)) fs.mkdirSync(certPath, { recursive: true });

  if (!fs.existsSync(keyFile) || !fs.existsSync(certFile)) {
    console.log('[ssl] Generating self-signed certificate...');
    const keys = forge.pki.rsa.generateKeyPair(2048);
    const cert = forge.pki.createCertificate();
    cert.publicKey = keys.publicKey;
    cert.serialNumber = '01';
    cert.validity.notBefore = new Date();
    cert.validity.notAfter = new Date();
    cert.validity.notAfter.setFullYear(cert.validity.notBefore.getFullYear() + 1);

    const attrs = [
      { name: 'commonName', value: 'localhost' },
      { name: 'organizationName', value: 'CanteenFlow Dev' },
    ];
    cert.setSubject(attrs);
    cert.setIssuer(attrs);
    cert.setExtensions([
      { name: 'basicConstraints', cA: true },
      { name: 'keyUsage', keyCertSign: true, digitalSignature: true, nonRepudiation: true, keyEncipherment: true, dataEncipherment: true },
      { name: 'extKeyUsage', serverAuth: true },
      { name: 'subjectAltName', altNames: [
        { type: 2, value: 'localhost' },
        { type: 7, ip: '127.0.0.1' },
      ]},
    ]);
    cert.sign(keys.privateKey, forge.md.sha256.create());

    fs.writeFileSync(keyFile, forge.pki.privateKeyToPem(keys.privateKey));
    fs.writeFileSync(certFile, forge.pki.certificateToPem(cert));
    console.log('[ssl] Certificate generated at .cert/');
  }

  const httpsServer = https.createServer(
    { key: fs.readFileSync(keyFile), cert: fs.readFileSync(certFile) },
    app
  );

  httpsServer.listen(HTTPS_PORT, '0.0.0.0', () => {
    console.log(`HTTPS server running on https://localhost:${HTTPS_PORT}`);
    console.log(`Access from phone: https://<your-local-ip>:${HTTPS_PORT}`);
    console.log(`(Accept the self-signed certificate warning in your browser)`);
  });

  // Also keep HTTP for backward compatibility
  http.createServer(app).listen(HTTP_PORT, '0.0.0.0', () => {
    console.log(`HTTP  server running on http://localhost:${HTTP_PORT}`);
  });
}

startServer();
