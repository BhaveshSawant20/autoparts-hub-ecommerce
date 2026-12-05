-- AutoParts Hub PostgreSQL Schema & Seed Data
-- Developed for Upskill Campus & UniConverge Technologies Pvt. Ltd. (UCT) Full Stack Internship

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    email VARCHAR(150) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('customer', 'admin')),
    phone VARCHAR(30),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 2. Products Table
CREATE TABLE IF NOT EXISTS products (
    id SERIAL PRIMARY KEY,
    sku VARCHAR(60) UNIQUE NOT NULL,
    oem_number VARCHAR(80),
    name VARCHAR(200) NOT NULL,
    brand VARCHAR(100) NOT NULL,
    category VARCHAR(60) NOT NULL CHECK (
        category IN ('Brake Pads', 'Batteries', 'Tires', 'Engine Parts', 'Lights', 'Electronics', 'Tools')
    ),
    description TEXT NOT NULL,
    price NUMERIC(10, 2) NOT NULL CHECK (price >= 0),
    mrp NUMERIC(10, 2),
    stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
    image_url TEXT NOT NULL,
    specs JSONB NOT NULL DEFAULT '{}'::jsonb,
    warranty VARCHAR(120) DEFAULT '12 Months Manufacturer Warranty',
    is_featured BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 3. Product Vehicle Fitments Table
CREATE TABLE IF NOT EXISTS product_fitments (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    make VARCHAR(80) NOT NULL,
    model VARCHAR(80) NOT NULL,
    year_from INTEGER NOT NULL,
    year_to INTEGER NOT NULL,
    UNIQUE(product_id, make, model, year_from, year_to)
);

-- 4. Product Reviews Table
CREATE TABLE IF NOT EXISTS reviews (
    id SERIAL PRIMARY KEY,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
    title VARCHAR(160),
    comment TEXT NOT NULL,
    verified_purchase BOOLEAN DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(product_id, user_id)
);

-- 5. Persistent Cart Items Table
CREATE TABLE IF NOT EXISTS cart_items (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, product_id)
);

-- 6. Orders Table
CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    tracking_code VARCHAR(30) UNIQUE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Processing' CHECK (status IN ('Processing', 'Shipped', 'Delivered', 'Cancelled')),
    payment_method VARCHAR(30) NOT NULL CHECK (payment_method IN ('Card', 'UPI', 'NetBanking')),
    payment_status VARCHAR(30) NOT NULL DEFAULT 'Paid',
    payment_ref VARCHAR(80) NOT NULL,
    subtotal NUMERIC(10, 2) NOT NULL,
    tax_amount NUMERIC(10, 2) NOT NULL,
    shipping_cost NUMERIC(10, 2) NOT NULL,
    total_amount NUMERIC(10, 2) NOT NULL,
    shipping_address JSONB NOT NULL,
    billing_address JSONB NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- 7. Order Items Table
CREATE TABLE IF NOT EXISTS order_items (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
    product_name VARCHAR(200) NOT NULL,
    product_sku VARCHAR(60) NOT NULL,
    product_image TEXT,
    quantity INTEGER NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(10, 2) NOT NULL
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);
CREATE INDEX IF NOT EXISTS idx_products_sku ON products(sku);
CREATE INDEX IF NOT EXISTS idx_fitments_make_model_year ON product_fitments(make, model, year_from, year_to);
CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_tracking ON orders(tracking_code);

