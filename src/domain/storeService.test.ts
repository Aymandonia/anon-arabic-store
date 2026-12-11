import { describe, it, expect, beforeEach } from 'vitest';
import { StoreService, DomainError } from './storeService.js';
import { InMemoryStoreRepository } from './inMemoryRepo.js';
import { formatIqd, computeDiscountPercent } from './validation.js';

describe('MoneyIQD helpers', () => {
  it('formats Iraqi Dinar amounts with Arabic unit and thousands separators', () => {
    expect(formatIqd(25000)).toBe('25,000 د.ع');
    expect(formatIqd(0)).toBe('0 د.ع');
    expect(formatIqd(1250500)).toBe('1,250,500 د.ع');
  });

  it('computes discount percentage only when old price exceeds current price', () => {
    expect(computeDiscountPercent(30000, 40000)).toBe(25);
    expect(computeDiscountPercent(40000, 40000)).toBeNull();
    expect(computeDiscountPercent(40000, null)).toBeNull();
  });
});

describe('StoreService (TDD seam over StoreRepository)', () => {
  let repo: InMemoryStoreRepository;
  let service: StoreService;

  beforeEach(async () => {
    repo = new InMemoryStoreRepository();
    service = new StoreService(repo);
    await service.createProduct({
      title: 'ساعة جلدية فاخرة',
      description: 'ساعة يد رجالية مقاومة للماء',
      category: 'ساعات',
      priceIqd: 45000,
      oldPriceIqd: 60000,
      stock: 5,
      imageUrl: '/assets/images/products/watch-1.jpg',
      isFeatured: true,
    });
  });

  it('creates, updates, filters, and deletes products with validation', async () => {
    const products = await service.listProducts({ category: 'ساعات' });
    expect(products).toHaveLength(1);
    expect(products[0].priceIqd).toBe(45000);

    const updated = await service.updateProduct(products[0].id, {
      priceIqd: 40000,
      stock: 8,
    });
    expect(updated.priceIqd).toBe(40000);
    expect(updated.stock).toBe(8);

    await service.deleteProduct(products[0].id);
    const afterDelete = await service.listProducts();
    expect(afterDelete).toHaveLength(0);
  });

  it('rejects negative or non-integer IQD prices', async () => {
    await expect(
      service.createProduct({
        title: 'منتج تجريبي',
        category: 'ملابس رجالية',
        priceIqd: -500,
        imageUrl: '/assets/images/products/1.jpg',
      })
    ).rejects.toThrow(DomainError);
  });

  it('places a cash-on-delivery order, freezes unit price, computes total, and decrements stock', async () => {
    const [watch] = await service.listProducts();
    const order = await service.placeOrder({
      customerName: 'علي حسن كريم',
      customerPhone: '07701234567',
      customerAddress: 'بغداد - المنصور - شارع 14 رمضان - قرب مطعم الساعة',
      notes: 'الاتصال قبل الوصول بنصف ساعة',
      items: [{ productId: watch.id, quantity: 2 }],
    });

    expect(order.paymentMethod).toBe('cash_on_delivery');
    expect(order.status).toBe('pending');
    expect(order.totalIqd).toBe(90000);
    expect(order.items).toHaveLength(1);
    expect(order.items[0].unitPriceIqd).toBe(45000);
    expect(order.items[0].lineTotalIqd).toBe(90000);
    expect(order.orderNumber).toMatch(/^طلب-/);

    const updatedWatch = await service.getProduct(watch.id);
    expect(updatedWatch.stock).toBe(3);
  });

  it('rejects order when requested quantity exceeds available stock', async () => {
    const [watch] = await service.listProducts();
    await expect(
      service.placeOrder({
        customerName: 'زهراء محمد',
        customerPhone: '07801112233',
        customerAddress: 'البصرة - العشار - شارع الوطن',
        items: [{ productId: watch.id, quantity: 10 }],
      })
    ).rejects.toThrow(DomainError);
  });

  it('updates order status and reflects stats accurately', async () => {
    const [watch] = await service.listProducts();
    const order = await service.placeOrder({
      customerName: 'مصطفى جاسم',
      customerPhone: '07719998877',
      customerAddress: 'أربيل - عينكاوا',
      items: [{ productId: watch.id, quantity: 1 }],
    });

    const delivered = await service.updateOrderStatus(order.id, 'delivered');
    expect(delivered.status).toBe('delivered');

    const stats = await service.getDashboardStats();
    expect(stats.totalOrders).toBe(1);
    expect(stats.pendingOrders).toBe(0);
    expect(stats.deliveredRevenueIqd).toBe(45000);
    expect(stats.totalProducts).toBe(1);
  });

  it('normalizes Eastern Arabic numerals in phone number and validates imageUrl', async () => {
    const [watch] = await service.listProducts();
    const order = await service.placeOrder({
      customerName: 'نور الهدى',
      customerPhone: '٠٧٧٠١٢٣٤٥٦٧',
      customerAddress: 'كربلاء - حي الحسين',
      items: [{ productId: watch.id, quantity: 1 }],
    });
    expect(order.customerPhone).toBe('07701234567');

    await expect(
      service.createProduct({
        title: 'منتج غير آمن',
        category: 'ساعات',
        priceIqd: 10000,
        imageUrl: 'javascript:alert(1)',
      })
    ).rejects.toThrow(DomainError);
  });

  it('stores and retrieves uploaded base64 image assets safely', async () => {
    const png1x1 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
    const asset = await service.uploadImageDataUrl(png1x1);
    expect(asset.mimeType).toBe('image/png');
    expect(asset.data.length).toBeGreaterThan(0);

    const fetched = await service.getMediaAsset(asset.id);
    expect(fetched?.id).toBe(asset.id);
  });
});
