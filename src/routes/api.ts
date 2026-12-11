import { NextFunction, Request, Response, Router } from 'express';
import { DomainError, StoreService } from '../domain/storeService.js';
import { ORDER_STATUS_LABELS_AR, STORE_CATEGORIES } from '../domain/types.js';

function asyncHandler(
  fn: (req: Request, res: Response, next: NextFunction) => Promise<void>
) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

export function createApiRouter(
  service: StoreService,
  checkDb: () => Promise<boolean>
): Router {
  const router = Router();

  router.get(
    '/health',
    asyncHandler(async (_req, res) => {
      const dbOk = await checkDb();
      res.status(dbOk ? 200 : 503).json({
        status: dbOk ? 'ok' : 'degraded',
        database: dbOk ? 'connected' : 'disconnected',
        currency: 'IQD',
        language: 'ar',
      });
    })
  );

  router.get(
    '/categories',
    asyncHandler(async (_req, res) => {
      const products = await service.listProducts();
      const countMap = new Map<string, number>();
      for (const p of products) {
        countMap.set(p.category, (countMap.get(p.category) ?? 0) + 1);
      }
      const known = new Set<string>(STORE_CATEGORIES);
      const extras = Array.from(countMap.keys()).filter((c) => !known.has(c));
      const categories = [...STORE_CATEGORIES, ...extras].map((name) => ({
        name,
        count: countMap.get(name) ?? 0,
      }));
      res.json({ categories });
    })
  );

  router.get(
    '/products',
    asyncHandler(async (req, res) => {
      const { category, search, featured, newArrival, deal } = req.query;
      const products = await service.listProducts({
        category: typeof category === 'string' && category ? category : undefined,
        search: typeof search === 'string' && search ? search : undefined,
        featured: featured === 'true' ? true : undefined,
        newArrival: newArrival === 'true' ? true : undefined,
        deal: deal === 'true' ? true : undefined,
      });
      res.json({ products });
    })
  );

  router.get(
    '/products/:id',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const product = await service.getProduct(id);
      res.json({ product });
    })
  );

  router.post(
    '/products',
    asyncHandler(async (req, res) => {
      const product = await service.createProduct(req.body);
      res.status(201).json({ product });
    })
  );

  router.put(
    '/products/:id',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const product = await service.updateProduct(id, req.body);
      res.json({ product });
    })
  );

  router.delete(
    '/products/:id',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      await service.deleteProduct(id);
      res.json({ deleted: true });
    })
  );

  router.post(
    '/upload',
    asyncHandler(async (req, res) => {
      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
      const asset = await service.uploadImageDataUrl(dataUrl);
      res.status(201).json({
        id: asset.id,
        url: `/api/media/${asset.id}`,
      });
    })
  );

  router.get(
    '/media/:id',
    asyncHandler(async (req, res) => {
      const asset = await service.getMediaAsset(String(req.params.id));
      if (!asset) {
        res.status(404).json({ error: 'الصورة غير موجودة' });
        return;
      }
      res.setHeader('Content-Type', asset.mimeType);
      res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
      res.send(asset.data);
    })
  );

  router.post(
    '/orders',
    asyncHandler(async (req, res) => {
      const order = await service.placeOrder(req.body);
      res.status(201).json({
        order,
        statusLabel: ORDER_STATUS_LABELS_AR[order.status],
      });
    })
  );

  router.get(
    '/orders',
    asyncHandler(async (req, res) => {
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const orders = await service.listOrders(status || undefined);
      res.json({ orders });
    })
  );

  router.patch(
    '/orders/:id/status',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      const status = typeof req.body?.status === 'string' ? req.body.status : '';
      const order = await service.updateOrderStatus(id, status);
      res.json({
        order,
        statusLabel: ORDER_STATUS_LABELS_AR[order.status],
      });
    })
  );

  router.delete(
    '/orders/:id',
    asyncHandler(async (req, res) => {
      const id = Number(req.params.id);
      await service.deleteOrder(id);
      res.json({ deleted: true });
    })
  );

  router.get(
    '/stats',
    asyncHandler(async (_req, res) => {
      const stats = await service.getDashboardStats();
      res.json({ stats });
    })
  );

  router.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof DomainError) {
      res.status(err.statusCode).json({ error: err.message });
      return;
    }
    console.error('Unhandled API error:', err);
    res.status(500).json({ error: 'حدث خطأ غير متوقع في الخادم' });
  });

  return router;
}
