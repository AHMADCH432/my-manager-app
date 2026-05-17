import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import db, { initDb } from './server/db.js';
import { generateOTP, sendEmailOTP, sendWhatsAppOTP } from './server/verification.js';
import cron from 'node-cron';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { subMonths, format, startOfMonth, endOfMonth, eachDayOfInterval, addDays, subDays } from 'date-fns';
import { GoogleGenAI, Type } from "@google/genai";

// Initialize Gemini
const ai = new GoogleGenAI({ 
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    }
  }
});

// --- CLEANUP CRON JOB (Every 15 mins) ---
cron.schedule('*/15 * * * *', () => {
  const now = new Date().toISOString();
  db.prepare('DELETE FROM email_verifications WHERE expires_at < ?').run(now);
  db.prepare('DELETE FROM whatsapp_verifications WHERE expires_at < ?').run(now);
  console.log('Cleaned up expired OTPs');
});

async function startServer() {
  const app = express();
  const PORT = 3000;
  const JWT_SECRET = process.env.JWT_SECRET || 'choudhary_manager_secret_key';

  if (!process.env.JWT_SECRET && process.env.NODE_ENV === 'production') {
    console.error('FATAL: JWT_SECRET environment variable is missing in production.');
    process.exit(1);
  }

  app.use(cors({
    origin: true,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
    exposedHeaders: ['Authorization']
  }));

  app.use((req, res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
    // Chrome and modern browsers security headers
    res.header('X-Content-Type-Options', 'nosniff');
    res.header('X-Frame-Options', 'DENY');
    res.header('X-XSS-Protection', '1; mode=block');
    res.header('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    
    // Cross-Origin Isolation (Chrome specific)
    // These allow fine-grained control over resource sharing
    res.header('Cross-Origin-Resource-Policy', 'cross-origin');
    // Note: COEP require-corp can break some external assets if not configured correctly, 
    // but users often want it for high-security contexts.
    res.header('Cross-Origin-Embedder-Policy', 'unsafe-none'); 
    res.header('Cross-Origin-Opener-Policy', 'same-origin');

    // Ensure no cookies are used - strictly JWT in headers
    res.header('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.header('Pragma', 'no-cache');
    res.header('Expires', '0');
    
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  // Handle preflight requests
  app.options('*', cors());
  app.use(express.json());

  // --- HEALTH CHECK ---
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  // Set up storage for receipt uploads
  const storage = multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
      cb(null, Date.now() + '-' + file.originalname);
    }
  });
  const upload = multer({ storage });

  // Initialize database
  if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
  }
  if (!fs.existsSync('uploads/avatars')) {
    fs.mkdirSync('uploads/avatars', { recursive: true });
  }
  initDb();

  // Serve uploads directory
  app.use('/uploads', express.static(path.join(process.cwd(), 'uploads')));

  // --- AUTH MIDDLEWARE ---
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.sendStatus(401);

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.sendStatus(403);
      
      const dbUser = db.prepare('SELECT is_active FROM users WHERE id = ?').get(user.id) as any;
      if (dbUser && dbUser.is_active === 0) {
        return res.status(403).json({ error: 'Account is deactivated' });
      }
      
      req.user = user;
      next();
    });
  };

  const isAdmin = (req: any, res: any, next: any) => {
    if (req.user && (req.user.is_admin === 1 || req.user.role === 'admin')) {
      next();
    } else {
      res.status(403).json({ error: 'Access denied. Admin only.' });
    }
  };

  const logAudit = (adminId: number, action: string, target_type?: string, target_id?: number, details?: string, ip?: string) => {
    try {
      db.prepare('INSERT INTO audit_logs (adminId, action, target_type, target_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)')
        .run(adminId, action, target_type || null, target_id || null, details || null, ip || null);
    } catch (err) {
      console.error('Failed to log audit:', err);
    }
  };

  // Configure avatar upload
  const avatarStorage = multer.diskStorage({
    destination: './uploads/avatars/',
    filename: (req: any, file, cb) => {
      cb(null, `user_${req.user.id}_${Date.now()}${path.extname(file.originalname)}`);
    }
  });
  const uploadAvatar = multer({ 
    storage: avatarStorage, 
    limits: { fileSize: 5 * 1024 * 1024 } 
  });

  // --- PUBLIC CONFIG ---
  app.get('/api/config/public', (req, res) => {
    const keys = ['LOGO_BG_COLOR', 'LOGO_TEXT_COLOR', 'APP_NAME', 'APP_LOGO_URL', 'LOGO_SHAPE'];
    const placeholders = keys.map(() => '?').join(',');
    const config = db.prepare(`SELECT * FROM app_config WHERE key IN (${placeholders})`).all(keys);
    
    const configMap = config.reduce((acc: any, curr: any) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {
      LOGO_BG_COLOR: '#f59e0b', // Default amber
      LOGO_TEXT_COLOR: '#0f172a', // Default slate-900
      APP_NAME: 'MY MANAGER',
      APP_LOGO_URL: null,
      LOGO_SHAPE: 'square'
    });
    res.json(configMap);
  });

  // --- AUTH ROUTES ---
  app.post('/api/auth/register', async (req, res) => {
    const { username, email, password, name } = req.body;
    try {
      const hashedPassword = await bcrypt.hash(password, 10);
      const result = db.prepare('INSERT INTO users (username, name, email, password, role, is_admin) VALUES (?, ?, ?, ?, ?, ?)').run(username, name || username, email, hashedPassword, 'user', 0);
      const userId = result.lastInsertRowid;
      const isAdminFlag = false;
      const token = jwt.sign({ id: userId, username, email, role: 'user', is_admin: isAdminFlag }, JWT_SECRET);
      res.json({ token, email, is_admin: isAdminFlag, user: { id: userId, username, name: name || username, email, role: 'user', is_admin: 0 } });
    } catch (error) {
      res.status(400).json({ error: 'Username or email already exists' });
    }
  });

  app.post('/api/auth/login', async (req, res) => {
    const { username, password } = req.body;
    console.log(`Login attempt for: ${username}`);
    // Allow login by either username or email
    const user = db.prepare('SELECT * FROM users WHERE LOWER(username) = LOWER(?) OR LOWER(email) = LOWER(?)').get(username, username) as any;
    
    if (!user) {
      console.log(`User not found: ${username}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const passwordMatch = await bcrypt.compare(password, user.password);
    if (!passwordMatch) {
      console.log(`Password mismatch for: ${username}`);
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Reactivate if deactivated
    if (user.is_active === 0) {
      db.prepare('UPDATE users SET is_active = 1, deactivated_at = NULL WHERE id = ?').run(user.id);
    }
    
    // Update last login
    db.prepare('UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?').run(user.id);
    
    const isAdminFlag = user.is_admin === 1;
    const token = jwt.sign({ 
      id: user.id, 
      username: user.username, 
      email: user.email, 
      role: user.role, 
      is_admin: isAdminFlag 
    }, JWT_SECRET);
    
    res.json({ 
      token, 
      email: user.email, 
      is_admin: isAdminFlag,
      user: { 
        id: user.id, 
        username: user.username, 
        name: user.name,
        email: user.email, 
        role: user.role, 
        is_admin: user.is_admin,
        avatar_url: user.avatar_url,
        is_active: user.is_active
      } 
    });
  });

  // --- DUAL-FACTOR AUTH VERIFICATION ---

  // 1. Send Email OTP
  // --- PROFILE ROUTES ---
  app.get('/api/user/profile', authenticateToken, (req: any, res) => {
    const user = db.prepare(`
      SELECT id, username, name, email, avatar_url, created_at, is_active, role 
      FROM users WHERE id = ?
    `).get(req.user.id);
    res.json(user);
  });

  app.put('/api/user/profile', authenticateToken, (req: any, res) => {
    const { username, email, name } = req.body;
    try {
      db.prepare('UPDATE users SET username = ?, name = ?, email = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
        .run(username, name, email, req.user.id);
      res.json({ success: true, message: 'Profile updated' });
    } catch (err) {
      res.status(400).json({ error: 'Username or email already taken' });
    }
  });

  app.put('/api/user/change-password', authenticateToken, async (req: any, res) => {
    const { currentPassword, newPassword } = req.body;
    const user = db.prepare('SELECT password FROM users WHERE id = ?').get(req.user.id) as any;
    
    if (user.password && !await bcrypt.compare(currentPassword, user.password)) {
      return res.status(401).json({ error: 'Current password is incorrect' });
    }
    
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, req.user.id);
    res.json({ success: true, message: 'Password changed' });
  });

  app.post('/api/user/upload-avatar', authenticateToken, uploadAvatar.single('avatar'), (req: any, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    const avatarUrl = `/uploads/avatars/${req.file.filename}`;
    
    // Delete old avatar if exists
    const user = db.prepare('SELECT avatar_url FROM users WHERE id = ?').get(req.user.id) as any;
    if (user.avatar_url) {
      const oldPath = path.join(process.cwd(), user.avatar_url);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    db.prepare('UPDATE users SET avatar_url = ? WHERE id = ?').run(avatarUrl, req.user.id);
    res.json({ success: true, avatar_url: avatarUrl });
  });

  app.delete('/api/user/avatar', authenticateToken, (req: any, res) => {
    const user = db.prepare('SELECT avatar_url FROM users WHERE id = ?').get(req.user.id) as any;
    if (user.avatar_url) {
      const filePath = path.join(process.cwd(), user.avatar_url);
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
    db.prepare('UPDATE users SET avatar_url = NULL WHERE id = ?').run(req.user.id);
    res.json({ success: true });
  });

  app.post('/api/user/deactivate', authenticateToken, (req: any, res) => {
    db.prepare('UPDATE users SET is_active = 0, deactivated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(req.user.id);
    res.json({ success: true, message: 'Account deactivated' });
  });

  app.post('/api/user/reactivate', authenticateToken, (req: any, res: any) => {
    db.prepare('UPDATE users SET is_active = 1, deactivated_at = NULL WHERE id = ?')
      .run(req.user.id);
    res.json({ success: true, message: 'Account reactivated' });
  });

  app.delete('/api/user/account', authenticateToken, (req: any, res) => {
    const userId = req.user.id;
    
    // Delete all user data in a transaction
    const deleteOp = db.transaction(() => {
      // Delete avatar file
      const user = db.prepare('SELECT avatar_url FROM users WHERE id = ?').get(userId) as any;
      if (user && user.avatar_url) {
        const filePath = path.join(process.cwd(), user.avatar_url);
        if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
      }

      db.prepare('DELETE FROM transactions WHERE userId = ?').run(userId);
      db.prepare('DELETE FROM accounts WHERE userId = ?').run(userId);
      db.prepare('DELETE FROM categories WHERE userId = ?').run(userId);
      db.prepare('DELETE FROM date_notes WHERE userId = ?').run(userId);
      db.prepare('DELETE FROM user_settings WHERE userId = ?').run(userId);
      db.prepare('DELETE FROM system_logs WHERE userId = ?').run(userId);
      db.prepare('DELETE FROM users WHERE id = ?').run(userId);
    });
    
    deleteOp();
    res.json({ success: true });
  });

  // --- ACCOUNTS ROUTES ---
  app.get('/api/accounts', authenticateToken, (req: any, res) => {
    const accounts = db.prepare('SELECT * FROM accounts WHERE userId = ?').all(req.user.id);
    res.json(accounts);
  });
  
  app.get('/api/accounts/:id', authenticateToken, (req: any, res) => {
    const account = db.prepare('SELECT * FROM accounts WHERE id = ? AND userId = ?').get(req.params.id, req.user.id);
    if (!account) return res.status(404).json({ error: 'Account not found' });
    res.json(account);
  });
  
  app.post('/api/accounts', authenticateToken, (req: any, res) => {
    const { name, type, balance, currency, color, account_number, classification, icon } = req.body;
    const result = db.prepare(`
      INSERT INTO accounts (userId, name, type, balance, currency, color, account_number, classification, icon) 
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(req.user.id, name, type, balance || 0, currency || 'USD', color || '#3b82f6', account_number, classification, icon);
    res.json({ id: result.lastInsertRowid, ...req.body });
  });
  
  app.put('/api/accounts/:id', authenticateToken, (req: any, res) => {
    const { name, type, balance, currency, color, account_number, classification, icon } = req.body;
    db.prepare(`
      UPDATE accounts 
      SET name = ?, type = ?, balance = ?, currency = ?, color = ?, account_number = ?, classification = ?, icon = ?
      WHERE id = ? AND userId = ?
    `).run(name, type, balance, currency, color, account_number, classification, icon, req.params.id, req.user.id);
    res.json({ success: true });
  });
  
  app.delete('/api/accounts/:id', authenticateToken, (req: any, res) => {
    db.prepare('DELETE FROM accounts WHERE id = ? AND userId = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  // --- GROUP EXPENSES ROUTES ---
  app.get('/api/groups', authenticateToken, (req: any, res) => {
    const groups = db.prepare('SELECT * FROM groups WHERE userId = ?').all(req.user.id);
    res.json(groups);
  });

  app.post('/api/groups', authenticateToken, (req: any, res) => {
    const { title } = req.body;
    const result = db.prepare('INSERT INTO groups (userId, title) VALUES (?, ?)')
      .run(req.user.id, title);
    res.json({ id: result.lastInsertRowid, title });
  });

  app.get('/api/groups/:id/members', authenticateToken, (req: any, res) => {
    const members = db.prepare('SELECT * FROM group_members WHERE groupId = ?').all(req.params.id);
    res.json(members);
  });

  app.post('/api/groups/:id/members', authenticateToken, (req: any, res) => {
    const { name, email, phone } = req.body;
    const count = db.prepare('SELECT COUNT(*) as count FROM group_members WHERE groupId = ?').get(req.params.id) as { count: number };
    if (count.count >= 10) return res.status(400).json({ error: 'Group limit of 10 persons reached' });
    
    const result = db.prepare('INSERT INTO group_members (groupId, name, email, phone) VALUES (?, ?, ?, ?)')
      .run(req.params.id, name, email, phone);
    res.json({ id: result.lastInsertRowid, name, email, phone });
  });

  app.get('/api/groups/:id/expenses', authenticateToken, (req: any, res) => {
    const expenses = db.prepare(`
      SELECT e.*, m.name as paidByName 
      FROM group_expenses e
      LEFT JOIN group_members m ON e.paidByMemberId = m.id
      WHERE e.groupId = ?
      ORDER BY e.date DESC
    `).all(req.params.id);
    
    const expensesWithSplits = expenses.map((e: any) => {
      const splits = db.prepare(`
        SELECT s.*, m.name as memberName 
        FROM group_expense_splits s
        LEFT JOIN group_members m ON s.memberId = m.id
        WHERE s.expenseId = ?
      `).all(e.id);
      return { ...e, splits };
    });
    
    res.json(expensesWithSplits);
  });

  app.post('/api/groups/:id/expenses', authenticateToken, (req: any, res) => {
    const { title, total_amount, date, paidByMemberId, splits } = req.body;
    
    const transaction = db.transaction(() => {
      const expense = db.prepare(`
        INSERT INTO group_expenses (groupId, paidByMemberId, title, total_amount, date) 
        VALUES (?, ?, ?, ?, ?)
      `).run(req.params.id, paidByMemberId, title, total_amount, date || new Date().toISOString().split('T')[0]);
      
      const expenseId = expense.lastInsertRowid;
      
      for (const split of splits) {
        db.prepare(`
          INSERT INTO group_expense_splits (expenseId, memberId, amount) 
          VALUES (?, ?, ?)
        `).run(expenseId, split.memberId, split.amount);
      }
      return expenseId;
    });
    
    const expenseId = transaction();
    res.json({ id: expenseId });
  });

  app.put('/api/groups/:id/expenses/:expenseId', authenticateToken, (req: any, res) => {
    const { title, total_amount, date, paidByMemberId, splits } = req.body;
    const { expenseId } = req.params;

    const transaction = db.transaction(() => {
      // Update expense
      db.prepare(`
        UPDATE group_expenses 
        SET paidByMemberId = ?, title = ?, total_amount = ?, date = ?
        WHERE id = ?
      `).run(paidByMemberId, title, total_amount, date, expenseId);

      // Delete old splits
      db.prepare('DELETE FROM group_expense_splits WHERE expenseId = ?').run(expenseId);

      // Add new splits
      for (const split of splits) {
        db.prepare(`
          INSERT INTO group_expense_splits (expenseId, memberId, amount) 
          VALUES (?, ?, ?)
        `).run(expenseId, split.memberId, split.amount);
      }
    });

    transaction();
    res.json({ success: true });
  });

  app.delete('/api/groups/:id/expenses/:expenseId', authenticateToken, (req: any, res) => {
    db.prepare('DELETE FROM group_expenses WHERE id = ?').run(req.params.expenseId);
    res.json({ success: true });
  });

  app.get('/api/groups/:id/balances', authenticateToken, (req: any, res) => {
    const groupId = req.params.id;
    const members = db.prepare('SELECT * FROM group_members WHERE groupId = ?').all(groupId) as any[];
    const expenses = db.prepare('SELECT * FROM group_expenses WHERE groupId = ?').all(groupId) as any[];
    
    // Calculate net balance for each member
    const balances: Record<number, number> = {};
    members.forEach(m => balances[m.id] = 0);

    expenses.forEach(e => {
      // Member who paid gets a positive balance for the total amount
      balances[e.paidByMemberId] += e.total_amount;
      
      // Get splits for this expense
      const splits = db.prepare('SELECT * FROM group_expense_splits WHERE expenseId = ?').all(e.id) as any[];
      splits.forEach(s => {
        // Everyone who owes money gets their balance reduced
        balances[s.memberId] -= s.amount;
      });
    });

    // Formulate who owes whom
    const membersList = members.map(m => ({
      id: m.id,
      name: m.name,
      balance: balances[m.id]
    }));

    // Settlement logic (Minimizing transactions)
    const payers = membersList.filter(m => m.balance < -0.01).sort((a, b) => a.balance - b.balance);
    const receivers = membersList.filter(m => m.balance > 0.01).sort((a, b) => b.balance - a.balance);
    
    const suggestedSettlements: any[] = [];
    let p = 0, r = 0;
    while (p < payers.length && r < receivers.length) {
      const payer = payers[p];
      const receiver = receivers[r];
      const amount = Math.min(Math.abs(payer.balance), receiver.balance);
      
      if (amount > 0.01) {
        suggestedSettlements.push({
          from: payer.name,
          fromId: payer.id,
          to: receiver.name,
          toId: receiver.id,
          amount: parseFloat(amount.toFixed(2))
        });
      }

      payer.balance += amount;
      receiver.balance -= amount;

      if (Math.abs(payer.balance) < 0.01) p++;
      if (Math.abs(receiver.balance) < 0.01) r++;
    }

    res.json({
      members: membersList.map(m => ({ ...m, balance: balances[m.id] })), // Re-fetch balances if needed or return original
      balances: membersList,
      suggestedSettlements
    });
  });

  app.delete('/api/groups/:id', authenticateToken, (req: any, res) => {
    db.prepare('DELETE FROM groups WHERE id = ? AND userId = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.post('/api/group-expenses/:id/clear', authenticateToken, (req: any, res) => {
    const { memberId } = req.body;
    db.prepare('UPDATE group_expense_splits SET is_cleared = 1 WHERE expenseId = ? AND memberId = ?')
      .run(req.params.id, memberId);
    res.json({ success: true });
  });

  // --- CATEGORIES ROUTES ---
  app.get('/api/categories', authenticateToken, (req: any, res) => {
    const categories = db.prepare('SELECT * FROM categories WHERE userId = ? OR userId IS NULL').all(req.user.id);
    res.json(categories);
  });

  // --- TRANSACTIONS ROUTES ---
  app.get('/api/transactions', authenticateToken, (req: any, res) => {
    const transactions = db.prepare(`
      SELECT t.*, c.name as categoryName, c.color as categoryColor, c.icon as categoryIcon, a.name as accountName, a.color as accountColor 
      FROM transactions t
      LEFT JOIN categories c ON t.categoryId = c.id
      LEFT JOIN accounts a ON t.accountId = a.id
      WHERE t.userId = ?
      ORDER BY t.date DESC
    `).all(req.user.id);
    
    // Attach tags
    const transactionsWithTags = transactions.map((t: any) => {
      const tags = db.prepare(`
        SELECT at.name 
        FROM transaction_tags tt
        JOIN ai_tags at ON tt.tagId = at.id
        WHERE tt.transactionId = ?
      `).all(t.id);
      return { ...t, tags: tags.map((tg: any) => tg.name) };
    });

    res.json(transactionsWithTags);
  });

  app.post('/api/transactions', authenticateToken, (req: any, res) => {
    const { accountId, categoryId, amount, type, date, merchant, notes, location, is_recurring, recurring_period, tags, attachmentId } = req.body;
    
    const trx = db.transaction(() => {
      const result = db.prepare(`
        INSERT INTO transactions (userId, accountId, categoryId, amount, type, date, merchant, notes, location, is_recurring, recurring_period)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(req.user.id, accountId, categoryId, amount, type, date, merchant, notes, location, is_recurring ? 1 : 0, recurring_period);
      
      const transactionId = result.lastInsertRowid;

      if (attachmentId) {
        db.prepare('UPDATE transaction_attachments SET transactionId = ? WHERE id = ? AND userId = ?')
          .run(transactionId, attachmentId, req.user.id);
      }

      if (tags && Array.isArray(tags)) {
        for (const tagName of tags) {
          let tag = db.prepare('SELECT id FROM ai_tags WHERE name = ?').get(tagName) as any;
          if (!tag) {
            const resTag = db.prepare('INSERT INTO ai_tags (name) VALUES (?)').run(tagName);
            tag = { id: resTag.lastInsertRowid };
          }
          db.prepare('INSERT INTO transaction_tags (transactionId, tagId) VALUES (?, ?)').run(transactionId, tag.id);
        }
      }

      // Update account balance
      const multiplier = type === 'expense' ? -1 : 1;
      db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run((amount as number) * multiplier, accountId);

      // Update user stats
      if (type === 'expense') {
        db.prepare('UPDATE users SET total_transactions = total_transactions + 1, total_spent = total_spent + ? WHERE id = ?').run(amount, req.user.id);
      } else {
        db.prepare('UPDATE users SET total_transactions = total_transactions + 1 WHERE id = ?').run(req.user.id);
      }

      return transactionId;
    });

    const transactionId = trx();
    res.json({ id: transactionId, ...req.body });
  });

  app.put('/api/transactions/:id', authenticateToken, (req: any, res) => {
    const { id } = req.params;
    const { accountId, categoryId, amount, type, date, merchant, notes, location, is_recurring, recurring_period, tags } = req.body;
    
    // Get old transaction to adjust account balances
    const oldTransaction = db.prepare('SELECT * FROM transactions WHERE id = ? AND userId = ?').get(id, req.user.id) as any;
    if (!oldTransaction) return res.status(404).json({ error: 'Transaction not found' });

    const trx = db.transaction(() => {
      // Revert old balance
      const oldMultiplier = oldTransaction.type === 'expense' ? 1 : -1;
      db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run((oldTransaction.amount as number) * oldMultiplier, oldTransaction.accountId);

      // Update transaction
      db.prepare(`
        UPDATE transactions 
        SET accountId = ?, categoryId = ?, amount = ?, type = ?, date = ?, merchant = ?, notes = ?, location = ?, is_recurring = ?, recurring_period = ?
        WHERE id = ? AND userId = ?
      `).run(accountId, categoryId, amount, type, date, merchant, notes, location, (is_recurring ? 1 : 0), recurring_period, id, req.user.id);

      // Handle tags
      if (tags && Array.isArray(tags)) {
        db.prepare('DELETE FROM transaction_tags WHERE transactionId = ?').run(id);
        for (const tagName of tags) {
          let tag = db.prepare('SELECT id FROM ai_tags WHERE name = ?').get(tagName) as any;
          if (!tag) {
            const resTag = db.prepare('INSERT INTO ai_tags (name) VALUES (?)').run(tagName);
            tag = { id: resTag.lastInsertRowid };
          }
          db.prepare('INSERT INTO transaction_tags (transactionId, tagId) VALUES (?, ?)').run(id, tag.id);
        }
      }

      // Apply new balance
      const newMultiplier = type === 'expense' ? -1 : 1;
      db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run((amount as number) * newMultiplier, accountId);
    });

    trx();
    res.json({ success: true });
  });

  // --- ANALYTICS ---
  app.get('/api/analytics/summary', authenticateToken, (req: any, res) => {
    const userId = req.user.id;
    
    // Basic summary
    const summary = db.prepare(`
      SELECT 
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as totalIncome,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as totalExpenses,
        SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END) as netWorth
      FROM transactions 
      WHERE userId = ?
    `).get(userId) as any;

    // Monthly Trend (Last 6 months)
    const trend = db.prepare(`
      SELECT 
        strftime('%Y-%m', date) as month,
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expense
      FROM transactions 
      WHERE userId = ?
      GROUP BY month
      ORDER BY month DESC
      LIMIT 6
    `).all(userId);

    // Category Breakdown (Top categories by expense)
    const categories = db.prepare(`
      SELECT 
        c.name,
        SUM(t.amount) as value
      FROM transactions t
      JOIN categories c ON c.id = t.categoryId
      WHERE t.userId = ? AND t.type = 'expense'
      GROUP BY c.id
      ORDER BY value DESC
      LIMIT 5
    `).all(userId);

    res.json({
      ...summary,
      trend: trend.reverse(),
      categories
    });
  });

  // --- ADMIN ROUTES ---
  // --- ADMIN ROUTES PREFIX PROTECTION ---
  app.use('/api/admin', authenticateToken, isAdmin);

  app.get('/api/admin/users', (req: any, res: any) => {
    const users = db.prepare(`
      SELECT u.id, u.username as name, u.email, u.role, u.is_admin, u.created_at, u.last_login,
             COUNT(t.id) as transaction_count,
             SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END) as total_spent,
             SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END) as total_income
      FROM users u
      LEFT JOIN transactions t ON t.userId = u.id
      GROUP BY u.id
      ORDER BY u.created_at DESC
    `).all();
    res.json(users);
  });

  app.get('/api/admin/users/:id', (req: any, res: any) => {
    const user = db.prepare(`
      SELECT u.*, 
             (SELECT COUNT(*) FROM transactions WHERE userId = u.id) as transaction_count,
             (SELECT SUM(amount) FROM transactions WHERE userId = u.id AND type = 'expense') as total_expenses,
             (SELECT SUM(amount) FROM transactions WHERE userId = u.id AND type = 'income') as total_income
      FROM users u WHERE u.id = ?
    `).get(req.params.id);
    res.json(user);
  });

  app.post('/api/admin/users/:id/suspend', (req: any, res: any) => {
    const { suspended } = req.body;
    db.prepare('UPDATE users SET is_suspended = ? WHERE id = ?').run(suspended ? 1 : 0, req.params.id);
    logAudit(req.user.id, suspended ? 'SUSPEND_USER' : 'UNSUSPEND_USER', 'user', parseInt(req.params.id), `Suspended state set to ${suspended}`);
    res.json({ success: true });
  });

  app.post('/api/admin/users/:id/verify', (req: any, res: any) => {
    const { status } = req.body; // pending, verified, rejected
    db.prepare('UPDATE users SET kyc_status = ? WHERE id = ?').run(status, req.params.id);
    logAudit(req.user.id, 'VERIFY_USER', 'user', parseInt(req.params.id), `KYC status set to ${status}`);
    res.json({ success: true });
  });

  app.put('/api/admin/users/:id/role', (req: any, res: any) => {
    const { role, is_admin } = req.body;
    const final_is_admin = is_admin !== undefined ? (is_admin ? 1 : 0) : (role === 'admin' ? 1 : 0);
    const final_role = role || (final_is_admin === 1 ? 'admin' : 'user');
    
    db.prepare('UPDATE users SET role = ?, is_admin = ? WHERE id = ?').run(final_role, final_is_admin, req.params.id);
    logAudit(req.user.id, 'UPDATE_USER_ROLE', 'user', parseInt(req.params.id), `Role: ${final_role}, is_admin: ${final_is_admin}`);
    res.json({ success: true });
  });

  app.delete('/api/admin/users/:id', (req: any, res: any) => {
    const { id } = req.params;
    if (parseInt(id) === req.user.id) {
      return res.status(400).json({ error: 'Cannot delete yourself' });
    }
    
    // Use transaction for safety
    const deleteOp = db.transaction(() => {
      db.prepare('DELETE FROM transactions WHERE userId = ?').run(id);
      db.prepare('DELETE FROM accounts WHERE userId = ?').run(id);
      db.prepare('DELETE FROM categories WHERE userId = ?').run(id);
      db.prepare('DELETE FROM user_settings WHERE userId = ?').run(id);
      db.prepare('DELETE FROM users WHERE id = ?').run(id);
    });
    
    deleteOp();
    logAudit(req.user.id, 'DELETE_USER', 'user', parseInt(id), 'Full account deletion');
    res.json({ success: true });
  });

  app.get('/api/admin/stats', (req: any, res: any) => {
    const stats = {
      total_users: (db.prepare('SELECT COUNT(*) as count FROM users').get() as any).count,
      total_transactions: (db.prepare('SELECT COUNT(*) as count FROM transactions').get() as any).count,
      total_expenses: (db.prepare("SELECT SUM(amount) as total FROM transactions WHERE type = 'expense'").get() as any).total || 0,
      total_income: (db.prepare("SELECT SUM(amount) as total FROM transactions WHERE type = 'income'").get() as any).total || 0,
      active_users_today: (db.prepare("SELECT COUNT(*) as count FROM users WHERE last_login > datetime('now', '-1 day')").get() as any).count,
      active_users_month: (db.prepare("SELECT COUNT(*) as count FROM users WHERE last_login > datetime('now', '-30 days')").get() as any).count,
      total_groups: (db.prepare('SELECT COUNT(*) as count FROM groups').get() as any).count,
      pending_support: (db.prepare("SELECT COUNT(*) as count FROM support_tickets WHERE status = 'open'").get() as any).count,
      fraud_alerts: (db.prepare("SELECT COUNT(*) as count FROM fraud_alerts WHERE status = 'pending'").get() as any).count,
      db_size: fs.existsSync('database.sqlite') ? `${(fs.statSync('database.sqlite').size / 1024 / 1024).toFixed(2)} MB` : 'N/A',
      user_growth: db.prepare(`
        SELECT strftime('%Y-%m-%d', created_at) as date, COUNT(*) as count 
        FROM users 
        WHERE created_at > datetime('now', '-30 days') 
        GROUP BY date ORDER BY date ASC
      `).all(),
      transaction_volume: db.prepare(`
        SELECT strftime('%Y-%m-%d', date) as date, SUM(amount) as volume 
        FROM transactions 
        WHERE date > date('now', '-30 days')
        GROUP BY date ORDER BY date ASC
      `).all(),
      top_categories: db.prepare(`
        SELECT c.name, SUM(t.amount) as total 
        FROM transactions t 
        JOIN categories c ON c.id = t.categoryId 
        WHERE t.type = 'expense' 
        GROUP BY c.name 
        ORDER BY total DESC LIMIT 5
      `).all(),
      recent_activity: db.prepare(`
        SELECT u.username as name, u.email, t.amount, t.merchant as counterparty, t.date, t.type
        FROM transactions t 
        JOIN users u ON u.id = t.userId 
        ORDER BY t.created_at DESC LIMIT 10
      `).all(),
      recent_audit_logs: db.prepare(`
        SELECT a.*, u.username as admin_name 
        FROM audit_logs a 
        LEFT JOIN users u ON u.id = a.adminId 
        ORDER BY a.created_at DESC LIMIT 5
      `).all()
    };
    res.json(stats);
  });

  app.get('/api/admin/transactions', (req: any, res: any) => {
    const transactions = db.prepare(`
      SELECT t.*, u.username as user_name, u.email as user_email, c.name as category_name, a.name as account_name, t.merchant as counterparty
      FROM transactions t
      JOIN users u ON u.id = t.userId
      LEFT JOIN categories c ON c.id = t.categoryId
      LEFT JOIN accounts a ON a.id = t.accountId
      ORDER BY t.created_at DESC
      LIMIT 100
    `).all();
    res.json(transactions);
  });

  app.get('/api/admin/groups', (req: any, res: any) => {
    const groups = db.prepare(`
      SELECT g.*, u.username as creator_name,
             (SELECT COUNT(*) FROM group_members WHERE groupId = g.id) as member_count,
             (SELECT SUM(total_amount) FROM group_expenses WHERE groupId = g.id) as total_expenses
      FROM groups g
      JOIN users u ON u.id = g.userId
      ORDER BY g.created_at DESC
    `).all();
    res.json(groups);
  });

  app.get('/api/admin/support/tickets', (req: any, res: any) => {
    const tickets = db.prepare(`
      SELECT t.*, u.username, u.email 
      FROM support_tickets t 
      JOIN users u ON u.id = t.userId 
      ORDER BY t.created_at DESC
    `).all();
    res.json(tickets);
  });

  app.post('/api/admin/support/tickets/:id/reply', (req: any, res: any) => {
    const { message } = req.body;
    db.prepare('INSERT INTO support_messages (ticketId, senderId, message) VALUES (?, ?, ?)')
      .run(req.params.id, req.user.id, message);
    db.prepare("UPDATE support_tickets SET status = 'in-progress', updated_at = CURRENT_TIMESTAMP WHERE id = ?")
      .run(req.params.id);
    res.json({ success: true });
  });

  app.put('/api/admin/support/tickets/:id', (req: any, res: any) => {
    const { status, priority } = req.body;
    db.prepare('UPDATE support_tickets SET status = ?, priority = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?')
      .run(status, priority, req.params.id);
    res.json({ success: true });
  });

  app.get('/api/admin/fraud', (req: any, res: any) => {
    const alerts = db.prepare(`
      SELECT f.*, u.username, u.email 
      FROM fraud_alerts f 
      JOIN users u ON u.id = f.userId 
      ORDER BY f.created_at DESC
    `).all();
    res.json(alerts);
  });

  app.put('/api/admin/fraud/:id', (req: any, res: any) => {
    const { status } = req.body;
    db.prepare('UPDATE fraud_alerts SET status = ? WHERE id = ?').run(status, req.params.id);
    logAudit(req.user.id, 'RESOLVE_FRAUD', 'fraud_alert', parseInt(req.params.id), `Status set to ${status}`);
    res.json({ success: true });
  });

  app.get('/api/admin/disputes', (req: any, res: any) => {
    const disputes = db.prepare(`
      SELECT d.*, u.username, t.amount, t.merchant 
      FROM disputes d 
      JOIN users u ON u.id = d.userId 
      JOIN transactions t ON t.id = d.transactionId 
      ORDER BY d.created_at DESC
    `).all();
    res.json(disputes);
  });

  app.get('/api/admin/audit-logs', (req: any, res: any) => {
    const logs = db.prepare(`
      SELECT a.*, u.username as admin_name 
      FROM audit_logs a 
      JOIN users u ON u.id = a.adminId 
      ORDER BY a.created_at DESC LIMIT 200
    `).all();
    res.json(logs);
  });

  app.get('/api/admin/config', (req: any, res: any) => {
    const config = db.prepare('SELECT * FROM app_config').all();
    const configMap = config.reduce((acc: any, curr: any) => {
      acc[curr.key] = curr.value;
      return acc;
    }, {});
    res.json(configMap);
  });

  app.post('/api/admin/config', (req: any, res: any) => {
    const { key, value } = req.body;
    db.prepare('INSERT OR REPLACE INTO app_config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
      .run(key, value);
    logAudit(req.user.id, 'UPDATE_CONFIG', 'config', null, `Key: ${key}`);
    res.json({ success: true });
  });

  // Logo upload storage
  const logoStorage = multer.diskStorage({
    destination: './uploads/',
    filename: (req: any, file, cb) => {
      cb(null, `app_logo_${Date.now()}${path.extname(file.originalname)}`);
    }
  });
  const uploadLogo = multer({ 
    storage: logoStorage, 
    limits: { fileSize: 2 * 1024 * 1024 } // 2MB limit
  });

  app.post('/api/admin/config/logo', authenticateToken, isAdmin, uploadLogo.single('logo'), (req: any, res) => {
    if (!req.file) {
      return res.status(400).json({ error: 'No logo file uploaded' });
    }
    const logoUrl = `/uploads/${req.file.filename}`;
    
    // Check for existing logo and delete it if it's a file
    const existing = db.prepare('SELECT value FROM app_config WHERE key = ?').get('APP_LOGO_URL') as any;
    if (existing && existing.value && existing.value.startsWith('/uploads/app_logo_')) {
      const oldPath = path.join(process.cwd(), existing.value);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
    }

    db.prepare('INSERT OR REPLACE INTO app_config (key, value, updated_at) VALUES (?, ?, CURRENT_TIMESTAMP)')
      .run('APP_LOGO_URL', logoUrl);
    
    logAudit(req.user.id, 'UPDATE_LOGO', 'config', null, `New logo URL: ${logoUrl}`);
    res.json({ success: true, logo_url: logoUrl });
  });

  app.post('/api/admin/change-password', async (req: any, res: any) => {
    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters' });
    }
    
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    db.prepare('UPDATE users SET password = ? WHERE id = ?').run(hashedPassword, req.user.id);
    logAudit(req.user.id, 'CHANGE_ADMIN_PASSWORD', 'user', req.user.id, 'Admin changed their own password');
    res.json({ success: true, message: 'Admin password updated successfully' });
  });

  app.get('/api/admin/logs', (req: any, res: any) => {
    const logs = db.prepare(`
      SELECT l.*, u.username 
      FROM system_logs l 
      LEFT JOIN users u ON u.id = l.userId 
      ORDER BY l.created_at DESC LIMIT 100
    `).all();
    res.json(logs);
  });

  app.post('/api/admin/backup', (req: any, res: any) => {
    const backupPath = path.resolve(process.cwd(), `backups/backup_${Date.now()}.sqlite`);
    if (!fs.existsSync('backups')) {
      fs.mkdirSync('backups');
    }
    fs.copyFileSync(path.resolve(process.cwd(), 'database.sqlite'), backupPath);
    res.download(backupPath);
  });

  app.post('/api/admin/notify', (req: any, res: any) => {
    const { message, type } = req.body;
    db.prepare('INSERT INTO notifications (message, type) VALUES (?, ?)').run(message, type || 'info');
    res.json({ success: true });
  });

  app.post('/api/admin/deploy', (req: any, res: any) => {
    const { action } = req.body;
    logAudit(req.user.id, 'SYSTEM_DEPLOYMENT', 'system', null, `Triggered manual ${action || 're-deployment'}`);
    res.json({ success: true, message: `System ${action || 'deployment'} request received and logged.` });
  });

  app.get('/api/admin/backup/download', (req: any, res) => {
    const dbPath = path.resolve(process.cwd(), 'database.sqlite');
    if (fs.existsSync(dbPath)) {
      res.download(dbPath, `backup-${new Date().toISOString().split('T')[0]}.sqlite`);
    } else {
      res.status(404).json({ error: 'Database file not found' });
    }
  });

  // Seed sample data if no users exist
  const seedData = async () => {
    const userCount = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
    
    // Check if admin exists, if not create it
    const adminExists = db.prepare('SELECT id FROM users WHERE username = ?').get('admin');
    const adminHashed = await bcrypt.hash('admin123', 10);
    if (!adminExists) {
      db.prepare('INSERT INTO users (username, email, password, role, is_admin) VALUES (?, ?, ?, ?, ?)')
        .run('admin', 'admin@choudhary.com', adminHashed, 'admin', 1);
      console.log('Created default admin user');
    } else {
      // Force update password for admin
      db.prepare('UPDATE users SET password = ? WHERE username = ?').run(adminHashed, 'admin');
    }

    // Check if owner email exists as admin
    const ownerEmail = 'chudhary.enterprises432@gmail.com';
    const ownerExists = db.prepare('SELECT id FROM users WHERE email = ?').get(ownerEmail);
    const ownerHashed = await bcrypt.hash('admin123', 10);
    if (!ownerExists) {
      db.prepare('INSERT INTO users (username, email, password, role, is_admin) VALUES (?, ?, ?, ?, ?)')
        .run('owner', ownerEmail, ownerHashed, 'admin', 1);
      console.log('Created owner admin user');
    } else {
      // Just ensure rights are correct, don't force password update
      db.prepare('UPDATE users SET is_admin = ?, role = ? WHERE email = ?').run(1, 'admin', ownerEmail);
    }

    if (userCount.count === 0) {
      console.log('Seeding sample data...');
      
      const hashedPassword = await bcrypt.hash('demo123', 10);
      const userResult = db.prepare('INSERT INTO users (username, email, password, is_admin) VALUES (?, ?, ?, ?)')
        .run('demo', 'demo@example.com', hashedPassword, 0);
      const userId = userResult.lastInsertRowid;

      // Accounts
      const accounts = [
        ['Checking', 'Checking', 5000, '#10b981'],
        ['Savings', 'Savings', 12000, '#3b82f6'],
        ['Credit Card', 'Credit Card', -500, '#ef4444'],
        ['Cash', 'Cash', 200, '#f59e0b'],
        ['Investment', 'Investment', 15000, '#6366f1']
      ];
      const accIds: any[] = [];
      const accStmt = db.prepare('INSERT INTO accounts (userId, name, type, balance, color) VALUES (?, ?, ?, ?, ?)');
      for (const acc of accounts) {
        const res = accStmt.run(userId, acc[0], acc[1], acc[2], acc[3]);
        accIds.push(res.lastInsertRowid);
      }

      // Categories
      const categories = db.prepare('SELECT * FROM categories').all() as any[];
      const expenseCats = categories.filter(c => c.type === 'expense');
      const incomeCats = categories.filter(c => c.type === 'income');

      // Tags
      const tags = db.prepare('SELECT * FROM ai_tags').all() as any[];

      // Transactions (500 over 12 months)
      const transStmt = db.prepare(`
        INSERT INTO transactions (userId, accountId, categoryId, amount, type, date, merchant, notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const tagStmt = db.prepare('INSERT INTO transaction_tags (transactionId, tagId) VALUES (?, ?)');

      const now = new Date();
      for (let i = 0; i < 500; i++) {
         const randomDay = Math.floor(Math.random() * 365);
         const date = format(subDays(now, randomDay), 'yyyy-MM-dd');
         const isIncome = Math.random() < 0.3; // 30% income
         const type = isIncome ? 'income' : 'expense';
         const category = isIncome ? incomeCats[Math.floor(Math.random() * incomeCats.length)] : expenseCats[Math.floor(Math.random() * expenseCats.length)];
         const amount = isIncome ? (Math.random() * 3000 + 500).toFixed(2) : (Math.random() * 150 + 5).toFixed(2);
         const accountId = accIds[Math.floor(Math.random() * accIds.length)];
         const merchant = isIncome ? 'Employer' : ['Walmart', 'Starbucks', 'Shell', 'Amazon', 'Netflix', 'Uber', 'Gym', 'Landlord'][Math.floor(Math.random() * 8)];
         
         const res = transStmt.run(userId, accountId, category.id, amount, type, date, merchant, 'Sample transaction');
         
         // random tags (30%)
         if (Math.random() < 0.3) {
           tagStmt.run(res.lastInsertRowid, tags[Math.floor(Math.random() * tags.length)].id);
         }
      }
      console.log('Seeding complete.');
    }
  };
  await seedData();

  // --- TRANSACTIONS CRUD ---
  app.delete('/api/transactions/:id', authenticateToken, (req: any, res) => {
    const { id } = req.params;
    // Get transaction to update account balance back
    const t = db.prepare('SELECT * FROM transactions WHERE id = ? AND userId = ?').get(id, req.user.id) as any;
    if (!t) return res.status(404).json({ error: 'Not found' });
    
    const trx = db.transaction(() => {
      db.prepare('DELETE FROM transactions WHERE id = ?').run(id);
      const multiplier = t.type === 'expense' ? 1 : -1;
      db.prepare('UPDATE accounts SET balance = balance + ? WHERE id = ?').run((t.amount as number) * multiplier, t.accountId);
    });
    trx();
    res.json({ success: true });
  });

  app.get('/api/gallery', authenticateToken, (req: any, res) => {
    const receipts = db.prepare(`
      SELECT ta.*, t.merchant as transMerchant, t.amount as transAmount, t.date as transDate 
      FROM transaction_attachments ta
      LEFT JOIN transactions t ON ta.transactionId = t.id
      WHERE ta.userId = ?
      ORDER BY ta.created_at DESC
    `).all(req.user.id);
    res.json(receipts);
  });

  app.post('/api/gallery/upload', authenticateToken, upload.single('document'), (req: any, res) => {
    if (!req.file) return res.status(400).json({ error: 'No file' });
    
    const result = db.prepare(`
      INSERT INTO transaction_attachments (userId, filePath, fileName, fileType, fileSize)
      VALUES (?, ?, ?, ?, ?)
    `).run(req.user.id, `/uploads/${req.file.filename}`, req.file.originalname, req.file.mimetype, req.file.size);
    
    res.json({ id: result.lastInsertRowid, filePath: `/uploads/${req.file.filename}` });
  });

  app.post('/api/gallery/:id/analyze', authenticateToken, async (req: any, res: any) => {
    const { id } = req.params;
    const attachment = db.prepare('SELECT * FROM transaction_attachments WHERE id = ? AND userId = ?').get(id, req.user.id) as any;
    if (!attachment) return res.status(404).json({ error: 'Attachment not found' });

    try {
      const fullPath = path.join(process.cwd(), attachment.filePath);
      if (!fs.existsSync(fullPath)) throw new Error('File not found on disk');
      
      const fileBuffer = fs.readFileSync(fullPath);
      const base64 = fileBuffer.toString('base64');

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { inlineData: { data: base64, mimeType: attachment.fileType || "image/jpeg" } },
            { text: "Extract transaction details from this document. Identify if the merchant is a PERSON or a BUSINESS." }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              date: { type: Type.STRING, description: "YYYY-MM-DD format" },
              classification: { type: Type.STRING, enum: ["person", "merchant", "bank", "other"] },
              confidence: { type: Type.NUMBER }
            },
            required: ["merchant", "amount", "date", "classification"]
          }
        }
      });

      const data = JSON.parse(response.text || '{}');
      db.prepare('UPDATE transaction_attachments SET ocr_data = ? WHERE id = ?').run(JSON.stringify(data), id);
      res.json(data);
    } catch (err) {
      console.error('OCR Error:', err);
      res.status(500).json({ error: 'AI extraction failed' });
    }
  });

  app.delete('/api/gallery/:id', authenticateToken, (req: any, res) => {
    const { id } = req.params;
    const attachment = db.prepare('SELECT filePath FROM transaction_attachments WHERE id = ? AND userId = ?').get(id, req.user.id) as any;
    if (attachment) {
      const fullPath = path.join(process.cwd(), attachment.filePath.startsWith('/') ? attachment.filePath.substring(1) : attachment.filePath);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      db.prepare('DELETE FROM transaction_attachments WHERE id = ?').run(id);
    }
    res.json({ success: true });
  });

  app.post('/api/gallery/:id/link', authenticateToken, (req: any, res) => {
    const { id } = req.params;
    const { transactionId } = req.body;
    db.prepare('UPDATE transaction_attachments SET transactionId = ? WHERE id = ? AND userId = ?')
      .run(transactionId, id, req.user.id);
    res.json({ success: true });
  });

  app.post('/api/ai/suggest-tags', authenticateToken, async (req: any, res: any) => {
    const { merchant, notes } = req.body;
    if (!merchant) return res.status(400).json({ error: 'Merchant is required' });

    try {
      const prompt = `Identify 3-5 short, relevant tags for a transaction with merchant "${merchant}" and notes "${notes || ''}". Return as a simple JSON array of strings. Examples: ["food", "groceries", "subscription", "business", "personal"].`;
      
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [{ text: prompt }]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          }
        }
      });

      const tags = JSON.parse(response.text || '[]');
      res.json(tags);
    } catch (err) {
      console.error('AI Tag Error:', err);
      res.status(500).json({ error: 'AI tag suggestion failed' });
    }
  });

  app.post('/api/extract-identity', authenticateToken, async (req: any, res: any) => {
    const { image, mimeType } = req.body; // base64
    if (!image) return res.status(400).json({ error: 'Image required' });

    try {
      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: {
          parts: [
            { inlineData: { data: image.split(',')[1] || image, mimeType: mimeType || "image/jpeg" } },
            { text: "Extract transaction details from this document. Identify if the merchant is a PERSON or a BUSINESS." }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              merchant: { type: Type.STRING },
              amount: { type: Type.NUMBER },
              date: { type: Type.STRING, description: "YYYY-MM-DD format" },
              classification: { type: Type.STRING, enum: ["person", "merchant", "bank", "other"] },
              confidence: { type: Type.NUMBER }
            },
            required: ["merchant", "amount", "date", "classification"]
          }
        }
      });

      const data = JSON.parse(response.text || '{}');
      res.json(data);
    } catch (err) {
      console.error('OCR Error:', err);
      res.status(500).json({ error: 'AI extraction failed' });
    }
  });

  // --- ANALYTICS ENHANCED ---
  app.get('/api/analytics/trend', authenticateToken, (req: any, res) => {
    const trend = db.prepare(`
      SELECT 
        strftime('%Y-%m', date) as month,
        SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expenses
      FROM transactions
      WHERE userId = ?
      GROUP BY month
      ORDER BY month ASC
      LIMIT 12
    `).all(req.user.id);
    res.json(trend);
  });

  app.get('/api/analytics/category-breakdown', authenticateToken, (req: any, res) => {
    const breakdown = db.prepare(`
      SELECT c.name, SUM(t.amount) as value, c.color
      FROM transactions t
      JOIN categories c ON t.categoryId = c.id
      WHERE t.userId = ? AND t.type = 'expense'
      GROUP BY c.id
    `).all(req.user.id);
    res.json(breakdown);
  });

  // --- CALENDAR NOTES ROUTES ---
  app.get('/api/calendar/notes', authenticateToken, (req: any, res) => {
    const notes = db.prepare('SELECT * FROM date_notes WHERE userId = ?').all(req.user.id);
    res.json(notes);
  });

  app.post('/api/calendar/notes', authenticateToken, (req: any, res) => {
    const { date, note, type } = req.body;
    const result = db.prepare('INSERT INTO date_notes (userId, date, note, type) VALUES (?, ?, ?, ?)')
      .run(req.user.id, date, note, type || 'reminder');
    res.json({ id: result.lastInsertRowid, date, note, type: type || 'reminder' });
  });

  app.delete('/api/calendar/notes/:id', authenticateToken, (req: any, res) => {
    db.prepare('DELETE FROM date_notes WHERE id = ? AND userId = ?').run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  // --- VITE MIDDLEWARE ---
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

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 MY MANAGER BACKEND`);
    console.log(`📍 Local: http://localhost:${PORT}`);
    console.log(`📍 Network: http://0.0.0.0:${PORT}`);
    console.log(`✅ Ready for connections from other devices`);
  });
}

startServer();
