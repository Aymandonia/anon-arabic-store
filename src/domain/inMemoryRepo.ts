import {
  CreateProductInput,
  DashboardStats,
  MediaAsset,
  Order,
  OrderItem,
  OrderStatus,
  PlaceOrderItemInput,
  Product,
  ProductFilter,
  StoreRepository,
  UpdateProductInput,
} from './types.js';
import { DomainError } from './storeService.js';

export class InMemoryStoreRepository implements StoreRepository {
  private products = new Map<number, Product>();
  private orders = new Map<number, Order>();
  private media = new Map<string, MediaAsset>();
  private nextProductId = 1;
  private nextOrderId = 1;

  async listProducts(filter?: ProductFilter): Promise<Product[]> {
    let result = Array.from(this.products.values());
    if (filter?.category) {
      result = result.filter((p) => p.category === filter.category);
    }
    if (filter?.search) {
      const q = filter.search.trim().toLowerCase();
      result = result.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.description.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      );
    }
    if (filter?.featured !== undefined) {
      result = result.filter((p) => p.isFeatured === filter.featured);
    }
    if (filter?.newArrival !== undefined) {
      result = result.filter((p) => p.isNewArrival === filter.newArrival);
    }
    if (filter?.deal !== undefined) {
      result = result.filter((p) => p.isDealOfTheDay === filter.deal);
    }
    return result.sort((a, b) => b.id - a.id);
  }

  async getProductById(id: number): Promise<Product | null> {
    return this.products.get(id) ?? null;
  }

  async createProduct(
    input: Required<Omit<CreateProductInput, 'oldPriceIqd' | 'badge'>> & {
      oldPriceIqd: number | null;
      badge: string | null;
    }
  ): Promise<Product> {
    const now = new Date().toISOString();
    const id = this.nextProductId++;
    const product: Product = {
      id,
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    this.products.set(id, product);
    return product;
  }

  async updateProduct(id: number, input: UpdateProductInput): Promise<Product | null> {
    const existing = this.products.get(id);
    if (!existing) return null;
    const updated: Product = {
      ...existing,
      ...input,
      updatedAt: new Date().toISOString(),
    };
    this.products.set(id, updated);
    return updated;
  }

  async deleteProduct(id: number): Promise<boolean> {
    return this.products.delete(id);
  }

  async createOrderWithStockCheck(params: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    notes: string;
    items: PlaceOrderItemInput[];
  }): Promise<Order> {
    const orderItems: OrderItem[] = [];
    let totalIqd = 0;

    for (const item of params.items) {
      const product = this.products.get(item.productId);
      if (!product) {
        throw new DomainError(`المنتج رقم ${item.productId} غير موجود`, 404);
      }
      if (product.stock < item.quantity) {
        throw new DomainError(
          `الكمية المطلوبة من "${product.title}" غير متوفرة حالياً (المتوفر: ${product.stock})`,
          409
        );
      }
      const lineTotalIqd = product.priceIqd * item.quantity;
      totalIqd += lineTotalIqd;
      orderItems.push({
        productId: product.id,
        productTitle: product.title,
        productImageUrl: product.imageUrl,
        quantity: item.quantity,
        unitPriceIqd: product.priceIqd,
        lineTotalIqd,
      });
    }

    for (const item of params.items) {
      const product = this.products.get(item.productId)!;
      product.stock -= item.quantity;
      product.updatedAt = new Date().toISOString();
    }

    const id = this.nextOrderId++;
    const now = new Date().toISOString();
    const order: Order = {
      id,
      orderNumber: `طلب-${1000 + id}`,
      customerName: params.customerName,
      customerPhone: params.customerPhone,
      customerAddress: params.customerAddress,
      notes: params.notes,
      paymentMethod: 'cash_on_delivery',
      status: 'pending',
      totalIqd,
      items: orderItems,
      createdAt: now,
      updatedAt: now,
    };
    this.orders.set(id, order);
    return order;
  }

  async listOrders(status?: OrderStatus): Promise<Order[]> {
    let list = Array.from(this.orders.values());
    if (status) {
      list = list.filter((o) => o.status === status);
    }
    return list.sort((a, b) => b.id - a.id);
  }

  async getOrderById(id: number): Promise<Order | null> {
    return this.orders.get(id) ?? null;
  }

  async updateOrderStatus(id: number, status: OrderStatus): Promise<Order | null> {
    const existing = this.orders.get(id);
    if (!existing) return null;
    const updated: Order = {
      ...existing,
      status,
      updatedAt: new Date().toISOString(),
    };
    this.orders.set(id, updated);
    return updated;
  }

  async deleteOrder(id: number): Promise<boolean> {
    return this.orders.delete(id);
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const orders = Array.from(this.orders.values());
    const products = Array.from(this.products.values());
    return {
      totalOrders: orders.length,
      pendingOrders: orders.filter((o) => o.status === 'pending').length,
      deliveredRevenueIqd: orders
        .filter((o) => o.status === 'delivered')
        .reduce((sum, o) => sum + o.totalIqd, 0),
      totalOrderVolumeIqd: orders
        .filter((o) => o.status !== 'cancelled')
        .reduce((sum, o) => sum + o.totalIqd, 0),
      totalProducts: products.length,
      lowStockProducts: products.filter((p) => p.stock <= 3).length,
    };
  }

  async saveMediaAsset(asset: {
    id: string;
    mimeType: string;
    data: Buffer;
  }): Promise<MediaAsset> {
    const saved: MediaAsset = {
      ...asset,
      createdAt: new Date().toISOString(),
    };
    this.media.set(saved.id, saved);
    return saved;
  }

  async getMediaAssetById(id: string): Promise<MediaAsset | null> {
    return this.media.get(id) ?? null;
  }
}
