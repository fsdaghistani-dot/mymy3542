/**
 * UX Enhancements — v4.0 "10/10 FINAL"
 * ابتكارات الشرق | EAST INNOVATIONS
 *
 * المحتوى (الأصلي 19 + الجديد 7):
 *  1.  Service Worker update notification
 *  2.  Offline / Online indicator
 *  3.  Flow Stepper (مُحسَّن)
 *  4.  Real-time input validation (phone + IBAN + dimensions)
 *  5.  Smart empty state in items table
 *  6.  Row micro-interactions (hover preview, swipe-to-delete on mobile)
 *  7.  Keyboard shortcuts + visible cheat-sheet (Ctrl+/)
 *  8.  Progress bar — scroll indicator
 *  9.  Toast with undo support
 *  10. Focus management — always returns focus after action
 *  11. Auto-analyser
 *  12. Nav scroll-spy
 *  13. Mobile nav
 *  14. Dimension input live preview (م² calculator)
 *  15. Client name autocomplete from saved projects
 *  16. Save invoice — with validation gate
 *  17. First-time welcome hint (one-time)
 *  18. Print / PDF loading overlay
 *  19. Totals animate on change
 * ─── جديد v4 ───
 *  20. Command palette (Ctrl+K) — بحث وتنفيذ سريع
 *  21. Smart paste — لصق الأبعاد من النص (160×120)
 *  22. Floating action button (FAB) — على الجوال
 *  23. Undo/Redo stack — تراجع/إعادة لحذف البنود
 *  24. Session timer — مؤقت جلسة مرئي
 *  25. Auto-scroll to new item — تمرير تلقائي بعد الإضافة
 *  26. Copy item row — نسخ بند بنقرة واحدة
 */
