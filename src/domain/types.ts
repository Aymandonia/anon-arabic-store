export type OrderStatus =
  | 'pending'
  | 'confirmed'
  | 'shipping'
  | 'delivered'
  | 'cancelled';

export const ORDER_STATUS_LABELS_AR: Record<OrderStatus, string> = {
  pending: 'قيد الانتظار',
  confirmed: 'تم التأكيد',
  shipping: 'قيد التوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

export const STORE_CATEGORIES = [
  'ملابس رجالية',
  'ملابس نسائية',
  'أحذية',
  'ساعات',
  'مجوهرات وإكسسوارات',
  'عطور وتجميل',
  'إلكترونيات',
  'مستلزمات رياضية',
] as const;

export interface Product {
  id: number;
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
  createdAt: string;
  updatedAt: string;
}

export interface ProductFilter {
  category?: string;
  search?: string;
  featured?: boolean;
  newArrival?: boolean;
  deal?: boolean;
}

export interface CreateProductInput {
  title: string;
  description?: string;
  category: string;
  priceIqd: number;
  oldPriceIqd?: number | null;
  stock?: number;
  imageUrl: string;
  badge?: string | null;
  rating?: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isDealOfTheDay?: boolean;
}

export type UpdateProductInput = Partial<CreateProductInput>;

export interface OrderItem {
  productId: number | null;
  productTitle: string;
  productImageUrl: string;
  quantity: number;
  unitPriceIqd: number;
  lineTotalIqd: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes: string;
  paymentMethod: 'cash_on_delivery';
  status: OrderStatus;
  totalIqd: number;
  items: OrderItem[];
  createdAt: string;
  updatedAt: string;
}

export interface PlaceOrderItemInput {
  productId: number;
  quantity: number;
}

export interface PlaceOrderInput {
  customerName: string;
  customerPhone: string;
  customerAddress: string;
  notes?: string;
  items: PlaceOrderItemInput[];
}

export interface MediaAsset {
  id: string;
  mimeType: string;
  data: Buffer;
  createdAt: string;
}

export interface DashboardStats {
  totalOrders: number;
  pendingOrders: number;
  deliveredRevenueIqd: number;
  totalOrderVolumeIqd: number;
  totalProducts: number;
  lowStockProducts: number;
}

export interface StoreRepository {
  listProducts(filter?: ProductFilter): Promise<Product[]>;
  getProductById(id: number): Promise<Product | null>;
  createProduct(input: Required<Omit<CreateProductInput, 'oldPriceIqd' | 'badge'>> & {
    oldPriceIqd: number | null;
    badge: string | null;
  }): Promise<Product>;
  updateProduct(id: number, input: UpdateProductInput): Promise<Product | null>;
  deleteProduct(id: number): Promise<boolean>;

  createOrderWithStockCheck(params: {
    customerName: string;
    customerPhone: string;
    customerAddress: string;
    notes: string;
    items: PlaceOrderItemInput[];
  }): Promise<Order>;
  listOrders(status?: OrderStatus): Promise<Order[]>;
  getOrderById(id: number): Promise<Order | null>;
  updateOrderStatus(id: number, status: OrderStatus): Promise<Order | null>;
  deleteOrder(id: number): Promise<boolean>;

  getDashboardStats(): Promise<DashboardStats>;

  saveMediaAsset(asset: { id: string; mimeType: string; data: Buffer }): Promise<MediaAsset>;
  getMediaAssetById(id: string): Promise<MediaAsset | null>;
}
