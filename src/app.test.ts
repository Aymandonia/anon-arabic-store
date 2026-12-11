import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from './app.js';
import { InMemoryStoreRepository } from './domain/inMemoryRepo.js';
import { StoreService } from './domain/storeService.js';

describe('HTTP API Seam (Storefront + Admin)', () => {
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    const repo = new InMemoryStoreRepository();
    const service = new StoreService(repo);
    app = createApp({
      service,
      checkDb: async () => true,
    });
  });

  it('reports healthy Arabic IQD service on GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      status: 'ok',
      database: 'connected',
      currency: 'IQD',
      language: 'ar',
    });
  });

  it('supports full admin product upload, edit, customer COD order, and order status flow', async () => {
    const png1x1 =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

    const uploadRes = await request(app).post('/api/upload').send({ dataUrl: png1x1 });
    expect(uploadRes.status).toBe(201);
    expect(uploadRes.body.url).toMatch(/^\/api\/media\//);

    const mediaRes = await request(app).get(uploadRes.body.url);
    expect(mediaRes.status).toBe(200);
    expect(mediaRes.headers['content-type']).toContain('image/png');

    const createRes = await request(app).post('/api/products').send({
      title: 'حذاء رياضي أبيض',
      description: 'مريح للاستخدام اليومي',
      category: 'أحذية',
      priceIqd: 50000,
      oldPriceIqd: 65000,
      stock: 4,
      imageUrl: uploadRes.body.url,
    });
    expect(createRes.status).toBe(201);
    const productId = createRes.body.product.id;

    const editRes = await request(app)
      .put(`/api/products/${productId}`)
      .send({ priceIqd: 45000 });
    expect(editRes.status).toBe(200);
    expect(editRes.body.product.priceIqd).toBe(45000);

    const orderRes = await request(app).post('/api/orders').send({
      customerName: 'سارة علي حسين',
      customerPhone: '07705554433',
      customerAddress: 'النجف - حي الأمير - قرب المدرسة',
      notes: 'التوصيل مساءً',
      items: [{ productId, quantity: 2 }],
    });
    expect(orderRes.status).toBe(201);
    expect(orderRes.body.order.totalIqd).toBe(90000);
    expect(orderRes.body.order.paymentMethod).toBe('cash_on_delivery');
    expect(orderRes.body.statusLabel).toBe('قيد الانتظار');

    const statusRes = await request(app)
      .patch(`/api/orders/${orderRes.body.order.id}/status`)
      .send({ status: 'confirmed' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.order.status).toBe('confirmed');
    expect(statusRes.body.statusLabel).toBe('تم التأكيد');

    const statsRes = await request(app).get('/api/stats');
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.stats.totalOrders).toBe(1);
    expect(statsRes.body.stats.totalProducts).toBe(1);

    const delRes = await request(app).delete(`/api/products/${productId}`);
    expect(delRes.status).toBe(200);
  });
});
