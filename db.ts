import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const dbPath = path.resolve(process.cwd(), 'database.sqlite');
const db = new Database(dbPath);

// Enable foreign keys
db.pragma('foreign_keys = ON');

export function initDb() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      name TEXT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL,
      role TEXT DEFAULT 'user',
      is_admin INTEGER DEFAULT 0,
      avatar_url TEXT,
      is_active INTEGER DEFAULT 1,
      deactivated_at DATETIME,
      updated_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      last_login DATETIME,
      total_transactions INTEGER DEFAULT 0,
      total_spent REAL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS accounts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL,
      balance REAL DEFAULT 0,
      currency TEXT DEFAULT 'USD',
      color TEXT,
      account_number TEXT,
      classification TEXT, -- 'person', 'merchant', 'bank', etc.
      icon TEXT,
      is_hidden INTEGER DEFAULT 0,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER, -- NULL for global defaults
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense')),
      icon TEXT,
      color TEXT,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      accountId INTEGER NOT NULL,
      categoryId INTEGER,
      amount REAL NOT NULL,
      type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
      date TEXT NOT NULL,
      merchant TEXT,
      notes TEXT,
      location TEXT,
      is_recurring INTEGER DEFAULT 0,
      recurring_period TEXT, -- weekly, monthly, yearly
      status TEXT DEFAULT 'cleared',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (accountId) REFERENCES accounts(id) ON DELETE CASCADE,
      FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_attachments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      transactionId INTEGER,
      filePath TEXT NOT NULL,
      fileName TEXT,
      fileType TEXT,
      fileSize INTEGER,
      ocr_data TEXT, -- JSON string
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS ai_tags (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL
    );

    CREATE TABLE IF NOT EXISTS transaction_tags (
      transactionId INTEGER NOT NULL,
      tagId INTEGER NOT NULL,
      PRIMARY KEY (transactionId, tagId),
      FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE CASCADE,
      FOREIGN KEY (tagId) REFERENCES ai_tags(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transaction_splits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transactionId INTEGER NOT NULL,
      categoryId INTEGER NOT NULL,
      amount REAL NOT NULL,
      notes TEXT,
      FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE CASCADE,
      FOREIGN KEY (categoryId) REFERENCES categories(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS transfer_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      fromTransactionId INTEGER NOT NULL,
      toTransactionId INTEGER NOT NULL,
      FOREIGN KEY (fromTransactionId) REFERENCES transactions(id) ON DELETE CASCADE,
      FOREIGN KEY (toTransactionId) REFERENCES transactions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS date_notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      date TEXT NOT NULL,
      note TEXT NOT NULL,
      type TEXT DEFAULT 'reminder',
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_settings (
      userId INTEGER PRIMARY KEY,
      settings_json TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS system_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER,
      action TEXT NOT NULL,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      message TEXT NOT NULL,
      type TEXT DEFAULT 'info',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS groups (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      title TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS group_members (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      groupId INTEGER NOT NULL,
      name TEXT NOT NULL,
      email TEXT,
      phone TEXT, -- Whatsapp number
      userId INTEGER, -- If they are a registered user
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (groupId) REFERENCES groups(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS group_expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      groupId INTEGER NOT NULL,
      paidByMemberId INTEGER NOT NULL,
      title TEXT NOT NULL,
      description TEXT,
      total_amount REAL NOT NULL,
      date DATE DEFAULT (DATE('now')),
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (groupId) REFERENCES groups(id) ON DELETE CASCADE,
      FOREIGN KEY (paidByMemberId) REFERENCES group_members(id)
    );

    CREATE TABLE IF NOT EXISTS group_expense_splits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expenseId INTEGER NOT NULL,
      memberId INTEGER NOT NULL,
      amount REAL NOT NULL,
      is_cleared INTEGER DEFAULT 0,
      FOREIGN KEY (expenseId) REFERENCES group_expenses(id) ON DELETE CASCADE,
      FOREIGN KEY (memberId) REFERENCES group_members(id)
    );

    -- New Verification Tables
    CREATE TABLE IF NOT EXISTS email_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      otp_hash TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      is_verified INTEGER DEFAULT 0,
      attempt_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS whatsapp_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      otp_hash TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      is_verified INTEGER DEFAULT 0,
      attempt_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS verification_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      email_verified INTEGER DEFAULT 0,
      whatsapp_verified INTEGER DEFAULT 0,
      completed_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS support_tickets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      title TEXT NOT NULL,
      status TEXT DEFAULT 'open', -- open, in-progress, closed
      priority TEXT DEFAULT 'medium', -- low, medium, high
      category TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS support_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      ticketId INTEGER NOT NULL,
      senderId INTEGER NOT NULL, -- userId or adminId
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (ticketId) REFERENCES support_tickets(id) ON DELETE CASCADE,
      FOREIGN KEY (senderId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      adminId INTEGER NOT NULL,
      action TEXT NOT NULL,
      target_type TEXT, -- user, transaction, group, etc.
      target_id INTEGER,
      details TEXT,
      ip_address TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (adminId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS fraud_alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      transactionId INTEGER,
      type TEXT NOT NULL,
      severity TEXT DEFAULT 'medium', -- low, medium, high, critical
      description TEXT,
      status TEXT DEFAULT 'pending', -- pending, resolved, dismissed
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS disputes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      transactionId INTEGER NOT NULL,
      userId INTEGER NOT NULL,
      reason TEXT NOT NULL,
      status TEXT DEFAULT 'pending', -- pending, resolved, dismissed
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (transactionId) REFERENCES transactions(id) ON DELETE CASCADE,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS subscriptions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      userId INTEGER NOT NULL,
      plan TEXT DEFAULT 'free', -- free, pro, enterprise
      status TEXT DEFAULT 'active',
      price REAL DEFAULT 0,
      start_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      end_date DATETIME,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Migration for new user columns if they don't exist
  const tableInfo = db.prepare("PRAGMA table_info(users)").all() as any[];
  const existingColumns = tableInfo.map(c => c.name);
  
  if (!existingColumns.includes('is_admin')) {
    db.prepare('ALTER TABLE users ADD COLUMN is_admin INTEGER DEFAULT 0').run();
  }
  if (!existingColumns.includes('role')) {
    db.prepare("ALTER TABLE users ADD COLUMN role TEXT DEFAULT 'user'").run();
  }
  if (!existingColumns.includes('last_login')) {
    db.prepare('ALTER TABLE users ADD COLUMN last_login DATETIME').run();
  }
  if (!existingColumns.includes('total_transactions')) {
    db.prepare('ALTER TABLE users ADD COLUMN total_transactions INTEGER DEFAULT 0').run();
  }
  if (!existingColumns.includes('total_spent')) {
    db.prepare('ALTER TABLE users ADD COLUMN total_spent REAL DEFAULT 0').run();
  }
  if (!existingColumns.includes('avatar_url')) {
    db.prepare('ALTER TABLE users ADD COLUMN avatar_url TEXT').run();
  }
  if (!existingColumns.includes('is_active')) {
    db.prepare('ALTER TABLE users ADD COLUMN is_active INTEGER DEFAULT 1').run();
  }
  if (!existingColumns.includes('deactivated_at')) {
    db.prepare('ALTER TABLE users ADD COLUMN deactivated_at DATETIME').run();
  }
  if (!existingColumns.includes('updated_at')) {
    db.prepare('ALTER TABLE users ADD COLUMN updated_at DATETIME').run();
  }
  if (!existingColumns.includes('name')) {
    db.prepare('ALTER TABLE users ADD COLUMN name TEXT').run();
  }
  if (!existingColumns.includes('phone_number')) {
    db.prepare('ALTER TABLE users ADD COLUMN phone_number TEXT').run();
  }
  if (!existingColumns.includes('kyc_status')) {
    db.prepare("ALTER TABLE users ADD COLUMN kyc_status TEXT DEFAULT 'pending'").run();
  }
  if (!existingColumns.includes('is_suspended')) {
    db.prepare("ALTER TABLE users ADD COLUMN is_suspended INTEGER DEFAULT 0").run();
  }

  // Account migrations
  const accountInfo = db.prepare("PRAGMA table_info(accounts)").all() as any[];
  const existingAccColumns = accountInfo.map(c => c.name);
  if (!existingAccColumns.includes('account_number')) {
    db.prepare('ALTER TABLE accounts ADD COLUMN account_number TEXT').run();
  }
  if (!existingAccColumns.includes('classification')) {
    db.prepare('ALTER TABLE accounts ADD COLUMN classification TEXT').run();
  }
  if (!existingAccColumns.includes('icon')) {
    db.prepare('ALTER TABLE accounts ADD COLUMN icon TEXT').run();
  }

  // Verification Tables
  db.exec(`
    CREATE TABLE IF NOT EXISTS email_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      otp_hash TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      is_verified INTEGER DEFAULT 0,
      attempt_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS whatsapp_verifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      otp_hash TEXT NOT NULL,
      expires_at DATETIME NOT NULL,
      is_verified INTEGER DEFAULT 0,
      attempt_count INTEGER DEFAULT 0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS verification_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      email_verified INTEGER DEFAULT 0,
      whatsapp_verified INTEGER DEFAULT 0,
      completed_at DATETIME,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );
  `);

  // Attachment migrations
  const attachInfo = db.prepare("PRAGMA table_info(transaction_attachments)").all() as any[];
  const existingAttachColumns = attachInfo.map(c => c.name);
  if (!existingAttachColumns.includes('userId')) {
    // This is tricky because we need userId. We'll set it to 1 for existing ones or try to find it from transaction
    db.prepare('ALTER TABLE transaction_attachments ADD COLUMN userId INTEGER').run();
    db.exec(`
      UPDATE transaction_attachments 
      SET userId = (SELECT userId FROM transactions WHERE transactions.id = transaction_attachments.transactionId)
      WHERE userId IS NULL
    `);
  }
  if (!existingAttachColumns.includes('created_at')) {
    db.prepare('ALTER TABLE transaction_attachments ADD COLUMN created_at DATETIME DEFAULT CURRENT_TIMESTAMP').run();
  }

  // Insert default categories if none exist
  const categoryCount = db.prepare('SELECT COUNT(*) as count FROM categories WHERE userId IS NULL').get() as { count: number };
  if (categoryCount.count === 0) {
    const defaultCategories = [
      ['Salary', 'income', 'Wallet', '#10b981'],
      ['Freelance', 'income', 'Briefcase', '#3b82f6'],
      ['Groceries', 'expense', 'ShoppingBasket', '#f59e0b'],
      ['Rent', 'expense', 'Home', '#ef4444'],
      ['Utilities', 'expense', 'Zap', '#6366f1'],
      ['Entertainment', 'expense', 'Film', '#ec4899'],
      ['Dining', 'expense', 'Utensils', '#f43f5e'],
      ['Transport', 'expense', 'Car', '#06b6d4'],
      ['Health', 'expense', 'Heart', '#10b981'],
      ['Shopping', 'expense', 'ShoppingBag', '#f59e0b'],
      ['Other', 'expense', 'MoreHorizontal', '#94a3b8']
    ];
    const stmt = db.prepare('INSERT INTO categories (name, type, icon, color) VALUES (?, ?, ?, ?)');
    for (const cat of defaultCategories) {
      stmt.run(cat[0], cat[1], cat[2], cat[3]);
    }
  }

  // Insert default AI tags
  const tagCount = db.prepare('SELECT COUNT(*) as count FROM ai_tags').get() as { count: number };
  if (tagCount.count === 0) {
    const defaultTags = ['Groceries', 'Tax2026', 'Business', 'Personal', 'Subscription', 'Online', 'Weekend', 'Coffee', 'Dining'];
    const stmt = db.prepare('INSERT INTO ai_tags (name) VALUES (?)');
    for (const tag of defaultTags) {
      stmt.run(tag);
    }
  }

  // Initialize app config
  const otpConfig = db.prepare('SELECT value FROM app_config WHERE key = ?').get('ENABLE_EMAIL_OTP');
  if (!otpConfig) {
    db.prepare('INSERT INTO app_config (key, value) VALUES (?, ?)').run('ENABLE_EMAIL_OTP', '0');
  } else {
    db.prepare('UPDATE app_config SET value = ? WHERE key = ?').run('0', 'ENABLE_EMAIL_OTP');
  }
}

export default db;