-- ============================================================================
-- SEED DATA: 14 Realistic Automotive Parts Across All 7 Categories
-- ============================================================================
INSERT INTO products (sku, oem_number, name, brand, category, description, price, mrp, stock, image_url, specs, warranty, is_featured)
VALUES
(
    'APH-BRK-101',
    '55810M75J00',
    'Brembo Ceramic Front Brake Pad Set',
    'Brembo',
    'Brake Pads',
    'Low-dust ceramic compound front brake pads engineered for fade-free stopping power, reduced rotor wear, and silent braking in city and highway driving.',
    2890.00,
    3499.00,
    24,
    'https://images.unsplash.com/photo-1486262715619-67b85e0b08d3?auto=format&fit=crop&w=900&q=80',
    '{"Material":"Ceramic Composite","Position":"Front Axle","Friction Rating":"FF","Wear Sensor":"Integrated Acoustic","Set Contents":"4 Pads + Shims"}',
    '24 Months / 40,000 km',
    true
),
(
    'APH-BRK-102',
    '58101C8A00',
    'Bosch QuietCast Semi-Metallic Brake Pads',
    'Bosch',
    'Brake Pads',
    'Precision OE-style molded shims with powder-coated backing plates to prevent corrosion and deliver consistent pedal feel under heavy braking.',
    2150.00,
    2650.00,
    18,
    'https://images.unsplash.com/photo-1619642751034-765dfdf7c58e?auto=format&fit=crop&w=900&q=80',
    '{"Material":"Semi-Metallic","Position":"Front Axle","Operating Temp":"Up to 550°C","Backing Plate":"Powder-Coated Steel","Set Contents":"4 Pads"}',
    '18 Months / 30,000 km',
    false
),
(
    'APH-BAT-201',
    'AM-DIN45-PRO',
    'Amaron Pro 12V 45Ah Maintenance-Free Battery',
    'Amaron',
    'Batteries',
    'High-cranking SilvenX alloy automotive battery designed for hot Indian climates, offering zero-maintenance operation and superior vibration resistance.',
    5490.00,
    6200.00,
    14,
    'https://images.unsplash.com/photo-1620714223084-8fcacc6dfd8d?auto=format&fit=crop&w=900&q=80',
    '{"Voltage":"12V","Capacity":"45Ah","Cold Cranking Amps":"380 CCA","Terminal Layout":"Right Positive","Weight":"12.4 kg"}',
    '60 Months (30 Free + 30 Pro-Rata)',
    true
),
(
    'APH-BAT-202',
    'EX-MILE-DIN60',
    'Exide Mileage 12V 60Ah Heavy-Duty AGM Battery',
    'Exide',
    'Batteries',
    'Absorbent Glass Mat (AGM) technology battery tailored for modern SUVs and sedans with start-stop systems and high electrical accessory loads.',
    7290.00,
    8400.00,
    7,
    'https://images.unsplash.com/photo-1593941707882-a5bba14938c7?auto=format&fit=crop&w=900&q=80',
    '{"Voltage":"12V","Capacity":"60Ah","Cold Cranking Amps":"540 CCA","Technology":"AGM / Start-Stop Ready","Weight":"16.8 kg"}',
    '55 Months Warranty',
    false
),
(
    'APH-TIR-301',
    'MRF-ZLX-1955516',
    'Michelin Primacy 4 ST 195/55 R16 Tubeless Tire',
    'Michelin',
    'Tires',
    'Silent-rib tread pattern with EverGrip wet-braking compound that maximizes water evacuation and delivers ultra-quiet highway cruising.',
    7850.00,
    8900.00,
    20,
    'https://images.unsplash.com/photo-1578844251758-2f71da64c96f?auto=format&fit=crop&w=900&q=80',
    '{"Size":"195/55 R16","Construction":"Tubeless Radial","Load Index":"87 (545 kg)","Speed Rating":"V (240 km/h)","Tread Depth":"8.0 mm"}',
    '5 Years Manufacturing Warranty',
    true
),
(
    'APH-TIR-302',
    'AP-ALN-2156017',
    'Apollo Apterra HT2 215/60 R17 SUV All-Season Tire',
    'Apollo',
    'Tires',
    'Reinforced twin-steel belt SUV highway terrain tire engineered for pothole impact durability, crisp steering response, and extended tread life.',
    6950.00,
    7800.00,
    12,
    'https://images.unsplash.com/photo-1580273916550-e323be2ae537?auto=format&fit=crop&w=900&q=80',
    '{"Size":"215/60 R17","Construction":"Tubeless SUV Radial","Load Index":"96 (710 kg)","Speed Rating":"H (210 km/h)","Sidewall":"2-Ply Polyester"}',
    '5 Years / Unconditional Road Hazard (2 yrs)',
    false
),
(
    'APH-ENG-401',
    '15208-AA160',
    'Mahle Original Spin-On Oil Filter + Synthetic Gasket',
    'Mahle',
    'Engine Parts',
    'Pleated micro-glass filtration media captures 99.5% of abrasive particles down to 20 microns while maintaining optimal cold-start oil pressure.',
    540.00,
    690.00,
    45,
    'https://images.unsplash.com/photo-1530046339160-ce3e530c7d2f?auto=format&fit=crop&w=900&q=80',
    '{"Filter Type":"Spin-On Full Flow","Thread Size":"M20 x 1.5","Bypass Valve":"1.0 Bar","Media":"Cellulose-Synthetic Blend","Height":"85 mm"}',
    '12 Months / 15,000 km',
    false
),
(
    'APH-ENG-402',
    '09482-00619',
    'NGK Laser Iridium Spark Plug Set (Pack of 4)',
    'NGK',
    'Engine Parts',
    'Laser-welded iridium center electrode tip ensures ultra-stable ignition, faster cold starts, improved fuel economy, and reduced emissions.',
    2390.00,
    2950.00,
    30,
    'https://images.unsplash.com/photo-1503376780353-7e6692767b70?auto=format&fit=crop&w=900&q=80',
    '{"Electrode":"Iridium-Platinum","Gap":"0.8 mm Pre-gapped","Thread Diameter":"12 mm","Reach":"26.5 mm","Pack Quantity":"4 Plugs"}',
    '24 Months / 60,000 km',
    true
),
(
    'APH-ENG-403',
    '13780M79G00',
    'K&N High-Flow Washable Engine Air Filter',
    'K&N',
    'Engine Parts',
    'Oiled multi-layer cotton gauze drop-in replacement air filter designed to increase intake airflow by up to 50% and last the lifetime of the vehicle.',
    4490.00,
    5200.00,
    9,
    'https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?auto=format&fit=crop&w=900&q=80',
    '{"Filter Material":"4-Layer Cotton Gauze","Reusable":"Yes (Clean every 50,000 km)","Airflow Gain":"+45% over paper","Frame":"Urethane Elastomer"}',
    '10-Year / Million Mile Limited Warranty',
    false
),
(
    'APH-LGT-501',
    'OSR-H4-LED-6000K',
    'Osram Night Breaker H4 LED Headlight Bulbs (Pair)',
    'Osram',
    'Lights',
    '6000K cool white automotive LED retrofit bulbs with precision beam cutoff to prevent oncoming glare while delivering +220% brighter road illumination.',
    3890.00,
    4799.00,
    16,
    'https://images.unsplash.com/photo-1544829099-b9a0c07fad1a?auto=format&fit=crop&w=900&q=80',
    '{"Socket":"H4 (Hi/Lo Beam)","Color Temp":"6000K Cool White","Power":"27W per bulb","Cooling":"Active Aluminum Fan","Lifespan":"5,000+ Hours"}',
    '48 Months Osram Warranty',
    true
),
(
    'APH-LGT-502',
    'PHL-H11-FOG-ULT',
    'Philips Ultinon Essential H11 Fog Lamp LED Kit',
    'Philips',
    'Lights',
    'Compact one-piece thermal design fog lamp LEDs providing crisp 6500K contrast in rain, mist, and night highway driving.',
    2690.00,
    3290.00,
    5,
    'https://images.unsplash.com/photo-1552519507-da3b142c6e3d?auto=format&fit=crop&w=900&q=80',
    '{"Socket":"H11 / H8 / H16","Color Temp":"6500K","Voltage":"12V / 24V Compatible","Ingress Protection":"IP65 Waterproof","Pack":"2 Bulbs"}',
    '24 Months Warranty',
    false
),
(
    'APH-ELC-601',
    'BOS-OBD2-BT50',
    'Bosch Smart OBD-II Diagnostic Scanner & Battery Monitor',
    'Bosch',
    'Electronics',
    'Bluetooth 5.0 OBD-II vehicle health scanner supporting live ECU telemetry, DTC fault-code reading/clearing, and alternator voltage diagnostics.',
    3190.00,
    3999.00,
    11,
    'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80',
    '{"Protocol":"All OBD-II / CAN-Bus (1996+)","Connectivity":"Bluetooth 5.0 (iOS/Android)","Voltage":"9V - 16V DC","Features":"Live PIDs, MIL Reset, Freeze Frame"}',
    '24 Months Warranty',
    true
),
(
    'APH-ELC-602',
    '70MAI-A500S-DUAL',
    '70mai Pro Plus+ 2.7K Dual-Channel Car Dashcam',
    '70mai',
    'Electronics',
    'Sony IMX335 STARVIS sensor dashcam with built-in GPS, ADAS lane departure alerts, 24H parking surveillance, and night-vision HDR recording.',
    9490.00,
    11999.00,
    6,
    'https://images.unsplash.com/photo-1549317661-bd32c8ce0db2?auto=format&fit=crop&w=900&q=80',
    '{"Resolution":"2592x1944 (2.7K) + 1080p Rear","Sensor":"Sony IMX335","Field of View":"140° Wide Angle","Storage":"MicroSD up to 128GB"}',
    '12 Months Official Warranty',
    false
),
(
    'APH-TLS-701',
    'STN-MECH-46PC',
    'Stanley 1/2-Inch Torque Wrench & 46-Piece Socket Kit',
    'Stanley',
    'Tools',
    'Chrome-vanadium steel reversible ratchet and calibrated click-type torque wrench (20-210 Nm) with metric sockets, extensions, and blow-molded case.',
    4750.00,
    5990.00,
    15,
    'https://images.unsplash.com/photo-1581235720704-06d3acfcb36f?auto=format&fit=crop&w=900&q=80',
    '{"Drive Size":"1/2-inch & 1/4-inch","Torque Range":"20 - 210 Nm (±4%)","Material":"Cr-V Heat-Treated Steel","Pieces":"46 Pieces + Case"}',
    'Lifetime Limited Mechanical Warranty',
    true
)
ON CONFLICT (sku) DO NOTHING;

