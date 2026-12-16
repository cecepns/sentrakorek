-- ============================================================================
-- Migration Updates (Kompatibel phpMyAdmin / MySQL / MariaDB cPanel)
-- Pilih database terlebih dahulu di phpMyAdmin sebelum menjalankan query ini.
-- ============================================================================

-- 1. Tabel baru: site_settings (Pengaturan Landing Page: Logo, Alamat, No WA)
CREATE TABLE IF NOT EXISTS site_settings (
  id INT PRIMARY KEY DEFAULT 1,
  site_name VARCHAR(150) DEFAULT 'Cahaya Mulur Barokah',
  logo_url VARCHAR(255) NULL,
  address TEXT,
  whatsapp_number VARCHAR(30) DEFAULT '081111222333',
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

-- Seed default site_settings jika belum ada
INSERT IGNORE INTO site_settings (id, site_name, address, whatsapp_number) VALUES
(1, 'Cahaya Mulur Barokah', 'Jl. Pasar Baru No. 12, Bandung', '081111222333');

-- Update nama toko default jika masih memakai nama lama
UPDATE site_settings
SET site_name = 'Cahaya Mulur Barokah'
WHERE id = 1 AND site_name = 'Sentra Korek Api';

-- 2. Update multi_units produk sample ke standar pcs / pack (25) / box (50) / slop (50)
UPDATE products
SET multi_units = '[{"unit":"pack","qty":25,"price":62500},{"unit":"box","qty":50,"price":120000},{"unit":"slop","qty":50,"price":120000}]'
WHERE sku = 'KRK-001';

UPDATE products
SET multi_units = '[{"unit":"pack","qty":25,"price":47500},{"unit":"box","qty":50,"price":90000},{"unit":"slop","qty":50,"price":90000}]'
WHERE sku = 'KRK-002';

-- 3. Perbaikan hash password akun demo ("password123") jika masih memakai hash lama
UPDATE users
SET password = '$2a$10$wj9BoradIs.3tuid2DT26e1rGaXfVA064SZMolqLb6bYnNwzUXqq.'
WHERE password = '$2a$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi';

-- 4. Kolom wilayah (Provinsi, Kabupaten, Kecamatan, Kelurahan) pada tabel stores
ALTER TABLE stores ADD COLUMN province_code VARCHAR(20) NULL AFTER city;
ALTER TABLE stores ADD COLUMN province_name VARCHAR(120) NULL AFTER province_code;
ALTER TABLE stores ADD COLUMN regency_code VARCHAR(20) NULL AFTER province_name;
ALTER TABLE stores ADD COLUMN regency_name VARCHAR(120) NULL AFTER regency_code;
ALTER TABLE stores ADD COLUMN district_code VARCHAR(20) NULL AFTER regency_name;
ALTER TABLE stores ADD COLUMN district_name VARCHAR(120) NULL AFTER district_code;
ALTER TABLE stores ADD COLUMN village_code VARCHAR(20) NULL AFTER district_name;
ALTER TABLE stores ADD COLUMN village_name VARCHAR(120) NULL AFTER village_code;

-- 5. Kolom bonus pada transaction_items
ALTER TABLE transaction_items ADD COLUMN bonus_qty INT NOT NULL DEFAULT 0 AFTER qty;
ALTER TABLE transaction_items ADD COLUMN bonus_product_id INT NULL AFTER bonus_qty;
ALTER TABLE transaction_items ADD COLUMN bonus_note VARCHAR(120) NULL AFTER bonus_product_id;

-- 6. Kolom bonus pada store_order_items
ALTER TABLE store_order_items ADD COLUMN bonus_qty INT NOT NULL DEFAULT 0 AFTER qty;
ALTER TABLE store_order_items ADD COLUMN bonus_product_id INT NULL AFTER bonus_qty;
ALTER TABLE store_order_items ADD COLUMN bonus_note VARCHAR(120) NULL AFTER bonus_product_id;
