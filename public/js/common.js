'use strict';

window.AnonCommon = (() => {
  const toastTimers = new WeakMap();

  function formatIqd(amount) {
    const safe = Math.max(0, Math.round(Number(amount) || 0));
    return `${safe.toLocaleString('en-US')} د.ع`;
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function friendlyError(err, fallback = 'حدث خطأ غير متوقع، يرجى المحاولة مرة أخرى') {
    const raw = err instanceof Error ? err.message : String(err || '');
    if (!raw || /failed to fetch|networkerror|load failed/i.test(raw)) {
      return 'تعذر الاتصال بالخادم، يرجى التحقق من اتصال الإنترنت.';
    }
    return raw;
  }

  function showToast(elementId, message, durationMs = 2700) {
    const el = document.getElementById(elementId);
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    const prev = toastTimers.get(el);
    if (prev) clearTimeout(prev);
    toastTimers.set(
      el,
      setTimeout(() => {
        el.classList.remove('show');
      }, durationMs)
    );
  }

  return {
    formatIqd,
    escapeHtml,
    friendlyError,
    showToast,
  };
})();
