require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');
const mysql = require('mysql2/promise');
const multer = require('multer');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const app = express();
const PORT = process.env.PORT || 5000;
const JWT_SECRET = process.env.JWT_SECRET || 'sentrakorekapi_secret_2026';
const UPLOAD_DIR = path.join(__dirname, process.env.UPLOAD_DIR || 'uploads-sentrakorekapi');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// Middleware
app.use(cors({ origin: process.env.CORS_ORIGIN || '*' }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));

// MySQL Connection Pool
const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'sentrakorekapi_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

// Multer Secure Upload Config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = `${Date.now()}-${Math.round(Math.random() * 1e6)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowed.includes(ext)) {
      return cb(new Error('Hanya file gambar (jpg, jpeg, png, webp) yang diperbolehkan'));
    }
    cb(null, true);
  },
});

// Helpers
const sanitizeString = (val) => (typeof val === 'string' ? val.trim() : val);

const parsePagination = (query) => {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawLimit = parseInt(query.limit, 10) || 10;
  const limit = [10, 25, 50, 100].includes(rawLimit) ? rawLimit : Math.min(100, Math.max(1, rawLimit));
  const offset = (page - 1) * limit;
  const search = sanitizeString(query.search || '');
  const order = String(query.order || 'DESC').toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
  return { page, limit, offset, search, order, sort: sanitizeString(query.sort || '') };
};

const paginatedResponse = (res, data, total, page, limit) => {
  return res.json({
    success: true,
    data,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  });
};

const authenticate = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ success: false, message: 'Token autentikasi tidak ditemukan' });
  }
  const token = authHeader.split(' ')[1];
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    next();
  } catch (err) {
    return res.status(401).json({ success: false, message: 'Token tidak valid atau kadaluarsa' });
  }
};

const parseJsonField = (val, fallback = []) => {
  if (!val) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
};

// Health Check
app.get('/api/health', async (req, res) => {
  try {
    await pool.query('SELECT 1');
    res.json({ success: true, message: 'API & Database connected' });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Database connection error', error: err.message });
  }
});

// =============================================
// 1. AUTH ROUTES
// =============================================
const normalizePhone = (val) => {
  if (!val) return '';
  let clean = String(val).replace(/[\s\-()]/g, '');
  if (clean.startsWith('+62')) clean = '0' + clean.slice(3);
  else if (clean.startsWith('62')) clean = '0' + clean.slice(2);
  return clean;
};

app.post('/api/auth/login', async (req, res) => {
  try {
    const rawIdentifier = sanitizeString(req.body.phone || req.body.email || req.body.identifier);
    const password = req.body.password;
    if (!rawIdentifier || !password) {
      return res.status(400).json({ success: false, message: 'Nomor HP/WA dan password wajib diisi' });
    }
    const normalized = normalizePhone(rawIdentifier);
    const [rows] = await pool.query(
      'SELECT * FROM users WHERE (phone = ? OR phone = ? OR email = ?) AND is_active = 1 LIMIT 1',
      [rawIdentifier, normalized, rawIdentifier]
    );
    if (!rows.length) {
      return res.status(401).json({ success: false, message: 'Nomor HP/WA atau password salah' });
    }
    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Nomor HP/WA atau password salah' });
    }
    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name, store_id: user.store_id },
      JWT_SECRET,
      { expiresIn: '7d' }
    );
    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          store_id: user.store_id,
        },
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/auth/register', async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    const email = sanitizeString(req.body.email);
    const password = req.body.password;
    const role = ['admin', 'sales', 'toko'].includes(req.body.role) ? req.body.role : 'toko';
    const phone = sanitizeString(req.body.phone || '');
    const store_id = req.body.store_id || null;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Nama, email, dan password wajib diisi' });
    }
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existing.length) {
      return res.status(400).json({ success: false, message: 'Email sudah terdaftar' });
    }
    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role, phone, store_id) VALUES (?, ?, ?, ?, ?, ?)',
      [name, email, hashed, role, phone, store_id]
    );
    res.status(201).json({ success: true, message: 'Registrasi berhasil', data: { id: result.insertId, name, email, role } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/auth/profile', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query(
      'SELECT u.id, u.name, u.email, u.role, u.phone, u.store_id, s.name AS store_name, s.barcode AS store_barcode FROM users u LEFT JOIN stores s ON u.store_id = s.id WHERE u.id = ?',
      [req.user.id]
    );
    if (!rows.length) return res.status(404).json({ success: false, message: 'User tidak ditemukan' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 1B. USER MANAGEMENT (ADMIN ONLY)
// =============================================
const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ success: false, message: 'Akses ditolak. Hanya Admin yang diizinkan.' });
  }
  next();
};

app.get('/api/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    const role = sanitizeString(req.query.role || '');

    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (u.name LIKE ? OR u.email LIKE ? OR u.phone LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (['admin', 'sales', 'toko'].includes(role)) {
      where += ' AND u.role = ?';
      params.push(role);
    }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM users u ${where}`, params);
    const [rows] = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.phone, u.store_id, u.is_active, u.created_at, s.name AS store_name
       FROM users u LEFT JOIN stores s ON u.store_id = s.id
       ${where} ORDER BY u.id ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/users', authenticate, requireAdmin, async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    const phone = normalizePhone(sanitizeString(req.body.phone || ''));
    const email = sanitizeString(req.body.email) || `${phone}@sentrakorek.local`;
    const password = req.body.password;
    const role = ['admin', 'sales', 'toko'].includes(req.body.role) ? req.body.role : 'sales';
    const store_id = role === 'toko' && req.body.store_id ? parseInt(req.body.store_id, 10) : null;
    const is_active = req.body.is_active !== false ? 1 : 0;

    if (!name || !phone || !password) {
      return res.status(400).json({ success: false, message: 'Nama, No HP/WA, dan password wajib diisi' });
    }
    const [existing] = await pool.query('SELECT id FROM users WHERE phone = ? OR email = ?', [phone, email]);
    if (existing.length) {
      return res.status(400).json({ success: false, message: 'Nomor HP/WA atau email sudah digunakan' });
    }
    const hashed = await bcrypt.hash(password, 10);
    const [result] = await pool.query(
      'INSERT INTO users (name, email, password, role, phone, store_id, is_active) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name, email, hashed, role, phone, store_id, is_active]
    );
    res.status(201).json({ success: true, message: 'User berhasil ditambahkan', data: { id: result.insertId, name, phone, email, role } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const name = sanitizeString(req.body.name);
    const phone = normalizePhone(sanitizeString(req.body.phone || ''));
    const email = sanitizeString(req.body.email) || `${phone}@sentrakorek.local`;
    const role = ['admin', 'sales', 'toko'].includes(req.body.role) ? req.body.role : 'sales';
    const store_id = role === 'toko' && req.body.store_id ? parseInt(req.body.store_id, 10) : null;
    const is_active = req.body.is_active ? 1 : 0;

    if (!name || !phone) {
      return res.status(400).json({ success: false, message: 'Nama dan No HP/WA wajib diisi' });
    }
    const [dup] = await pool.query('SELECT id FROM users WHERE (phone = ? OR email = ?) AND id != ?', [phone, email, id]);
    if (dup.length) {
      return res.status(400).json({ success: false, message: 'Nomor HP/WA atau email sudah digunakan oleh user lain' });
    }

    if (req.body.password && req.body.password.trim()) {
      const hashed = await bcrypt.hash(req.body.password, 10);
      await pool.query(
        'UPDATE users SET name=?, email=?, password=?, role=?, phone=?, store_id=?, is_active=? WHERE id=?',
        [name, email, hashed, role, phone, store_id, is_active, id]
      );
    } else {
      await pool.query(
        'UPDATE users SET name=?, email=?, role=?, phone=?, store_id=?, is_active=? WHERE id=?',
        [name, email, role, phone, store_id, is_active, id]
      );
    }
    res.json({ success: true, message: 'User berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/users/:id', authenticate, requireAdmin, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    if (id === req.user.id) {
      return res.status(400).json({ success: false, message: 'Tidak dapat menghapus akun yang sedang login' });
    }
    await pool.query('DELETE FROM users WHERE id = ?', [id]);
    res.json({ success: true, message: 'User berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 2. DASHBOARD & NOTIFICATIONS
// =============================================
app.get('/api/dashboard', authenticate, async (req, res) => {
  try {
    const [[salesToday]] = await pool.query(
      'SELECT COALESCE(SUM(grand_total), 0) AS total, COUNT(*) AS count FROM transactions WHERE DATE(created_at) = CURDATE()'
    );
    const [[pendingOrders]] = await pool.query(
      "SELECT COUNT(*) AS count, SUM(CASE WHEN is_read_notif = 0 THEN 1 ELSE 0 END) AS unread FROM store_orders WHERE status IN ('pending', 'diproses')"
    );
    const [[lowStock]] = await pool.query('SELECT COUNT(*) AS count FROM products WHERE stock <= min_stock AND is_active = 1');
    const [[receivables]] = await pool.query('SELECT COALESCE(SUM(total_receivable), 0) AS total FROM stores');
    const [recentOrders] = await pool.query(
      `SELECT o.*, s.name AS store_name, s.store_code FROM store_orders o
       JOIN stores s ON o.store_id = s.id ORDER BY o.created_at DESC LIMIT 5`
    );
    const [expiringProducts] = await pool.query(
      `SELECT id, sku, name, stock, expiry_date FROM products
       WHERE expiry_date IS NOT NULL AND expiry_date <= DATE_ADD(CURDATE(), INTERVAL 60 DAY) AND is_active = 1
       ORDER BY expiry_date ASC LIMIT 5`
    );

    res.json({
      success: true,
      data: {
        salesToday: Number(salesToday.total),
        transactionsToday: Number(salesToday.count),
        pendingOrdersCount: Number(pendingOrders.count),
        unreadOrdersCount: Number(pendingOrders.unread || 0),
        lowStockCount: Number(lowStock.count),
        totalReceivables: Number(receivables.total),
        recentOrders,
        expiringProducts,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 3. STORES / PELANGGAN + BARCODE TOKO + RFM + WILAYAH PROXY
// =============================================
const wilayahCache = new Map();
const fetchWilayahJson = async (url) => {
  if (wilayahCache.has(url)) return wilayahCache.get(url);
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Gagal mengambil data wilayah (${response.status})`);
  const json = await response.json();
  const list = Array.isArray(json.data) ? json.data : [];
  wilayahCache.set(url, list);
  return list;
};