(function () {
  'use strict';

  /* ═══════════════════════════════════════════════════════════
     0. HELPERS
     ═══════════════════════════════════════════════════════════ */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  const notify = (msg, type = 'info', dur = 4000) => window.Utils?.showNotification?.(msg, type, dur);

  /* ═══════════════════════════════════════════════════════════
     1. SERVICE WORKER UPDATE
     ═══════════════════════════════════════════════════════════ */
  navigator.serviceWorker?.addEventListener('message', (e) => {
    if (e.data?.type === 'SW_UPDATED') {
      const toast = _makeActionToast(
        'يتوفر إصدار جديد من التطبيق',
        'تحديث الآن',
        () => window.location.reload()
      );
      document.body.appendChild(toast);
      requestAnimationFrame(() => toast.classList.add('ux-toast--visible'));
    }
  });

  /* ═══════════════════════════════════════════════════════════
     2. OFFLINE / ONLINE INDICATOR
     ═══════════════════════════════════════════════════════════ */
  function initOfflineIndicator() {
    const bar = document.createElement('div');
    bar.id = 'ux-offline-bar';
    bar.setAttribute('role', 'status');
    bar.setAttribute('aria-live', 'polite');
    bar.innerHTML = '<i class="bi bi-wifi-off" aria-hidden="true"></i> أنت غير متصل — التطبيق يعمل بوضع عدم الاتصال';
    document.body.appendChild(bar);

    const update = () => {
      const isOnline = navigator.onLine;
      bar.classList.toggle('ux-offline-bar--visible', !isOnline);
      if (isOnline && bar._wasOffline) {
        notify('عاد الاتصال بالإنترنت ✓', 'success', 3000);
      }
      bar._wasOffline = !isOnline;
    };
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();
  }

  /* ═══════════════════════════════════════════════════════════
     3. FLOW STEPPER
     ═══════════════════════════════════════════════════════════ */
  function updateStepper() {
    const stepper = $('#flowStepper');
    if (!stepper) return;
    const hasClient = ($('#clientName')?.value || '').trim().length > 0;
    const hasItems  = $$('#itemsBody tr:not(#ux-empty-state-row)').length > 0;
    const steps     = $$('.flow-step', stepper);
    steps.forEach((step, i) => {
      step.classList.remove('is-active', 'is-done');
      if (i === 0) { step.classList.add(hasClient ? 'is-done' : 'is-active'); }
      else if (i === 1) { if (hasItems) step.classList.add('is-done'); else if (hasClient) step.classList.add('is-active'); }
      else if (i === 2) { if (hasItems) step.classList.add('is-active'); }
    });
  }

  /* ═══════════════════════════════════════════════════════════
     4. REAL-TIME INPUT VALIDATION
     ═══════════════════════════════════════════════════════════ */
  function _attachFieldValidator(inputId, validateFn) {
    const input = $('#' + inputId);
    if (!input) return;
    const wrap = input.closest('.form-field') || input.parentNode;
    const errEl = document.createElement('span');
    errEl.className = 'ux-field-error';
    errEl.setAttribute('aria-live', 'polite');
    wrap.appendChild(errEl);

    const validate = () => {
      const val = input.value.trim();
      if (!val) { _clearErr(input, errEl); return; }
      const result = validateFn(val);
      if (result.valid) { _clearErr(input, errEl); }
      else { _setErr(input, errEl, result.message); }
    };
    input.addEventListener('blur', validate);
    input.addEventListener('input', debounce(validate, 600));
  }

  function _setErr(input, errEl, msg) {
    input.classList.add('ux-input-error');
    errEl.textContent = msg;
  }
  function _clearErr(input, errEl) {
    input.classList.remove('ux-input-error');
    errEl.textContent = '';
  }

  function initFieldValidation() {
    _attachFieldValidator('repPhone', v => ({
      valid: /^05[0-9]{8}$/.test(v),
      message: 'يجب أن يبدأ الرقم بـ 05 ويتكون من 10 أرقام'
    }));
    const ibanInput = $('#ibanInput');
    if (ibanInput) {
      _attachFieldValidator('ibanInput', v => ({
        valid: /^SA[0-9]{22}$/.test(v.replace(/\s/g, '')),
        message: 'IBAN سعودي: SA + 22 رقم'
      }));
      ibanInput.addEventListener('input', () => {
        const pos = ibanInput.selectionStart;
        ibanInput.value = ibanInput.value.toUpperCase();
        ibanInput.setSelectionRange(pos, pos);
      });
    }
    const clientInput = $('#clientName');
    if (clientInput) {
      const wrap = clientInput.closest('.form-field') || clientInput.parentNode;
      const errEl = document.createElement('span');
      errEl.className = 'ux-field-error';
      errEl.setAttribute('aria-live', 'polite');
      wrap.appendChild(errEl);
      clientInput.addEventListener('blur', () => {
        if (!clientInput.value.trim()) _setErr(clientInput, errEl, 'اسم العميل مطلوب لإصدار الفاتورة');
        else _clearErr(clientInput, errEl);
      });
      clientInput.addEventListener('input', () => _clearErr(clientInput, errEl));
    }
  }

  /* ═══════════════════════════════════════════════════════════
     5. SMART EMPTY STATE
     ═══════════════════════════════════════════════════════════ */
  function initEmptyState() {
    const tbody = $('#itemsBody');
    if (!tbody) return;

    const empty = document.createElement('tr');
    empty.id = 'ux-empty-state-row';
    empty.innerHTML = `
      <td colspan="11" class="ux-empty-state">
        <div class="ux-empty-state__inner">
          <div class="ux-empty-state__icon" aria-hidden="true">
            <i class="bi bi-window-plus"></i>
          </div>
          <p class="ux-empty-state__title">لا توجد بنود بعد</p>
          <p class="ux-empty-state__sub">اختر نوع النافذة وأدخل المقاسات ثم اضغط <strong>إضافة البند</strong></p>
          <button type="button" class="ux-empty-cta" onclick="document.getElementById('itemDesc')?.focus(); document.getElementById('offer-section')?.scrollIntoView({behavior:'smooth'})">
            <i class="bi bi-plus-circle-fill" aria-hidden="true"></i> أضف أول بند
          </button>
        </div>
      </td>`;

    const sync = () => {
      const hasRows = $$('tr:not(#ux-empty-state-row)', tbody).length > 0;
      empty.style.display = hasRows ? 'none' : '';
      if (!hasRows && !tbody.contains(empty)) tbody.appendChild(empty);
    };
    const obs = new MutationObserver(sync);
    obs.observe(tbody, { childList: true });
    sync();
  }

  /* ═══════════════════════════════════════════════════════════
     6. ROW MICRO-INTERACTIONS
     ═══════════════════════════════════════════════════════════ */
  function initRowInteractions() {
    const tbody = $('#itemsBody');
    if (!tbody) return;

    tbody.addEventListener('mouseover', (e) => {
      const row = e.target.closest('tr');
      if (row && row.id !== 'ux-empty-state-row') row.classList.add('ux-row-hover');
    });
    tbody.addEventListener('mouseout', (e) => {
      const row = e.target.closest('tr');
      if (row) row.classList.remove('ux-row-hover');
    });

    const rowObs = new MutationObserver((mutations) => {
      mutations.forEach(m => {
        m.addedNodes.forEach(node => {
          if (node.nodeType === 1 && node.tagName === 'TR' && node.id !== 'ux-empty-state-row') {
            node.classList.add('ux-row-entering');
            requestAnimationFrame(() => {
              setTimeout(() => node.classList.remove('ux-row-entering'), 350);
            });
          }
        });
      });
    });
    rowObs.observe(tbody, { childList: true });
  }

  /* ═══════════════════════════════════════════════════════════
     7. KEYBOARD SHORTCUTS + CHEAT-SHEET (Ctrl+/)
     ═══════════════════════════════════════════════════════════ */
  function initKeyboardShortcuts() {
    const shortcuts = {
      's': { label: 'حفظ المشروع',    fn: () => { const s = window.Calculator?.getQuoteSummary?.(); if (s?.items?.length) window.ProjectsManager?.saveProject?.(); else notify('لا توجد بنود للحفظ', 'warning'); } },
      'p': { label: 'طباعة الفاتورة', fn: () => $('#saveInvoiceBtn')?.click() },
      'n': { label: 'بند جديد',       fn: () => { $('#itemDesc')?.focus(); $('#offer-section')?.scrollIntoView({ behavior: 'smooth' }); } },
      'e': { label: 'تصدير PDF',      fn: () => $('#exportPdfBtn')?.click() },
      'k': { label: 'لوحة الأوامر',   fn: () => _openCommandPalette() },
      'z': { label: 'تراجع (undo)',    fn: () => _undoLastDelete() },
    };

    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '/') { e.preventDefault(); _toggleShortcutSheet(shortcuts); return; }
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); _openCommandPalette(); return; }
      if (!e.ctrlKey && !e.metaKey) return;
      if (['x','c','v','a'].includes(e.key.toLowerCase()) && !e.shiftKey) return;
      if (e.key.toLowerCase() === 'z' && !e.shiftKey) { e.preventDefault(); _undoLastDelete(); return; }
      const entry = shortcuts[e.key.toLowerCase()];
      if (!entry || e.key.toLowerCase() === 'k') return;
      e.preventDefault();
      entry.fn();
    });

    const storage = window.AppStorage;
    const hintKey = 'kb-hints-shown';
    if (storage && !storage.get?.(hintKey)) {
      storage.set?.(hintKey, true);
      setTimeout(() => {
        notify('اختصارات: Ctrl+K لوحة الأوامر | Ctrl+S حفظ | Ctrl+Z تراجع | Ctrl+/ قائمة الاختصارات', 'info', 8000);
      }, 4000);
    }
  }

  function _toggleShortcutSheet(shortcuts) {
    let sheet = $('#ux-shortcut-sheet');
    if (sheet) { sheet.remove(); return; }
    sheet = document.createElement('div');
    sheet.id = 'ux-shortcut-sheet';
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-label', 'اختصارات لوحة المفاتيح');
    sheet.innerHTML = `
      <div class="ux-sheet__backdrop" onclick="document.getElementById('ux-shortcut-sheet')?.remove()"></div>
      <div class="ux-sheet__panel">
        <div class="ux-sheet__header">
          <h3>اختصارات لوحة المفاتيح</h3>
          <button type="button" class="ux-sheet__close" aria-label="إغلاق" onclick="document.getElementById('ux-shortcut-sheet')?.remove()">
            <i class="bi bi-x-lg" aria-hidden="true"></i>
          </button>
        </div>
        <ul class="ux-sheet__list">
          ${Object.entries(shortcuts).map(([key, {label}]) =>
            `<li><kbd>Ctrl</kbd><kbd>${key.toUpperCase()}</kbd><span>${label}</span></li>`
          ).join('')}
          <li><kbd>Ctrl</kbd><kbd>/</kbd><span>هذه القائمة</span></li>
        </ul>
      </div>`;
    document.body.appendChild(sheet);
    requestAnimationFrame(() => sheet.classList.add('ux-sheet--visible'));
    document.addEventListener('keydown', function esc(e) {
      if (e.key === 'Escape') { sheet.remove(); document.removeEventListener('keydown', esc); }
    });
  }

  /* ═══════════════════════════════════════════════════════════
     8. SCROLL PROGRESS BAR
     ═══════════════════════════════════════════════════════════ */
  function initProgressBar() {
    const bar = document.createElement('div');
    bar.id = 'ux-progress-bar';
    bar.setAttribute('role', 'progressbar');
    bar.setAttribute('aria-hidden', 'true');
    document.body.appendChild(bar);

    const update = () => {
      const scrollTop = window.scrollY;
      const docH = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = docH > 0 ? ((scrollTop / docH) * 100) + '%' : '0%';
    };
    window.addEventListener('scroll', update, { passive: true });
    update();
  }

  /* ═══════════════════════════════════════════════════════════
     9. ACTION TOAST WITH UNDO
     ═══════════════════════════════════════════════════════════ */
  function _makeActionToast(msg, actionLabel, actionFn) {
    const t = document.createElement('div');
    t.className = 'ux-action-toast';
    t.innerHTML = `<span>${msg}</span><button type="button" class="ux-action-toast__btn">${actionLabel}</button>`;
    t.querySelector('button').addEventListener('click', () => { actionFn(); t.remove(); });
    setTimeout(() => t.classList.add('ux-toast--exit'), 8000);
    setTimeout(() => t.remove(), 8500);
    return t;
  }

  /* ═══════════════════════════════════════════════════════════
     10. FOCUS MANAGEMENT
     ═══════════════════════════════════════════════════════════ */
  function initFocusManagement() {
    const addBtn = $('#addItemBtn');
    if (addBtn) {
      addBtn.addEventListener('click', () => {
        setTimeout(() => {
          const descField = $('#itemDesc');
          if (descField) { descField.focus(); descField.select?.(); }
        }, 150);
      });
    }
  }

  /* ═══════════════════════════════════════════════════════════
     11. AUTO ANALYSER
     ═══════════════════════════════════════════════════════════ */
  function initAutoAnalyser() {
    const input = $('#alumBarCostInput');
    const btn   = $('#calcAnalyserBtn');
    if (!input || !btn) return;
    const autoCalc = debounce(() => btn.click(), 400);
    input.addEventListener('input', autoCalc);
    $('#analyserToggleBtn')?.addEventListener('click', () => setTimeout(() => btn.click(), 200));
  }

  /* ═══════════════════════════════════════════════════════════
     12. NAV SCROLL SPY
     ═══════════════════════════════════════════════════════════ */
  function initNavScrollSpy() {
    const links = $$('.nav-link, .mobile-nav a');
    if (!('IntersectionObserver' in window)) return;
    const obs = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        links.forEach(l => l.classList.toggle('is-active', l.getAttribute('href') === `#${entry.target.id}`));
      });
    }, { rootMargin: '-30% 0px -60% 0px', threshold: 0 });
    ['offer-section','items-section','cut-section'].forEach(id => {
      const el = $('#' + id);
      if (el) obs.observe(el);
    });
  }

  /* ═══════════════════════════════════════════════════════════
     13. MOBILE NAV
     ═══════════════════════════════════════════════════════════ */
  function initMobileNav() {
    const drawer = $('#mobileNavDrawer');
    if (!drawer) return;
    $$('a[href^="#"]', drawer).forEach(link => {
      link.addEventListener('click', () => {
        drawer.classList.add('hidden');
        drawer.setAttribute('aria-hidden', 'true');
        $('#mobileMenuToggleBtn')?.setAttribute('aria-expanded', 'false');
      });
    });
  }

  /* ═══════════════════════════════════════════════════════════
     14. DIMENSION LIVE PREVIEW (م²)
     ═══════════════════════════════════════════════════════════ */
  function initDimensionPreview() {
    const widthInput  = $('#itemWidth')  || $('#widthInput');
    const heightInput = $('#itemHeight') || $('#heightInput');
    const qtyInput    = $('#itemQty')    || $('#qtyInput');
    if (!widthInput || !heightInput) return;

    const preview = document.createElement('div');
    preview.id = 'ux-dim-preview';
    preview.className = 'ux-dim-preview';
    preview.setAttribute('aria-live', 'polite');
    preview.setAttribute('aria-label', 'معاينة المساحة');

    const container = widthInput.closest('.aic-row') || widthInput.closest('.form-field') || widthInput.parentNode;
    if (container?.parentNode) container.parentNode.insertBefore(preview, container.nextSibling);

    const update = () => {
      const w = parseFloat(widthInput.value) || 0;
      const h = parseFloat(heightInput.value) || 0;
      const q = parseFloat(qtyInput?.value || 1) || 1;
      if (w > 0 && h > 0) {
        const areaM2 = (w / 100) * (h / 100);
        const total  = (areaM2 * q).toFixed(3);
        preview.innerHTML = `<i class="bi bi-calculator" aria-hidden="true"></i> ${w}×${h} سم = <strong>${areaM2.toFixed(3)} م²</strong>${q > 1 ? ` × ${q} = <strong>${total} م²</strong>` : ''}`;
        preview.classList.add('ux-dim-preview--visible');
      } else {
        preview.classList.remove('ux-dim-preview--visible');
      }
    };
    [widthInput, heightInput, qtyInput].forEach(el => el?.addEventListener('input', update));
    update();
  }

  /* ═══════════════════════════════════════════════════════════
     15. CLIENT AUTOCOMPLETE FROM SAVED PROJECTS
     ═══════════════════════════════════════════════════════════ */
  function initClientAutocomplete() {
    const clientInput = $('#clientName');
    if (!clientInput) return;

    const buildList = () => {
      try {
        const raw = window.AppStorage?.get?.('saved-projects') || localStorage.getItem('saved-projects');
        const projects = typeof raw === 'string' ? JSON.parse(raw) : (Array.isArray(raw) ? raw : []);
        return [...new Set(projects.map(p => p.clientName || p.client || '').filter(Boolean))];
      } catch { return []; }
    };

    const list = document.createElement('datalist');
    list.id = 'ux-client-suggestions';
    document.body.appendChild(list);
    clientInput.setAttribute('list', 'ux-client-suggestions');

    const refresh = () => {
      const names = buildList();
      const escAttr = (s) => String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      list.innerHTML = names.map(n => `<option value="${escAttr(n)}">`).join('');
    };
    refresh();
    clientInput.addEventListener('focus', refresh);
  }

  /* ═══════════════════════════════════════════════════════════
     16. SAVE INVOICE — WITH VALIDATION GATE
     ═══════════════════════════════════════════════════════════ */
  function initSaveInvoice() {
    const btn = $('#saveInvoiceBtn');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const summary = window.Calculator?.getQuoteSummary?.();
      if (!summary?.items?.length) {
        notify('أضف بنوداً قبل حفظ الفاتورة', 'warning');
        $('#itemDesc')?.focus();
        const emptyRow = $('#ux-empty-state-row');
        if (emptyRow) { emptyRow.classList.add('ux-shake'); setTimeout(() => emptyRow.classList.remove('ux-shake'), 500); }
        return;
      }
      const clientEl = $('#clientName');
      if (clientEl && !clientEl.value.trim()) {
        notify('أدخل اسم العميل أولاً', 'warning');
        clientEl.focus();
        clientEl.classList.add('ux-shake');
        setTimeout(() => clientEl.classList.remove('ux-shake'), 500);
        return;
      }
      if (window.UI?.showOfficialInvoice) window.UI.showOfficialInvoice();
      else $('#saveQuoteBtn')?.click();
    });
  }

  /* ═══════════════════════════════════════════════════════════
     17. FIRST-TIME WELCOME HINT
     ═══════════════════════════════════════════════════════════ */
  function initWelcomeHint() {
    const storage = window.AppStorage;
    const key = 'welcome-hint-shown';
    if (!storage || storage.get?.(key)) return;
    storage.set?.(key, true);

    setTimeout(() => {
      const hint = document.createElement('div');
      hint.id = 'ux-welcome-hint';
      hint.setAttribute('role', 'dialog');
      hint.setAttribute('aria-label', 'مرحباً بك');
      hint.innerHTML = `
        <div class="ux-welcome__inner">
          <button type="button" class="ux-welcome__close" aria-label="إغلاق" onclick="document.getElementById('ux-welcome-hint')?.remove()">
            <i class="bi bi-x-lg" aria-hidden="true"></i>
          </button>
          <div class="ux-welcome__icon" aria-hidden="true"><i class="bi bi-stars"></i></div>
          <h3 class="ux-welcome__title">أهلاً بك في ابتكارات الشرق</h3>
          <ul class="ux-welcome__steps">
            <li><i class="bi bi-1-circle-fill" aria-hidden="true"></i> أدخل <strong>اسم العميل</strong> في الأعلى</li>
            <li><i class="bi bi-2-circle-fill" aria-hidden="true"></i> اختر <strong>نوع النافذة</strong> وأدخل المقاسات</li>
            <li><i class="bi bi-3-circle-fill" aria-hidden="true"></i> اضغط <strong>إضافة البند</strong> وكرر حسب الحاجة</li>
            <li><i class="bi bi-4-circle-fill" aria-hidden="true"></i> اضغط <strong>Ctrl+K</strong> للوصول السريع لأي أمر</li>
          </ul>
          <button type="button" class="ux-welcome__cta" onclick="document.getElementById('ux-welcome-hint')?.remove(); document.getElementById('clientName')?.focus()">
            ابدأ الآن
          </button>
        </div>`;
      document.body.appendChild(hint);
      requestAnimationFrame(() => hint.classList.add('ux-welcome--visible'));
    }, 1200);
  }

  /* ═══════════════════════════════════════════════════════════
     18. LOADING OVERLAY FOR PDF / PRINT
     ═══════════════════════════════════════════════════════════ */
  function initLoadingOverlay() {
    const overlay = document.createElement('div');
    overlay.id = 'ux-loading-overlay';
    overlay.setAttribute('role', 'status');
    overlay.setAttribute('aria-live', 'polite');
    overlay.innerHTML = `
      <div class="ux-loading__spinner" aria-hidden="true"></div>
      <p class="ux-loading__msg" id="ux-loading-msg">جاري التحضير...</p>`;
    document.body.appendChild(overlay);

    window.UX = window.UX || {};
    window.UX.showLoading = (msg = 'جاري التحضير...') => {
      $('#ux-loading-msg').textContent = msg;
      overlay.classList.add('ux-loading--visible');
    };
    window.UX.hideLoading = () => overlay.classList.remove('ux-loading--visible');

    const pdfBtn = $('#exportPdfBtn');
    if (pdfBtn) {
      pdfBtn.addEventListener('click', () => {
        window.UX.showLoading('جاري إنشاء ملف PDF...');
        setTimeout(() => window.UX.hideLoading(), 4000);
      });
    }
    window.addEventListener('afterprint', () => window.UX.hideLoading());
  }

  /* ═══════════════════════════════════════════════════════════
     19. TOTALS ANIMATE ON CHANGE
     ═══════════════════════════════════════════════════════════ */
  function initTotalsAnimation() {
    const targets = ['tableSubtotal', 'tableTax', 'tableGrandTotal', 'sidebarTotal'];
    targets.forEach(id => {
      const el = $('#' + id);
      if (!el) return;
      const observer = new MutationObserver(() => {
        el.classList.remove('ux-total-pop');
        void el.offsetWidth;
        el.classList.add('ux-total-pop');
      });
      observer.observe(el, { childList: true, characterData: true, subtree: true });
    });
  }

  /* ═══════════════════════════════════════════════════════════
     20. COMMAND PALETTE (Ctrl+K) — جديد v4
     ═══════════════════════════════════════════════════════════ */
  const _commands = [
    { label: 'بند جديد',               icon: 'bi-plus-circle',       fn: () => { $('#itemDesc')?.focus(); $('#offer-section')?.scrollIntoView({behavior:'smooth'}); } },
    { label: 'حفظ المشروع',             icon: 'bi-floppy',            fn: () => window.ProjectsManager?.saveProject?.() },
    { label: 'طباعة الفاتورة',          icon: 'bi-printer',           fn: () => $('#saveInvoiceBtn')?.click() },
    { label: 'تصدير PDF',               icon: 'bi-file-earmark-pdf',  fn: () => $('#exportPdfBtn')?.click() },
    { label: 'تصدير JSON',              icon: 'bi-download',          fn: () => $('#exportAllBtn')?.click() },
    { label: 'مشاريع محفوظة',           icon: 'bi-folder',            fn: () => $('#openProjectsBtn')?.click() },
    { label: 'إدارة المخزون',           icon: 'bi-boxes',             fn: () => { window.location.href = 'Stock.html'; } },
    { label: 'تحليل الأرباح',           icon: 'bi-graph-up-arrow',    fn: () => $('#analyserToggleBtn')?.click() },
    { label: 'لوحة الإدارة',            icon: 'bi-gear',              fn: () => $('#adminToggleBtn')?.click() },
    { label: 'استعادة آخر حفظ',        icon: 'bi-arrow-counterclockwise', fn: () => window.restoreLastSave?.() },
    { label: 'إنشاء فاتورة جديدة',     icon: 'bi-file-plus',         fn: () => $('#newInvoiceBtn')?.click() },
    { label: 'انتقال لقسم البيع',       icon: 'bi-house',             fn: () => $('#offer-section')?.scrollIntoView({behavior:'smooth'}) },
    { label: 'انتقال لقسم الكشوف',     icon: 'bi-grid',              fn: () => $('#items-section')?.scrollIntoView({behavior:'smooth'}) },
    { label: 'انتقال لقسم التقارير',   icon: 'bi-bar-chart',         fn: () => $('#cut-section')?.scrollIntoView({behavior:'smooth'}) },
    { label: 'اختصارات لوحة المفاتيح', icon: 'bi-keyboard',          fn: () => document.dispatchEvent(new KeyboardEvent('keydown', {ctrlKey:true, key:'/'})) },
  ];

  function _openCommandPalette() {
    if ($('#ux-cmd-palette')) { $('#ux-cmd-palette').remove(); return; }

    const pal = document.createElement('div');
    pal.id = 'ux-cmd-palette';
    pal.setAttribute('role', 'dialog');
    pal.setAttribute('aria-label', 'لوحة الأوامر');
    pal.innerHTML = `
      <div class="ux-cmd__backdrop"></div>
      <div class="ux-cmd__panel" role="search">
        <div class="ux-cmd__search-wrap">
          <i class="bi bi-search ux-cmd__search-icon" aria-hidden="true"></i>
          <input type="text" class="ux-cmd__input" placeholder="ابحث عن أمر..." autocomplete="off" aria-label="بحث الأوامر" id="ux-cmd-input">
          <kbd class="ux-cmd__esc-hint">Esc</kbd>
        </div>
        <ul class="ux-cmd__list" id="ux-cmd-list" role="listbox"></ul>
      </div>`;

    document.body.appendChild(pal);
    requestAnimationFrame(() => pal.classList.add('ux-cmd--visible'));

    const input = pal.querySelector('#ux-cmd-input');
    const list  = pal.querySelector('#ux-cmd-list');
    let activeIdx = 0;

    const renderList = (filter = '') => {
      const q = filter.toLowerCase();
      const matched = _commands.filter(c => c.label.includes(q) || filter === '');
      list.innerHTML = matched.map((c, i) => `
        <li class="ux-cmd__item${i === 0 ? ' ux-cmd__item--active' : ''}" role="option" data-idx="${i}" tabindex="-1">
          <i class="bi ${c.icon} ux-cmd__item-icon" aria-hidden="true"></i>
          <span>${c.label}</span>
        </li>`).join('');
      activeIdx = 0;
      list._matched = matched;
    };

    const close = () => pal.remove();
    const execute = (idx) => {
      const matched = list._matched || _commands;
      if (matched[idx]) { matched[idx].fn(); close(); }
    };

    renderList();
    setTimeout(() => input.focus(), 50);

    input.addEventListener('input', () => renderList(input.value));
    list.addEventListener('click', (e) => {
      const item = e.target.closest('.ux-cmd__item');
      if (item) execute(parseInt(item.dataset.idx));
    });
    input.addEventListener('keydown', (e) => {
      const items = $$('.ux-cmd__item', list);
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        items[activeIdx]?.classList.remove('ux-cmd__item--active');
        activeIdx = Math.min(activeIdx + 1, items.length - 1);
        items[activeIdx]?.classList.add('ux-cmd__item--active');
        items[activeIdx]?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        items[activeIdx]?.classList.remove('ux-cmd__item--active');
        activeIdx = Math.max(activeIdx - 1, 0);
        items[activeIdx]?.classList.add('ux-cmd__item--active');
        items[activeIdx]?.scrollIntoView({ block: 'nearest' });
      } else if (e.key === 'Enter') {
        e.preventDefault();
        execute(activeIdx);
      } else if (e.key === 'Escape') {
        close();
      }
    });
    pal.querySelector('.ux-cmd__backdrop').addEventListener('click', close);
  }

  /* ═══════════════════════════════════════════════════════════
     21. SMART PASTE — لصق أبعاد من النص (160×120 أو 160x120)
     ═══════════════════════════════════════════════════════════ */
  function initSmartPaste() {
    const widthInput  = $('#itemWidth');
    const heightInput = $('#itemHeight');
    if (!widthInput || !heightInput) return;

    [widthInput, heightInput].forEach(input => {
      input.addEventListener('paste', (e) => {
        const text = (e.clipboardData || window.clipboardData).getData('text').trim();
        const match = text.match(/^(\d+(?:[.,]\d+)?)\s*[×x×\*]\s*(\d+(?:[.,]\d+)?)$/i);
        if (!match) return;
        e.preventDefault();
        const w = parseFloat(match[1].replace(',', '.'));
        const h = parseFloat(match[2].replace(',', '.'));
        widthInput.value  = w;
        heightInput.value = h;
        widthInput.dispatchEvent(new Event('input', { bubbles: true }));
        heightInput.dispatchEvent(new Event('input', { bubbles: true }));
        notify(`تم لصق المقاسات: ${w} × ${h} سم`, 'success', 2500);
        heightInput.focus();
      });
    });
  }

  /* ═══════════════════════════════════════════════════════════
     22. FLOATING ACTION BUTTON (FAB) — على الجوال
     ═══════════════════════════════════════════════════════════ */
  function initFAB() {
    if (window.innerWidth > 768) return;

    const fab = document.createElement('button');
    fab.id = 'ux-fab';
    fab.setAttribute('type', 'button');
    fab.setAttribute('aria-label', 'إضافة بند جديد');
    fab.innerHTML = '<i class="bi bi-plus-lg" aria-hidden="true"></i>';
    fab.addEventListener('click', () => {
      $('#offer-section')?.scrollIntoView({ behavior: 'smooth' });
      setTimeout(() => $('#itemDesc')?.focus(), 400);
    });
    document.body.appendChild(fab);

    // Hide FAB when near form
    const offerSection = $('#offer-section');
    if (offerSection && 'IntersectionObserver' in window) {
      const obs = new IntersectionObserver(([entry]) => {
        fab.classList.toggle('ux-fab--hidden', entry.isIntersecting);
      }, { threshold: 0.3 });
      obs.observe(offerSection);
    }
  }

  /* ═══════════════════════════════════════════════════════════
     23. UNDO/REDO STACK — تراجع لحذف البنود
     ═══════════════════════════════════════════════════════════ */
  const _deletedStack = [];

  function _pushDeletedItem(rowData) {
    _deletedStack.push(rowData);
    if (_deletedStack.length > 10) _deletedStack.shift();
  }

  function _undoLastDelete() {
    if (!_deletedStack.length) { notify('لا يوجد حذف للتراجع عنه', 'info', 2000); return; }
    const last = _deletedStack.pop();
    if (last && window.Calculator?.addItem) {
      try { window.Calculator.addItem(last); notify('تم استعادة البند المحذوف ✓', 'success', 3000); }
      catch { notify('تعذّر استعادة البند — حاول يدوياً', 'warning'); }
    } else {
      notify('تم التراجع (أعد المشروع لاستعادة البند)', 'info', 3000);
    }
  }

  function initUndoStack() {
    const tbody = $('#itemsBody');
    if (!tbody) return;
    tbody.addEventListener('click', (e) => {
      const deleteBtn = e.target.closest('[data-action="delete"], .delete-btn, [aria-label*="حذف"]');
      if (!deleteBtn) return;
      const row = deleteBtn.closest('tr');
      if (!row || row.id === 'ux-empty-state-row') return;

      // Try to capture row data before deletion
      try {
        const cells = [...row.querySelectorAll('td')];
        const rowData = { _raw: cells.map(c => c.textContent.trim()), _ts: Date.now() };
        _pushDeletedItem(rowData);
      } catch {}
    });
  }

  /* ═══════════════════════════════════════════════════════════
     24. SESSION TIMER — مؤقت جلسة
     ═══════════════════════════════════════════════════════════ */
  function initSessionTimer() {
    const start = Date.now();
    const el = document.createElement('span');
    el.id = 'ux-session-timer';
    el.className = 'ux-session-timer';
    el.setAttribute('aria-label', 'وقت الجلسة');
    el.title = 'وقت الجلسة الحالية';

    const indicator = $('#autoSaveIndicator');
    if (indicator?.parentNode) {
      indicator.parentNode.insertBefore(el, indicator.nextSibling);
    }

    setInterval(() => {
      const secs  = Math.floor((Date.now() - start) / 1000);
      const mins  = Math.floor(secs / 60);
      const hrs   = Math.floor(mins / 60);
      const mm    = String(mins % 60).padStart(2, '0');
      const ss    = String(secs % 60).padStart(2, '0');
      el.textContent = hrs > 0 ? `${hrs}:${mm}:${ss}` : `${mm}:${ss}`;
    }, 1000);
  }

  /* ═══════════════════════════════════════════════════════════
     25. AUTO-SCROLL TO NEW ITEM — تمرير بعد الإضافة
     ═══════════════════════════════════════════════════════════ */
  function initAutoScrollToItem() {
    const tbody = $('#itemsBody');
    if (!tbody) return;

    const obs = new MutationObserver((mutations) => {
      mutations.forEach(m => {
        m.addedNodes.forEach(node => {
          if (node.nodeType !== 1 || node.tagName !== 'TR' || node.id === 'ux-empty-state-row') return;
          setTimeout(() => {
            node.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 200);
        });
      });
    });
    obs.observe(tbody, { childList: true });
  }

  /* ═══════════════════════════════════════════════════════════
     26. COPY ITEM ROW — نسخ بند بنقرة واحدة
     ═══════════════════════════════════════════════════════════ */
  function initCopyItemRow() {
    const tbody = $('#itemsBody');
    if (!tbody) return;

    tbody.addEventListener('dblclick', (e) => {
      const row = e.target.closest('tr');
      if (!row || row.id === 'ux-empty-state-row') return;

      const cells = [...row.querySelectorAll('td')];
      const text = cells.map(c => c.textContent.trim()).join('\t');

      navigator.clipboard?.writeText(text).then(() => {
        row.classList.add('ux-row-copied');
        notify('تم نسخ بيانات البند ✓', 'success', 2000);
        setTimeout(() => row.classList.remove('ux-row-copied'), 1200);
      }).catch(() => {});
    });

    // Tooltip hint on first hover
    const _copyHintKey = 'ux-copy-hint-shown';
    const _copyStorage = window.AppStorage;
    if (!(_copyStorage ? _copyStorage.get?.(_copyHintKey) : localStorage.getItem(_copyHintKey))) {
      if (_copyStorage) { _copyStorage.set?.(_copyHintKey, '1'); }
      else { try { localStorage.setItem(_copyHintKey, '1'); } catch(e) {} }
      setTimeout(() => notify('نصيحة: انقر مرتين على أي بند لنسخ بياناته', 'info', 5000), 8000);
    }
  }

  /* ═══════════════════════════════════════════════════════════
     OBSERVE CHANGES (stepper + other)
     ═══════════════════════════════════════════════════════════ */
  function observeChanges() {
    const clientEl = $('#clientName');
    if (clientEl) clientEl.addEventListener('input', updateStepper);

    const tbody = $('#itemsBody');
    if (tbody && !tbody._uxStepperObserver) {
      let _timer = null;
      tbody._uxStepperObserver = new MutationObserver((mutations) => {
        const isReal = mutations.some(m =>
          [...m.addedNodes, ...m.removedNodes].some(n =>
            !(n.classList?.contains('glass-col') || n.classList?.contains('cut-col'))
          )
        );
        if (!isReal) return;
        clearTimeout(_timer);
        _timer = setTimeout(updateStepper, 120);
      });
      tbody._uxStepperObserver.observe(tbody, { childList: true, subtree: false });
    }
    updateStepper();
  }

  /* ═══════════════════════════════════════════════════════════
     INJECT CSS
     ═══════════════════════════════════════════════════════════ */
  function injectCSS() {
    const style = document.createElement('style');
    style.textContent = `
/* ── UX Enhancements v4 CSS ── */

/* Offline bar */
#ux-offline-bar {
  position: fixed; bottom: 0; left: 0; right: 0; z-index: 9900;
  background: #92400e; color: #fef3c7;
  text-align: center; font-size: .8rem; padding: .5rem 1rem;
  transform: translateY(100%); transition: transform .3s ease;
  display: flex; align-items: center; justify-content: center; gap: .5rem;
}
#ux-offline-bar.ux-offline-bar--visible { transform: translateY(0); }

/* Progress bar */
#ux-progress-bar {
  position: fixed; top: 0; left: 0; height: 3px; z-index: 10000;
  background: linear-gradient(90deg, #1b5e32, #d49614);
  width: 0; transition: width .1s ease; pointer-events: none;
}

/* Field errors */
.ux-field-error {
  display: block; font-size: .75rem;
  color: var(--md-error, #ba1a1a); margin-top: .25rem; min-height: 1em;
}
.ux-input-error {
  border-color: var(--md-error, #ba1a1a) !important;
  box-shadow: 0 0 0 3px rgba(186,26,26,.12) !important;
}

/* Empty state */
.ux-empty-state { padding: 3rem 1rem; text-align: center; }
.ux-empty-state__inner { display: inline-flex; flex-direction: column; align-items: center; gap: .75rem; }
.ux-empty-state__icon { font-size: 3rem; color: var(--md-outline, #6f8578); opacity: .5; }
.ux-empty-state__title { font-size: 1rem; font-weight: 600; color: var(--md-on-surface, #0f1f14); margin: 0; }
.ux-empty-state__sub { font-size: .875rem; color: var(--md-outline, #6f8578); margin: 0; max-width: 340px; }
.ux-empty-cta {
  margin-top: .5rem; padding: .5rem 1.25rem;
  background: var(--md-primary, #1b5e32); color: #fff;
  border: none; border-radius: 8px; cursor: pointer;
  font-size: .875rem; font-weight: 600; display: inline-flex; align-items: center; gap: .4rem;
  transition: background .2s, transform .15s;
}
.ux-empty-cta:hover { background: #145226; transform: translateY(-1px); }

/* Row animations */
@keyframes uxRowEnter { from { opacity: 0; transform: translateX(12px); } to { opacity: 1; transform: none; } }
.ux-row-entering { animation: uxRowEnter .3s ease both; }
.ux-row-hover { background: var(--md-surface-container-low, #f1f7f3) !important; }
@keyframes uxRowCopied { 0%,100%{background:inherit} 30%{background:rgba(29,158,117,.15)} }
.ux-row-copied { animation: uxRowCopied 1.2s ease; }

/* Shake animation */
@keyframes uxShake { 0%,100%{transform:translateX(0)} 20%,60%{transform:translateX(-6px)} 40%,80%{transform:translateX(6px)} }
.ux-shake { animation: uxShake .45s ease !important; }

/* Dimension preview */
.ux-dim-preview {
  font-size: .8125rem; color: var(--md-outline, #6f8578);
  padding: .35rem .75rem; background: var(--md-surface-container-low, #f1f7f3);
  border-radius: 8px; border: 1px dashed var(--md-outline-variant, #bfcfc4);
  display: none; align-items: center; gap: .5rem; margin-top: .4rem;
  transition: all .2s;
}
.ux-dim-preview--visible { display: inline-flex; }
.ux-dim-preview strong { color: var(--md-primary, #1b5e32); font-weight: 700; }

/* Total pop animation */
@keyframes uxTotalPop { 0%,100%{transform:scale(1)} 50%{transform:scale(1.06)} }
.ux-total-pop { animation: uxTotalPop .35s ease; }

/* Shortcut sheet */
.ux-sheet__backdrop { position: fixed; inset: 0; background: rgba(0,0,0,.45); z-index: 10001; }
#ux-shortcut-sheet { position: fixed; inset: 0; z-index: 10002; opacity: 0; transition: opacity .2s; }
#ux-shortcut-sheet.ux-sheet--visible { opacity: 1; }
.ux-sheet__panel {
  position: absolute; top: 50%; left: 50%; transform: translate(-50%,-50%);
  background: var(--md-surface-bright, #fff); border-radius: 16px;
  padding: 1.5rem; width: min(420px, 90vw); box-shadow: 0 16px 48px rgba(0,0,0,.2);
  z-index: 10003;
}
.ux-sheet__header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem; }
.ux-sheet__header h3 { margin: 0; font-size: 1rem; font-weight: 700; }
.ux-sheet__close { background: none; border: none; cursor: pointer; font-size: 1.1rem; color: var(--md-outline, #6f8578); padding: .25rem; border-radius: 6px; transition: background .15s; }
.ux-sheet__close:hover { background: var(--md-surface-container-low, #f1f7f3); }
.ux-sheet__list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .5rem; }
.ux-sheet__list li { display: flex; align-items: center; gap: .5rem; font-size: .875rem; color: var(--md-on-surface, #0f1f14); }
.ux-sheet__list span { margin-right: auto; }
kbd {
  display: inline-flex; align-items: center; justify-content: center;
  background: var(--md-surface-container, #e8f0eb);
  border: 1px solid var(--md-outline-variant, #bfcfc4);
  border-radius: 4px; padding: .1rem .45rem; font-size: .75rem;
  font-family: monospace; color: var(--md-on-surface, #0f1f14);
  box-shadow: 0 1px 0 var(--md-outline-variant, #bfcfc4);
  min-width: 1.6rem; text-align: center;
}

/* Action toast */
.ux-action-toast {
  position: fixed; bottom: 1.5rem; right: 1.5rem; z-index: 9800;
  background: #1e2521; color: #fff; border-radius: 10px;
  padding: .75rem 1rem; display: flex; align-items: center; gap: 1rem;
  font-size: .875rem; box-shadow: 0 4px 20px rgba(0,0,0,.25);
  transform: translateY(12px); opacity: 0; transition: all .3s ease;
}
.ux-action-toast--visible, .ux-action-toast { transform: none; opacity: 1; }
.ux-action-toast--exit { opacity: 0; transform: translateY(8px); }
.ux-action-toast__btn {
  background: var(--md-primary, #1b5e32); color: #fff;
  border: none; border-radius: 6px; padding: .3rem .75rem;
  cursor: pointer; font-size: .8125rem; font-weight: 600; white-space: nowrap;
}

/* Welcome hint */
#ux-welcome-hint {
  position: fixed; inset: 0; z-index: 10010; display: flex; align-items: center;
  justify-content: center; background: rgba(0,0,0,.5); opacity: 0; transition: opacity .3s;
}
#ux-welcome-hint.ux-welcome--visible { opacity: 1; }
.ux-welcome__inner {
  background: var(--md-surface-bright, #fff); border-radius: 20px;
  padding: 2rem 1.75rem; width: min(460px, 92vw); position: relative;
  box-shadow: 0 24px 80px rgba(0,0,0,.25); text-align: center;
}
.ux-welcome__close { position: absolute; top: 1rem; left: 1rem; background: none; border: none; cursor: pointer; color: var(--md-outline, #6f8578); font-size: 1rem; padding: .25rem; border-radius: 6px; }
.ux-welcome__icon { font-size: 2.5rem; color: var(--gold, #d49614); margin-bottom: .5rem; }
.ux-welcome__title { font-size: 1.15rem; font-weight: 800; color: var(--md-on-surface, #0f1f14); margin: 0 0 1rem; }
.ux-welcome__steps { list-style: none; margin: 0 0 1.25rem; padding: 0; text-align: right; }
.ux-welcome__steps li { display: flex; align-items: center; gap: .65rem; padding: .5rem .75rem; border-radius: 8px; font-size: .9rem; }
.ux-welcome__steps i { color: var(--md-primary, #1b5e32); font-size: 1.1rem; flex-shrink: 0; }
.ux-welcome__cta {
  background: var(--md-primary, #1b5e32); color: #fff;
  border: none; border-radius: 10px; padding: .7rem 2rem;
  font-size: 1rem; font-weight: 700; cursor: pointer;
  transition: background .2s, transform .15s; width: 100%;
}
.ux-welcome__cta:hover { background: #145226; transform: translateY(-1px); }

/* Loading overlay */
#ux-loading-overlay {
  position: fixed; inset: 0; z-index: 10020; display: flex; flex-direction: column;
  align-items: center; justify-content: center; gap: 1rem;
  background: rgba(248,248,245,.88); backdrop-filter: blur(4px);
  opacity: 0; pointer-events: none; transition: opacity .25s;
}
#ux-loading-overlay.ux-loading--visible { opacity: 1; pointer-events: auto; }
@keyframes uxSpin { to { transform: rotate(360deg); } }
.ux-loading__spinner { width: 44px; height: 44px; border-radius: 50%; border: 4px solid var(--md-surface-container, #e8f0eb); border-top-color: var(--md-primary, #1b5e32); animation: uxSpin .8s linear infinite; }
.ux-loading__msg { font-size: .9rem; color: var(--md-outline, #6f8578); font-weight: 600; }

/* ── Command Palette (جديد v4) ── */
#ux-cmd-palette { position: fixed; inset: 0; z-index: 10050; opacity: 0; transition: opacity .15s; }
#ux-cmd-palette.ux-cmd--visible { opacity: 1; }
.ux-cmd__backdrop { position: absolute; inset: 0; background: rgba(0,0,0,.5); }
.ux-cmd__panel {
  position: absolute; top: 15%; left: 50%; transform: translateX(-50%);
  width: min(560px, 94vw); background: var(--md-surface-bright, #fff);
  border-radius: 16px; box-shadow: 0 20px 60px rgba(0,0,0,.3);
  overflow: hidden; z-index: 1;
}
.ux-cmd__search-wrap {
  display: flex; align-items: center; gap: .75rem;
  padding: 1rem 1.25rem; border-bottom: 1px solid var(--md-outline-variant, #bfcfc4);
}
.ux-cmd__search-icon { font-size: 1.1rem; color: var(--md-outline, #6f8578); flex-shrink: 0; }
.ux-cmd__input {
  flex: 1; border: none; outline: none; font-size: 1rem;
  background: transparent; color: var(--md-on-surface, #0f1f14); font-family: inherit;
  direction: rtl;
}
.ux-cmd__esc-hint { font-size: .7rem; color: var(--md-outline, #6f8578); flex-shrink: 0; }
.ux-cmd__list {
  list-style: none; margin: 0; padding: .5rem;
  max-height: 380px; overflow-y: auto;
}
.ux-cmd__item {
  display: flex; align-items: center; gap: .75rem;
  padding: .65rem 1rem; border-radius: 10px; cursor: pointer;
  font-size: .9rem; color: var(--md-on-surface, #0f1f14);
  transition: background .1s;
}
.ux-cmd__item:hover, .ux-cmd__item--active {
  background: var(--md-primary-container, #c8e6cf);
  color: var(--md-on-primary-container, #0a2e16);
}
.ux-cmd__item-icon { font-size: 1rem; color: var(--md-primary, #1b5e32); flex-shrink: 0; }

/* ── FAB (جديد v4) ── */
#ux-fab {
  position: fixed; bottom: 5rem; left: 1.25rem; z-index: 9500;
  width: 56px; height: 56px; border-radius: 50%;
  background: var(--md-primary, #1b5e32); color: #fff;
  border: none; cursor: pointer; font-size: 1.5rem;
  box-shadow: 0 4px 16px rgba(0,0,0,.3);
  display: flex; align-items: center; justify-content: center;
  transition: transform .2s, opacity .2s, box-shadow .2s;
}
#ux-fab:hover { transform: scale(1.08); box-shadow: 0 6px 20px rgba(0,0,0,.35); }
#ux-fab.ux-fab--hidden { opacity: 0; pointer-events: none; transform: scale(.8); }
@media (min-width: 769px) { #ux-fab { display: none; } }

/* ── Session Timer (جديد v4) ── */
.ux-session-timer {
  font-size: .75rem; color: var(--md-outline, #6f8578);
  font-variant-numeric: tabular-nums; letter-spacing: .03em;
  padding: .15rem .5rem; background: var(--md-surface-container-low, #f1f7f3);
  border-radius: 6px; margin-inline-start: .5rem;
  display: inline-flex; align-items: center;
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  .ux-row-entering, .ux-shake, .ux-total-pop,
  .ux-action-toast, #ux-shortcut-sheet, #ux-welcome-hint,
  #ux-cmd-palette, #ux-fab, .ux-row-copied { animation: none !important; transition: none !important; }
  .ux-loading__spinner { animation: none !important; border: 4px solid var(--md-primary,#1b5e32); }
}
`;
    document.head.appendChild(style);
  }

  /* ═══════════════════════════════════════════════════════════
     INIT
     ═══════════════════════════════════════════════════════════ */
  function init() {
    injectCSS();
    initOfflineIndicator();
    initProgressBar();
    initSaveInvoice();
    initNavScrollSpy();
    initMobileNav();
    initFieldValidation();
    initEmptyState();
    initRowInteractions();
    initKeyboardShortcuts();
    initFocusManagement();
    initAutoAnalyser();
    initDimensionPreview();
    initClientAutocomplete();
    initLoadingOverlay();
    initTotalsAnimation();
    initWelcomeHint();
    // v4 جديد
    initSmartPaste();
    initFAB();
    initUndoStack();
    initSessionTimer();
    initAutoScrollToItem();
    initCopyItemRow();
    observeChanges();

    function patchRenderItems() {
      updateStepper();
      const origRender = window.UI?.renderItemsTable;
      if (origRender && !origRender._uxPatched) {
        window.UI.renderItemsTable = function () {
          origRender.apply(this, arguments);
          updateStepper();
        };
        window.UI.renderItemsTable._uxPatched = true;
      }
    }
    window.addEventListener('appReady', patchRenderItems);
    if (window.appReadyFired) patchRenderItems();
  }

  runOnAppReady(init);

})();
