(function () {
  'use strict';

  const brandConfig = {
    APP_IDENTITY: 'حاسبة الألومنيوم والنوافذ — نظام إدارة عروض الأسعار والفواتير للقطاع الصناعي',
    BRAND_DNA_TOKENS: 'Ink #0a0f0d | Gold #b98b14 | Sand #f5f0e6',
    TARGET_USER_TIER: 'مقاولو الألومنيوم والزجاج — الشركات الصناعية والمقاولون في المملكة العربية السعودية',
    CURRENT_VERSION: 'v11.0.0',
    appTargetName: 'حاسبة الألومنيوم والنوافذ',
    brandName: 'ابتكارات الشرق',
    brandNameEn: 'EAST INNOVATIONS',
    brandTagline: 'التحول الرقمي للصناعة الذكية',
    brandDescription: 'حاسبة الألومنيوم والنوافذ — ابتكارات الشرق',
    companyName: 'شركة ابتكارات الشرق المحدودة',
    commercialReg: '1010172883',
    vatNumber: '300066273500003',
    phone: '055 757 5418',
    brandVisualDNA: 'Ink #0a0f0d, Gold #b98b14, Sand #f5f0e6',
    pageTitle() { return `${this.brandName} | ${this.appTargetName}`; },
    metaDescription() { return this.brandDescription; },
    companyDisplayName() { return `${this.brandName} — ${this.brandNameEn}`; },
    invoiceFooter() { return `${this.brandName} | ${this.brandNameEn} | هذا العرض صالح لمدة 30 يوماً`; },
    footerLegal() { return `${this.brandName} | ${this.brandNameEn} | سجل تجاري: ${this.commercialReg} | الرقم الضريبي: ${this.vatNumber} | ${this.phone}`; },
    copyrightText() { return `© 2026 ${this.companyName}. جميع الحقوق محفوظة.`; },
    ariaHomeLabel() { return `${this.brandName} — الصفحة الرئيسية`; },
  };

  window.SYSTEM_APPLICATION_TARGET = brandConfig.appTargetName;
  window.BRAND_DNA_TOKENS = brandConfig.BRAND_DNA_TOKENS;
  window.APP_IDENTITY = brandConfig.APP_IDENTITY;
  window.TARGET_USER_TIER = brandConfig.TARGET_USER_TIER;
  window.CURRENT_VERSION = brandConfig.CURRENT_VERSION;
  window.APP_TARGET_NAME = brandConfig.appTargetName;
  window.BRAND_VISUAL_DNA = brandConfig.brandVisualDNA;
  window.APP_BRAND = brandConfig;

  // المفتاح ثابت لا يتغير — التوافق مع البيانات المحفوظة سابقاً مضمون
  const AUTO_SAVE_KEY = window.AppStorage ? window.AppStorage.KEYS.AUTO_SAVE : 'quoteAutoSave_v1';

  // ── مؤشر الحفظ التلقائي — ثلاث حالات: saving / saved / error ───────────────
  function updateAutoSaveIndicator(state) {
    const indicator = document.getElementById('autoSaveIndicator');
    if (!indicator) return;
    const restoreBtn = document.getElementById('restoreLastSaveBtn');

    if (state === 'saving') {
      indicator.innerHTML = '<i class="bi bi-arrow-repeat"></i> جاري الحفظ...';
      indicator.className = 'auto-save-indicator auto-save-indicator--saving';
      if (restoreBtn) restoreBtn.classList.add('hidden');
    } else if (state === 'error') {
      indicator.innerHTML = '<i class="bi bi-exclamation-triangle-fill"></i> فشل الحفظ';
      indicator.className = 'auto-save-indicator auto-save-indicator--error';
      if (restoreBtn) restoreBtn.classList.add('hidden');
    } else {
      // saved (الحالة الافتراضية)
      indicator.innerHTML = '<i class="bi bi-check-circle-fill"></i> تم الحفظ';
      indicator.className = 'auto-save-indicator auto-save-indicator--saved';
      if (restoreBtn) restoreBtn.classList.remove('hidden');
    }
  }

  // ── الحفظ التلقائي ───────────────────────────────────────────────────────────
  function autoSaveQuote() {
    if (!window.Calculator || !window.Calculator.getQuoteSummary) return;
    const summary = window.Calculator.getQuoteSummary();
    if (!summary || !summary.items || summary.items.length === 0) return;

    updateAutoSaveIndicator('saving');

    // استخدام AppStorage (آمن، مع معالجة QuotaExceededError)
    const storage = window.AppStorage;
    const ok = storage
      ? storage.set(AUTO_SAVE_KEY, summary)
      : _rawSet(AUTO_SAVE_KEY, summary);

    updateAutoSaveIndicator(ok ? 'saved' : 'error');
  }

  // احتياطي بسيط في حال لم يُحمَّل AppStorage بعد
  function _rawSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }

  function _rawGet(key) {
    try { const r = localStorage.getItem(key); return r ? JSON.parse(r) : null; }
    catch (e) { return null; }
  }

  // ── استعادة آخر حفظ ──────────────────────────────────────────────────────────
  function restoreLastSave() {
    if (!window.Calculator || !window.Calculator.restoreQuote) return;

    const storage = window.AppStorage;
    const raw = storage
      ? storage.get(AUTO_SAVE_KEY, null)
      : _rawGet(AUTO_SAVE_KEY);

    // التحقق من صحة البيانات قبل الاستعادة
    const data = storage
      ? storage.validateAutoSave(raw)
      : (raw && Array.isArray(raw.items) && raw.items.length > 0 ? raw : null);

    if (!data) {
      window.Utils?.showNotification?.('لا توجد بيانات محفوظة للاستعادة', 'info');
      return;
    }

    window.Calculator.restoreQuote(data);
  }

  window.autoSaveQuote = autoSaveQuote;
  window.restoreLastSave = restoreLastSave;

  function attachConfigButtons() {
    document.getElementById('restoreLastSaveBtn')?.addEventListener('click', restoreLastSave);
    document.getElementById('saveQuoteBtn')?.addEventListener('click', autoSaveQuote);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', attachConfigButtons);
  } else {
    attachConfigButtons();
  }

  function updateBranding() {
    document.title = brandConfig.pageTitle();

    const descriptionMeta = document.querySelector('meta[name="description"]');
    if (descriptionMeta) {
      descriptionMeta.setAttribute('content', brandConfig.metaDescription());
    }

    document.querySelectorAll('[data-brand-field]').forEach((element) => {
      switch (element.dataset.brandField) {
        case 'brandName':
          element.textContent = brandConfig.brandName;
          break;
        case 'brandTagline':
          element.textContent = brandConfig.brandTagline;
          break;
        case 'companyDisplayName':
          element.textContent = brandConfig.companyDisplayName();
          break;
        case 'brandNameEn':
          element.textContent = brandConfig.brandNameEn;
          break;
        case 'invoiceFooter':
          element.textContent = brandConfig.invoiceFooter();
          break;
        case 'footerLegal':
          element.textContent = brandConfig.footerLegal();
          break;
        case 'copyrightText':
          element.textContent = brandConfig.copyrightText();
          break;
        default:
          break;
      }
    });

    document.querySelectorAll('[data-brand-attr]').forEach((element) => {
      switch (element.dataset.brandAttr) {
        case 'brandAriaLabel':
          element.setAttribute('aria-label', brandConfig.ariaHomeLabel());
          break;
        default:
          break;
      }
    });
  }

  function patchCalculatorBrand() {
    if (window.Calculator && typeof window.Calculator.getCompanyInfo === 'function') {
      window.Calculator.getCompanyInfo = function () {
        return {
          name: brandConfig.brandName,
          nameEn: brandConfig.brandNameEn,
          commercialReg: brandConfig.commercialReg,
          vatNumber: brandConfig.vatNumber,
          phone: brandConfig.phone,
        };
      };
    }
  }

  // CSS لحالة فشل الحفظ التلقائي (يُحقن مرة واحدة)
  (function injectIndicatorCSS() {
    if (document.getElementById('app-config-css')) return;
    const s = document.createElement('style');
    s.id = 'app-config-css';
    s.textContent =
      '.auto-save-indicator--error{' +
        'color:var(--md-error,#ba1a1a)!important;' +
        'background:var(--md-error-container,#ffeef0);color:var(--md-on-error-container,#410002)!important;}' +
      '.auto-save-indicator--saving{opacity:.7;}';
    document.head.appendChild(s);
  })();

  function init() {
    updateBranding();
    patchCalculatorBrand();
    // injectIndicatorCSS تُستدعى فعلاً كـ IIFE أعلاه — لا حاجة لاستدعائها مجدداً
    // (الحماية الداخلية if(document.getElementById) تمنع التكرار، لكن الاستدعاء مكرر)
  }

  runOnAppReady(init);

})();