app.get('/api/wilayah/provinces', authenticate, async (req, res) => {
  try {
    const data = await fetchWilayahJson('https://wilayah.id/api/provinces.json');
    res.json({ success: true, data });
  } catch (err) {
    res.status(502).json({ success: false, message: err.message });
  }
});

app.get('/api/wilayah/regencies/:provinceCode', authenticate, async (req, res) => {
  try {
    const code = sanitizeString(req.params.provinceCode).replace(/[^0-9.]/g, '');
    const data = await fetchWilayahJson(`https://wilayah.id/api/regencies/${code}.json`);
    res.json({ success: true, data });
  } catch (err) {
    res.status(502).json({ success: false, message: err.message });
  }
});

app.get('/api/wilayah/districts/:regencyCode', authenticate, async (req, res) => {
  try {
    const code = sanitizeString(req.params.regencyCode).replace(/[^0-9.]/g, '');
    const data = await fetchWilayahJson(`https://wilayah.id/api/districts/${code}.json`);
    res.json({ success: true, data });
  } catch (err) {
    res.status(502).json({ success: false, message: err.message });
  }
});

app.get('/api/wilayah/villages/:districtCode', authenticate, async (req, res) => {
  try {
    const code = sanitizeString(req.params.districtCode).replace(/[^0-9.]/g, '');
    const data = await fetchWilayahJson(`https://wilayah.id/api/villages/${code}.json`);
    res.json({ success: true, data });
  } catch (err) {
    res.status(502).json({ success: false, message: err.message });
  }
});