-- ============================================================================
-- SEED VEHICLE FITMENTS
-- ============================================================================
INSERT INTO product_fitments (product_id, make, model, year_from, year_to)
SELECT p.id, f.make, f.model, f.year_from, f.year_to
FROM products p
JOIN (
    VALUES
    -- Brembo Brake Pads
    ('APH-BRK-101', 'Maruti Suzuki', 'Swift', 2018, 2026),
    ('APH-BRK-101', 'Maruti Suzuki', 'Baleno', 2017, 2026),
    ('APH-BRK-101', 'Hyundai', 'i20', 2016, 2025),
    ('APH-BRK-101', 'Honda', 'City', 2017, 2026),
    -- Bosch Brake Pads
    ('APH-BRK-102', 'Hyundai', 'Creta', 2018, 2026),
    ('APH-BRK-102', 'Tata', 'Nexon', 2019, 2026),
    ('APH-BRK-102', 'Mahindra', 'XUV300', 2019, 2025),
    -- Amaron 45Ah Battery
    ('APH-BAT-201', 'Maruti Suzuki', 'Swift', 2015, 2026),
    ('APH-BAT-201', 'Maruti Suzuki', 'Baleno', 2016, 2026),
    ('APH-BAT-201', 'Honda', 'City', 2015, 2026),
    ('APH-BAT-201', 'Hyundai', 'i20', 2015, 2026),
    -- Exide 60Ah AGM Battery
    ('APH-BAT-202', 'Tata', 'Harrier', 2019, 2026),
    ('APH-BAT-202', 'Mahindra', 'Scorpio-N', 2022, 2026),
    ('APH-BAT-202', 'Mahindra', 'XUV700', 2021, 2026),
    ('APH-BAT-202', 'Hyundai', 'Creta', 2020, 2026),
    -- Michelin 195/55 R16 Tire
    ('APH-TIR-301', 'Hyundai', 'i20', 2018, 2026),
    ('APH-TIR-301', 'Maruti Suzuki', 'Baleno', 2017, 2026),
    ('APH-TIR-301', 'Honda', 'City', 2017, 2026),
    ('APH-TIR-301', 'Tata', 'Altroz', 2020, 2026),
    -- Apollo 215/60 R17 SUV Tire
    ('APH-TIR-302', 'Hyundai', 'Creta', 2018, 2026),
    ('APH-TIR-302', 'Tata', 'Nexon', 2020, 2026),
    ('APH-TIR-302', 'Mahindra', 'XUV300', 2019, 2026),
    ('APH-TIR-302', 'Maruti Suzuki', 'Grand Vitara', 2022, 2026),
    -- Mahle Oil Filter
    ('APH-ENG-401', 'Maruti Suzuki', 'Swift', 2014, 2026),
    ('APH-ENG-401', 'Maruti Suzuki', 'Baleno', 2015, 2026),
    ('APH-ENG-401', 'Hyundai', 'i20', 2015, 2026),
    ('APH-ENG-401', 'Honda', 'City', 2014, 2026),
    ('APH-ENG-401', 'Tata', 'Nexon', 2018, 2026),
    -- NGK Laser Iridium Spark Plugs
    ('APH-ENG-402', 'Maruti Suzuki', 'Swift', 2017, 2026),
    ('APH-ENG-402', 'Honda', 'City', 2016, 2026),
    ('APH-ENG-402', 'Hyundai', 'Creta', 2018, 2026),
    ('APH-ENG-402', 'Hyundai', 'i20', 2017, 2026),
    -- K&N Air Filter
    ('APH-ENG-403', 'Tata', 'Nexon', 2018, 2026),
    ('APH-ENG-403', 'Hyundai', 'Creta', 2018, 2026),
    ('APH-ENG-403', 'Mahindra', 'Scorpio-N', 2022, 2026),
    ('APH-ENG-403', 'Honda', 'City', 2017, 2026),
    -- Osram H4 LED
    ('APH-LGT-501', 'Maruti Suzuki', 'Swift', 2014, 2025),
    ('APH-LGT-501', 'Tata', 'Nexon', 2017, 2023),
    ('APH-LGT-501', 'Mahindra', 'Thar', 2020, 2026),
    ('APH-LGT-501', 'Hyundai', 'i20', 2014, 2023),
    -- Philips H11 Fog Lamp
    ('APH-LGT-502', 'Hyundai', 'Creta', 2017, 2025),
    ('APH-LGT-502', 'Honda', 'City', 2017, 2025),
    ('APH-LGT-502', 'Maruti Suzuki', 'Baleno', 2016, 2025),
    ('APH-LGT-502', 'Tata', 'Harrier', 2019, 2025),
    -- Universal Electronics & Tools mapped across major makes
    ('APH-ELC-601', 'Maruti Suzuki', 'Universal (OBD-II)', 2010, 2026),
    ('APH-ELC-601', 'Hyundai', 'Universal (OBD-II)', 2010, 2026),
    ('APH-ELC-601', 'Tata', 'Universal (OBD-II)', 2012, 2026),
    ('APH-ELC-601', 'Honda', 'Universal (OBD-II)', 2010, 2026),
    ('APH-ELC-601', 'Mahindra', 'Universal (OBD-II)', 2012, 2026),
    ('APH-ELC-602', 'Maruti Suzuki', 'Universal', 2010, 2026),
    ('APH-ELC-602', 'Hyundai', 'Universal', 2010, 2026),
    ('APH-ELC-602', 'Tata', 'Universal', 2010, 2026),
    ('APH-ELC-602', 'Honda', 'Universal', 2010, 2026),
    ('APH-ELC-602', 'Mahindra', 'Universal', 2010, 2026),
    ('APH-TLS-701', 'Maruti Suzuki', 'Universal Garage', 2005, 2026),
    ('APH-TLS-701', 'Hyundai', 'Universal Garage', 2005, 2026),
    ('APH-TLS-701', 'Tata', 'Universal Garage', 2005, 2026),
    ('APH-TLS-701', 'Honda', 'Universal Garage', 2005, 2026),
    ('APH-TLS-701', 'Mahindra', 'Universal Garage', 2005, 2026)
) AS f(sku, make, model, year_from, year_to)
ON p.sku = f.sku
ON CONFLICT (product_id, make, model, year_from, year_to) DO NOTHING;
