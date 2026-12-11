import { Pool } from 'pg';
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
} from '../domain/types.js';
import { DomainError } from '../domain/storeService.js';

interface ProductRow {
  id: number;
  title: string;
  description: string;
  category: string;
  price_iqd: number;
  old_price_iqd: number | null;
  stock: number;
  image_url: string;
  badge: string | null;
  rating: string | number;
  is_featured: boolean;
  is_new_arrival: boolean;
  is_deal_of_the_day: boolean;
  created_at: Date;
  updated_at: Date;
}

interface OrderRow {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_address: string;
  notes: string;
  payment_method: 'cash_on_delivery';
  status: OrderStatus;
  total_iqd: number;
  created_at: Date;
  updated_at: Date;
}

interface OrderItemRow {
  order_id: number;
  product_id: number | null;
  product_title: string;
  product_image_url: string;
  quantity: number;
  unit_price_iqd: number;
  line_total_iqd: number;
}

function mapProduct(row: ProductRow): Product {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    category: row.category,
    priceIqd: row.price_iqd,
    oldPriceIqd: row.old_price_iqd,
    stock: row.stock,
    imageUrl: row.image_url,
    badge: row.badge,
    rating: Number(row.rating),
    isFeatured: row.is_featured,
    isNewArrival: row.is_new_arrival,
    isDealOfTheDay: row.is_deal_of_the_day,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

function mapOrderItem(row: OrderItemRow): OrderItem {
  return {
    productId: row.product_id,
    productTitle: row.product_title,
    productImageUrl: row.product_image_url,
    quantity: row.quantity,
    unitPriceIqd: row.unit_price_iqd,
    lineTotalIqd: row.line_total_iqd,
  };
}

function mapOrder(row: OrderRow, items: OrderItem[]): Order {
  return {
    id: row.id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    customerPhone: row.customer_phone,
    customerAddress: row.customer_address,
    notes: row.notes,
    paymentMethod: row.payment_method,
    status: row.status,
    totalIqd: row.total_iqd,
    items,
    createdAt: row.created_at.toISOString(),
    updatedAt: row.updated_at.toISOString(),
  };
}

export class PostgresStoreRepository implements StoreRepository {
  constructor(private readonly pool: Pool) {}

  async listProducts(filter?: ProductFilter): Promise<Product[]> {
    const conditions: string[] = [];
    const values: unknown[] = [];

    if (filter?.category) {
      values.push(filter.category);
      conditions.push(`category = $${values.length}`);
    }
    if (filter?.search) {
      values.push(`%${filter.search.trim()}%`);
      conditions.push(
        `(title ILIKE $${values.length} OR description ILIKE $${values.length} OR category ILIKE $${values.length})`
      );
    }
    if (filter?.featured !== undefined) {
      values.push(filter.featured);
      conditions.push(`is_featured = $${values.length}`);
    }
    if (filter?.newArrival !== undefined) {
      values.push(filter.newArrival);
      conditions.push(`is_new_arrival = $${values.length}`);
    }
    if (filter?.deal !== undefined) {
      values.push(filter.deal);
      conditions.push(`is_deal_of_the_day = $${values.length}`);
    }

    const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const res = await this.pool.query<ProductRow>(
      `SELECT * FROM products ${where} ORDER BY id DESC`,
      values
    );
    return res.rows.map(mapProduct);
  }

  async getProductById(id: number): Promise<Product | null> {
    const res = await this.pool.query<ProductRow>(
      'SELECT * FROM products WHERE id = $1',
      [id]
    );
    return res.rows[0] ? mapProduct(res.rows[0]) : null;
  }

  async createProduct(
    input: Required<Omit<CreateProductInput, 'oldPriceIqd' | 'badge'>> & {
      oldPriceIqd: number | null;
      badge: string | null;
    }
  ): Promise<Product> {
    const res = await this.pool.query<ProductRow>(
      `INSERT INTO products (
        title, description, category, price_iqd, old_price_iqd, stock,
        image_url, badge, rating, is_featured, is_new_arrival, is_deal_of_the_day
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
      RETURNING *`,
      [
        input.title,
        input.description,
        input.category,
        input.priceIqd,
        input.oldPriceIqd,
        input.stock,
        input.imageUrl,
        input.badge,
        input.rating,
        input.isFeatured,
        input.isNewArrival,
        input.isDealOfTheDay,
      ]
    );
    return mapProduct(res.rows[0]);
  }

  async updateProduct(id: number, input: UpdateProductInput): Promise<Product | null> {
    const fieldMap: Record<keyof UpdateProductInput, string> = {
      title: 'title',
      description: 'description',
      category: 'category',
      priceIqd: 'price_iqd',
      oldPriceIqd: 'old_price_iqd',
      stock: 'stock',
      imageUrl: 'image_url',
      badge: 'badge',
      rating: 'rating',
      isFeatured: 'is_featured',
      isNewArrival: 'is_new_arrival',
      isDealOfTheDay: 'is_deal_of_the_day',
    };

    const sets: string[] = [];
    const values: unknown[] = [];

    for (const [key, column] of Object.entries(fieldMap)) {
      const val = input[key as keyof UpdateProductInput];
      if (val !== undefined) {
        values.push(val);
        sets.push(`${column} = $${values.length}`);
      }
    }

    if (sets.length === 0) {
      return this.getProductById(id);
    }

    sets.push('updated_at = NOW()');
    values.push(id);
    const res = await this.pool.query<ProductRow>(
      `UPDATE products SET ${sets.join(', ')} WHERE id = $${values.length} RETURNING *`,
      values
    );
    return res.rows[0] ? mapProduct(res.rows[0]) : null;
  }

  async deleteProduct(id: number): Promise<boolean> {
    const res = await this.pool.query('DELETE FROM products WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  async createOrderWithStockCheck(params: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    notes: string;
    items: PlaceOrderItemInput[];
  }): Promise<Order> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const sortedItems = [...params.items].sort((a, b) => a.productId - b.productId);
      const orderItems: OrderItem[] = [];
      let totalIqd = 0;

      for (const item of sortedItems) {
        const pRes = await client.query<ProductRow>(
          'SELECT * FROM products WHERE id = $1 FOR UPDATE',
          [item.productId]
        );
        const product = pRes.rows[0];
        if (!product) {
          throw new DomainError(`المنتج رقم ${item.productId} غير موجود`, 404);
        }
        if (product.stock < item.quantity) {
          throw new DomainError(
            `الكمية المطلوبة من "${product.title}" غير متوفرة حالياً (المتوفر: ${product.stock})`,
            409
          );
        }

        const lineTotalIqd = product.price_iqd * item.quantity;
        totalIqd += lineTotalIqd;
        orderItems.push({
          productId: product.id,
          productTitle: product.title,
          productImageUrl: product.image_url,
          quantity: item.quantity,
          unitPriceIqd: product.price_iqd,
          lineTotalIqd,
        });

        await client.query(
          'UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2',
          [item.quantity, product.id]
        );
      }

      const tempOrderNo = `ORD-PENDING-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const orderRes = await client.query<OrderRow>(
        `INSERT INTO orders (
          order_number, customer_name, customer_phone, customer_address, notes,
          payment_method, status, total_iqd
        ) VALUES ($1,$2,$3,$4,$5,'cash_on_delivery','pending',$6)
        RETURNING *`,
        [
          tempOrderNo,
          params.customerName,
          params.customerPhone,
          params.customerAddress,
          params.notes,
          totalIqd,
        ]
      );

      const createdOrder = orderRes.rows[0];
      const finalOrderNumber = `طلب-${1000 + createdOrder.id}`;
      const updatedOrderRes = await client.query<OrderRow>(
        'UPDATE orders SET order_number = $1 WHERE id = $2 RETURNING *',
        [finalOrderNumber, createdOrder.id]
      );

      for (const line of orderItems) {
        await client.query(
          `INSERT INTO order_items (
            order_id, product_id, product_title, product_image_url,
            quantity, unit_price_iqd, line_total_iqd
          ) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
          [
            createdOrder.id,
            line.productId,
            line.productTitle,
            line.productImageUrl,
            line.quantity,
            line.unitPriceIqd,
            line.lineTotalIqd,
          ]
        );
      }

      await client.query('COMMIT');
      return mapOrder(updatedOrderRes.rows[0], orderItems);
    } catch (err) {
      try {
        await client.query('ROLLBACK');
      } catch {
        // Ignore rollback errors so original failure is preserved
      }
      throw err;
    } finally {
      client.release();
    }
  }

  async listOrders(status?: OrderStatus): Promise<Order[]> {
    const res = status
      ? await this.pool.query<OrderRow>(
          'SELECT * FROM orders WHERE status = $1 ORDER BY id DESC',
          [status]
        )
      : await this.pool.query<OrderRow>('SELECT * FROM orders ORDER BY id DESC');

    if (res.rows.length === 0) return [];

    const orderIds = res.rows.map((r) => r.id);
    const itemsRes = await this.pool.query<OrderItemRow>(
      'SELECT * FROM order_items WHERE order_id = ANY($1::int[]) ORDER BY id ASC',
      [orderIds]
    );

    const itemsByOrder = new Map<number, OrderItem[]>();
    for (const row of itemsRes.rows) {
      const list = itemsByOrder.get(row.order_id) ?? [];
      list.push(mapOrderItem(row));
      itemsByOrder.set(row.order_id, list);
    }

    return res.rows.map((row) => mapOrder(row, itemsByOrder.get(row.id) ?? []));
  }

  async getOrderById(id: number): Promise<Order | null> {
    const res = await this.pool.query<OrderRow>(
      'SELECT * FROM orders WHERE id = $1',
      [id]
    );
    if (!res.rows[0]) return null;
    const itemsRes = await this.pool.query<OrderItemRow>(
      'SELECT * FROM order_items WHERE order_id = $1 ORDER BY id ASC',
      [id]
    );
    return mapOrder(res.rows[0], itemsRes.rows.map(mapOrderItem));
  }

  async updateOrderStatus(id: number, status: OrderStatus): Promise<Order | null> {
    const res = await this.pool.query<OrderRow>(
      'UPDATE orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [status, id]
    );
    if (!res.rows[0]) return null;
    return this.getOrderById(id);
  }

  async deleteOrder(id: number): Promise<boolean> {
    const res = await this.pool.query('DELETE FROM orders WHERE id = $1', [id]);
    return (res.rowCount ?? 0) > 0;
  }

  async getDashboardStats(): Promise<DashboardStats> {
    const orderStats = await this.pool.query<{
      total_orders: string;
      pending_orders: string;
      delivered_revenue_iqd: string;
      total_order_volume_iqd: string;
    }>(`
      SELECT
        COUNT(*)::text AS total_orders,
        COUNT(*) FILTER (WHERE status = 'pending')::text AS pending_orders,
        COALESCE(SUM(total_iqd) FILTER (WHERE status = 'delivered'), 0)::text AS delivered_revenue_iqd,
        COALESCE(SUM(total_iqd) FILTER (WHERE status != 'cancelled'), 0)::text AS total_order_volume_iqd
      FROM orders
    `);

    const productStats = await this.pool.query<{
      total_products: string;
      low_stock_products: string;
    }>(`
      SELECT
        COUNT(*)::text AS total_products,
        COUNT(*) FILTER (WHERE stock <= 3)::text AS low_stock_products
      FROM products
    `);

    const o = orderStats.rows[0];
    const p = productStats.rows[0];
    return {
      totalOrders: Number(o?.total_orders ?? 0),
      pendingOrders: Number(o?.pending_orders ?? 0),
      deliveredRevenueIqd: Number(o?.delivered_revenue_iqd ?? 0),
      totalOrderVolumeIqd: Number(o?.total_order_volume_iqd ?? 0),
      totalProducts: Number(p?.total_products ?? 0),
      lowStockProducts: Number(p?.low_stock_products ?? 0),
    };
  }

  async saveMediaAsset(asset: {
    id: string;
    mimeType: string;
    data: Buffer;
  }): Promise<MediaAsset> {
    const res = await this.pool.query<{
      id: string;
      mime_type: string;
      data: Buffer;
      created_at: Date;
    }>(
      'INSERT INTO media_assets (id, mime_type, data) VALUES ($1, $2, $3) RETURNING *',
      [asset.id, asset.mimeType, asset.data]
    );
    const row = res.rows[0];
    return {
      id: row.id,
      mimeType: row.mime_type,
      data: row.data,
      createdAt: row.created_at.toISOString(),
    };
  }

  async getMediaAssetById(id: string): Promise<MediaAsset | null> {
    const res = await this.pool.query<{
      id: string;
      mime_type: string;
      data: Buffer;
      created_at: Date;
    }>('SELECT * FROM media_assets WHERE id = $1', [id]);
    const row = res.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      mimeType: row.mime_type,
      data: row.data,
      createdAt: row.created_at.toISOString(),
    };
  }
}
