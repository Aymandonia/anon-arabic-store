'use strict';

const { formatIqd, escapeHtml, friendlyError, showToast } = window.AnonCommon;

const STORAGE_CART_KEY = 'anon_iq_cart_v1';
const STORAGE_WISHLIST_KEY = 'anon_iq_wishlist_v1';

const state = {
  products: [],
  categories: [],
  activeCategory: '',
  searchQuery: '',
  onlyWishlist: false,
  cart: loadJson(STORAGE_CART_KEY, []),
  wishlist: loadJson(STORAGE_WISHLIST_KEY, []),
  quickViewProduct: null,
};

function loadJson(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveCart() {
  localStorage.setItem(STORAGE_CART_KEY, JSON.stringify(state.cart));
  updateCartBadges();
}

function saveWishlist() {
  localStorage.setItem(STORAGE_WISHLIST_KEY, JSON.stringify(state.wishlist));
  updateWishlistBadges();
}

function showFloatingToast(msg) {
  showToast('floatingToast', msg, 2600);
}

async function fetchCatalog() {
  try {
    const [prodRes, catRes] = await Promise.all([
      fetch('/api/products'),
      fetch('/api/categories'),
    ]);
    if (!prodRes.ok || !catRes.ok) {
      throw new Error('تعذر تحميل بيانات المتجر من الخادم.');
    }
    const prodData = await prodRes.json();
    const catData = await catRes.json();
    state.products = prodData.products || [];
    state.categories = catData.categories || [];
    renderAll();
  } catch (err) {
    console.error('Failed to load catalog:', err);
    showFloatingToast(friendlyError(err, 'تعذر تحميل المنتجات حالياً، يرجى إعادة المحاولة.'));
  }
}

function getFilteredProducts() {
  return state.products.filter((p) => {
    if (state.onlyWishlist && !state.wishlist.includes(p.id)) {
      return false;
    }
    if (state.activeCategory && p.category !== state.activeCategory) {
      return false;
    }
    if (state.searchQuery) {
      const q = state.searchQuery.trim().toLowerCase();
      const hit =
        p.title.toLowerCase().includes(q) ||
        (p.description || '').toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      if (!hit) return false;
    }
    return true;
  });
}

function renderAll() {
  renderCategoryStrip();
  renderSidebarCategories();
  renderFilterChips();
  renderDealsOfTheDay();
  renderShowcaseLists();
  renderProductGrid();
  updateCartBadges();
  updateWishlistBadges();
  renderCartDrawer();
}

const CATEGORY_ICON_MAP = {
  'ملابس رجالية': '/assets/images/icons/tee.svg',
  'ملابس نسائية': '/assets/images/icons/dress.svg',
  'أحذية': '/assets/images/icons/shoes.svg',
  'ساعات': '/assets/images/icons/watch.svg',
  'مجوهرات وإكسسوارات': '/assets/images/icons/jewelry.svg',
  'عطور وتجميل': '/assets/images/icons/perfume.svg',
  'إلكترونيات': '/assets/images/icons/bag.svg',
  'مستلزمات رياضية': '/assets/images/icons/shorts.svg',
};

function renderCategoryStrip() {
  const container = document.getElementById('categoryStrip');
  if (!container) return;
  container.innerHTML = state.categories
    .map((cat) => {
      const icon = CATEGORY_ICON_MAP[cat.name] || '/assets/images/icons/bag.svg';
      return `
        <div class="category-item">
          <div class="category-img-box">
            <img src="${icon}" alt="${escapeHtml(cat.name)}" width="30">
          </div>
          <div class="category-content-box">
            <div class="category-content-flex">
              <h3 class="category-item-title">${escapeHtml(cat.name)}</h3>
              <p class="category-item-amount">(${cat.count})</p>
            </div>
            <button type="button" class="category-btn" data-select-category="${escapeHtml(cat.name)}">تصفح القسم</button>
          </div>
        </div>
      `;
    })
    .join('');
}

function renderSidebarCategories() {
  const list = document.getElementById('sidebarCategoryList');
  if (!list) return;
  list.innerHTML =
    `<li class="sidebar-menu-category">
      <button type="button" class="sidebar-accordion-menu" data-select-category="">
        <div class="menu-title-flex">
          <img src="/assets/images/icons/bag.svg" alt="الكل" width="20" height="20" class="menu-title-img">
          <p class="menu-title">جميع المنتجات</p>
        </div>
        <span class="stock">(${state.products.length})</span>
      </button>
    </li>` +
    state.categories
      .map((cat) => {
        const icon = CATEGORY_ICON_MAP[cat.name] || '/assets/images/icons/bag.svg';
        return `
          <li class="sidebar-menu-category">
            <button type="button" class="sidebar-accordion-menu" data-select-category="${escapeHtml(cat.name)}">
              <div class="menu-title-flex">
                <img src="${icon}" alt="${escapeHtml(cat.name)}" width="20" height="20" class="menu-title-img">
                <p class="menu-title">${escapeHtml(cat.name)}</p>
              </div>
              <span class="stock">(${cat.count})</span>
            </button>
          </li>
        `;
      })
      .join('');
}

function renderFilterChips() {
  const bar = document.getElementById('filterChipsBar');
  if (!bar) return;
  const allActive = state.activeCategory === '' ? 'active' : '';
  bar.innerHTML =
    `<button type="button" class="filter-chip ${allActive}" data-select-category="">الكل (${state.products.length})</button>` +
    state.categories
      .map(
        (cat) => `
          <button type="button" class="filter-chip ${state.activeCategory === cat.name ? 'active' : ''}" data-select-category="${escapeHtml(cat.name)}">
            ${escapeHtml(cat.name)} (${cat.count})
          </button>
        `
      )
      .join('');
}

function renderStars(rating) {
  const full = Math.round(Number(rating) || 5);
  let html = '';
  for (let i = 1; i <= 5; i++) {
    html += `<ion-icon name="${i <= full ? 'star' : 'star-outline'}"></ion-icon>`;
  }
  return html;
}

function renderDealsOfTheDay() {
  const container = document.getElementById('dealsContainer');
  if (!container) return;
  const deals = state.products.filter((p) => p.isDealOfTheDay);
  const items = deals.length > 0 ? deals : state.products.slice(0, 2);

  container.innerHTML = items
    .map(
      (p) => `
      <div class="showcase-container">
        <div class="showcase">
          <div class="showcase-banner">
            <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.title)}" class="showcase-img">
          </div>
          <div class="showcase-content">
            <div class="showcase-rating">${renderStars(p.rating)}</div>
            <a href="#productsSection" data-quick-view="${p.id}">
              <h3 class="showcase-title">${escapeHtml(p.title)}</h3>
            </a>
            <p class="showcase-desc">${escapeHtml(p.description || 'عرض حصري متوفر لفترة محدودة مع الدفع عند الاستلام.')}</p>
            <div class="price-box">
              <p class="price">${formatIqd(p.priceIqd)}</p>
              ${p.oldPriceIqd && p.oldPriceIqd > p.priceIqd ? `<del>${formatIqd(p.oldPriceIqd)}</del>` : ''}
            </div>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button type="button" class="add-cart-btn" data-add-cart="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
                ${p.stock > 0 ? 'أضف إلى السلة' : 'نفذت الكمية'}
              </button>
              <button type="button" class="btn-buy-now" data-buy-now="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
                اطلب الآن
              </button>
            </div>
            <div class="showcase-status">
              <div class="wrapper">
                <p>المتوفر حالياً: <b>${p.stock}</b></p>
                <p>الدفع: <b>عند الاستلام</b></p>
              </div>
            </div>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function renderMiniShowcase(products) {
  return products
    .slice(0, 4)
    .map(
      (p) => `
      <div class="showcase">
        <a href="#productsSection" class="showcase-img-box" data-quick-view="${p.id}">
          <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.title)}" width="70" class="showcase-img">
        </a>
        <div class="showcase-content">
          <a href="#productsSection" data-quick-view="${p.id}">
            <h4 class="showcase-title">${escapeHtml(p.title)}</h4>
          </a>
          <a href="#productsSection" class="showcase-category" data-select-category="${escapeHtml(p.category)}">${escapeHtml(p.category)}</a>
          <div class="price-box">
            <p class="price">${formatIqd(p.priceIqd)}</p>
            ${p.oldPriceIqd ? `<del>${formatIqd(p.oldPriceIqd)}</del>` : ''}
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function renderShowcaseLists() {
  const newEl = document.getElementById('newArrivalsColumn');
  const featuredEl = document.getElementById('featuredColumn');
  const topEl = document.getElementById('topRatedColumn');

  if (newEl) {
    const items = state.products.filter((p) => p.isNewArrival);
    newEl.innerHTML = renderMiniShowcase(items.length ? items : state.products);
  }
  if (featuredEl) {
    const items = state.products.filter((p) => p.isFeatured);
    featuredEl.innerHTML = renderMiniShowcase(items.length ? items : state.products);
  }
  if (topEl) {
    const items = [...state.products].sort((a, b) => b.rating - a.rating);
    topEl.innerHTML = renderMiniShowcase(items);
  }
}

function renderProductGrid() {
  const grid = document.getElementById('mainProductGrid');
  const titleEl = document.getElementById('gridSectionTitle');
  if (!grid) return;

  const filtered = getFilteredProducts();
  if (titleEl) {
    if (state.onlyWishlist) {
      titleEl.textContent = `المفضلة (${filtered.length})`;
    } else if (state.searchQuery) {
      titleEl.textContent = `نتائج البحث عن "${state.searchQuery}" (${filtered.length})`;
    } else if (state.activeCategory) {
      titleEl.textContent = `${state.activeCategory} (${filtered.length})`;
    } else {
      titleEl.textContent = `جميع المنتجات (${filtered.length})`;
    }
  }

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-state-box">
        <p style="font-size:1.1rem;font-weight:700;margin-bottom:8px;">لا توجد منتجات مطابقة لبحثك حالياً</p>
        <button type="button" class="filter-chip active" data-select-category="">عرض جميع المنتجات</button>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered
    .map((p) => {
      const inWish = state.wishlist.includes(p.id);
      const discount =
        p.oldPriceIqd && p.oldPriceIqd > p.priceIqd
          ? Math.round(((p.oldPriceIqd - p.priceIqd) / p.oldPriceIqd) * 100)
          : null;
      const badgeText = p.badge || (discount ? `خصم ${discount}%` : null);

      return `
        <div class="showcase">
          <div class="showcase-banner">
            <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.title)}" width="300" class="product-img default" loading="lazy">
            <img src="${escapeHtml(p.imageUrl)}" alt="${escapeHtml(p.title)}" width="300" class="product-img hover" loading="lazy">
            ${badgeText ? `<p class="showcase-badge">${escapeHtml(badgeText)}</p>` : ''}
            <div class="showcase-actions">
              <button type="button" class="btn-action" data-toggle-wish="${p.id}" aria-label="إضافة للمفضلة">
                <ion-icon name="${inWish ? 'heart' : 'heart-outline'}" style="${inWish ? 'color:#ff6b78;' : ''}"></ion-icon>
              </button>
              <button type="button" class="btn-action" data-quick-view="${p.id}" aria-label="عرض التفاصيل">
                <ion-icon name="eye-outline"></ion-icon>
              </button>
            </div>
          </div>

          <div class="showcase-content">
            <a href="#productsSection" class="showcase-category" data-select-category="${escapeHtml(p.category)}">${escapeHtml(p.category)}</a>
            <a href="#productsSection" data-quick-view="${p.id}">
              <h3 class="showcase-title">${escapeHtml(p.title)}</h3>
            </a>
            <span class="stock-pill ${p.stock > 0 ? 'in-stock' : 'out-stock'}">
              ${p.stock > 0 ? `متوفر (${p.stock})` : 'نفذت الكمية'}
            </span>
            <div class="showcase-rating">${renderStars(p.rating)}</div>
            <div class="price-box">
              <p class="price">${formatIqd(p.priceIqd)}</p>
              ${p.oldPriceIqd && p.oldPriceIqd > p.priceIqd ? `<del>${formatIqd(p.oldPriceIqd)}</del>` : ''}
            </div>
            <div class="product-card-footer">
              <button type="button" class="btn-add-cart" data-add-cart="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
                <ion-icon name="bag-add-outline"></ion-icon>
                <span>${p.stock > 0 ? 'أضف للسلة' : 'غير متوفر'}</span>
              </button>
              <button type="button" class="btn-buy-now" data-buy-now="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
                شراء سريع
              </button>
            </div>
          </div>
        </div>
      `;
    })
    .join('');
}

function addToCart(productId, qty = 1) {
  const product = state.products.find((p) => p.id === productId);
  if (!product || product.stock <= 0) {
    showFloatingToast('هذا المنتج غير متوفر حالياً');
    return false;
  }
  const existing = state.cart.find((item) => item.productId === productId);
  const currentQty = existing ? existing.quantity : 0;
  if (currentQty + qty > product.stock) {
    showFloatingToast(`الحد الأقصى المتوفر من "${product.title}" هو ${product.stock}`);
    return false;
  }
  if (existing) {
    existing.quantity += qty;
  } else {
    state.cart.push({ productId, quantity: qty });
  }
  saveCart();
  renderCartDrawer();
  showFloatingToast(`تمت إضافة "${product.title}" إلى السلة`);
  return true;
}

function updateCartQty(productId, delta) {
  const idx = state.cart.findIndex((i) => i.productId === productId);
  if (idx === -1) return;
  const product = state.products.find((p) => p.id === productId);
  const next = state.cart[idx].quantity + delta;
  if (next <= 0) {
    state.cart.splice(idx, 1);
  } else if (product && next > product.stock) {
    showFloatingToast(`المتوفر فقط ${product.stock} قطع`);
    return;
  } else {
    state.cart[idx].quantity = next;
  }
  saveCart();
  renderCartDrawer();
}

function getCartDetails() {
  const items = [];
  let totalIqd = 0;
  for (const entry of state.cart) {
    const product = state.products.find((p) => p.id === entry.productId);
    if (!product) continue;
    const lineTotal = product.priceIqd * entry.quantity;
    totalIqd += lineTotal;
    items.push({ product, quantity: entry.quantity, lineTotal });
  }
  return { items, totalIqd };
}

function updateCartBadges() {
  const totalCount = state.cart.reduce((sum, i) => sum + i.quantity, 0);
  document.querySelectorAll('[data-cart-count]').forEach((el) => {
    el.textContent = String(totalCount);
  });
}

function updateWishlistBadges() {
  document.querySelectorAll('[data-wish-count]').forEach((el) => {
    el.textContent = String(state.wishlist.length);
  });
}

function toggleWishlist(productId) {
  const idx = state.wishlist.indexOf(productId);
  if (idx >= 0) {
    state.wishlist.splice(idx, 1);
    showFloatingToast('تمت الإزالة من المفضلة');
  } else {
    state.wishlist.push(productId);
    showFloatingToast('تمت الإضافة إلى المفضلة');
  }
  saveWishlist();
  renderProductGrid();
}

function renderCartDrawer() {
  const body = document.getElementById('cartDrawerBody');
  const totalEl = document.getElementById('cartSubtotalIqd');
  const checkoutBtn = document.getElementById('openCheckoutBtn');
  if (!body || !totalEl || !checkoutBtn) return;

  const { items, totalIqd } = getCartDetails();
  totalEl.textContent = formatIqd(totalIqd);
  checkoutBtn.disabled = items.length === 0;

  if (items.length === 0) {
    body.innerHTML = `
      <div style="text-align:center;padding:48px 16px;color:#6c757d;">
        <ion-icon name="bag-handle-outline" style="font-size:3rem;color:#adb5bd;"></ion-icon>
        <p style="margin-top:12px;font-weight:700;">سلة التسوق فارغة حالياً</p>
        <p style="font-size:0.86rem;margin-top:4px;">أضف المنتجات التي تعجبك وادفع نقداً عند الاستلام.</p>
      </div>
    `;
    return;
  }

  body.innerHTML = items
    .map(
      ({ product, quantity, lineTotal }) => `
      <div class="cart-item-row">
        <img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.title)}">
        <div class="cart-item-info">
          <div class="cart-item-title">${escapeHtml(product.title)}</div>
          <div class="cart-item-price">${formatIqd(product.priceIqd)} × ${quantity} = ${formatIqd(lineTotal)}</div>
          <div style="display:flex;align-items:center;justify-content:space-between;margin-top:6px;">
            <div class="qty-stepper">
              <button type="button" data-qty-inc="${product.id}" aria-label="زيادة">+</button>
              <span>${quantity}</span>
              <button type="button" data-qty-dec="${product.id}" aria-label="إنقاص">-</button>
            </div>
            <button type="button" data-remove-cart="${product.id}" style="background:none;border:none;color:#dc2626;font-size:0.82rem;font-weight:700;cursor:pointer;">حذف</button>
          </div>
        </div>
      </div>
    `
    )
    .join('');
}

function openCartDrawer() {
  document.getElementById('cartDrawerBackdrop')?.classList.add('open');
  document.getElementById('cartDrawer')?.classList.add('open');
}

function closeCartDrawer() {
  document.getElementById('cartDrawerBackdrop')?.classList.remove('open');
  document.getElementById('cartDrawer')?.classList.remove('open');
}

function openCheckoutModal() {
  closeCartDrawer();
  const { items, totalIqd } = getCartDetails();
  if (items.length === 0) {
    showFloatingToast('السلة فارغة، أضف منتجاً أولاً');
    return;
  }
  const summaryEl = document.getElementById('checkoutOrderSummary');
  if (summaryEl) {
    summaryEl.innerHTML =
      items
        .map(
          ({ product, quantity, lineTotal }) => `
          <div style="display:flex;justify-content:space-between;font-size:0.88rem;padding:4px 0;">
            <span>${escapeHtml(product.title)} (×${quantity})</span>
            <b>${formatIqd(lineTotal)}</b>
          </div>
        `
        )
        .join('') +
      `<div style="display:flex;justify-content:space-between;border-top:1px solid #dee2e6;margin-top:8px;padding-top:8px;font-size:1rem;">
        <b>المبلغ الإجمالي عند الاستلام</b>
        <b style="color:#e6515f;">${formatIqd(totalIqd)}</b>
      </div>`;
  }

  document.getElementById('checkoutFormSection').style.display = 'block';
  document.getElementById('checkoutSuccessSection').style.display = 'none';
  document.getElementById('checkoutModal')?.classList.add('open');
}

function closeCheckoutModal() {
  document.getElementById('checkoutModal')?.classList.remove('open');
}

function openQuickView(productId) {
  const product = state.products.find((p) => p.id === productId);
  if (!product) return;
  state.quickViewProduct = product;
  const body = document.getElementById('quickViewBody');
  if (!body) return;
  body.innerHTML = `
    <div style="display:grid;gap:16px;">
      <img src="${escapeHtml(product.imageUrl)}" alt="${escapeHtml(product.title)}" style="width:100%;max-height:290px;object-fit:contain;border-radius:12px;background:#f8f9fa;padding:8px;">
      <div>
        <span style="font-size:0.8rem;font-weight:700;color:#ff6b78;">${escapeHtml(product.category)}</span>
        <h3 style="font-size:1.2rem;font-weight:800;margin:4px 0 8px;">${escapeHtml(product.title)}</h3>
        <p style="font-size:0.92rem;color:#495057;line-height:1.6;margin-bottom:12px;">${escapeHtml(product.description || 'منتج عالي الجودة متوفر للشحن الفوري والدفع عند الاستلام.')}</p>
        <div style="display:flex;align-items:center;gap:12px;margin-bottom:14px;">
          <b style="font-size:1.25rem;color:#e6515f;">${formatIqd(product.priceIqd)}</b>
          ${product.oldPriceIqd && product.oldPriceIqd > product.priceIqd ? `<del style="color:#868e96;">${formatIqd(product.oldPriceIqd)}</del>` : ''}
          <span class="stock-pill ${product.stock > 0 ? 'in-stock' : 'out-stock'}" style="margin:0;">
            ${product.stock > 0 ? `متوفر (${product.stock})` : 'نفذت الكمية'}
          </span>
        </div>
        <div style="display:flex;gap:10px;">
          <button type="button" class="primary-cta" data-add-cart="${product.id}" ${product.stock <= 0 ? 'disabled' : ''}>أضف إلى السلة</button>
          <button type="button" class="btn-buy-now" style="padding:12px 18px;font-size:0.95rem;" data-buy-now="${product.id}" ${product.stock <= 0 ? 'disabled' : ''}>اطلب الآن</button>
        </div>
      </div>
    </div>
  `;
  document.getElementById('quickViewModal')?.classList.add('open');
}

function closeQuickView() {
  document.getElementById('quickViewModal')?.classList.remove('open');
}

async function submitCheckoutForm(event) {
  event.preventDefault();
  const btn = document.getElementById('submitOrderBtn');
  const errorBox = document.getElementById('checkoutErrorMsg');
  errorBox.style.display = 'none';

  const customerName = document.getElementById('customerName').value.trim();
  const customerPhone = document.getElementById('customerPhone').value.trim();
  const customerAddress = document.getElementById('customerAddress').value.trim();
  const notes = document.getElementById('customerNotes').value.trim();

  const items = state.cart.map((c) => ({
    productId: c.productId,
    quantity: c.quantity,
  }));

  btn.disabled = true;
  btn.textContent = 'جاري إرسال الطلب...';

  try {
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerName,
        customerPhone,
        customerAddress,
        notes,
        items,
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'تعذر إتمام الطلب، يرجى التحقق من البيانات');
    }

    state.cart = [];
    saveCart();
    renderCartDrawer();
    await fetchCatalog();

    document.getElementById('confirmedOrderNumber').textContent = data.order.orderNumber;
    document.getElementById('confirmedOrderTotal').textContent = formatIqd(data.order.totalIqd);
    document.getElementById('checkoutForm').reset();
    document.getElementById('checkoutFormSection').style.display = 'none';
    document.getElementById('checkoutSuccessSection').style.display = 'block';
  } catch (err) {
    errorBox.textContent = friendlyError(err, 'حدث خطأ أثناء إرسال الطلب');
    errorBox.style.display = 'block';
  } finally {
    btn.disabled = false;
    btn.textContent = 'تأكيد الطلب (الدفع عند الاستلام)';
  }
}

