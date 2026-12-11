import { z } from 'zod';
import { OrderStatus } from './types.js';

export function normalizeArabicDigits(value: string): string {
  return value
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0));
}

export function formatIqd(amount: number): string {
  const safe = Math.max(0, Math.round(amount));
  return `${safe.toLocaleString('en-US')} د.ع`;
}

export function computeDiscountPercent(
  priceIqd: number,
  oldPriceIqd?: number | null
): number | null {
  if (!oldPriceIqd || oldPriceIqd <= priceIqd || oldPriceIqd <= 0) {
    return null;
  }
  return Math.round(((oldPriceIqd - priceIqd) / oldPriceIqd) * 100);
}

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_IMAGE_BYTES = 2 * 1024 * 1024; // 2 MB limit for Neon free-tier efficiency

export function parseImageDataUrl(dataUrl: string): {
  mimeType: string;
  data: Buffer;
} {
  const trimmed = dataUrl.trim();
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,([A-Za-z0-9+/=\s]+)$/.exec(
    trimmed
  );
  if (!match) {
    throw new Error('صيغة الصورة غير صالحة. يرجى اختيار صورة بصيغة JPG أو PNG أو WebP.');
  }

  const rawMime = match[1].toLowerCase();
  const mimeType = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
  if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
    throw new Error('نوع الصورة غير مدعوم. الصيغ المسموحة: JPG, PNG, WebP, GIF.');
  }

  const data = Buffer.from(match[2].replace(/\s+/g, ''), 'base64');
  if (data.length === 0) {
    throw new Error('ملف الصورة فارغ.');
  }
  if (data.length > MAX_IMAGE_BYTES) {
    throw new Error('حجم الصورة يتجاوز الحد المسموح (2 ميجابايت).');
  }

  return { mimeType, data };
}

const safeImageUrlSchema = z
  .string({ required_error: 'صورة المنتج مطلوبة' })
  .trim()
  .min(1, 'صورة المنتج مطلوبة')
  .refine(
    (url) => /^(\/[^\s]+|https?:\/\/[^\s]+)$/i.test(url),
    'رابط الصورة يجب أن يبدأ بـ / أو https:// أو http://'
  );

export const createProductSchema = z.object({
  title: z
    .string({ required_error: 'اسم المنتج مطلوب' })
    .trim()
    .min(2, 'اسم المنتج يجب أن لا يقل عن حرفين')
    .max(160, 'اسم المنتج طويل جداً'),
  description: z.string().trim().max(2000).optional().default(''),
  category: z
    .string({ required_error: 'التصنيف مطلوب' })
    .trim()
    .min(2, 'يرجى اختيار أو كتابة التصنيف')
    .max(80),
  priceIqd: z
    .number({ required_error: 'السعر بالدينار العراقي مطلوب' })
    .int('السعر يجب أن يكون رقماً صحيحاً بالدينار العراقي')
    .min(250, 'الحد الأدنى للسعر هو 250 د.ع'),
  oldPriceIqd: z
    .number()
    .int('السعر القديم يجب أن يكون رقماً صحيحاً')
    .positive('السعر القديم يجب أن يكون موجباً')
    .nullable()
    .optional()
    .default(null),
  stock: z
    .number()
    .int('الكمية يجب أن تكون رقماً صحيحاً')
    .min(0, 'الكمية لا يمكن أن تكون سالبة')
    .optional()
    .default(10),
  imageUrl: safeImageUrlSchema,
  badge: z.string().trim().max(40).nullable().optional().default(null),
  rating: z
    .number()
    .min(1, 'التقييم يجب أن يكون بين 1 و 5')
    .max(5, 'التقييم يجب أن يكون بين 1 و 5')
    .optional()
    .default(5),
  isFeatured: z.boolean().optional().default(false),
  isNewArrival: z.boolean().optional().default(true),
  isDealOfTheDay: z.boolean().optional().default(false),
});

export const updateProductSchema = createProductSchema.partial();

export const placeOrderSchema = z.object({
  customerName: z
    .string({ required_error: 'الاسم الكامل مطلوب' })
    .trim()
    .min(2, 'يرجى كتابة الاسم الكامل بشكل صحيح')
    .max(120),
  customerPhone: z
    .string({ required_error: 'رقم الهاتف مطلوب' })
    .trim()
    .transform((v) => normalizeArabicDigits(v))
    .refine(
      (v) => v.length >= 8 && v.length <= 25 && /^[0-9+\-\s()]{8,25}$/.test(v),
      'يرجى كتابة رقم هاتف صحيح (8 أرقام على الأقل)'
    ),
  customerAddress: z
    .string({ required_error: 'العنوان مطلوب' })
    .trim()
    .min(5, 'يرجى كتابة العنوان الكامل يدوياً (المحافظة، المنطقة، أقرب نقطة دالة)')
    .max(500),
  notes: z.string().trim().max(500).optional().default(''),
  items: z
    .array(
      z.object({
        productId: z
          .number({ required_error: 'معرف المنتج غير صالح' })
          .int('معرف المنتج غير صالح')
          .positive('معرف المنتج غير صالح'),
        quantity: z
          .number({ required_error: 'الكمية مطلوبة' })
          .int('الكمية يجب أن تكون رقماً صحيحاً')
          .min(1, 'الكمية يجب أن تكون 1 على الأقل')
          .max(99, 'الحد الأقصى للكمية هو 99'),
      })
    )
    .min(1, 'السلة فارغة، يرجى إضافة منتج واحد على الأقل'),
});

export const orderStatusSchema = z.enum([
  'pending',
  'confirmed',
  'shipping',
  'delivered',
  'cancelled',
] satisfies [OrderStatus, ...OrderStatus[]]);
