import crypto from 'node:crypto';
import {
  CreateProductInput,
  DashboardStats,
  MediaAsset,
  Order,
  PlaceOrderInput,
  Product,
  ProductFilter,
  StoreRepository,
  UpdateProductInput,
} from './types.js';
import {
  createProductSchema,
  orderStatusSchema,
  parseImageDataUrl,
  placeOrderSchema,
  updateProductSchema,
} from './validation.js';

export class DomainError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = 'DomainError';
    this.statusCode = statusCode;
  }
}

function assertPositiveId(id: number, label: string): void {
  if (!Number.isInteger(id) || id <= 0) {
    throw new DomainError(`معرف ${label} غير صالح`, 400);
  }
}

export class StoreService {
  constructor(private readonly repo: StoreRepository) {}

  async listProducts(filter?: ProductFilter): Promise<Product[]> {
    return this.repo.listProducts(filter);
  }

  async getProduct(id: number): Promise<Product> {
    assertPositiveId(id, 'المنتج');
    const product = await this.repo.getProductById(id);
    if (!product) {
      throw new DomainError('المنتج غير موجود', 404);
    }
    return product;
  }

  async createProduct(rawInput: CreateProductInput): Promise<Product> {
    const parsed = createProductSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new DomainError(
        parsed.error.issues[0]?.message ?? 'بيانات المنتج غير صالحة',
        400
      );
    }
    const data = parsed.data;
    if (data.oldPriceIqd !== null && data.oldPriceIqd <= data.priceIqd) {
      data.oldPriceIqd = null;
    }
    return this.repo.createProduct(data);
  }

  async updateProduct(id: number, rawInput: UpdateProductInput): Promise<Product> {
    assertPositiveId(id, 'المنتج');
    const parsed = updateProductSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new DomainError(
        parsed.error.issues[0]?.message ?? 'بيانات التعديل غير صالحة',
        400
      );
    }

    const existing = await this.repo.getProductById(id);
    if (!existing) {
      throw new DomainError('المنتج غير موجود', 404);
    }

    const patch = { ...parsed.data };
    const effectivePrice = patch.priceIqd ?? existing.priceIqd;
    const effectiveOld =
      patch.oldPriceIqd !== undefined ? patch.oldPriceIqd : existing.oldPriceIqd;

    if (effectiveOld !== null && effectiveOld <= effectivePrice) {
      patch.oldPriceIqd = null;
    }

    const updated = await this.repo.updateProduct(id, patch);
    if (!updated) {
      throw new DomainError('المنتج غير موجود', 404);
    }
    return updated;
  }

  async deleteProduct(id: number): Promise<void> {
    assertPositiveId(id, 'المنتج');
    const ok = await this.repo.deleteProduct(id);
    if (!ok) {
      throw new DomainError('المنتج غير موجود', 404);
    }
  }

  async placeOrder(rawInput: PlaceOrderInput): Promise<Order> {
    const parsed = placeOrderSchema.safeParse(rawInput);
    if (!parsed.success) {
      throw new DomainError(
        parsed.error.issues[0]?.message ?? 'بيانات الطلب غير مكتملة',
        400
      );
    }

    const mergedMap = new Map<number, number>();
    for (const item of parsed.data.items) {
      mergedMap.set(
        item.productId,
        (mergedMap.get(item.productId) ?? 0) + item.quantity
      );
    }
    const normalizedItems = Array.from(mergedMap.entries())
      .map(([productId, quantity]) => ({ productId, quantity }))
      .sort((a, b) => a.productId - b.productId);

    return this.repo.createOrderWithStockCheck({
      customerName: parsed.data.customerName,
      customerPhone: parsed.data.customerPhone,
      customerAddress: parsed.data.customerAddress,
      notes: parsed.data.notes,
      items: normalizedItems,
    });
  }

  async listOrders(status?: string): Promise<Order[]> {
    if (status) {
      const parsed = orderStatusSchema.safeParse(status);
      if (!parsed.success) {
        throw new DomainError('حالة الطلب غير صالحة', 400);
      }
      return this.repo.listOrders(parsed.data);
    }
    return this.repo.listOrders();
  }

  async updateOrderStatus(id: number, rawStatus: string): Promise<Order> {
    assertPositiveId(id, 'الطلب');
    const parsed = orderStatusSchema.safeParse(rawStatus);
    if (!parsed.success) {
      throw new DomainError('حالة الطلب غير صالحة', 400);
    }
    const updated = await this.repo.updateOrderStatus(id, parsed.data);
    if (!updated) {
      throw new DomainError('الطلب غير موجود', 404);
    }
    return updated;
  }

  async deleteOrder(id: number): Promise<void> {
    assertPositiveId(id, 'الطلب');
    const ok = await this.repo.deleteOrder(id);
    if (!ok) {
      throw new DomainError('الطلب غير موجود', 404);
    }
  }

  async getDashboardStats(): Promise<DashboardStats> {
    return this.repo.getDashboardStats();
  }

  async uploadImageDataUrl(dataUrl: string): Promise<MediaAsset> {
    let parsed: { mimeType: string; data: Buffer };
    try {
      parsed = parseImageDataUrl(dataUrl);
    } catch (err) {
      throw new DomainError(
        err instanceof Error ? err.message : 'تعذر قراءة الصورة',
        400
      );
    }
    const id = crypto.randomUUID();
    return this.repo.saveMediaAsset({
      id,
      mimeType: parsed.mimeType,
      data: parsed.data,
    });
  }

  async getMediaAsset(id: string): Promise<MediaAsset | null> {
    if (!id || id.length > 80) {
      return null;
    }
    return this.repo.getMediaAssetById(id);
  }
}
