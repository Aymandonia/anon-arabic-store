import { Pool } from 'pg';

export const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  price_iqd INTEGER NOT NULL CHECK (price_iqd >= 0),
  old_price_iqd INTEGER CHECK (old_price_iqd IS NULL OR old_price_iqd >= 0),
  stock INTEGER NOT NULL DEFAULT 10 CHECK (stock >= 0),
  image_url TEXT NOT NULL,
  badge TEXT,
  rating NUMERIC(2,1) NOT NULL DEFAULT 5.0,
  is_featured BOOLEAN NOT NULL DEFAULT FALSE,
  is_new_arrival BOOLEAN NOT NULL DEFAULT TRUE,
  is_deal_of_the_day BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

CREATE TABLE IF NOT EXISTS orders (
  id SERIAL PRIMARY KEY,
  order_number TEXT UNIQUE NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT NOT NULL,
  notes TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT 'cash_on_delivery',
  status TEXT NOT NULL DEFAULT 'pending',
  total_iqd INTEGER NOT NULL CHECK (total_iqd >= 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
  product_title TEXT NOT NULL,
  product_image_url TEXT NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0),
  unit_price_iqd INTEGER NOT NULL CHECK (unit_price_iqd >= 0),
  line_total_iqd INTEGER NOT NULL CHECK (line_total_iqd >= 0)
);

