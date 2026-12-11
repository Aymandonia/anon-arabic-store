'use strict';

const { formatIqd, escapeHtml, friendlyError, showToast: showCommonToast } = window.AnonCommon;

const STATUS_LABELS = {
  pending: 'قيد الانتظار',
  confirmed: 'تم التأكيد',
  shipping: 'قيد التوصيل',
  delivered: 'تم التسليم',
  cancelled: 'ملغي',
};

const adminState = {
  activeTab: 'orders',
  orderStatusFilter: '',
  productSearch: '',
  orders: [],
  products: [],
  stats: null,
  editingProductId: null,
  isUploading: false,
  isRefreshing: false,
};

function formatDateBaghdad(iso) {
  try {
    return new Intl.DateTimeFormat('ar-IQ', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function showToast(msg) {
  showCommonToast('adminToast', msg, 2800);
}

async function refreshAllData() {
  if (adminState.isRefreshing) return;
  adminState.isRefreshing = true;
  try {
    const [statsRes, ordersRes, productsRes] = await Promise.all([
      fetch('/api/stats'),
      fetch('/api/orders'),
      fetch('/api/products'),
    ]);
    if (!statsRes.ok || !ordersRes.ok || !productsRes.ok) {
      throw new Error('تعذر تحميل بيانات لوحة التحكم من الخادم');
    }
    const statsJson = await statsRes.json();
    const ordersJson = await ordersRes.json();
    const productsJson = await productsRes.json();

    adminState.stats = statsJson.stats;
    adminState.orders = ordersJson.orders || [];
    adminState.products = productsJson.products || [];

    renderStats();
    renderOrders();
    renderProducts();
  } catch (err) {
    console.error(err);
    showToast(friendlyError(err, 'تعذر الاتصال بالخادم لتحديث البيانات'));
  } finally {
    adminState.isRefreshing = false;
  }
}

function renderStats() {
  const s = adminState.stats;
  if (!s) return;
  document.getElementById('kpiPendingOrders').textContent = String(s.pendingOrders);
  document.getElementById('kpiTotalOrders').textContent = String(s.totalOrders);
  document.getElementById('kpiOrderVolume').textContent = formatIqd(s.totalOrderVolumeIqd);
  document.getElementById('kpiTotalProducts').textContent = String(s.totalProducts);
}

function renderOrders() {
  const container = document.getElementById('ordersListContainer');
  if (!container) return;

  const filtered = adminState.orderStatusFilter
    ? adminState.orders.filter((o) => o.status === adminState.orderStatusFilter)
    : adminState.orders;

  if (filtered.length === 0) {
    container.innerHTML = `
      <div style="text-align:center;padding:42px 16px;color:#64748b;border:1px dashed #cbd5e1;border-radius:10px;">
        لا توجد طلبات في هذا القسم حالياً.
      </div>
    `;
    return;
  }

  container.innerHTML = filtered
    .map(
      (o) => `
      <div class="order-card">
        <div class="order-card-head">
          <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;">
            <strong style="font-size:1.05rem;">${escapeHtml(o.orderNumber)}</strong>
            <span class="status-badge status-${escapeHtml(o.status)}">${escapeHtml(STATUS_LABELS[o.status] || o.status)}</span>
            <span style="font-size:0.82rem;color:#64748b;">${escapeHtml(formatDateBaghdad(o.createdAt))}</span>
          </div>

          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <select class="field-control" style="width:auto;padding:6px 10px;" data-order-status="${o.id}" data-prev-status="${escapeHtml(o.status)}">
              ${Object.entries(STATUS_LABELS)
                .map(
                  ([val, label]) =>
                    `<option value="${val}" ${o.status === val ? 'selected' : ''}>${label}</option>`
                )
                .join('')}
            </select>
            <button type="button" class="btn btn-danger" style="padding:7px 12px;" data-delete-order="${o.id}">حذف</button>
          </div>
        </div>

        <div class="order-meta-grid">
          <div><b>الزبون:</b> ${escapeHtml(o.customerName)}</div>
          <div>
            <b>الهاتف:</b>
            <a href="tel:${escapeHtml(o.customerPhone)}" style="color:#e11d48;font-weight:700;direction:ltr;display:inline-block;">${escapeHtml(o.customerPhone)}</a>
          </div>
          <div><b>طريقة الدفع:</b> الدفع عند الاستلام</div>
          <div style="grid-column: 1 / -1;"><b>العنوان الكامل:</b> ${escapeHtml(o.customerAddress)}</div>
          ${o.notes ? `<div style="grid-column: 1 / -1;color:#475569;"><b>ملاحظات:</b> ${escapeHtml(o.notes)}</div>` : ''}
        </div>

        <div class="order-items-box">
          ${o.items
            .map(
              (item) => `
              <div class="order-item-line">
                <span>${escapeHtml(item.productTitle)} × <b>${item.quantity}</b></span>
                <span>${formatIqd(item.lineTotalIqd)}</span>
              </div>
            `
            )
            .join('')}
          <div class="order-item-line" style="font-weight:800;font-size:0.98rem;color:#e11d48;padding-top:8px;">
            <span>المجموع الكلي المطلوب عند الاستلام</span>
            <span>${formatIqd(o.totalIqd)}</span>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function renderProducts() {
  const container = document.getElementById('adminProductsGrid');
  if (!container) return;

  const q = adminState.productSearch.trim().toLowerCase();
  const list = q
    ? adminState.products.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
      )
    : adminState.products;

  if (list.length === 0) {
    container.innerHTML = `
      <div style="grid-column:1/-1;text-align:center;padding:42px 16px;color:#64748b;border:1px dashed #cbd5e1;border-radius:10px;">
        لا توجد منتجات مطابقة. اضغط على "رفع منتج جديد" لإضافة منتج.
      </div>
    `;
    return;
  }

  container.innerHTML = list
    .map(
      (p) => `
      <div class="product-admin-card">
        <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.title)}">
        <div class="product-admin-body">
          <span style="font-size:0.78rem;color:#64748b;">${escapeHtml(p.category)}</span>
          <h3 style="font-size:1rem;font-weight:700;line-height:1.35;">${escapeHtml(p.title)}</h3>
          <div style="display:flex;align-items:center;gap:8px;">
            <strong style="color:#e11d48;">${formatIqd(p.priceIqd)}</strong>
            ${p.oldPriceIqd && p.oldPriceIqd > p.priceIqd ? `<del style="font-size:0.82rem;color:#94a3b8;">${formatIqd(p.oldPriceIqd)}</del>` : ''}
          </div>
          <div style="font-size:0.82rem;color:${p.stock <= 3 ? '#b91c1c' : '#475569'};">
            المتوفر بالمخزون: ${p.stock}
          </div>
          <div class="product-admin-actions">
            <button type="button" class="btn" data-edit-product="${p.id}">تعديل</button>
            <button type="button" class="btn btn-danger" data-delete-product="${p.id}">حذف</button>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function switchTab(tab) {
  adminState.activeTab = tab;
  document.querySelectorAll('[data-tab-btn]').forEach((btn) => {
    btn.classList.toggle('active', btn.getAttribute('data-tab-btn') === tab);
  });
  document.getElementById('ordersSection').style.display = tab === 'orders' ? 'block' : 'none';
  document.getElementById('productsSection').style.display = tab === 'products' ? 'block' : 'none';
}

function openProductModal(product = null) {
  adminState.editingProductId = product ? product.id : null;
  adminState.isUploading = false;
  document.getElementById('saveProductBtn').disabled = false;
  document.getElementById('productModalTitle').textContent = product
    ? 'تعديل المنتج'
    : 'رفع منتج جديد';

  const catSelect = document.getElementById('prodCategory');
  const categoryVal = product?.category ?? 'ملابس رجالية';
  if (!Array.from(catSelect.options).some((opt) => opt.value === categoryVal)) {
    const customOpt = document.createElement('option');
    customOpt.value = categoryVal;
    customOpt.textContent = categoryVal;
    catSelect.appendChild(customOpt);
  }
  catSelect.value = categoryVal;

  document.getElementById('prodTitle').value = product?.title ?? '';
  document.getElementById('prodPrice').value = product?.priceIqd ?? '';
  document.getElementById('prodOldPrice').value = product?.oldPriceIqd ?? '';
  document.getElementById('prodStock').value = product?.stock ?? 10;
  document.getElementById('prodBadge').value = product?.badge ?? '';
  document.getElementById('prodDescription').value = product?.description ?? '';
  document.getElementById('prodImageUrl').value = product?.imageUrl ?? '/assets/images/products/1.jpg';
  document.getElementById('prodFeatured').checked = product ? Boolean(product.isFeatured) : true;
  document.getElementById('prodNewArrival').checked = product ? Boolean(product.isNewArrival) : true;
  document.getElementById('prodDeal').checked = Boolean(product?.isDealOfTheDay);
  document.getElementById('prodFileInput').value = '';
  document.getElementById('uploadStatusText').textContent = 'اختر صورة من الهاتف أو الحاسوب ليتم حفظها مباشرة';

  updateImagePreview(document.getElementById('prodImageUrl').value);
  document.getElementById('productModal').classList.add('open');
}

function closeProductModal() {
  document.getElementById('productModal').classList.remove('open');
}

function updateImagePreview(url) {
  const img = document.getElementById('prodImagePreview');
  if (!img) return;
  if (url) {
    img.src = url;
    img.style.display = 'inline-block';
  } else {
    img.style.display = 'none';
  }
}

async function compressImageToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('فشل قراءة ملف الصورة'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('الملف ليس صورة صالحة'));
      img.onload = () => {
        const maxSide = 900;
        let { width, height } = img;
        if (width > maxSide || height > maxSide) {
          const ratio = Math.min(maxSide / width, maxSide / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('تعذر معالجة الصورة في المتصفح'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function handleImageFileSelected(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const statusEl = document.getElementById('uploadStatusText');
  const saveBtn = document.getElementById('saveProductBtn');

  adminState.isUploading = true;
  saveBtn.disabled = true;
  saveBtn.textContent = 'جاري رفع الصورة...';
  statusEl.textContent = 'جاري رفع الصورة إلى قاعدة البيانات...';

  try {
    const dataUrl = await compressImageToDataUrl(file);
    const res = await fetch('/api/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataUrl }),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'فشل رفع الصورة');

    document.getElementById('prodImageUrl').value = json.url;
    updateImagePreview(json.url);
    statusEl.textContent = 'تم رفع الصورة وحفظها بنجاح.';
    showToast('تم رفع صورة المنتج بنجاح');
  } catch (err) {
    const msg = friendlyError(err, 'فشل رفع الصورة');
    statusEl.textContent = msg;
    showToast(msg);
  } finally {
    adminState.isUploading = false;
    saveBtn.disabled = false;
    saveBtn.textContent = 'حفظ المنتج';
  }
}

async function handleSaveProduct(event) {
  event.preventDefault();
  if (adminState.isUploading) {
    showToast('يرجى الانتظار حتى يكتمل رفع الصورة');
    return;
  }

  const btn = document.getElementById('saveProductBtn');
  btn.disabled = true;

  const oldPriceRaw = document.getElementById('prodOldPrice').value.trim();
  const payload = {
    title: document.getElementById('prodTitle').value.trim(),
    category: document.getElementById('prodCategory').value.trim(),
    priceIqd: Number(document.getElementById('prodPrice').value),
    oldPriceIqd: oldPriceRaw ? Number(oldPriceRaw) : null,
    stock: Number(document.getElementById('prodStock').value || 0),
    badge: document.getElementById('prodBadge').value.trim() || null,
    description: document.getElementById('prodDescription').value.trim(),
    imageUrl: document.getElementById('prodImageUrl').value.trim(),
    isFeatured: document.getElementById('prodFeatured').checked,
    isNewArrival: document.getElementById('prodNewArrival').checked,
    isDealOfTheDay: document.getElementById('prodDeal').checked,
  };

  try {
    const isEdit = adminState.editingProductId !== null;
    const url = isEdit ? `/api/products/${adminState.editingProductId}` : '/api/products';
    const method = isEdit ? 'PUT' : 'POST';

    const res = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) throw new Error(json.error || 'تعذر حفظ المنتج');

    closeProductModal();
    await refreshAllData();
    showToast(isEdit ? 'تم تعديل المنتج بنجاح' : 'تم رفع المنتج الجديد بنجاح');
  } catch (err) {
    showToast(friendlyError(err, 'تعذر حفظ المنتج'));
  } finally {
    btn.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('[data-tab-btn]').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab-btn')));
  });

  document.querySelectorAll('[data-filter-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      adminState.orderStatusFilter = btn.getAttribute('data-filter-status') || '';
      document.querySelectorAll('[data-filter-status]').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      renderOrders();
    });
  });

  document.getElementById('refreshAllBtn')?.addEventListener('click', refreshAllData);
  document.getElementById('openAddProductBtn')?.addEventListener('click', () => openProductModal(null));
  document.getElementById('closeProductModalBtn')?.addEventListener('click', closeProductModal);
  document.getElementById('productForm')?.addEventListener('submit', handleSaveProduct);
  document.getElementById('prodFileInput')?.addEventListener('change', handleImageFileSelected);
  document.getElementById('prodImageUrl')?.addEventListener('input', (e) => {
    updateImagePreview(e.target.value.trim());
  });
  document.getElementById('adminProductSearch')?.addEventListener('input', (e) => {
    adminState.productSearch = e.target.value;
    renderProducts();
  });

  document.addEventListener('change', async (e) => {
    const select = e.target.closest('[data-order-status]');
    if (!select) return;
    const orderId = Number(select.getAttribute('data-order-status'));
    const prevStatus = select.getAttribute('data-prev-status') || 'pending';
    const status = select.value;
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || 'تعذر تحديث حالة الطلب');
      await refreshAllData();
      showToast(`تم تحديث حالة الطلب إلى: ${STATUS_LABELS[status]}`);
    } catch (err) {
      select.value = prevStatus;
      showToast(friendlyError(err, 'تعذر تحديث حالة الطلب'));
    }
  });

  document.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('[data-edit-product]');
    if (editBtn) {
      const id = Number(editBtn.getAttribute('data-edit-product'));
      const product = adminState.products.find((p) => p.id === id);
      if (product) openProductModal(product);
      return;
    }

    const delProdBtn = e.target.closest('[data-delete-product]');
    if (delProdBtn) {
      const id = Number(delProdBtn.getAttribute('data-delete-product'));
      if (!confirm('هل أنت متأكد من حذف هذا المنتج نهائياً؟')) return;
      try {
        const res = await fetch(`/api/products/${id}`, { method: 'DELETE' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'تعذر حذف المنتج');
        await refreshAllData();
        showToast('تم حذف المنتج بنجاح');
      } catch (err) {
        showToast(friendlyError(err, 'تعذر حذف المنتج'));
      }
      return;
    }

    const delOrderBtn = e.target.closest('[data-delete-order]');
    if (delOrderBtn) {
      const id = Number(delOrderBtn.getAttribute('data-delete-order'));
      if (!confirm('هل تريد حذف هذا الطلب؟')) return;
      try {
        const res = await fetch(`/api/orders/${id}`, { method: 'DELETE' });
        const json = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json.error || 'تعذر حذف الطلب');
        await refreshAllData();
        showToast('تم حذف الطلب');
      } catch (err) {
        showToast(friendlyError(err, 'تعذر حذف الطلب'));
      }
    }
  });

  refreshAllData();
  setInterval(refreshAllData, 30000);
});