function initInteractions() {
  document.addEventListener('click', (e) => {
    const target = e.target.closest('[data-select-category], [data-add-cart], [data-buy-now], [data-quick-view], [data-toggle-wish], [data-qty-inc], [data-qty-dec], [data-remove-cart]');
    if (!target) return;

    if (target.hasAttribute('data-select-category')) {
      state.onlyWishlist = false;
      state.activeCategory = target.getAttribute('data-select-category') || '';
      renderFilterChips();
      renderProductGrid();
      document.getElementById('productsSection')?.scrollIntoView({ behavior: 'smooth' });
      // Close mobile sidebar if open
      document.querySelectorAll('[data-mobile-menu]').forEach((m) => m.classList.remove('active'));
      document.querySelector('[data-overlay]')?.classList.remove('active');
      return;
    }

    if (target.hasAttribute('data-add-cart')) {
      const id = Number(target.getAttribute('data-add-cart'));
      addToCart(id, 1);
      return;
    }

    if (target.hasAttribute('data-buy-now')) {
      const id = Number(target.getAttribute('data-buy-now'));
      closeQuickView();
      if (addToCart(id, 1)) {
        openCheckoutModal();
      }
      return;
    }

    if (target.hasAttribute('data-quick-view')) {
      e.preventDefault();
      const id = Number(target.getAttribute('data-quick-view'));
      openQuickView(id);
      return;
    }

    if (target.hasAttribute('data-toggle-wish')) {
      const id = Number(target.getAttribute('data-toggle-wish'));
      toggleWishlist(id);
      return;
    }

    if (target.hasAttribute('data-qty-inc')) {
      updateCartQty(Number(target.getAttribute('data-qty-inc')), 1);
      return;
    }

    if (target.hasAttribute('data-qty-dec')) {
      updateCartQty(Number(target.getAttribute('data-qty-dec')), -1);
      return;
    }

    if (target.hasAttribute('data-remove-cart')) {
      const id = Number(target.getAttribute('data-remove-cart'));
      state.cart = state.cart.filter((i) => i.productId !== id);
      saveCart();
      renderCartDrawer();
    }
  });

  // Search input
  const searchInput = document.getElementById('searchInput');
  const searchBtn = document.getElementById('searchBtn');
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      state.searchQuery = e.target.value;
      renderProductGrid();
    });
  }
  if (searchBtn) {
    searchBtn.addEventListener('click', () => {
      state.searchQuery = searchInput ? searchInput.value : '';
      renderProductGrid();
      document.getElementById('productsSection')?.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // Cart triggers
  document.querySelectorAll('[data-open-cart]').forEach((btn) => {
    btn.addEventListener('click', openCartDrawer);
  });
  document.getElementById('closeCartBtn')?.addEventListener('click', closeCartDrawer);
  document.getElementById('cartDrawerBackdrop')?.addEventListener('click', closeCartDrawer);
  document.getElementById('openCheckoutBtn')?.addEventListener('click', openCheckoutModal);
  document.getElementById('closeCheckoutBtn')?.addEventListener('click', closeCheckoutModal);
  document.getElementById('closeSuccessBtn')?.addEventListener('click', closeCheckoutModal);
  document.getElementById('closeQuickViewBtn')?.addEventListener('click', closeQuickView);
  document.getElementById('checkoutForm')?.addEventListener('submit', submitCheckoutForm);

  // Mobile sidebar drawers
  const mobileOpenBtns = document.querySelectorAll('[data-mobile-menu-open-btn]');
  const mobileMenus = document.querySelectorAll('[data-mobile-menu]');
  const mobileCloseBtns = document.querySelectorAll('[data-mobile-menu-close-btn]');
  const overlay = document.querySelector('[data-overlay]');

  mobileOpenBtns.forEach((btn, idx) => {
    const closeFn = () => {
      mobileMenus[idx]?.classList.remove('active');
      overlay?.classList.remove('active');
    };
    btn.addEventListener('click', () => {
      mobileMenus[idx]?.classList.add('active');
      overlay?.classList.add('active');
    });
    mobileCloseBtns[idx]?.addEventListener('click', closeFn);
    overlay?.addEventListener('click', closeFn);
  });

  // Wishlist filter shortcut
  document.querySelectorAll('[data-show-wishlist]').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (state.wishlist.length === 0) {
        state.onlyWishlist = false;
        renderProductGrid();
        showFloatingToast('قائمة المفضلة فارغة حالياً');
        return;
      }
      state.onlyWishlist = !state.onlyWishlist;
      renderProductGrid();
      document.getElementById('productsSection')?.scrollIntoView({ behavior: 'smooth' });
      showFloatingToast(state.onlyWishlist ? `عرض المفضلة (${state.wishlist.length})` : 'عرض جميع المنتجات');
    });
  });

  // Service worker registration for Android PWA
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initInteractions();
  fetchCatalog();
});
