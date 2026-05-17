-- ============================================================
--  Shoppify E-Commerce — MySQL Database Setup
--  CMD: mysql -u root -p shoppify < shoppify_database.sql
-- ============================================================

CREATE DATABASE IF NOT EXISTS shoppify CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE shoppify;

-- USERS
CREATE TABLE IF NOT EXISTS users (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(150) NOT NULL,
    email        VARCHAR(150) NOT NULL UNIQUE,
    password     VARCHAR(255) NOT NULL,
    phone        VARCHAR(30)  DEFAULT '',
    address      TEXT,
    city         VARCHAR(100) DEFAULT '',
    country      VARCHAR(100) DEFAULT '',
    avatar       VARCHAR(20)  DEFAULT '🛍️',
    role         ENUM('customer','admin') DEFAULT 'customer',
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- CATEGORIES
CREATE TABLE IF NOT EXISTS categories (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    name        VARCHAR(100) NOT NULL,
    slug        VARCHAR(100) NOT NULL UNIQUE,
    icon        VARCHAR(10)  DEFAULT '📦',
    description TEXT,
    created_at  DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PRODUCTS
CREATE TABLE IF NOT EXISTS products (
    id           INT AUTO_INCREMENT PRIMARY KEY,
    name         VARCHAR(255) NOT NULL,
    slug         VARCHAR(255) NOT NULL UNIQUE,
    description  TEXT,
    price        DECIMAL(10,2) NOT NULL DEFAULT 0.00,
    compare_price DECIMAL(10,2) DEFAULT NULL,
    stock        INT           DEFAULT 0,
    category_id  INT,
    images       TEXT,         -- JSON array of image URLs
    rating       DECIMAL(3,2)  DEFAULT 0.00,
    review_count INT           DEFAULT 0,
    is_featured  TINYINT(1)    DEFAULT 0,
    is_active    TINYINT(1)    DEFAULT 1,
    created_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (category_id) REFERENCES categories(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- CART
CREATE TABLE IF NOT EXISTS cart (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NOT NULL,
    product_id INT NOT NULL,
    quantity   INT DEFAULT 1,
    added_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_user_product (user_id, product_id),
    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- WISHLIST
CREATE TABLE IF NOT EXISTS wishlist (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    user_id    INT NOT NULL,
    product_id INT NOT NULL,
    added_at   DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_wish (user_id, product_id),
    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ORDERS
CREATE TABLE IF NOT EXISTS orders (
    id              INT AUTO_INCREMENT PRIMARY KEY,
    order_number    VARCHAR(20) NOT NULL UNIQUE,
    user_id         INT,
    status          ENUM('pending','processing','shipped','delivered','cancelled') DEFAULT 'pending',
    subtotal        DECIMAL(10,2) DEFAULT 0.00,
    shipping        DECIMAL(10,2) DEFAULT 0.00,
    tax             DECIMAL(10,2) DEFAULT 0.00,
    total           DECIMAL(10,2) DEFAULT 0.00,
    payment_method  VARCHAR(50) DEFAULT 'cod',
    payment_status  ENUM('pending','paid','failed') DEFAULT 'pending',
    ship_name       VARCHAR(150),
    ship_email      VARCHAR(150),
    ship_phone      VARCHAR(30),
    ship_address    TEXT,
    ship_city       VARCHAR(100),
    ship_country    VARCHAR(100),
    notes           TEXT,
    created_at      DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ORDER ITEMS
CREATE TABLE IF NOT EXISTS order_items (
    id          INT AUTO_INCREMENT PRIMARY KEY,
    order_id    INT NOT NULL,
    product_id  INT,
    name        VARCHAR(255) NOT NULL,
    price       DECIMAL(10,2) NOT NULL,
    quantity    INT NOT NULL DEFAULT 1,
    FOREIGN KEY (order_id)   REFERENCES orders(id)   ON DELETE CASCADE,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- REVIEWS
CREATE TABLE IF NOT EXISTS reviews (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    product_id INT NOT NULL,
    user_id    INT,
    name       VARCHAR(150),
    rating     TINYINT NOT NULL DEFAULT 5,
    comment    TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    FOREIGN KEY (user_id)    REFERENCES users(id)    ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- PASSWORD RESETS
CREATE TABLE IF NOT EXISTS password_resets (
    id         INT AUTO_INCREMENT PRIMARY KEY,
    email      VARCHAR(150) NOT NULL,
    token      VARCHAR(64)  NOT NULL UNIQUE,
    expires_at DATETIME     NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ─── SEED DATA ────────────────────────────────────────────────────────

INSERT INTO categories (name, slug, icon, description) VALUES
('Electronics',    'electronics',    '💻', 'Gadgets, phones, computers and more'),
('Fashion',        'fashion',        '👗', 'Clothing, shoes and accessories'),
('Home & Living',  'home-living',    '🏠', 'Furniture, decor and kitchen essentials'),
('Sports',         'sports',         '⚽', 'Equipment, gear and sportswear'),
('Beauty',         'beauty',         '💄', 'Skincare, makeup and personal care'),
('Books',          'books',          '📚', 'Fiction, non-fiction and textbooks');

INSERT INTO products (name, slug, description, price, compare_price, stock, category_id, images, rating, review_count, is_featured) VALUES
('iPhone 15 Pro Max','iphone-15-pro-max','The most powerful iPhone ever. Featuring the A17 Pro chip, titanium design, and a 48MP camera system.',1299.99,1499.99,50,1,'["https://images.unsplash.com/photo-1695048133142-1a20484d2569?w=600","https://images.unsplash.com/photo-1592750475338-74b7b21085ab?w=600"]',4.8,324,1),
('Samsung Galaxy S24 Ultra','samsung-s24-ultra','Next-level AI smartphone with built-in S Pen and 200MP camera.',1199.99,1399.99,35,1,'["https://images.unsplash.com/photo-1610945415295-d9bbf067e59c?w=600"]',4.7,215,1),
('MacBook Air M3','macbook-air-m3','Supercharged by M3. Incredibly thin and light with up to 18 hours battery.',1299.00,1499.00,25,1,'["https://images.unsplash.com/photo-1517336714731-489689fd1ca8?w=600"]',4.9,189,1),
('Sony WH-1000XM5','sony-wh1000xm5','Industry-leading noise canceling headphones with 30h battery.',349.99,399.99,80,1,'["https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600"]',4.8,456,0),
('Apple Watch Ultra 2','apple-watch-ultra-2','The ultimate sports and adventure smartwatch with titanium case.',799.99,899.99,40,1,'["https://images.unsplash.com/photo-1434493789847-2f02dc6ca35d?w=600"]',4.7,234,1),
('Nike Air Max 270','nike-air-max-270','Iconic cushioning meets modern street style. All-day comfort.',129.99,159.99,120,2,'["https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600"]',4.6,567,1),
('Levi''s 501 Jeans','levis-501-jeans','The original straight fit that started it all. Premium denim.',89.99,119.99,200,2,'["https://images.unsplash.com/photo-1542272604-787c3835535d?w=600"]',4.5,342,0),
('Adidas Ultraboost 23','adidas-ultraboost-23','Responsive boost cushioning for the ultimate running experience.',179.99,220.00,90,2,'["https://images.unsplash.com/photo-1608231387042-66d1773070a5?w=600"]',4.7,289,0),
('IKEA KALLAX Shelf','ikea-kallax-shelf','Versatile shelf unit that works as a room divider or TV unit.',149.99,189.99,60,3,'["https://images.unsplash.com/photo-1555041469-a586c61ea9bc?w=600"]',4.4,178,0),
('Nespresso Vertuo','nespresso-vertuo','Discover the perfect cup every time with centrifusion technology.',179.99,229.99,45,3,'["https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600"]',4.6,398,1),
('Dyson V15 Detect','dyson-v15-detect','Laser-powered vacuum that reveals hidden dust. Powerful suction.',699.99,799.99,30,3,'["https://images.unsplash.com/photo-1558618666-fcd25c85cd64?w=600"]',4.8,267,0),
('Wilson Pro Staff Tennis','wilson-pro-staff','Roger Federer''s racket of choice. Feel exceptional control.',249.99,299.99,55,4,'["https://images.unsplash.com/photo-1551773188-0801da12ddae?w=600"]',4.7,134,0),
('Yoga Mat Premium','yoga-mat-premium','Non-slip, eco-friendly 6mm yoga mat with alignment lines.',49.99,69.99,150,4,'["https://images.unsplash.com/photo-1601925260368-ae2f83cf8b7f?w=600"]',4.5,423,0),
('The North Face Jacket','north-face-jacket','Waterproof and breathable shell jacket for all conditions.',299.99,379.99,70,4,'["https://images.unsplash.com/photo-1551698618-1dfe5d97d256?w=600"]',4.8,312,1),
('Charlotte Tilbury Kit','charlotte-tilbury-kit','Bestselling makeup kit for a flawless, natural glow.',89.99,110.00,85,5,'["https://images.unsplash.com/photo-1596462502278-27bfdc403348?w=600"]',4.7,567,1),
('The Ordinary Set','the-ordinary-set','Science-backed skincare regimen for healthy, radiant skin.',45.99,59.99,120,5,'["https://images.unsplash.com/photo-1620916566398-39f1143ab7be?w=600"]',4.6,789,0),
('Atomic Habits','atomic-habits','Build good habits and break bad ones with James Clear''s proven system.',16.99,24.99,300,6,'["https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?w=600"]',4.9,2341,1),
('The Psychology of Money','psychology-of-money','Timeless lessons on wealth, greed, and happiness by Morgan Housel.',14.99,19.99,250,6,'["https://images.unsplash.com/photo-1592496431122-2349e0fbc666?w=600"]',4.8,1876,0),
('iPad Pro 12.9','ipad-pro-12','The ultimate iPad experience with M2 chip and Liquid Retina XDR.',1099.99,1199.99,35,1,'["https://images.unsplash.com/photo-1544244015-0df4b3ffc6b0?w=600"]',4.8,445,1),
('Samsung 4K OLED TV 55"','samsung-oled-55','Stunning OLED display with quantum dot technology.',1499.99,1799.99,20,1,'["https://images.unsplash.com/photo-1593359677879-a4bb92f829d1?w=600"]',4.7,234,1);

-- Admin user (password: admin123)
INSERT INTO users (name, email, password, role, avatar) VALUES
('Admin', 'admin@shoppify.com', '$2y$10$92IXUNpkjO0rOQ5byMi.Ye4oKoEa3Ro9llC/.og/at2.uheWG/igi', 'admin', '👑');