app.get('/api/stores', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order, sort } = parsePagination(req.query);
    const tier = sanitizeString(req.query.tier || '');
    const districtCode = sanitizeString(req.query.district_code || '');
    const allowedSort = ['id', 'name', 'store_code', 'district_name', 'total_spent', 'total_receivable', 'created_at'];
    const sortCol = allowedSort.includes(sort) ? sort : 'id';

    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (name LIKE ? OR store_code LIKE ? OR barcode LIKE ? OR owner_name LIKE ? OR phone LIKE ? OR city LIKE ? OR district_name LIKE ? OR regency_name LIKE ? OR village_name LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like, like, like, like, like, like, like);
    }
    if (tier) {
      where += ' AND tier = ?';
      params.push(tier);
    }
    if (districtCode) {
      where += ' AND district_code = ?';
      params.push(districtCode);
    }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM stores ${where}`, params);
    const [rows] = await pool.query(
      `SELECT * FROM stores ${where} ORDER BY ${sortCol} ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/stores/barcode/:barcode', authenticate, async (req, res) => {
  try {
    const barcode = sanitizeString(req.params.barcode);
    const [rows] = await pool.query('SELECT * FROM stores WHERE barcode = ? OR store_code = ? LIMIT 1', [barcode, barcode]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Barcode toko tidak ditemukan' });
    }
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/stores/rfm', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query(`
      SELECT s.id, s.store_code, s.name, s.tier, s.total_spent, s.visit_count,
        DATEDIFF(CURDATE(), COALESCE(MAX(t.created_at), s.created_at)) AS recency_days,
        COUNT(t.id) AS frequency,
        COALESCE(SUM(t.grand_total), 0) AS monetary
      FROM stores s
      LEFT JOIN transactions t ON t.store_id = s.id
      GROUP BY s.id
      ORDER BY monetary DESC
    `);
    const analyzed = rows.map((r) => {
      let segment = 'Baru / Potensial';
      if (r.frequency >= 10 && r.monetary >= 10000000 && r.recency_days <= 14) segment = 'Champions';
      else if (r.frequency >= 5 && r.monetary >= 3000000) segment = 'Loyal';
      else if (r.recency_days > 30 && r.frequency > 0) segment = 'Butuh Kunjungan (At Risk)';
      return { ...r, segment };
    });
    res.json({ success: true, data: analyzed });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/stores', authenticate, async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    if (!name) return res.status(400).json({ success: false, message: 'Nama toko wajib diisi' });

    const codeSuffix = Date.now().toString().slice(-4);
    const store_code = sanitizeString(req.body.store_code) || `TOKO-${codeSuffix}`;
    const barcode = sanitizeString(req.body.barcode) || `STR-${Date.now()}`;
    const owner_name = sanitizeString(req.body.owner_name || '');
    const phone = sanitizeString(req.body.phone || '');
    const address = sanitizeString(req.body.address || '');
    const city = sanitizeString(req.body.city || req.body.regency_name || '');
    const province_code = sanitizeString(req.body.province_code || '') || null;
    const province_name = sanitizeString(req.body.province_name || '') || null;
    const regency_code = sanitizeString(req.body.regency_code || '') || null;
    const regency_name = sanitizeString(req.body.regency_name || '') || null;
    const district_code = sanitizeString(req.body.district_code || '') || null;
    const district_name = sanitizeString(req.body.district_name || '') || null;
    const village_code = sanitizeString(req.body.village_code || '') || null;
    const village_name = sanitizeString(req.body.village_name || '') || null;
    const tier = ['retail', 'grosir', 'vip'].includes(req.body.tier) ? req.body.tier : 'retail';
    const credit_limit = Number(req.body.credit_limit || 0);
    const notes = sanitizeString(req.body.notes || '');

    const [result] = await pool.query(
      `INSERT INTO stores (store_code, barcode, name, owner_name, phone, address, city, province_code, province_name, regency_code, regency_name, district_code, district_name, village_code, village_name, tier, credit_limit, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        store_code,
        barcode,
        name,
        owner_name,
        phone,
        address,
        city,
        province_code,
        province_name,
        regency_code,
        regency_name,
        district_code,
        district_name,
        village_code,
        village_name,
        tier,
        credit_limit,
        notes,
      ]
    );
    const [created] = await pool.query('SELECT * FROM stores WHERE id = ?', [result.insertId]);
    res.status(201).json({ success: true, message: 'Toko berhasil ditambahkan', data: created[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/stores/:id', authenticate, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const name = sanitizeString(req.body.name);
    if (!name) return res.status(400).json({ success: false, message: 'Nama toko wajib diisi' });

    await pool.query(
      `UPDATE stores SET store_code = ?, barcode = ?, name = ?, owner_name = ?, phone = ?, address = ?, city = ?, province_code = ?, province_name = ?, regency_code = ?, regency_name = ?, district_code = ?, district_name = ?, village_code = ?, village_name = ?, tier = ?, credit_limit = ?, notes = ?
       WHERE id = ?`,
      [
        sanitizeString(req.body.store_code),
        sanitizeString(req.body.barcode),
        name,
        sanitizeString(req.body.owner_name || ''),
        sanitizeString(req.body.phone || ''),
        sanitizeString(req.body.address || ''),
        sanitizeString(req.body.city || req.body.regency_name || ''),
        sanitizeString(req.body.province_code || '') || null,
        sanitizeString(req.body.province_name || '') || null,
        sanitizeString(req.body.regency_code || '') || null,
        sanitizeString(req.body.regency_name || '') || null,
        sanitizeString(req.body.district_code || '') || null,
        sanitizeString(req.body.district_name || '') || null,
        sanitizeString(req.body.village_code || '') || null,
        sanitizeString(req.body.village_name || '') || null,
        ['retail', 'grosir', 'vip'].includes(req.body.tier) ? req.body.tier : 'retail',
        Number(req.body.credit_limit || 0),
        sanitizeString(req.body.notes || ''),
        id,
      ]
    );
    const [updated] = await pool.query('SELECT * FROM stores WHERE id = ?', [id]);
    res.json({ success: true, message: 'Toko berhasil diperbarui', data: updated[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/stores/:id/visit', authenticate, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await pool.query('UPDATE stores SET visit_count = visit_count + 1 WHERE id = ?', [id]);
    const [rows] = await pool.query('SELECT * FROM stores WHERE id = ?', [id]);
    res.json({ success: true, message: 'Kunjungan toko tercatat', data: rows[0] });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/stores/:id', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM stores WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Toko berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 4. CATEGORIES
// =============================================
app.get('/api/categories', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND name LIKE ?';
      params.push(`%${search}%`);
    }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM categories ${where}`, params);
    const [rows] = await pool.query(`SELECT * FROM categories ${where} ORDER BY id ${order} LIMIT ? OFFSET ?`, [
      ...params,
      limit,
      offset,
    ]);
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/categories', authenticate, async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    if (!name) return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi' });
    const [result] = await pool.query('INSERT INTO categories (name, description) VALUES (?, ?)', [
      name,
      sanitizeString(req.body.description || ''),
    ]);
    res.status(201).json({ success: true, message: 'Kategori berhasil dibuat', data: { id: result.insertId, name } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/categories/:id', authenticate, async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    if (!name) return res.status(400).json({ success: false, message: 'Nama kategori wajib diisi' });
    await pool.query('UPDATE categories SET name = ?, description = ? WHERE id = ?', [
      name,
      sanitizeString(req.body.description || ''),
      parseInt(req.params.id, 10),
    ]);
    res.json({ success: true, message: 'Kategori diperbarui' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/categories/:id', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM categories WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Kategori dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 5. PRODUCTS & STOCK
// =============================================
app.get('/api/products', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order, sort } = parsePagination(req.query);
    const categoryId = req.query.category_id ? parseInt(req.query.category_id, 10) : null;
    const lowStockOnly = req.query.low_stock === 'true';
    const allowedSort = ['id', 'name', 'sku', 'retail_price', 'stock', 'created_at'];
    const sortCol = allowedSort.includes(sort) ? `p.${sort}` : 'p.id';

    let where = 'WHERE p.is_active = 1';
    const params = [];
    if (search) {
      where += ' AND (p.name LIKE ? OR p.sku LIKE ? OR p.barcode LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (categoryId) {
      where += ' AND p.category_id = ?';
      params.push(categoryId);
    }
    if (lowStockOnly) {
      where += ' AND p.stock <= p.min_stock';
    }

    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM products p ${where}`, params);
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       ${where} ORDER BY ${sortCol} ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    const formatted = rows.map((r) => ({
      ...r,
      multi_units: parseJsonField(r.multi_units, []),
      variants: parseJsonField(r.variants, []),
      wholesale_tiers: parseJsonField(r.wholesale_tiers, []),
    }));
    paginatedResponse(res, formatted, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/products/barcode/:barcode', authenticate, async (req, res) => {
  try {
    const code = sanitizeString(req.params.barcode);
    const [rows] = await pool.query(
      `SELECT p.*, c.name AS category_name FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE (p.barcode = ? OR p.sku = ?) AND p.is_active = 1 LIMIT 1`,
      [code, code]
    );
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'Produk dengan barcode tersebut tidak ditemukan' });
    }
    const r = rows[0];
    res.json({
      success: true,
      data: {
        ...r,
        multi_units: parseJsonField(r.multi_units, []),
        variants: parseJsonField(r.variants, []),
        wholesale_tiers: parseJsonField(r.wholesale_tiers, []),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/products', authenticate, upload.single('image'), async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    if (!name) return res.status(400).json({ success: false, message: 'Nama produk wajib diisi' });

    const sku = sanitizeString(req.body.sku) || `SKU-${Date.now().toString().slice(-6)}`;
    const barcode = sanitizeString(req.body.barcode) || `899${Date.now().toString().slice(-10)}`;
    const category_id = req.body.category_id ? parseInt(req.body.category_id, 10) : null;
    const unit = sanitizeString(req.body.unit || 'pcs');
    const multi_units = JSON.stringify(parseJsonField(req.body.multi_units, []));
    const variants = JSON.stringify(parseJsonField(req.body.variants, []));
    const has_serial_number = req.body.has_serial_number === 'true' || req.body.has_serial_number === true ? 1 : 0;
    const buy_price = Number(req.body.buy_price || 0);
    const retail_price = Number(req.body.retail_price || 0);
    const wholesale_tiers = JSON.stringify(parseJsonField(req.body.wholesale_tiers, []));
    const stock = parseInt(req.body.stock, 10) || 0;
    const min_stock = parseInt(req.body.min_stock, 10) || 10;
    const batch_number = sanitizeString(req.body.batch_number || '');
    const expiry_date = req.body.expiry_date || null;
    const image_url = req.file ? `/uploads/${req.file.filename}` : null;

    const [result] = await pool.query(
      `INSERT INTO products (sku, barcode, name, category_id, unit, multi_units, variants, has_serial_number, buy_price, retail_price, wholesale_tiers, stock, min_stock, batch_number, expiry_date, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        sku,
        barcode,
        name,
        category_id,
        unit,
        multi_units,
        variants,
        has_serial_number,
        buy_price,
        retail_price,
        wholesale_tiers,
        stock,
        min_stock,
        batch_number,
        expiry_date || null,
        image_url,
      ]
    );

    if (stock > 0) {
      await pool.query(
        'INSERT INTO stock_movements (product_id, type, qty, reference_type, batch_number, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [result.insertId, 'in', stock, 'initial_stock', batch_number, 'Stok awal produk', req.user.id]
      );
    }

    res.status(201).json({ success: true, message: 'Produk berhasil ditambahkan', data: { id: result.insertId, sku, barcode, name } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/products/:id', authenticate, upload.single('image'), async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const [existingRows] = await pool.query('SELECT * FROM products WHERE id = ?', [id]);
    if (!existingRows.length) return res.status(404).json({ success: false, message: 'Produk tidak ditemukan' });
    const existing = existingRows[0];

    const name = sanitizeString(req.body.name || existing.name);
    const sku = sanitizeString(req.body.sku || existing.sku);
    const barcode = sanitizeString(req.body.barcode || existing.barcode);
    const category_id = req.body.category_id ? parseInt(req.body.category_id, 10) : existing.category_id;
    const unit = sanitizeString(req.body.unit || existing.unit);
    const multi_units = req.body.multi_units !== undefined ? JSON.stringify(parseJsonField(req.body.multi_units, [])) : existing.multi_units;
    const variants = req.body.variants !== undefined ? JSON.stringify(parseJsonField(req.body.variants, [])) : existing.variants;
    const has_serial_number =
      req.body.has_serial_number !== undefined
        ? req.body.has_serial_number === 'true' || req.body.has_serial_number === true
          ? 1
          : 0
        : existing.has_serial_number;
    const buy_price = req.body.buy_price !== undefined ? Number(req.body.buy_price) : existing.buy_price;
    const retail_price = req.body.retail_price !== undefined ? Number(req.body.retail_price) : existing.retail_price;
    const wholesale_tiers =
      req.body.wholesale_tiers !== undefined ? JSON.stringify(parseJsonField(req.body.wholesale_tiers, [])) : existing.wholesale_tiers;
    const stock = req.body.stock !== undefined ? parseInt(req.body.stock, 10) : existing.stock;
    const min_stock = req.body.min_stock !== undefined ? parseInt(req.body.min_stock, 10) : existing.min_stock;
    const batch_number = req.body.batch_number !== undefined ? sanitizeString(req.body.batch_number) : existing.batch_number;
    const expiry_date = req.body.expiry_date !== undefined ? req.body.expiry_date || null : existing.expiry_date;
    const image_url = req.file ? `/uploads/${req.file.filename}` : existing.image_url;

    await pool.query(
      `UPDATE products SET sku=?, barcode=?, name=?, category_id=?, unit=?, multi_units=?, variants=?, has_serial_number=?,
       buy_price=?, retail_price=?, wholesale_tiers=?, stock=?, min_stock=?, batch_number=?, expiry_date=?, image_url=?
       WHERE id=?`,
      [
        sku,
        barcode,
        name,
        category_id,
        unit,
        typeof multi_units === 'string' ? multi_units : JSON.stringify(multi_units),
        typeof variants === 'string' ? variants : JSON.stringify(variants),
        has_serial_number,
        buy_price,
        retail_price,
        typeof wholesale_tiers === 'string' ? wholesale_tiers : JSON.stringify(wholesale_tiers),
        stock,
        min_stock,
        batch_number,
        expiry_date,
        image_url,
        id,
      ]
    );
    res.json({ success: true, message: 'Produk berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/products/:id', authenticate, async (req, res) => {
  try {
    await pool.query('UPDATE products SET is_active = 0 WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Produk berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/stock-movements', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (p.name LIKE ? OR sm.notes LIKE ? OR sm.batch_number LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM stock_movements sm JOIN products p ON sm.product_id = p.id ${where}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT sm.*, p.name AS product_name, p.sku FROM stock_movements sm
       JOIN products p ON sm.product_id = p.id ${where} ORDER BY sm.id ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 6. PROMOTIONS
// =============================================
app.get('/api/promotions', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND pr.name LIKE ?';
      params.push(`%${search}%`);
    }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM promotions pr ${where}`, params);
    const [rows] = await pool.query(
      `SELECT pr.*, p.name AS product_name FROM promotions pr LEFT JOIN products p ON pr.product_id = p.id
       ${where} ORDER BY pr.id ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/promotions', authenticate, async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    if (!name) return res.status(400).json({ success: false, message: 'Nama promo wajib diisi' });
    const [result] = await pool.query(
      `INSERT INTO promotions (name, type, min_purchase, discount_type, discount_value, buy_qty, free_qty, product_id, start_date, end_date, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        name,
        req.body.type || 'tebus_murah',
        Number(req.body.min_purchase || 0),
        req.body.discount_type || 'fixed',
        Number(req.body.discount_value || 0),
        parseInt(req.body.buy_qty, 10) || 0,
        parseInt(req.body.free_qty, 10) || 0,
        req.body.product_id ? parseInt(req.body.product_id, 10) : null,
        req.body.start_date || null,
        req.body.end_date || null,
        req.body.is_active !== false ? 1 : 0,
      ]
    );
    res.status(201).json({ success: true, message: 'Promo berhasil ditambahkan', data: { id: result.insertId } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/promotions/:id', authenticate, async (req, res) => {
  try {
    await pool.query(
      `UPDATE promotions SET name=?, type=?, min_purchase=?, discount_type=?, discount_value=?, buy_qty=?, free_qty=?, product_id=?, start_date=?, end_date=?, is_active=?
       WHERE id=?`,
      [
        sanitizeString(req.body.name),
        req.body.type,
        Number(req.body.min_purchase || 0),
        req.body.discount_type || 'fixed',
        Number(req.body.discount_value || 0),
        parseInt(req.body.buy_qty, 10) || 0,
        parseInt(req.body.free_qty, 10) || 0,
        req.body.product_id ? parseInt(req.body.product_id, 10) : null,
        req.body.start_date || null,
        req.body.end_date || null,
        req.body.is_active ? 1 : 0,
        parseInt(req.params.id, 10),
      ]
    );
    res.json({ success: true, message: 'Promo diperbarui' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/promotions/:id', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM promotions WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Promo dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 7. STORE ORDERS (PESANAN TOKO + NOTIFIKASI)
// =============================================
app.get('/api/orders/notifications', authenticate, async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT o.id, o.order_number, o.grand_total, o.status, o.is_read_notif, o.created_at, s.name AS store_name
       FROM store_orders o JOIN stores s ON o.store_id = s.id
       WHERE o.is_read_notif = 0 OR o.status = 'pending'
       ORDER BY o.created_at DESC LIMIT 20`
    );
    const unreadCount = rows.filter((r) => r.is_read_notif === 0).length;
    res.json({ success: true, data: { unreadCount, notifications: rows } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/orders/notifications/read-all', authenticate, async (req, res) => {
  try {
    await pool.query('UPDATE store_orders SET is_read_notif = 1 WHERE is_read_notif = 0');
    res.json({ success: true, message: 'Semua notifikasi ditandai sudah dibaca' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/orders', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    const status = sanitizeString(req.query.status || '');
    const storeId = req.user.role === 'toko' && req.user.store_id ? req.user.store_id : req.query.store_id;

    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (o.order_number LIKE ? OR s.name LIKE ? OR s.store_code LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    if (status) {
      where += ' AND o.status = ?';
      params.push(status);
    }
    if (storeId) {
      where += ' AND o.store_id = ?';
      params.push(parseInt(storeId, 10));
    }

    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM store_orders o JOIN stores s ON o.store_id = s.id ${where}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT o.*, s.name AS store_name, s.store_code, s.phone AS store_phone, s.address AS store_address
       FROM store_orders o JOIN stores s ON o.store_id = s.id ${where} ORDER BY o.id ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );

    if (rows.length) {
      const orderIds = rows.map((r) => r.id);
      const [items] = await pool.query(
        `SELECT oi.*, p.name AS product_name, p.sku, p.barcode FROM store_order_items oi
         JOIN products p ON oi.product_id = p.id WHERE oi.order_id IN (?)`,
        [orderIds]
      );
      rows.forEach((r) => {
        r.items = items.filter((i) => i.order_id === r.id);
      });
    }

    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/orders', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const store_id = req.user.role === 'toko' && req.user.store_id ? req.user.store_id : parseInt(req.body.store_id, 10);
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (!store_id || !items.length) {
      return res.status(400).json({ success: false, message: 'Toko dan minimal 1 item pesanan wajib diisi' });
    }

    const order_number = `ORD-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const subtotal = items.reduce((sum, i) => sum + Number(i.subtotal || 0), 0);
    const discount_total = Number(req.body.discount_total || 0);
    const shipping_cost = Number(req.body.shipping_cost || 0);
    const grand_total = Math.max(0, subtotal - discount_total + shipping_cost);

    const [orderRes] = await conn.query(
      `INSERT INTO store_orders (order_number, store_id, status, subtotal, discount_total, shipping_cost, grand_total, notes, is_read_notif)
       VALUES (?, ?, 'pending', ?, ?, ?, ?, ?, 0)`,
      [order_number, store_id, subtotal, discount_total, shipping_cost, grand_total, sanitizeString(req.body.notes || '')]
    );

    for (const item of items) {
      await conn.query(
        `INSERT INTO store_order_items (order_id, product_id, unit, variant, qty, bonus_qty, bonus_product_id, bonus_note, price_type, unit_price, discount_amount, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          orderRes.insertId,
          parseInt(item.product_id, 10),
          sanitizeString(item.unit || 'pcs'),
          sanitizeString(item.variant || null),
          parseInt(item.qty, 10),
          Math.max(0, parseInt(item.bonus_qty, 10) || 0),
          item.bonus_product_id ? parseInt(item.bonus_product_id, 10) : null,
          sanitizeString(item.bonus_note || null),
          item.price_type === 'grosir' ? 'grosir' : 'ecer',
          Number(item.unit_price),
          Number(item.discount_amount || 0),
          Number(item.subtotal),
        ]
      );
    }

    await conn.query('UPDATE stores SET last_order_at = NOW() WHERE id = ?', [store_id]);
    await conn.commit();
    res.status(201).json({
      success: true,
      message: 'Pesanan berhasil dikirim! Notifikasi telah dikirim ke admin/sales.',
      data: { id: orderRes.insertId, order_number, grand_total },
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

app.put('/api/orders/:id/status', authenticate, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    const status = req.body.status;
    if (!['pending', 'diproses', 'dikirim', 'selesai', 'dibatalkan'].includes(status)) {
      return res.status(400).json({ success: false, message: 'Status pesanan tidak valid' });
    }
    await pool.query('UPDATE store_orders SET status = ?, is_read_notif = 1, processed_by = ? WHERE id = ?', [
      status,
      req.user.id,
      id,
    ]);
    res.json({ success: true, message: `Status pesanan diubah menjadi ${status}` });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/orders/:id', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const id = parseInt(req.params.id, 10);
    const [existing] = await conn.query('SELECT * FROM store_orders WHERE id = ?', [id]);
    if (!existing.length) {
      return res.status(404).json({ success: false, message: 'Pesanan tidak ditemukan' });
    }

    const status = ['pending', 'diproses', 'dikirim', 'selesai', 'dibatalkan'].includes(req.body.status)
      ? req.body.status
      : existing[0].status;
    const discount_total = req.body.discount_total !== undefined ? Number(req.body.discount_total) : Number(existing[0].discount_total);
    const shipping_cost = req.body.shipping_cost !== undefined ? Number(req.body.shipping_cost) : Number(existing[0].shipping_cost);
    const notes = req.body.notes !== undefined ? sanitizeString(req.body.notes) : existing[0].notes;

    let subtotal = Number(existing[0].subtotal);
    if (Array.isArray(req.body.items) && req.body.items.length > 0) {
      subtotal = 0;
      for (const item of req.body.items) {
        const itemQty = Math.max(1, parseInt(item.qty, 10) || 1);
        const itemBonusQty = Math.max(0, parseInt(item.bonus_qty, 10) || 0);
        const itemBonusProductId = item.bonus_product_id ? parseInt(item.bonus_product_id, 10) : null;
        const itemBonusNote = sanitizeString(item.bonus_note || null);
        const itemPrice = Number(item.unit_price || 0);
        const itemDisc = Number(item.discount_amount || 0);
        const itemSub = Math.max(0, itemQty * itemPrice - itemDisc);
        subtotal += itemSub;
        if (item.id) {
          await conn.query(
            'UPDATE store_order_items SET qty = ?, bonus_qty = ?, bonus_product_id = ?, bonus_note = ?, unit_price = ?, discount_amount = ?, subtotal = ? WHERE id = ? AND order_id = ?',
            [itemQty, itemBonusQty, itemBonusProductId, itemBonusNote, itemPrice, itemDisc, itemSub, parseInt(item.id, 10), id]
          );
        }
      }
    }

    const grand_total = Math.max(0, subtotal - discount_total + shipping_cost);
    await conn.query(
      'UPDATE store_orders SET status = ?, subtotal = ?, discount_total = ?, shipping_cost = ?, grand_total = ?, notes = ?, is_read_notif = 1, processed_by = ? WHERE id = ?',
      [status, subtotal, discount_total, shipping_cost, grand_total, notes, req.user.id, id]
    );

    await conn.commit();
    res.json({ success: true, message: 'Pesanan berhasil diperbarui' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

app.delete('/api/orders/:id', authenticate, async (req, res) => {
  try {
    const id = parseInt(req.params.id, 10);
    await pool.query('DELETE FROM store_orders WHERE id = ?', [id]);
    res.json({ success: true, message: 'Pesanan berhasil dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 8. POS TRANSACTIONS (KASIR)
// =============================================
app.get('/api/transactions', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (t.invoice_number LIKE ? OR s.name LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like);
    }
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM transactions t LEFT JOIN stores s ON t.store_id = s.id ${where}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT t.*, s.name AS store_name, s.store_code, u.name AS cashier_name
       FROM transactions t
       LEFT JOIN stores s ON t.store_id = s.id
       LEFT JOIN users u ON t.cashier_id = u.id
       ${where} ORDER BY t.id ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    if (rows.length) {
      const ids = rows.map((r) => r.id);
      const [items] = await pool.query('SELECT * FROM transaction_items WHERE transaction_id IN (?)', [ids]);
      rows.forEach((r) => {
        r.items = items.filter((i) => i.transaction_id === r.id);
      });
    }
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/transactions', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (!items.length) {
      return res.status(400).json({ success: false, message: 'Keranjang belanja masih kosong' });
    }

    const store_id = req.body.store_id ? parseInt(req.body.store_id, 10) : null;
    const order_id = req.body.order_id ? parseInt(req.body.order_id, 10) : null;
    const invoice_number = `INV-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(1000 + Math.random() * 9000)}`;

    const subtotal = Number(req.body.subtotal || 0);
    const item_discount_total = Number(req.body.item_discount_total || 0);
    const discount_type = req.body.discount_type === 'percent' ? 'percent' : 'fixed';
    const discount_value = Number(req.body.discount_value || 0);
    const discount_amount = Number(req.body.discount_amount || 0);
    const tax_percent = Number(req.body.tax_percent || 0);
    const tax_amount = Number(req.body.tax_amount || 0);
    const shipping_cost = Number(req.body.shipping_cost || 0);
    const grand_total = Number(req.body.grand_total || 0);
    const payment_method = ['tunai', 'transfer', 'qris', 'piutang', 'custom'].includes(req.body.payment_method)
      ? req.body.payment_method
      : 'tunai';
    const payment_custom_label = sanitizeString(req.body.payment_custom_label || null);
    const paid_amount = Number(req.body.paid_amount || 0);
    const change_amount = Math.max(0, paid_amount - grand_total);

    let payment_status = 'lunas';
    if (payment_method === 'piutang' || paid_amount < grand_total) {
      payment_status = paid_amount > 0 ? 'sebagian' : 'belum_lunas';
    }

    const [txRes] = await conn.query(
      `INSERT INTO transactions (invoice_number, store_id, order_id, cashier_id, subtotal, item_discount_total, discount_type, discount_value, discount_amount, tax_percent, tax_amount, shipping_cost, grand_total, payment_method, payment_custom_label, paid_amount, change_amount, payment_status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoice_number,
        store_id,
        order_id,
        req.user.id,
        subtotal,
        item_discount_total,
        discount_type,
        discount_value,
        discount_amount,
        tax_percent,
        tax_amount,
        shipping_cost,
        grand_total,
        payment_method,
        payment_custom_label,
        paid_amount,
        change_amount,
        payment_status,
        sanitizeString(req.body.notes || ''),
      ]
    );

    for (const item of items) {
      const productId = parseInt(item.product_id, 10);
      const qty = parseInt(item.qty, 10);
      const bonusQty = Math.max(0, parseInt(item.bonus_qty, 10) || 0);
      const bonusProductId = item.bonus_product_id ? parseInt(item.bonus_product_id, 10) : productId;
      const bonusNote = sanitizeString(item.bonus_note || null);
      const unitMultiplier = parseInt(item.unit_multiplier, 10) || 1;
      const soldStock = qty * unitMultiplier;

      await conn.query(
        `INSERT INTO transaction_items (transaction_id, product_id, product_name, unit, variant, serial_number, qty, bonus_qty, bonus_product_id, bonus_note, price_type, unit_price, discount_type, discount_value, discount_amount, subtotal)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          txRes.insertId,
          productId,
          sanitizeString(item.product_name),
          sanitizeString(item.unit || 'pcs'),
          sanitizeString(item.variant || null),
          sanitizeString(item.serial_number || null),
          qty,
          bonusQty,
          item.bonus_product_id ? bonusProductId : null,
          bonusNote,
          item.price_type === 'grosir' ? 'grosir' : 'ecer',
          Number(item.unit_price),
          item.discount_type === 'percent' ? 'percent' : 'fixed',
          Number(item.discount_value || 0),
          Number(item.discount_amount || 0),
          Number(item.subtotal),
        ]
      );

      await conn.query('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?', [soldStock, productId]);
      await conn.query(
        'INSERT INTO stock_movements (product_id, type, qty, reference_type, reference_id, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [productId, 'out', soldStock, 'transaction', txRes.insertId, `Penjualan ${invoice_number}`, req.user.id]
      );

      if (bonusQty > 0) {
        await conn.query('UPDATE products SET stock = GREATEST(0, stock - ?) WHERE id = ?', [bonusQty, bonusProductId]);
        await conn.query(
          'INSERT INTO stock_movements (product_id, type, qty, reference_type, reference_id, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
          [
            bonusProductId,
            'out',
            bonusQty,
            'transaction',
            txRes.insertId,
            `Bonus penjualan ${invoice_number}${bonusNote ? ` (${bonusNote})` : ''}`,
            req.user.id,
          ]
        );
      }
    }

    if (store_id) {
      const unpaid = Math.max(0, grand_total - paid_amount);
      await conn.query(
        'UPDATE stores SET total_spent = total_spent + ?, total_receivable = total_receivable + ?, last_order_at = NOW() WHERE id = ?',
        [grand_total, unpaid, store_id]
      );
    }

    if (order_id) {
      await conn.query("UPDATE store_orders SET status = 'selesai', is_read_notif = 1 WHERE id = ?", [order_id]);
    }

    await conn.commit();
    res.status(201).json({
      success: true,
      message: 'Transaksi berhasil disimpan',
      data: {
        id: txRes.insertId,
        invoice_number,
        grand_total,
        paid_amount,
        change_amount,
        payment_status,
      },
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

// =============================================
// 9. RECEIVABLES (PIUTANG TOKO)
// =============================================
app.get('/api/receivables', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    let where = 'WHERE total_receivable > 0';
    const params = [];
    if (search) {
      where += ' AND (name LIKE ? OR store_code LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM stores ${where}`, params);
    const [rows] = await pool.query(
      `SELECT id, store_code, name, owner_name, phone, credit_limit, total_receivable, total_spent
       FROM stores ${where} ORDER BY total_receivable ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/receivables/pay', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const store_id = parseInt(req.body.store_id, 10);
    const amount = Number(req.body.amount || 0);
    if (!store_id || amount <= 0) {
      return res.status(400).json({ success: false, message: 'Toko dan nominal pembayaran wajib valid' });
    }
    await conn.query(
      'INSERT INTO receivable_payments (store_id, amount, payment_method, notes, created_by) VALUES (?, ?, ?, ?, ?)',
      [store_id, amount, sanitizeString(req.body.payment_method || 'tunai'), sanitizeString(req.body.notes || ''), req.user.id]
    );
    await conn.query('UPDATE stores SET total_receivable = GREATEST(0, total_receivable - ?) WHERE id = ?', [amount, store_id]);
    await conn.commit();
    res.json({ success: true, message: 'Pembayaran piutang berhasil dicatat' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

app.put('/api/receivables/:storeId', authenticate, async (req, res) => {
  try {
    const storeId = parseInt(req.params.storeId, 10);
    const total_receivable = Math.max(0, Number(req.body.total_receivable || 0));
    const credit_limit = Math.max(0, Number(req.body.credit_limit || 0));
    await pool.query('UPDATE stores SET total_receivable = ?, credit_limit = ? WHERE id = ?', [
      total_receivable,
      credit_limit,
      storeId,
    ]);
    res.json({ success: true, message: 'Data piutang toko berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/receivables/:storeId', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const storeId = parseInt(req.params.storeId, 10);
    await conn.query('UPDATE stores SET total_receivable = 0 WHERE id = ?', [storeId]);
    await conn.query('DELETE FROM receivable_payments WHERE store_id = ?', [storeId]);
    await conn.commit();
    res.json({ success: true, message: 'Piutang toko berhasil dihapus / direset' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

// =============================================
// 10. SUPPLIERS & PURCHASE ORDERS (PO)
// =============================================
app.get('/api/suppliers', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (name LIKE ? OR contact_person LIKE ? OR phone LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like, like);
    }
    const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM suppliers ${where}`, params);
    const [rows] = await pool.query(`SELECT * FROM suppliers ${where} ORDER BY id ${order} LIMIT ? OFFSET ?`, [
      ...params,
      limit,
      offset,
    ]);
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/suppliers', authenticate, async (req, res) => {
  try {
    const name = sanitizeString(req.body.name);
    if (!name) return res.status(400).json({ success: false, message: 'Nama supplier wajib diisi' });
    const [result] = await pool.query(
      'INSERT INTO suppliers (name, contact_person, phone, email, address) VALUES (?, ?, ?, ?, ?)',
      [name, sanitizeString(req.body.contact_person || ''), sanitizeString(req.body.phone || ''), sanitizeString(req.body.email || ''), sanitizeString(req.body.address || '')]
    );
    res.status(201).json({ success: true, message: 'Supplier berhasil ditambahkan', data: { id: result.insertId } });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/suppliers/:id', authenticate, async (req, res) => {
  try {
    await pool.query('UPDATE suppliers SET name=?, contact_person=?, phone=?, email=?, address=? WHERE id=?', [
      sanitizeString(req.body.name),
      sanitizeString(req.body.contact_person || ''),
      sanitizeString(req.body.phone || ''),
      sanitizeString(req.body.email || ''),
      sanitizeString(req.body.address || ''),
      parseInt(req.params.id, 10),
    ]);
    res.json({ success: true, message: 'Supplier diperbarui' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.delete('/api/suppliers/:id', authenticate, async (req, res) => {
  try {
    await pool.query('DELETE FROM suppliers WHERE id = ?', [parseInt(req.params.id, 10)]);
    res.json({ success: true, message: 'Supplier dihapus' });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/purchase-orders', authenticate, async (req, res) => {
  try {
    const { page, limit, offset, search, order } = parsePagination(req.query);
    let where = 'WHERE 1=1';
    const params = [];
    if (search) {
      where += ' AND (po.po_number LIKE ? OR s.name LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    const [[{ total }]] = await pool.query(
      `SELECT COUNT(*) AS total FROM purchase_orders po JOIN suppliers s ON po.supplier_id = s.id ${where}`,
      params
    );
    const [rows] = await pool.query(
      `SELECT po.*, s.name AS supplier_name FROM purchase_orders po JOIN suppliers s ON po.supplier_id = s.id
       ${where} ORDER BY po.id ${order} LIMIT ? OFFSET ?`,
      [...params, limit, offset]
    );
    paginatedResponse(res, rows, total, page, limit);
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.post('/api/purchase-orders', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const supplier_id = parseInt(req.body.supplier_id, 10);
    const items = Array.isArray(req.body.items) ? req.body.items : [];
    if (!supplier_id || !items.length) {
      return res.status(400).json({ success: false, message: 'Supplier dan item PO wajib diisi' });
    }
    const po_number = `PO-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${Math.floor(100 + Math.random() * 900)}`;
    const total_amount = items.reduce((s, i) => s + Number(i.qty) * Number(i.buy_price), 0);
    const paid_amount = Number(req.body.paid_amount || 0);
    const payment_status = paid_amount >= total_amount ? 'lunas' : paid_amount > 0 ? 'sebagian' : 'belum_lunas';

    const [poRes] = await conn.query(
      `INSERT INTO purchase_orders (po_number, supplier_id, status, total_amount, paid_amount, payment_status, notes, created_by)
       VALUES (?, ?, 'dipesan', ?, ?, ?, ?, ?)`,
      [po_number, supplier_id, total_amount, paid_amount, payment_status, sanitizeString(req.body.notes || ''), req.user.id]
    );

    for (const item of items) {
      await conn.query(
        'INSERT INTO purchase_order_items (po_id, product_id, qty, buy_price, subtotal) VALUES (?, ?, ?, ?, ?)',
        [poRes.insertId, parseInt(item.product_id, 10), parseInt(item.qty, 10), Number(item.buy_price), Number(item.qty) * Number(item.buy_price)]
      );
    }
    const debt = Math.max(0, total_amount - paid_amount);
    if (debt > 0) {
      await conn.query('UPDATE suppliers SET total_debt = total_debt + ? WHERE id = ?', [debt, supplier_id]);
    }
    await conn.commit();
    res.status(201).json({ success: true, message: 'Purchase Order berhasil dibuat', data: { id: poRes.insertId, po_number } });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

app.put('/api/purchase-orders/:id/receive', authenticate, async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const id = parseInt(req.params.id, 10);
    const [poRows] = await conn.query('SELECT * FROM purchase_orders WHERE id = ?', [id]);
    if (!poRows.length) return res.status(404).json({ success: false, message: 'PO tidak ditemukan' });
    if (poRows[0].status === 'diterima') {
      return res.status(400).json({ success: false, message: 'PO sudah diterima sebelumnya' });
    }
    const [items] = await conn.query('SELECT * FROM purchase_order_items WHERE po_id = ?', [id]);
    for (const item of items) {
      await conn.query('UPDATE products SET stock = stock + ?, buy_price = ? WHERE id = ?', [item.qty, item.buy_price, item.product_id]);
      await conn.query(
        'INSERT INTO stock_movements (product_id, type, qty, reference_type, reference_id, notes, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [item.product_id, 'in', item.qty, 'purchase_order', id, `Penerimaan ${poRows[0].po_number}`, req.user.id]
      );
    }
    await conn.query("UPDATE purchase_orders SET status = 'diterima' WHERE id = ?", [id]);
    await conn.commit();
    res.json({ success: true, message: 'Barang PO diterima dan stok otomatis bertambah' });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

// =============================================
// 11. REPORTS (LABA RUGI, ARUS KAS, MARGIN, RINGKASAN)
// =============================================
app.get('/api/reports/summary', authenticate, async (req, res) => {
  try {
    const startDate = sanitizeString(req.query.start_date || '');
    const endDate = sanitizeString(req.query.end_date || '');

    const buildDateFilter = (col) => {
      const clauses = [];
      const params = [];
      if (startDate) {
        clauses.push(`DATE(${col}) >= ?`);
        params.push(startDate);
      }
      if (endDate) {
        clauses.push(`DATE(${col}) <= ?`);
        params.push(endDate);
      }
      return {
        where: clauses.length ? `WHERE ${clauses.join(' AND ')}` : '',
        and: clauses.length ? `AND ${clauses.join(' AND ')}` : '',
        params,
      };
    };

    const txFilter = buildDateFilter('created_at');
    const tiTxFilter = buildDateFilter('t.created_at');
    const poFilter = buildDateFilter('created_at');
    const rpFilter = buildDateFilter('created_at');

    const [[sales]] = await pool.query(
      `SELECT COALESCE(SUM(grand_total), 0) AS revenue, COALESCE(SUM(discount_amount + item_discount_total), 0) AS total_discount, COUNT(*) AS tx_count FROM transactions ${txFilter.where}`,
      txFilter.params
    );
    const [[cogs]] = await pool.query(
      `SELECT COALESCE(SUM(ti.qty * p.buy_price), 0) AS total_hpp
       FROM transaction_items ti
       JOIN transactions t ON ti.transaction_id = t.id
       JOIN products p ON ti.product_id = p.id
       ${tiTxFilter.where}`,
      tiTxFilter.params
    );
    const [[poStats]] = await pool.query(
      `SELECT COALESCE(SUM(paid_amount), 0) AS cash_out FROM purchase_orders ${poFilter.where}`,
      poFilter.params
    );
    const [[cashIn]] = await pool.query(
      `SELECT COALESCE(SUM(paid_amount), 0) AS cash_in FROM transactions ${txFilter.where}`,
      txFilter.params
    );
    const [[receivablePaid]] = await pool.query(
      `SELECT COALESCE(SUM(amount), 0) AS paid FROM receivable_payments ${rpFilter.where}`,
      rpFilter.params
    );

    const [productMargins] = await pool.query(
      `SELECT p.id, p.sku, p.name, p.buy_price, p.retail_price,
        COALESCE(SUM(CASE WHEN t.id IS NOT NULL THEN ti.qty ELSE 0 END), 0) AS sold_qty,
        COALESCE(SUM(CASE WHEN t.id IS NOT NULL THEN ti.subtotal ELSE 0 END), 0) AS revenue,
        COALESCE(SUM(CASE WHEN t.id IS NOT NULL THEN ti.qty * p.buy_price ELSE 0 END), 0) AS hpp
      FROM products p
      LEFT JOIN transaction_items ti ON ti.product_id = p.id
      LEFT JOIN transactions t ON ti.transaction_id = t.id ${tiTxFilter.and}
      WHERE p.is_active = 1
      GROUP BY p.id
      ORDER BY revenue DESC
      LIMIT 30`,
      tiTxFilter.params
    );

    const revenue = Number(sales.revenue);
    const totalHpp = Number(cogs.total_hpp);
    const grossProfit = revenue - totalHpp;
    const totalCashIn = Number(cashIn.cash_in) + Number(receivablePaid.paid);
    const totalCashOut = Number(poStats.cash_out);

    res.json({
      success: true,
      data: {
        period: { start_date: startDate || null, end_date: endDate || null },
        profitAndLoss: {
          revenue,
          totalHpp,
          grossProfit,
          grossMarginPercent: revenue > 0 ? Number(((grossProfit / revenue) * 100).toFixed(2)) : 0,
          totalDiscount: Number(sales.total_discount),
          txCount: Number(sales.tx_count),
        },
        cashFlow: {
          cashIn: totalCashIn,
          cashOut: totalCashOut,
          netCashFlow: totalCashIn - totalCashOut,
        },
        productMargins: productMargins.map((m) => ({
          ...m,
          profit: Number(m.revenue) - Number(m.hpp),
          margin_percent: Number(m.revenue) > 0 ? Number((((Number(m.revenue) - Number(m.hpp)) / Number(m.revenue)) * 100).toFixed(1)) : 0,
        })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// =============================================
// 12. PUBLIC CATALOG, CUSTOMER REGISTER & ADMIN SETTINGS
// =============================================
app.post('/api/auth/register-customer', async (req, res) => {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const name = sanitizeString(req.body.name);
    const store_name = sanitizeString(req.body.store_name || req.body.name);
    const phone = normalizePhone(sanitizeString(req.body.phone || ''));
    const address = sanitizeString(req.body.address || '');
    const password = req.body.password;

    if (!name || !phone || !password) {
      return res.status(400).json({ success: false, message: 'Nama, No HP/WA, dan password wajib diisi' });
    }
    const [existing] = await conn.query('SELECT id FROM users WHERE phone = ?', [phone]);
    if (existing.length) {
      return res.status(400).json({ success: false, message: 'Nomor HP/WA sudah terdaftar. Silakan login.' });
    }

    const codeSuffix = Date.now().toString().slice(-5);
    const store_code = `TOKO-${codeSuffix}`;
    const barcode = `STR-${Date.now()}`;
    const [storeRes] = await conn.query(
      'INSERT INTO stores (store_code, barcode, name, owner_name, phone, address, tier) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [store_code, barcode, store_name, name, phone, address, 'retail']
    );

    const email = `${phone}@sentrakorek.local`;
    const hashed = await bcrypt.hash(password, 10);
    const [userRes] = await conn.query(
      'INSERT INTO users (name, email, password, role, phone, store_id, is_active) VALUES (?, ?, ?, ?, ?, ?, 1)',
      [name, email, hashed, 'toko', phone, storeRes.insertId]
    );

    await conn.commit();
    const userPayload = {
      id: userRes.insertId,
      name,
      email,
      role: 'toko',
      phone,
      store_id: storeRes.insertId,
    };
    const token = jwt.sign(userPayload, JWT_SECRET, { expiresIn: '7d' });
    res.status(201).json({
      success: true,
      message: 'Registrasi berhasil! Selamat berbelanja.',
      data: { token, user: userPayload },
    });
  } catch (err) {
    await conn.rollback();
    res.status(500).json({ success: false, message: err.message });
  } finally {
    conn.release();
  }
});

app.get('/api/public/catalog', async (req, res) => {
  try {
    const search = sanitizeString(req.query.search || '');
    const categoryId = req.query.category_id ? parseInt(req.query.category_id, 10) : null;

    const [[settings]] = await pool.query('SELECT site_name, logo_url, address, whatsapp_number FROM site_settings WHERE id = 1');
    const [categories] = await pool.query('SELECT id, name FROM categories ORDER BY name ASC');

    let where = 'WHERE p.is_active = 1';
    const params = [];
    if (search) {
      where += ' AND (p.name LIKE ? OR p.sku LIKE ?)';
      params.push(`%${search}%`, `%${search}%`);
    }
    if (categoryId) {
      where += ' AND p.category_id = ?';
      params.push(categoryId);
    }

    const [products] = await pool.query(
      `SELECT p.id, p.sku, p.name, p.category_id, p.unit, p.variants, p.retail_price, p.wholesale_tiers, p.stock, p.image_url, c.name AS category_name
       FROM products p LEFT JOIN categories c ON p.category_id = c.id
       ${where} ORDER BY p.id DESC LIMIT 100`,
      params
    );

    res.json({
      success: true,
      data: {
        settings: settings || { site_name: 'Cahaya Mulur Barokah', logo_url: null, address: '', whatsapp_number: '' },
        categories,
        products: products.map((p) => ({
          ...p,
          variants: parseJsonField(p.variants, []),
          wholesale_tiers: parseJsonField(p.wholesale_tiers, []),
        })),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.get('/api/settings', authenticate, requireAdmin, async (req, res) => {
  try {
    const [[settings]] = await pool.query('SELECT * FROM site_settings WHERE id = 1');
    res.json({ success: true, data: settings || {} });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

app.put('/api/settings', authenticate, requireAdmin, upload.single('logo'), async (req, res) => {
  try {
    const [[existing]] = await pool.query('SELECT * FROM site_settings WHERE id = 1');
    const site_name = sanitizeString(req.body.site_name || existing?.site_name || 'Cahaya Mulur Barokah');
    const address = sanitizeString(req.body.address || '');
    const whatsapp_number = normalizePhone(sanitizeString(req.body.whatsapp_number || ''));
    const logo_url = req.file ? `/uploads/${req.file.filename}` : existing?.logo_url || null;

    await pool.query(
      `INSERT INTO site_settings (id, site_name, logo_url, address, whatsapp_number)
       VALUES (1, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE site_name=VALUES(site_name), logo_url=VALUES(logo_url), address=VALUES(address), whatsapp_number=VALUES(whatsapp_number)`,
      [site_name, logo_url, address, whatsapp_number]
    );
    const [[updated]] = await pool.query('SELECT * FROM site_settings WHERE id = 1');
    res.json({ success: true, message: 'Pengaturan landing page berhasil disimpan', data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
});

// Global Error Handler
app.use((err, req, res, next) => {
  res.status(err.status || 500).json({ success: false, message: err.message || 'Internal Server Error' });
});

app.listen(PORT, () => {
  console.log(`Sentra Korek Api Backend running on http://localhost:${PORT}`);
});
