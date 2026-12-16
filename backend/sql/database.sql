-- Database Schema for Sentra Korek Api (Kasgo / Distribution & POS)
CREATE DATABASE IF NOT EXISTS sentrakorekapi_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sentrakorekapi_db;

-- 1. Users (Admin, Sales/Kasir, Toko)
CREATE TABLE IF NOT EXISTS users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  email VARCHAR(150) NOT NULL UNIQUE,
  password VARCHAR(255) NOT NULL,
  role ENUM('admin', 'sales', 'toko') NOT NULL DEFAULT 'sales',
  phone VARCHAR(30),
  store_id INT NULL,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 2. Stores / Pelanggan (with unique store barcode for visit scan)
CREATE TABLE IF NOT EXISTS stores (
  id INT AUTO_INCREMENT PRIMARY KEY,
  store_code VARCHAR(50) NOT NULL UNIQUE,
  barcode VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  owner_name VARCHAR(120),
  phone VARCHAR(30),
  address TEXT,
  city VARCHAR(100),
  province_code VARCHAR(20) NULL,
  province_name VARCHAR(120) NULL,
  regency_code VARCHAR(20) NULL,
  regency_name VARCHAR(120) NULL,
  district_code VARCHAR(20) NULL,
  district_name VARCHAR(120) NULL,
  village_code VARCHAR(20) NULL,
  village_name VARCHAR(120) NULL,
  tier ENUM('retail', 'grosir', 'vip') DEFAULT 'retail',
  credit_limit DECIMAL(15,2) DEFAULT 0,
  total_receivable DECIMAL(15,2) DEFAULT 0,
  total_spent DECIMAL(15,2) DEFAULT 0,
  visit_count INT DEFAULT 0,
  last_order_at DATETIME NULL,
  notes TEXT,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- 3. Categories
CREATE TABLE IF NOT EXISTS categories (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description VARCHAR(255),
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- 4. Products (with multi-unit, variants, serial number flag, retail & wholesale)
CREATE TABLE IF NOT EXISTS products (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sku VARCHAR(60) NOT NULL UNIQUE,
  barcode VARCHAR(80) NOT NULL UNIQUE,
  name VARCHAR(180) NOT NULL,
  category_id INT NULL,
  unit VARCHAR(30) DEFAULT 'pcs',
  multi_units JSON NULL, -- e.g. [{"unit":"pak","qty":20,"price":45000},{"unit":"dus","qty":100,"price":210000}]
  variants JSON NULL,    -- e.g. ["Merah","Biru","Hitam"]
  has_serial_number TINYINT(1) DEFAULT 0,
  buy_price DECIMAL(15,2) NOT NULL DEFAULT 0,
  retail_price DECIMAL(15,2) NOT NULL DEFAULT 0,
  wholesale_tiers JSON NULL, -- e.g. [{"min_qty":10,"price":2200},{"min_qty":50,"price":2000}]
  stock INT NOT NULL DEFAULT 0,
  min_stock INT NOT NULL DEFAULT 10,
  batch_number VARCHAR(60) NULL,
  expiry_date DATE NULL,
  image_url VARCHAR(255) NULL,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
);

-- 5. Stock Movements (In / Out / Adjustment / Batch tracking)
CREATE TABLE IF NOT EXISTS stock_movements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  product_id INT NOT NULL,
  type ENUM('in', 'out', 'adjustment') NOT NULL,
  qty INT NOT NULL,
  reference_type VARCHAR(50),
  reference_id INT NULL,
  batch_number VARCHAR(60),
  notes VARCHAR(255),
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- 6. Promotions (Tebus Murah, Beli X Gratis Y, Harga Bertingkat)
CREATE TABLE IF NOT EXISTS promotions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  type ENUM('tebus_murah', 'beli_x_gratis_y', 'harga_bertingkat') NOT NULL,
  min_purchase DECIMAL(15,2) DEFAULT 0,
  discount_type ENUM('percent', 'fixed') DEFAULT 'fixed',
  discount_value DECIMAL(15,2) DEFAULT 0,
  buy_qty INT DEFAULT 0,
  free_qty INT DEFAULT 0,
  product_id INT NULL,
  start_date DATE NULL,
  end_date DATE NULL,
  is_active TINYINT(1) DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
);

-- 7. Store Orders (Orders submitted by Toko -> triggers notification for Sales/Admin)
CREATE TABLE IF NOT EXISTS store_orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_number VARCHAR(60) NOT NULL UNIQUE,
  store_id INT NOT NULL,
  status ENUM('pending', 'diproses', 'dikirim', 'selesai', 'dibatalkan') NOT NULL DEFAULT 'pending',
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  discount_total DECIMAL(15,2) NOT NULL DEFAULT 0,
  shipping_cost DECIMAL(15,2) NOT NULL DEFAULT 0,
  grand_total DECIMAL(15,2) NOT NULL DEFAULT 0,
  notes TEXT,
  is_read_notif TINYINT(1) DEFAULT 0,
  processed_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS store_order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  order_id INT NOT NULL,
  product_id INT NOT NULL,
  unit VARCHAR(30) DEFAULT 'pcs',
  variant VARCHAR(80) NULL,
  qty INT NOT NULL,
  bonus_qty INT NOT NULL DEFAULT 0,
  bonus_product_id INT NULL,
  bonus_note VARCHAR(120) NULL,
  price_type ENUM('ecer', 'grosir') DEFAULT 'ecer',
  unit_price DECIMAL(15,2) NOT NULL,
  discount_amount DECIMAL(15,2) DEFAULT 0,
  subtotal DECIMAL(15,2) NOT NULL,
  FOREIGN KEY (order_id) REFERENCES store_orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- 8. POS Transactions (Kasir & Visit Transactions)
CREATE TABLE IF NOT EXISTS transactions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  invoice_number VARCHAR(60) NOT NULL UNIQUE,
  store_id INT NULL,
  order_id INT NULL,
  cashier_id INT NULL,
  subtotal DECIMAL(15,2) NOT NULL DEFAULT 0,
  item_discount_total DECIMAL(15,2) NOT NULL DEFAULT 0,
  discount_type ENUM('fixed', 'percent') DEFAULT 'fixed',
  discount_value DECIMAL(15,2) DEFAULT 0,
  discount_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  tax_percent DECIMAL(5,2) DEFAULT 0,
  tax_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  shipping_cost DECIMAL(15,2) NOT NULL DEFAULT 0,
  grand_total DECIMAL(15,2) NOT NULL DEFAULT 0,
  payment_method ENUM('tunai', 'transfer', 'qris', 'piutang', 'custom') NOT NULL DEFAULT 'tunai',
  payment_custom_label VARCHAR(80) NULL,
  paid_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  change_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  payment_status ENUM('lunas', 'sebagian', 'belum_lunas') NOT NULL DEFAULT 'lunas',
  notes TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE SET NULL,
  FOREIGN KEY (order_id) REFERENCES store_orders(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS transaction_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  transaction_id INT NOT NULL,
  product_id INT NOT NULL,
  product_name VARCHAR(180) NOT NULL,
  unit VARCHAR(30) DEFAULT 'pcs',
  variant VARCHAR(80) NULL,
  serial_number VARCHAR(120) NULL,
  qty INT NOT NULL,
  bonus_qty INT NOT NULL DEFAULT 0,
  bonus_product_id INT NULL,
  bonus_note VARCHAR(120) NULL,
  price_type ENUM('ecer', 'grosir') DEFAULT 'ecer',
  unit_price DECIMAL(15,2) NOT NULL,
  discount_type ENUM('fixed', 'percent') DEFAULT 'fixed',
  discount_value DECIMAL(15,2) DEFAULT 0,
  discount_amount DECIMAL(15,2) DEFAULT 0,
  subtotal DECIMAL(15,2) NOT NULL,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- 9. Receivable Payments (Pelunasan Piutang Toko)
CREATE TABLE IF NOT EXISTS receivable_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  store_id INT NOT NULL,
  transaction_id INT NULL,
  amount DECIMAL(15,2) NOT NULL,
  payment_method VARCHAR(50) DEFAULT 'tunai',
  notes VARCHAR(255),
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (store_id) REFERENCES stores(id) ON DELETE CASCADE,
  FOREIGN KEY (transaction_id) REFERENCES transactions(id) ON DELETE SET NULL
);

-- 10. Suppliers & Purchase Orders (PO)
CREATE TABLE IF NOT EXISTS suppliers (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(150) NOT NULL,
  contact_person VARCHAR(120),
  phone VARCHAR(30),
  email VARCHAR(120),
  address TEXT,
  total_debt DECIMAL(15,2) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS purchase_orders (
  id INT AUTO_INCREMENT PRIMARY KEY,
  po_number VARCHAR(60) NOT NULL UNIQUE,
  supplier_id INT NOT NULL,
  status ENUM('draft', 'dipesan', 'diterima', 'dibatalkan') DEFAULT 'draft',
  total_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  paid_amount DECIMAL(15,2) NOT NULL DEFAULT 0,
  payment_status ENUM('lunas', 'sebagian', 'belum_lunas') DEFAULT 'belum_lunas',
  notes TEXT,
  created_by INT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (supplier_id) REFERENCES suppliers(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS purchase_order_items (
  id INT AUTO_INCREMENT PRIMARY KEY,
  po_id INT NOT NULL,
  product_id INT NOT NULL,
  qty INT NOT NULL,
  buy_price DECIMAL(15,2) NOT NULL,
  subtotal DECIMAL(15,2) NOT NULL,
  FOREIGN KEY (po_id) REFERENCES purchase_orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
);

-- 11. Site Settings (Logo, Alamat, No WA untuk Landing Page)
CREATE TABLE IF NOT EXISTS site_settings (
  id INT PRIMARY KEY DEFAULT 1,
  site_name VARCHAR(150) DEFAULT 'Cahaya Mulur Barokah',
  logo_url VARCHAR(255) NULL,
  address TEXT,
  whatsapp_number VARCHAR(30) DEFAULT '081111222333',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

INSERT IGNORE INTO site_settings (id, site_name, address, whatsapp_number) VALUES
(1, 'Cahaya Mulur Barokah', 'Jl. Pasar Baru No. 12, Bandung', '081111222333');

-- =============================================
-- SAMPLE SEED DATA
-- =============================================

-- Default password for demo accounts: "password123"
-- Hash generated with bcryptjs (10 rounds)
INSERT INTO stores (store_code, barcode, name, owner_name, phone, address, city, tier, credit_limit, total_receivable, total_spent, visit_count, last_order_at) VALUES
('TOKO-001', 'STR-8990001001', 'Toko Sumber Rejeki', 'Budi Santoso', '081234567890', 'Jl. Pasar Baru No. 12', 'Bandung', 'grosir', 10000000, 1250000, 18500000, 14, NOW()),
('TOKO-002', 'STR-8990001002', 'Warung Berkah Jaya', 'Siti Aminah', '081298765432', 'Jl. Raya Cibiru No. 45', 'Bandung', 'retail', 3000000, 0, 4200000, 6, DATE_SUB(NOW(), INTERVAL 3 DAY)),
('TOKO-003', 'STR-8990001003', 'Agen Maju Makmur', 'Hendra Wijaya', '081355566677', 'Jl. Soekarno Hatta No. 88', 'Cimahi', 'vip', 25000000, 3500000, 52000000, 28, DATE_SUB(NOW(), INTERVAL 1 DAY));

INSERT INTO users (name, email, password, role, phone, store_id) VALUES
('Admin Sentra', 'admin@sentrakorek.id', '$2a$10$wj9BoradIs.3tuid2DT26e1rGaXfVA064SZMolqLb6bYnNwzUXqq.', 'admin', '081111222333', NULL),
('Sales Lapangan', 'sales@sentrakorek.id', '$2a$10$wj9BoradIs.3tuid2DT26e1rGaXfVA064SZMolqLb6bYnNwzUXqq.', 'sales', '081222333444', NULL),
('Toko Sumber Rejeki', 'toko@sentrakorek.id', '$2a$10$wj9BoradIs.3tuid2DT26e1rGaXfVA064SZMolqLb6bYnNwzUXqq.', 'toko', '081234567890', 1);

INSERT INTO categories (name, description) VALUES
('Korek Api Gas', 'Berbagai jenis korek api gas standar & bara'),
('Korek Api Elektrik', 'Korek api USB rechargeable dan plasma'),
('Isi Ulang Gas', 'Tabung gas butane refill'),
('Aksesoris Rokok', 'Asbak, kotak rokok, dan perlengkapan lainnya');

INSERT INTO products (sku, barcode, name, category_id, unit, multi_units, variants, has_serial_number, buy_price, retail_price, wholesale_tiers, stock, min_stock, batch_number, expiry_date) VALUES
('KRK-001', '8991001000011', 'Korek Api Cricket Original', 1, 'pcs',
 '[{"unit":"pack","qty":25,"price":62500},{"unit":"box","qty":50,"price":120000},{"unit":"slop","qty":50,"price":120000}]',
 '["Merah","Biru","Hijau","Kuning","Hitam"]', 0, 1800, 3000,
 '[{"min_qty":25,"price":2500},{"min_qty":50,"price":2400},{"min_qty":200,"price":2200}]',
 1200, 100, 'BCH-2026-01', '2028-12-31'),
('KRK-002', '8991001000028', 'Korek Api Tokai Polos', 1, 'pcs',
 '[{"unit":"pack","qty":25,"price":47500},{"unit":"box","qty":50,"price":90000},{"unit":"slop","qty":50,"price":90000}]',
 '["Transparan","Merah","Biru"]', 0, 1400, 2500,
 '[{"min_qty":25,"price":1900},{"min_qty":50,"price":1800}]',
 2500, 200, 'BCH-2026-02', '2028-06-30'),
('KRK-003', '8991001000035', 'Korek Bara Windproof Metal', 1, 'pcs',
 '[{"unit":"box","qty":12,"price":120000}]',
 '["Silver","Gold","Hitam Matte"]', 0, 7500, 13000,
 '[{"min_qty":12,"price":10000},{"min_qty":60,"price":9200}]',
 320, 30, 'BCH-2026-03', NULL),
('KRK-004', '8991001000042', 'Korek Elektrik Plasma USB-C', 2, 'pcs',
 '[{"unit":"box","qty":10,"price":280000}]',
 '["Hitam","Biru Navy"]', 1, 21000, 35000,
 '[{"min_qty":10,"price":28000},{"min_qty":50,"price":26000}]',
 85, 15, 'BCH-2026-04', NULL),
('GAS-001', '8991002000018', 'Gas Butane Refill Robinson 220g', 3, 'kaleng',
 '[{"unit":"lusin","qty":12,"price":216000}]',
 '["Standard"]', 0, 14000, 22000,
 '[{"min_qty":12,"price":18000},{"min_qty":48,"price":16800}]',
 180, 24, 'BCH-2026-05', '2027-08-15');

INSERT INTO promotions (name, type, min_purchase, discount_type, discount_value, buy_qty, free_qty, product_id, start_date, end_date) VALUES
('Tebus Murah Belanja 500rb', 'tebus_murah', 500000, 'fixed', 25000, 0, 0, NULL, '2026-01-01', '2026-12-31'),
('Beli 50 Gratis 2 Cricket', 'beli_x_gratis_y', 0, 'fixed', 0, 50, 2, 1, '2026-01-01', '2026-12-31');

INSERT INTO suppliers (name, contact_person, phone, email, address, total_debt) VALUES
('PT Api Nusantara Jaya', 'Pak Darmawan', '021-5551234', 'sales@apinusantara.co.id', 'Kawasan Industri Jababeka Blok C-12', 4500000),
('CV Gas Mandiri Utama', 'Ibu Rina', '022-7778899', 'order@gasmandiri.id', 'Jl. Industri Cimahi No. 9', 0);

INSERT INTO store_orders (order_number, store_id, status, subtotal, discount_total, shipping_cost, grand_total, notes, is_read_notif) VALUES
('ORD-20261212-001', 1, 'pending', 310000, 0, 0, 310000, 'Mohon dikirim sore ini sekalian kunjungan', 0),
('ORD-20261211-002', 3, 'diproses', 1150000, 25000, 15000, 1140000, '1 dus Cricket campur warna', 1);

INSERT INTO store_order_items (order_id, product_id, unit, variant, qty, price_type, unit_price, discount_amount, subtotal) VALUES
(1, 1, 'pcs', 'Merah', 100, 'grosir', 2300, 0, 230000),
(1, 5, 'kaleng', 'Standard', 4, 'ecer', 20000, 0, 80000),
(2, 1, 'dus', 'Mix', 500, 'grosir', 2150, 0, 1075000);