CREATE TABLE IF NOT EXISTS media_assets (
  id TEXT PRIMARY KEY,
  mime_type TEXT NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
`;

interface SeedProduct {
  title: string;
  description: string;
  category: string;
  priceIqd: number;
  oldPriceIqd: number | null;
  stock: number;
  imageUrl: string;
  badge: string | null;
  rating: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isDealOfTheDay: boolean;
}

const DEFAULT_PRODUCTS: SeedProduct[] = [
  {
    title: 'جاكيت شتوي رجالي مبطن بالصوف',
    description: 'جاكيت أنيق دافئ ومناسب للأجواء الباردة مع سحاب أمامي وجيوب جانبية عملية.',
    category: 'ملابس رجالية',
    priceIqd: 45000,
    oldPriceIqd: 60000,
    stock: 15,
    imageUrl: '/assets/images/products/jacket-1.jpg',
    badge: 'خصم 25%',
    rating: 5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'قميص قطني كاجوال بأكمام طويلة',
    description: 'قميص رجالي قطن 100% ناعم ومريح للعمل والخروجات اليومية.',
    category: 'ملابس رجالية',
    priceIqd: 28000,
    oldPriceIqd: 35000,
    stock: 20,
    imageUrl: '/assets/images/products/shirt-1.jpg',
    badge: 'الأكثر مبيعاً',
    rating: 4.5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'بلوزة نسائية مطرزة بتصميم عصري',
    description: 'خامة ناعمة ومريحة بتطريز وردي أنيق تناسب المناسبات والعمل.',
    category: 'ملابس نسائية',
    priceIqd: 32000,
    oldPriceIqd: 42000,
    stock: 18,
    imageUrl: '/assets/images/products/clothes-2.jpg',
    badge: 'جديد',
    rating: 5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'فستان ميدي بنقشة زهور كلاسيكية',
    description: 'فستان صيفي وربيعي بقصة مريحة وجودة خياطة ممتازة.',
    category: 'ملابس نسائية',
    priceIqd: 48000,
    oldPriceIqd: 58000,
    stock: 12,
    imageUrl: '/assets/images/products/clothes-4.jpg',
    badge: null,
    rating: 4.5,
    isFeatured: false,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'حذاء رياضي مريح للمشي والجري',
    description: 'نعل طبي مرن يمتص الصدمات وتصميم شبكي يسمح بالتهوية طوال اليوم.',
    category: 'أحذية',
    priceIqd: 55000,
    oldPriceIqd: 70000,
    stock: 14,
    imageUrl: '/assets/images/products/sports-2.jpg',
    badge: 'تخفيض',
    rating: 5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'حذاء جلدي كلاسيكي رسمي للرجال',
    description: 'حذاء جلد طبيعي فاخر مناسب للمناسبات الرسمية والاجتماعات.',
    category: 'أحذية',
    priceIqd: 68000,
    oldPriceIqd: 85000,
    stock: 9,
    imageUrl: '/assets/images/products/shoe-1.jpg',
    badge: 'فاخر',
    rating: 5,
    isFeatured: true,
    isNewArrival: false,
    isDealOfTheDay: false,
  },
  {
    title: 'حذاء كعب عالي نسائي للسهرات',
    description: 'تصميم أنثوي أنيق مع وسادة داخلية مريحة للقدمين.',
    category: 'أحذية',
    priceIqd: 42000,
    oldPriceIqd: 52000,
    stock: 11,
    imageUrl: '/assets/images/products/party-wear-1.jpg',
    badge: null,
    rating: 4.5,
    isFeatured: false,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'ساعة ذكية رياضية مقاومة للماء',
    description: 'تتبع نبضات القلب والخطوات والإشعارات مع بطارية تدوم حتى 7 أيام.',
    category: 'ساعات',
    priceIqd: 65000,
    oldPriceIqd: 85000,
    stock: 16,
    imageUrl: '/assets/images/products/watch-1.jpg',
    badge: 'عرض اليوم',
    rating: 5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: true,
  },
  {
    title: 'ساعة يد جلدية كلاسيكية فاخرة',
    description: 'ساعة أنيقة بميناء مقاوم للخدش وحزام جلد مريح يناسب جميع الإطلالات.',
    category: 'ساعات',
    priceIqd: 52000,
    oldPriceIqd: 68000,
    stock: 10,
    imageUrl: '/assets/images/products/watch-3.jpg',
    badge: 'خصم 24%',
    rating: 5,
    isFeatured: true,
    isNewArrival: false,
    isDealOfTheDay: false,
  },
  {
    title: 'أقراط ذهبية وردية مرصعة بالكريستال',
    description: 'أقراط نسائية ناعمة لا تسبب الحساسية مع علبة هدايا فاخرة.',
    category: 'مجوهرات وإكسسوارات',
    priceIqd: 22000,
    oldPriceIqd: 30000,
    stock: 25,
    imageUrl: '/assets/images/products/jewellery-1.jpg',
    badge: 'هدية مثالية',
    rating: 5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'طقم قلادة وأساور مطلية بالذهب',
    description: 'طقم إكسسوارات فاخر بلمعان يدوم طويلاً ومناسب للمناسبات.',
    category: 'مجوهرات وإكسسوارات',
    priceIqd: 35000,
    oldPriceIqd: 45000,
    stock: 14,
    imageUrl: '/assets/images/products/jewellery-3.jpg',
    badge: null,
    rating: 4.5,
    isFeatured: false,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'عطر شرقي فاخر ثابت 24 ساعة - 100 مل',
    description: 'مزيج راقٍ من العود والعنبر والفانيليا بثبات عالٍ وفوحان جذاب.',
    category: 'عطور وتجميل',
    priceIqd: 75000,
    oldPriceIqd: 95000,
    stock: 20,
    imageUrl: '/assets/images/products/perfume.jpg',
    badge: 'عرض اليوم',
    rating: 5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: true,
  },
  {
    title: 'مجموعة العناية بالشعر بالكيراتين الطبيعي',
    description: 'شامبو وبلسم مغذي يمنح الشعر لمعاناً ونعومة من الاستخدام الأول.',
    category: 'عطور وتجميل',
    priceIqd: 26000,
    oldPriceIqd: 34000,
    stock: 30,
    imageUrl: '/assets/images/products/shampoo.jpg',
    badge: 'جديد',
    rating: 4.5,
    isFeatured: false,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'حزام جلد طبيعي رجالي أسود',
    description: 'حزام متين بمشبك معدني مقاوم للصدأ يناسب البدلات والجينز.',
    category: 'مجوهرات وإكسسوارات',
    priceIqd: 18000,
    oldPriceIqd: 25000,
    stock: 22,
    imageUrl: '/assets/images/products/belt.jpg',
    badge: null,
    rating: 4.5,
    isFeatured: false,
    isNewArrival: false,
    isDealOfTheDay: false,
  },
  {
    title: 'حذاء كرة قدم وتمرين احترافي',
    description: 'ثبات ممتاز على الملاعب العشبية وتصميم خفيف الوزن.',
    category: 'مستلزمات رياضية',
    priceIqd: 62000,
    oldPriceIqd: 78000,
    stock: 13,
    imageUrl: '/assets/images/products/sports-4.jpg',
    badge: 'جديد',
    rating: 5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
  {
    title: 'حقيبة ظهر عملية للابتوب والسفر',
    description: 'مقاومة للماء مع منفذ شحن USB وجيوب مبطنة لحماية الأجهزة الإلكترونية.',
    category: 'إلكترونيات',
    priceIqd: 38000,
    oldPriceIqd: 48000,
    stock: 17,
    imageUrl: '/assets/images/products/1.jpg',
    badge: 'الأكثر طلباً',
    rating: 5,
    isFeatured: true,
    isNewArrival: true,
    isDealOfTheDay: false,
  },
];

export async function initializeDatabase(pool: Pool): Promise<void> {
  await pool.query(SCHEMA_SQL);

  const countRes = await pool.query<{ count: string }>(
    'SELECT COUNT(*)::text AS count FROM products'
  );
  const count = Number(countRes.rows[0]?.count ?? '0');

  if (count === 0) {
    for (const p of DEFAULT_PRODUCTS) {
      await pool.query(
        `INSERT INTO products (
          title, description, category, price_iqd, old_price_iqd, stock,
          image_url, badge, rating, is_featured, is_new_arrival, is_deal_of_the_day
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
        [
          p.title,
          p.description,
          p.category,
          p.priceIqd,
          p.oldPriceIqd,
          p.stock,
          p.imageUrl,
          p.badge,
          p.rating,
          p.isFeatured,
          p.isNewArrival,
          p.isDealOfTheDay,
        ]
      );
    }
  }
}
