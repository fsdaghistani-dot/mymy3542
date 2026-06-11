/* ============================================================================
   app.js — واجهة التطبيق: التنقل، الحاسبة، القص، الفاتورة، المشاريع،
   الزجاج، الإدارة، لوحة المعلومات
   ============================================================================ */
(function () {
  'use strict';

  const U = window.Utils, M = window.Manufacturing, C = window.Calculator, S = window.AppStore, H = window.AppHelpers;
  const $ = (id) => document.getElementById(id);
  const SYS_DESC = H.SYS_DESC;
  const PRICE_SUGGEST = H.PRICE_SUGGEST;
  const DELETE_PASSWORD = 'hhhh1'; // الرقم السري لحذف المشاريع المحفوظة

  /* ── القطاعات (البروفايلات) لكل نظام ────────────────────────────────────
     عود الضلفة لا يُقص منه حلق — كل قطاع يُحسب ويُسعَّر على حدة */
  const _sysGroupsCache = {};
  function systemGroups(sysId) {
    if (_sysGroupsCache[sysId]) return _sysGroupsCache[sysId];
    const unit = M.findUnit(sysId);
    /* أبعاد افتراضية فقط لاستخراج أكواد القطاعات التي يستخدمها النظام */
    const lines = M.buildLines({ unit, width: 200, height: 150, qty: 1, leaves: unit.leaves || 2, divs: 1, divDir: 'V' });
    const seen = new Set();
    const groups = [];
    M.calcBarsByGroup(lines).forEach((g) => {
      if (!seen.has(g.key)) { seen.add(g.key); groups.push({ key: g.key, name: g.name }); }
    });
    _sysGroupsCache[sysId] = groups;
    return groups;
  }

  /* أسعار القطاعات المدخلة في النموذج */
  function collectProfilePrices() {
    const out = {};
    document.querySelectorAll('#profilePricesGrid [data-profile-key]').forEach((inp) => {
      const v = U.parseNumber(inp.value);
      if (v > 0) out[inp.dataset.profileKey] = v;
    });
    return out;
  }

  /* بناء حقول أسعار القطاعات للنظام النشط (مع قيم البند عند التعديل أو إعدادات النظام) */
  function renderProfilePriceInputs(itemPrices) {
    const grid = $('profilePricesGrid');
    if (!grid) return;
    const groups = systemGroups(activeSystem);
    const saved = ((S.getSettings().profilePrices || {})[activeSystem]) || {};
    grid.innerHTML = groups.map((g) => {
      const v = itemPrices && itemPrices[g.key] != null ? itemPrices[g.key]
        : (saved[g.key] != null && saved[g.key] !== '' ? saved[g.key] : '');
      return '<div class="cost-price-field">' +
        '<label><span>' + U.esc(g.name) + '</span></label>' +
        '<input class="form-control" type="number" inputmode="decimal" min="0" step="1" placeholder="ر.س/عود" value="' + v + '" data-profile-key="' + g.key + '">' +
        '</div>';
    }).join('');
  }

  /* سعر العود الفعّال لقطاع داخل بند —
     الأولوية: سعر قطاع البند ← سعر قطاع النظام ← سعر البند الموحّد ← سعر النظام ← السعر العام */
  function groupPriceFor(it, key) {
    const own = (it.barPrices || {})[key];
    if (Number(own) > 0) return Number(own);
    const st = S.getSettings();
    const sysId = (it.unit && it.unit.id) || it.sys || '';
    const pp = ((st.profilePrices || {})[sysId] || {})[key];
    if (U.parseNumber(pp) > 0) return U.parseNumber(pp);
    if (Number(it.barPrice) > 0) return Number(it.barPrice);
    const sysPrice = U.parseNumber((st.barPrices || {})[sysId]);
    if (sysPrice > 0) return sysPrice;
    return U.parseNumber(st.cutBarPrice) || 0;
  }

  /* تفصيل أعواد وتكلفة بند حسب القطاع */
  function itemGroupCost(it) {
    let lines = [];
    try { lines = M.buildLines(it); } catch (e) {}
    const groups = M.calcBarsByGroup(lines).map((g) => {
      const price = groupPriceFor(it, g.key);
      return { key: g.key, name: g.name, bars: g.bars, pieces: g.pieces, price, cost: g.bars * price, lines: g.lines };
    });
    return {
      groups,
      bars: groups.reduce((s, g) => s + g.bars, 0),
      pieces: groups.reduce((s, g) => s + g.pieces, 0),
      cost: groups.reduce((s, g) => s + g.cost, 0),
      pricedBars: groups.reduce((s, g) => s + (g.price > 0 ? g.bars : 0), 0),
    };
  }

  /* حالة الواجهة */
  let mode = 'workshop';          // الوضع الوحيد — أُزيل «التسعير المباشر»
  let activeSystem = 'sliding';
  let editingId = null;
  let invoiceMerged = false;
  let returnView = 'calculator';

  /* ── سجل النشاط (منذ فتح التطبيق) ──────────────────────────────────────── */
  const _activityLog = [];
  function logActivity(msg) {
    _activityLog.push({ t: new Date(), msg: String(msg) });
    if (_activityLog.length > 400) _activityLog.shift();
  }
  logActivity('فتح التطبيق');

  /* كل تنبيه (Toast) يُسجَّل تلقائياً كنشاط */
  const _origNotify = U.notify.bind(U);
  U.notify = function (msg, type, dur) { logActivity(msg); return _origNotify(msg, type, dur); };

  function showActivityLog() {
    const fmtD = (d) => d.toLocaleDateString('ar-SA', { year: 'numeric', month: '2-digit', day: '2-digit' });
    const fmtT = (d) => d.toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const rows = _activityLog.slice().reverse().map((r) =>
      '<div class="list-row"><div class="grow"><div class="t1">' + U.esc(r.msg) + '</div>' +
      '<div class="t2">' + fmtD(r.t) + ' — ' + fmtT(r.t) + '</div></div></div>'
    ).join('');
    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.innerHTML =
      '<div class="modal-dialog modal-dialog--lg">' +
      '<h3><i class="bi bi-clock-history" style="color:var(--gold-600)"></i> سجل النشاط — منذ فتح التطبيق</h3>' +
      '<p>' + _activityLog.length + ' حدث مسجّل في هذه الجلسة</p>' +
      '<div style="max-height:55vh;overflow-y:auto">' + (rows || '<p class="card__sub">لا يوجد نشاط بعد.</p>') + '</div>' +
      '<div class="modal-actions"><button class="btn btn--primary" data-x="1">إغلاق</button></div>' +
      '</div>';
    ov.addEventListener('click', (e) => { if (e.target === ov || e.target.closest('[data-x]')) ov.remove(); });
    document.body.appendChild(ov);
  }

  /* ── قائمة أوصاف البنود المصنّفة (تُبنى من datalist بما فيها التصنيفات) ── */
  function buildDescMenu() {
    const dl = $('descList'), menu = $('descMenu');
    if (!dl || !menu) return;
    let html = '';
    dl.childNodes.forEach((n) => {
      if (n.nodeType === 8) { /* تعليق = اسم التصنيف */
        const t = n.textContent.trim();
        if (t) html += '<div class="desc-combo__group">' + U.esc(t) + '</div>';
      } else if (n.nodeName === 'OPTION') {
        html += '<button type="button" class="desc-combo__item" data-desc="' + U.esc(n.value) + '">' + U.esc(n.value) + '</button>';
      }
    });
    menu.innerHTML = html;
  }
  function initDescMenu() {
    const menu = $('descMenu'), btn = $('descMenuBtn');
    if (!menu || !btn) return;
    buildDescMenu();
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      menu.classList.toggle('hidden');
    });
    menu.addEventListener('click', (e) => {
      const it = e.target.closest('[data-desc]');
      if (!it) return;
      const inp = $('itemDesc');
      inp.value = it.dataset.desc;
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      menu.classList.add('hidden');
      inp.focus();
    });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.desc-combo')) menu.classList.add('hidden');
    });
  }
  initDescMenu();

  const VIEW_TITLES = {
    dashboard:  ['لوحة المعلومات', 'نظرة عامة على نشاطك'],
    calculator: ['الحاسبة وعرض السعر', 'أضف البنود واحصل على التسعير وكشوف القص'],
    cuts:       ['كشوف القص', 'تفاصيل القطع والتعشيق والهالك'],
    projects:   ['المشاريع', 'إدارة المشاريع المحفوظة والدفعات'],
    glass:      ['مخزون الزجاج', 'متابعة الكميات وحدود التنبيه'],
    admin:      ['الإدارة والنسخ الاحتياطي', 'تصدير واستيراد وإعدادات'],
    invoice:    ['فاتورة', 'معاينة قابلة للتعديل والطباعة'],
  };

  /* ── التنقل ─────────────────────────────────────────────────────────────── */
  function showView(name) {
    document.querySelectorAll('.view').forEach((v) => v.classList.remove('active'));
    const target = $('view-' + name);
    if (target) target.classList.add('active');
    document.querySelectorAll('[data-view]').forEach((b) => b.classList.toggle('active', b.dataset.view === name));
    const t = VIEW_TITLES[name] || ['', ''];
    $('topTitle').textContent = t[0];
    $('topSubtitle').textContent = t[1];
    logActivity('انتقل إلى: ' + (t[0] || name));
    window.scrollTo({ top: 0 });
    if (name === 'dashboard') renderDashboard();
    if (name === 'cuts') renderCuts();
    if (name === 'projects') renderProjects();
    if (name === 'glass') renderGlass();
    if (name === 'admin') renderAdmin();
  }

  document.addEventListener('click', (e) => {
    const ext = e.target.closest('[data-nav-external]');
    if (ext) { location.href = ext.dataset.navExternal; return; }
    const b = e.target.closest('[data-view]');
    if (b) {
      closeMobileMore();
      showView(b.dataset.view);
    }
  });

  /* ── قائمة «المزيد» للجوال ─────────────────────────────────────────────── */
  function openMobileMore() {
    const sheet = $('mobileMoreSheet');
    const btn = $('mobileMoreBtn');
    if (!sheet) return;
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('is-open'));
    if (btn) btn.setAttribute('aria-expanded', 'true');
  }
  function closeMobileMore() {
    const sheet = $('mobileMoreSheet');
    const btn = $('mobileMoreBtn');
    if (!sheet) return;
    sheet.classList.remove('is-open');
    if (btn) btn.setAttribute('aria-expanded', 'false');
    setTimeout(() => { if (!sheet.classList.contains('is-open')) sheet.hidden = true; }, 220);
  }
  $('mobileMoreBtn')?.addEventListener('click', () => {
    const sheet = $('mobileMoreSheet');
    if (sheet?.classList.contains('is-open')) closeMobileMore();
    else openMobileMore();
  });
  $('mobileMoreClose')?.addEventListener('click', closeMobileMore);
  $('mobileMoreSheet')?.addEventListener('click', (e) => { if (e.target === $('mobileMoreSheet')) closeMobileMore(); });
  $('mobileBackupBtn')?.addEventListener('click', () => { closeMobileMore(); S.exportAll(); });

  /* ── تنبيه تحديث Service Worker ───────────────────────────────────────── */
  function showSwUpdateBanner() {
    if (document.getElementById('swUpdateBanner')) return;
    const bar = document.createElement('div');
    bar.id = 'swUpdateBanner';
    bar.className = 'sw-update-banner';
    bar.innerHTML =
      '<span><i class="bi bi-arrow-clockwise"></i> يتوفر إصدار أحدث من التطبيق</span>' +
      '<button type="button" class="btn btn--gold btn--sm" id="swReloadBtn">تحديث الآن</button>' +
      '<button type="button" class="btn btn--ghost btn--sm" id="swDismissBtn" aria-label="تجاهل"><i class="bi bi-x-lg"></i></button>';
    document.body.appendChild(bar);
    bar.querySelector('#swReloadBtn').onclick = () => {
      navigator.serviceWorker.getRegistration().then((reg) => {
        if (reg?.waiting) { reg.waiting.postMessage({ type: 'SKIP_WAITING' }); }
        location.reload();
      });
    };
    bar.querySelector('#swDismissBtn').onclick = () => bar.remove();
  }
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('message', (e) => {
      if (e.data?.type === 'SW_UPDATED') showSwUpdateBanner();
    });
    navigator.serviceWorker.getRegistration().then((reg) => {
      if (reg?.waiting) showSwUpdateBanner();
      reg?.addEventListener('updatefound', () => {
        const worker = reg.installing;
        worker?.addEventListener('statechange', () => {
          if (worker.state === 'installed' && navigator.serviceWorker.controller) showSwUpdateBanner();
        });
      });
    });
  }

  /* ── الحفظ التلقائي ─────────────────────────────────────────────────────── */
  const autoSave = U.debounce(() => {
    const chip = $('autoSaveChip');
    const summary = C.getQuoteSummary();
    if (!summary.items.length) { S.remove(S.KEYS.AUTO_SAVE); if (chip) chip.hidden = true; return; }
    if (chip) { chip.hidden = false; chip.className = 'auto-save-chip is-saving'; chip.innerHTML = '<i class="bi bi-arrow-repeat"></i> جاري الحفظ...'; }
    const ok = S.set(S.KEYS.AUTO_SAVE, summary);
    if (chip) {
      chip.className = 'auto-save-chip' + (ok ? '' : ' is-error');
      chip.innerHTML = ok ? '<i class="bi bi-check-circle-fill"></i> تم الحفظ' : '<i class="bi bi-exclamation-triangle-fill"></i> فشل الحفظ';
    }
  }, 700);

  function restoreAutoSave() {
    const saved = S.get(S.KEYS.AUTO_SAVE);
    if (!saved || !Array.isArray(saved.items) || !saved.items.length) return;
    C.importFromJSON(saved);
    const qd = C.getQuoteData();
    $('clientName').value = qd.clientName || '';
    $('offerNum').value = qd.offerNum || '';
    $('repPhone').value = qd.repPhone || '';
    if (qd.offerDate) $('offerDate').value = qd.offerDate; /* لا تمسح تاريخ اليوم الافتراضي */
    $('ibanInput').value = qd.iban || '';
    renderItems();
    U.notify('تم استرجاع آخر عرض محفوظ (' + saved.items.length + ' بند)', 'info');
  }

  /* ── الحاسبة: النظام (وضع المصنع هو الوحيد) ─────────────────────────────── */
  function setMode() {
    mode = 'workshop';
    $('sysSelector').classList.remove('hidden');
    document.querySelectorAll('.dim-field, .ws-field').forEach((el) => el.classList.remove('hidden'));
    updateLeavesVisibility(); genDescription(); suggestPrice(); renderProfilePriceInputs();
    renderLivePanel();
  }

  function buildSysGrid() {
    const grid = $('sysGrid');
    grid.innerHTML = '';
    M.UNITS.forEach((u) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sys-chip' + (u.id === activeSystem ? ' active' : '');
      b.dataset.sys = u.id;
      b.innerHTML = '<i class="bi ' + u.icon + '"></i><span>' + u.name + '</span>';
      b.onclick = () => {
        activeSystem = u.id;
        grid.querySelectorAll('.sys-chip').forEach((x) => x.classList.toggle('active', x.dataset.sys === u.id));
        updateLeavesVisibility();
        genDescription();
        suggestPrice();
        renderProfilePriceInputs();
        renderLivePanel();
      };
      grid.appendChild(b);
    });
  }

  function updateLeavesVisibility() {
    const u = M.findUnit(activeSystem);
    $('itemLeaves').closest('.form-field').classList.toggle('hidden', mode !== 'workshop' || !u.needLeaves && u.id !== 'sliding');
    const showDivs = mode === 'workshop' && u.needDivs;
    $('itemDivs').closest('.form-field').classList.toggle('hidden', !showDivs);
    $('itemDivDir').closest('.form-field').classList.toggle('hidden', !showDivs);
    if (u.leaves) $('itemLeaves').value = u.leaves;
  }

  function suggestPrice() {
    /* نفس سلوك النسخة السابقة: الاقتراح يظهر مع تفعيل الزجاج المزدوج */
    if (!$('itemGlassEnabled').checked) {
      $('priceSuggestion').textContent = 'اختر نوع النظام لتلقي اقتراح سعر الزجاج.';
      return;
    }
    const p = PRICE_SUGGEST[activeSystem] || 320;
    $('priceSuggestion').textContent = 'سعر الزجاج المقترح للنظام المحدد: ' + U.formatCurrency(p) + '.';
    if (!U.parseNumber($('itemPrice').value)) $('itemPrice').value = p;
  }

  /* قيمة قائمة منسدلة مع دعم «آخر…» للكتابة اليدوية */
  function comboVal(selId, customId) {
    const v = $(selId).value;
    return v === '__custom' ? $(customId).value.trim() : v;
  }

  /* ضبط قائمة منسدلة على قيمة محفوظة — يتحول لـ«آخر…» إن لم تطابق الخيارات */
  function setCombo(selId, customId, value) {
    const sel = $(selId), inp = $(customId);
    sel.value = value;
    if (value && sel.value !== value) { sel.value = '__custom'; inp.value = value; }
    else if (!value) { sel.value = ''; inp.value = ''; }
    inp.classList.toggle('hidden', sel.value !== '__custom');
  }

  function workshopDescFromForm(overrides = {}) {
    return H.buildWorkshopDescription({
      sysId: overrides.sysId ?? activeSystem,
      width: overrides.width ?? U.parseNumber($('itemWidth').value),
      height: overrides.height ?? U.parseNumber($('itemHeight').value),
      divs: overrides.divs ?? U.parseNumber($('itemDivs').value),
      divDir: overrides.divDir ?? $('itemDivDir').value,
      glassEnabled: overrides.glassEnabled ?? $('itemGlassEnabled').checked,
      glassType: overrides.glassType ?? comboVal('itemGlassType', 'itemGlassTypeCustom'),
      colorOut: overrides.colorOut ?? comboVal('itemColorOut', 'itemColorOutCustom'),
      colorIn: overrides.colorIn ?? comboVal('itemColorIn', 'itemColorInCustom'),
    });
  }

  function genDescription() {
    if (mode !== 'workshop') return;
    $('itemDesc').value = workshopDescFromForm();
  }

  function autoArea() {
    const w = U.parseNumber($('itemWidth').value), h = U.parseNumber($('itemHeight').value);
    const qty = Math.max(1, U.parseNumber($('itemQty').value));
    if (w > 0 && h > 0) $('itemArea').value = ((w * h) / 10000 * qty).toFixed(2);
    /* تحذيرات الأبعاد */
    const warns = [];
    if (w > 0 && (w < 30 || w > 400)) warns.push('العرض خارج نطاق التصنيع المعتاد (30–400 سم).');
    if (h > 0 && (h < 30 || h > 300)) warns.push('الارتفاع خارج نطاق التصنيع المعتاد (30–300 سم).');
    if (w > 0 && h > 0 && (h / w > 4 || w / h > 4)) warns.push('النسبة بين البعدين غير معتادة — تأكد من القياسات.');
    const wEl = $('dimWarn');
    wEl.textContent = warns.join(' ');
    wEl.classList.toggle('hidden', !warns.length);
  }

  /* ── إضافة/تعديل بند ────────────────────────────────────────────────────── */
  function collectItemData() {
    return {
      description: $('itemDesc').value.trim(),
      qty: U.parseNumber($('itemQty').value) || 1,
      area: U.parseNumber($('itemArea').value),
      totalArea: U.parseNumber($('itemArea').value),
      price: U.parseNumber($('itemPrice').value),
      mode,
      unit: mode === 'workshop' ? M.findUnit(activeSystem) : null,
      width: mode === 'workshop' ? U.parseNumber($('itemWidth').value) : 0,
      height: mode === 'workshop' ? U.parseNumber($('itemHeight').value) : 0,
      leaves: mode === 'workshop' ? Math.max(1, U.parseNumber($('itemLeaves').value)) : 1,
      divs: mode === 'workshop' ? Math.max(1, U.parseNumber($('itemDivs').value)) : 1,
      divDir: $('itemDivDir').value,
      barPrice: mode === 'workshop' ? U.parseNumber($('itemBarPrice').value) : 0,
      barPrices: mode === 'workshop' ? collectProfilePrices() : {},
      glassEnabled: mode === 'workshop' ? $('itemGlassEnabled').checked : false,
      glassType: comboVal('itemGlassType', 'itemGlassTypeCustom'),
      colorOut: comboVal('itemColorOut', 'itemColorOutCustom'),
      colorIn: comboVal('itemColorIn', 'itemColorInCustom'),
    };
  }

  function addOrUpdateItem() {
    const data = collectItemData();
    if (data.width > 0 && data.height > 0) { data.area = (data.width * data.height) / 10000; data.totalArea = data.area * data.qty; }
    const v = C.validateItemData(data);
    if (!v.isValid) { U.notify(v.errors[0], 'warning'); return; }
    if (editingId) {
      C.updateItem(editingId, data);
      U.notify('تم تحديث البند', 'success');
      cancelEdit();
    } else {
      C.addItem(data);
      U.notify('تمت إضافة البند', 'success');
    }
    renderItems();
    clearItemForm();
  }

  function clearItemForm() {
    ['itemDesc', 'itemWidth', 'itemHeight', 'itemArea', 'itemBarPrice'].forEach((id) => { $(id).value = ''; });
    $('itemQty').value = 1;
    $('dimWarn').classList.add('hidden');
    if (mode === 'workshop') { genDescription(); }
  }

  function startEdit(id) {
    const it = C.getItem(id);
    if (!it) return;
    editingId = id;
    setMode();
    if (it.mode === 'workshop') {
      activeSystem = (it.unit && it.unit.id) || 'sliding';
      buildSysGrid(); updateLeavesVisibility();
      $('itemWidth').value = it.width || '';
      $('itemHeight').value = it.height || '';
      $('itemLeaves').value = it.leaves || 2;
      $('itemDivs').value = it.divs || 1;
      $('itemDivDir').value = it.divDir || 'V';
      $('itemBarPrice').value = it.barPrice || '';
      renderProfilePriceInputs(it.barPrices || {});
      $('itemGlassEnabled').checked = !!it.glassEnabled;
    }
    setCombo('itemGlassType', 'itemGlassTypeCustom', it.glassType || '');
    setCombo('itemColorOut', 'itemColorOutCustom', it.colorOut || '');
    setCombo('itemColorIn', 'itemColorInCustom', it.colorIn || '');
    $('itemDesc').value = it.description || '';
    $('itemQty').value = it.qty || 1;
    $('itemArea').value = it.totalArea || it.area || '';
    $('itemPrice').value = it.price || '';
    $('addItemBtn').innerHTML = '<i class="bi bi-check-lg"></i> حفظ التعديل';
    $('cancelEditBtn').classList.remove('hidden');
    renderLivePanel();
    showView('calculator');
    const dt = $('itemDesc').closest('details'); if (dt) dt.open = true;
    $('itemDesc').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function cancelEdit() {
    editingId = null;
    $('addItemBtn').innerHTML = '<i class="bi bi-plus-lg"></i> إضافة البند';
    $('cancelEditBtn').classList.add('hidden');
    clearItemForm();
  }

  /* ── إدخال مقاسات سريع (دفعة واحدة) ─────────────────────────────────────── */
  /* رموز النظام لكل سطر: س/سحاب/S = سحاب، ث/ثابت/F = ثابت، م/مفصلي/C = مفصلي،
     دفع/P = دفع خارجي، باب/D = باب، مقسم/Q = مقسّم — بدون رمز = نظام النموذج الحالي */
  const QD_SYS_TOKENS = {
    'س': 'sliding', 'سحاب': 'sliding', 's': 'sliding',
    'ث': 'fixed', 'ثابت': 'fixed', 'f': 'fixed',
    'م': 'casement', 'مفصلي': 'casement', 'c': 'casement',
    'دفع': 'pushout', 'p': 'pushout',
    'ب': 'door', 'باب': 'door', 'd': 'door',
    'مق': 'divided', 'مقسم': 'divided', 'مقسّم': 'divided', 'q': 'divided',
  };

  function parseDimsText(text) {
    const rows = [];
    String(text || '').split(/\n+/).forEach((line) => {
      const norm = line
        .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        .replace(/[×*]/g, ' ')
        .replace(/(\d)\s*[xX]\s*(\d)/g, '$1 $2')
        .replace(/[,\t؛;|]/g, ' ');
      /* رمز النظام: أول كلمة حروف في السطر (بعد إزالة فواصل الأبعاد) */
      let sys = null;
      const tokens = norm.match(/[A-Za-zء-ي]+/g) || [];
      for (const t of tokens) {
        const k = QD_SYS_TOKENS[t.toLowerCase()];
        if (k) { sys = k; break; }
      }
      const nums = (norm.match(/\d+(?:\.\d+)?/g) || []).map(Number).filter((n) => n > 0);
      if (nums.length < 2) return;
      const [w, h] = nums;
      const qty = Math.max(1, Math.round(nums[2] || 1));
      if (w < 5 || h < 5 || w > 2000 || h > 2000) return;   // استبعاد قيم غير منطقية
      rows.push({ w, h, qty, sys });
    });
    return rows;
  }

  function openQuickDims() {
    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.innerHTML =
      '<div class="modal-dialog modal-dialog--lg">' +
      '<h3>إدخال مقاسات سريع</h3>' +
      '<p>اكتب أو الصق كل مقاس في سطر: <b>عرض × ارتفاع × كمية</b> (الكمية اختيارية).<br>' +
      'يقبل: <code>200×150 3</code> أو <code>200 150</code> أو <code>200*150*2</code> أو لصقاً من Excel.<br>' +
      'حدّد النظام لكل سطر برمز اختياري: <code>س</code> سحاب · <code>ث</code> ثابت · <code>م</code> مفصلي · <code>باب</code> · <code>مقسم</code> — مثال: <code>120×140 ث</code>.<br>' +
      'بدون رمز تُضاف البنود بنظام النموذج الحالي (والسعر والزجاج من النموذج دائماً).</p>' +
      '<textarea class="form-control" id="qdText" rows="6" dir="ltr" style="text-align:left;font-family:monospace" placeholder="200x150 3&#10;120x140&#10;90 60 5"></textarea>' +
      '<div id="qdPreview" style="font-size:.75rem;color:var(--text-2);margin-bottom:.8rem"></div>' +
      '<div class="modal-actions">' +
      '<button class="btn btn--ghost" data-x="close">إلغاء</button>' +
      '<button class="btn btn--primary" data-x="add" disabled>إضافة الكل</button>' +
      '</div></div>';
    document.body.appendChild(ov);
    const ta = ov.querySelector('#qdText');
    const preview = ov.querySelector('#qdPreview');
    const addBtn = ov.querySelector('[data-x="add"]');

    function refresh() {
      const rows = parseDimsText(ta.value);
      addBtn.disabled = !rows.length;
      if (!rows.length) { preview.innerHTML = ta.value.trim() ? '<span style="color:var(--danger)">لم يُتعرَّف على أي مقاس صالح.</span>' : ''; return; }
      const totalQty = rows.reduce((s, r) => s + r.qty, 0);
      const totalArea = rows.reduce((s, r) => s + (r.w * r.h / 10000) * r.qty, 0);
      preview.innerHTML =
        '<table class="table" style="min-width:0"><thead><tr><th>#</th><th>عرض</th><th>ارتفاع</th><th>كمية</th><th>النظام</th><th>م²</th></tr></thead><tbody>' +
        rows.map((r, i) => '<tr><td>' + (i + 1) + '</td><td>' + r.w + '</td><td>' + r.h + '</td><td>' + r.qty + '</td><td>' +
          (r.sys ? M.findUnit(r.sys).name : '<span style="color:var(--text-3)">' + M.findUnit(activeSystem).name + '</span>') +
          '</td><td>' + U.formatNumber(r.w * r.h / 10000 * r.qty) + '</td></tr>').join('') +
        '</tbody></table>' +
        '<div style="margin-top:.4rem;font-weight:700">' + rows.length + ' بند · ' + totalQty + ' قطعة · ' + U.formatNumber(totalArea) + ' م²</div>';
    }
    ta.addEventListener('input', refresh);
    ta.focus();

    const closeOv = () => { document.removeEventListener('keydown', onKey); ov.remove(); };
    const onKey = (e) => { if (e.key === 'Escape') closeOv(); };
    document.addEventListener('keydown', onKey);

    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-x="close"]')) { closeOv(); return; }
      if (!e.target.closest('[data-x="add"]') || addBtn.disabled) return;
      const rows = parseDimsText(ta.value);
      const price = U.parseNumber($('itemPrice').value);
      const barPrice = mode === 'workshop' ? U.parseNumber($('itemBarPrice').value) : 0;
      if (price <= 0 && barPrice <= 0) { U.notify('أدخل سعر المتر أو سعر العود في النموذج أولاً', 'warning'); return; }
      const glass = mode === 'workshop' && $('itemGlassEnabled').checked;
      let added = 0;
      rows.forEach((r) => {
        const sysId = r.sys || activeSystem;
        const unit = M.findUnit(sysId);
        const area = (r.w * r.h) / 10000;
        const desc = mode === 'workshop'
          ? workshopDescFromForm({ sysId, width: r.w, height: r.h, glassEnabled: glass })
          : ($('itemDesc').value.trim() || 'بند ألومنيوم') + ' — ' + r.w + '×' + r.h + ' سم';
        C.addItem({
          description: desc,
          qty: r.qty,
          area,
          totalArea: area * r.qty,
          price,
          mode,
          unit: mode === 'workshop' ? unit : null,
          width: r.w, height: r.h,
          leaves: mode === 'workshop' ? (r.sys ? (unit.leaves || 1) : Math.max(1, U.parseNumber($('itemLeaves').value))) : 1,
          divs: mode === 'workshop' ? Math.max(1, U.parseNumber($('itemDivs').value)) : 1,
          divDir: $('itemDivDir').value,
          barPrice,
          barPrices: mode === 'workshop' ? collectProfilePrices() : {},
          glassEnabled: glass,
          glassType: comboVal('itemGlassType', 'itemGlassTypeCustom'),
          colorOut: comboVal('itemColorOut', 'itemColorOutCustom'),
          colorIn: comboVal('itemColorIn', 'itemColorInCustom'),
        });
        added++;
      });
      renderItems();
      closeOv();
      U.notify('أُضيف ' + added + ' بند دفعة واحدة', 'success');
    });
  }

  /* ── معاينة رسم النافذة (مثل مخططات الواجهات W01, W02...) ──────────────── */
  function buildWindowSVG(o) {
    const W = 150;
    const ratio = Math.min(2.2, Math.max(0.35, (o.h || 1) / (o.w || 1)));
    const H = Math.round(Math.min(190, Math.max(64, W * ratio)));
    const f = 7;
    const x0 = f, y0 = f, iw = W - 2 * f, ih = H - 2 * f;
    const S1 = '#1e2521';
    let inner = '';
    const sys = o.sys;

    const leafRect = (x, y, w2, h2, shade) =>
      '<rect x="' + (x + 2) + '" y="' + (y + 2) + '" width="' + (w2 - 4) + '" height="' + (h2 - 4) + '" fill="' + (shade ? '#eef4ef' : '#fff') + '" stroke="' + S1 + '" stroke-width="1.2"/>';

    if (sys === 'sliding') {
      const n = Math.max(2, o.leaves || 2), lw = iw / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * lw, cy = y0 + ih / 2, ax = x + lw / 2, dir = i % 2 ? -1 : 1;
        inner += leafRect(x, y0, lw, ih, i % 2);
        inner += '<line x1="' + (ax - 9) + '" y1="' + cy + '" x2="' + (ax + 9) + '" y2="' + cy + '" stroke="' + S1 + '" stroke-width="1.4"/>';
        inner += '<path d="M ' + (ax + 10 * dir) + ' ' + cy + ' l ' + (-6 * dir) + ' -3.5 l 0 7 z" fill="' + S1 + '"/>';
      }
    } else if (sys === 'casement') {
      const n = Math.max(1, o.leaves || 1), lw = iw / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * lw;
        inner += leafRect(x, y0, lw, ih, false);
        inner += '<path d="M ' + (x + 4) + ' ' + (y0 + 4) + ' L ' + (x + lw - 4) + ' ' + (y0 + ih / 2) + ' L ' + (x + 4) + ' ' + (y0 + ih - 4) + '" fill="none" stroke="' + S1 + '" stroke-width="1" stroke-dasharray="3 2"/>';
      }
    } else if (sys === 'pushout') {
      inner += leafRect(x0, y0, iw, ih, false);
      inner += '<path d="M ' + (x0 + 4) + ' ' + (y0 + ih - 4) + ' L ' + (x0 + iw / 2) + ' ' + (y0 + 4) + ' L ' + (x0 + iw - 4) + ' ' + (y0 + ih - 4) + '" fill="none" stroke="' + S1 + '" stroke-width="1" stroke-dasharray="3 2"/>';
    } else if (sys === 'fixed') {
      inner += leafRect(x0, y0, iw, ih, false);
      inner += '<text x="' + (W / 2) + '" y="' + (H / 2 + 5) + '" text-anchor="middle" font-size="15" font-weight="800" fill="' + S1 + '">F</text>';
    } else if (sys === 'divided' || sys === 'structure' || sys === 'curtainwall') {
      inner += leafRect(x0, y0, iw, ih, false);
      const dv = sys === 'divided' ? Math.max(1, o.divs || 1) : 2;
      const dh = sys === 'divided' ? (o.divDir === 'H') : true;
      const dvv = sys === 'divided' ? (o.divDir !== 'H') : true;
      if (dvv) for (let i = 1; i <= dv; i++) { const x = x0 + (iw * i) / (dv + 1); inner += '<line x1="' + x + '" y1="' + (y0 + 2) + '" x2="' + x + '" y2="' + (y0 + ih - 2) + '" stroke="' + S1 + '" stroke-width="1.6"/>'; }
      if (dh) for (let i = 1; i <= dv; i++) { const y = y0 + (ih * i) / (dv + 1); inner += '<line x1="' + (x0 + 2) + '" y1="' + y + '" x2="' + (x0 + iw - 2) + '" y2="' + y + '" stroke="' + S1 + '" stroke-width="1.6"/>'; }
    } else if (sys === 'door') {
      const n = Math.max(1, o.leaves || 1), lw = iw / n;
      for (let i = 0; i < n; i++) {
        const x = x0 + i * lw;
        inner += leafRect(x, y0, lw, ih, false);
        const hx = i === 0 ? x + lw - 7 : x + 7;
        inner += '<circle cx="' + hx + '" cy="' + (y0 + ih / 2) + '" r="2.2" fill="' + S1 + '"/>';
      }
    } else if (sys === 'handrail') {
      inner += '<line x1="' + x0 + '" y1="' + (y0 + 3) + '" x2="' + (x0 + iw) + '" y2="' + (y0 + 3) + '" stroke="' + S1 + '" stroke-width="2.5"/>';
      inner += '<line x1="' + x0 + '" y1="' + (y0 + ih - 3) + '" x2="' + (x0 + iw) + '" y2="' + (y0 + ih - 3) + '" stroke="' + S1 + '" stroke-width="2"/>';
      const posts = Math.max(3, Math.round(iw / 18));
      for (let i = 0; i < posts; i++) { const x = x0 + (iw * i) / (posts - 1); inner += '<line x1="' + x + '" y1="' + (y0 + 4) + '" x2="' + x + '" y2="' + (y0 + ih - 4) + '" stroke="' + S1 + '" stroke-width="1.3"/>'; }
    }

    return '<svg viewBox="0 0 ' + W + ' ' + H + '" width="' + W + '" height="' + H + '" xmlns="http://www.w3.org/2000/svg">' +
      '<rect x="1.5" y="1.5" width="' + (W - 3) + '" height="' + (H - 3) + '" fill="#fff" stroke="' + S1 + '" stroke-width="3"/>' +
      inner + '</svg>';
  }

  /* لوحة المعاينة + التكلفة الفورية */
  function renderLivePanel() {
    const panel = $('livePanel');
    if (mode !== 'workshop') { panel.classList.add('hidden'); return; }
    panel.classList.remove('hidden');
    const data = collectItemData();
    const u = M.findUnit(activeSystem);

    /* الرسم */
    const w = data.width || 100, h = data.height || 100;
    $('winPreview').innerHTML =
      buildWindowSVG({ sys: activeSystem, w, h, leaves: data.leaves, divs: data.divs, divDir: data.divDir }) +
      '<div class="wp-type">' + u.name.toUpperCase() + ' — ' + (SYS_DESC[activeSystem] || '') + '</div>' +
      '<div class="wp-label">' + (data.width || '—') + ' × ' + (data.height || '—') + ' cm = ' + (data.qty || 1) + ' PCS</div>';

    /* التكلفة — حسب القطاع: عود الضلفة غير عود الحلق */
    let gc = { groups: [], bars: 0, pieces: 0, cost: 0, pricedBars: 0 };
    let wastePct = 0;
    if (data.width > 0 && data.height > 0) {
      try {
        gc = itemGroupCost(data);
        /* الهالك يُحسب لكل قطاع على حدة ثم يُجمَّع */
        let stock = 0, waste = 0;
        gc.groups.forEach((g) => {
          const lengths = [];
          g.lines.forEach((l) => { for (let i = 0; i < l.qty; i++) lengths.push(l.lenMm / 10); });
          const pack = M.packRodsDetailed(lengths);
          stock += pack.totalStockMm; waste += pack.wasteMm - pack.kerfLossMm;
        });
        wastePct = stock > 0 ? (waste / stock) * 100 : 0;
      } catch (e) {}
    }
    const barCost = gc.cost;
    const itemTotal = data.width > 0 && data.height > 0 ? C.calculateItemTotal({ ...data, area: (data.width * data.height) / 10000 }) : 0;
    const groupChips = gc.groups.map((g) =>
      '<div class="lc-chip"><div class="l">' + U.esc(g.name) + (g.price > 0 ? ' (×' + g.price + ')' : '') + '</div>' +
      '<div class="v">' + g.bars + ' <small style="font-size:.6rem">عود</small>' +
      (g.price > 0 ? ' = ' + U.formatNumber(g.cost, 0) : ' <small style="font-size:.55rem;color:var(--warning)">بلا سعر</small>') +
      '</div></div>'
    ).join('');
    $('liveCost').innerHTML =
      '<div class="lc-chip"><div class="l">أعواد 6م (كل القطاعات)</div><div class="v">' + gc.bars + '</div></div>' +
      '<div class="lc-chip"><div class="l">قطع القص</div><div class="v">' + gc.pieces + '</div></div>' +
      groupChips +
      '<div class="lc-chip lc-chip--ink"><div class="l">هالك متوقع</div><div class="v">' + U.formatNumber(wastePct, 1) + '%</div></div>' +
      '<div class="lc-chip lc-chip--gold"><div class="l">تكلفة الأعواد</div><div class="v">' + (barCost > 0 ? U.formatNumber(barCost, 0) : '—') + '</div></div>' +
      '<div class="lc-chip"><div class="l">سعر البند</div><div class="v">' + (itemTotal > 0 ? U.formatNumber(itemTotal, 0) : '—') + '</div></div>' +
      (itemTotal > 0 && barCost > 0
        ? '<div class="lc-chip lc-chip--ink"><div class="l">هامش تقريبي</div><div class="v">' + U.formatNumber(itemTotal - barCost, 0) + '</div></div>'
        : '');
  }

  /* أكواد البنود مثل مخططات الواجهات: W01, W02... والأبواب D01... */
  function buildCodes(items) {
    let w = 0, d = 0;
    const map = {};
    items.forEach((it) => {
      if (it.mode !== 'workshop') return;
      const isDoor = it.unit && it.unit.id === 'door';
      map[it.id] = isDoor ? 'D' + String(++d).padStart(2, '0') : 'W' + String(++w).padStart(2, '0');
    });
    return map;
  }

  /* ── جدول البنود والإجماليات ────────────────────────────────────────────── */
  function itemBars(it) {
    if (it.mode !== 'workshop') return 0;
    try { return M.barsTotal(M.buildLines(it)); } catch (e) { return 0; }
  }

  /* نص تفصيل الأعواد حسب القطاع: «حلق 2 · ضلفة 1» */
  function barsBreakdownText(it) {
    if (it.mode !== 'workshop') return '';
    try {
      return M.calcBarsByGroup(M.buildLines(it)).map((g) => g.name + ' ' + g.bars).join(' · ');
    } catch (e) { return ''; }
  }

  function renderItems() {
    const items = C.getItems();
    const body = $('itemsBody');
    body.innerHTML = '';
    let totalBars = 0;
    const codes = buildCodes(items);
    items.forEach((it, i) => {
      const tr = document.createElement('tr');
      const bars = itemBars(it);
      totalBars += bars;
      const ta = Number(it.totalArea || (it.area || 0) * (it.qty || 0)) || 0;
      tr.innerHTML =
        '<td data-label="#">' + (i + 1) + '</td>' +
        '<td data-label="الوصف">' + (codes[it.id] ? '<span class="chip chip--muted" style="font-family:monospace;direction:ltr">' + codes[it.id] + '</span> ' : '') + U.esc(it.description) + (it.mode === 'workshop' ? ' <span class="chip chip--info">مصنع</span>' : '') +
        (it.glassType ? ' <span class="chip chip--muted">' + U.esc(it.glassType) + '</span>' : '') +
        (it.colorOut || it.colorIn
          ? ' <span class="chip chip--muted">' + U.esc(it.colorOut && it.colorIn ? (it.colorOut === it.colorIn ? it.colorOut : it.colorOut + ' / ' + it.colorIn) : (it.colorOut || it.colorIn)) + '</span>'
          : '') + '</td>' +
        '<td class="num" data-label="الكمية">' + (it.qty || 0) + '</td>' +
        '<td class="num" data-label="المساحة">' + U.formatNumber(ta) + '</td>' +
        '<td class="num" data-label="السعر">' + (it.barPrice > 0 ? U.formatNumber(it.barPrice) + '/عود' : U.formatNumber(it.price)) + '</td>' +
        '<td class="num" data-label="أعواد"' + (bars ? ' title="' + U.esc(barsBreakdownText(it)) + '"' : '') + '>' + (bars || '—') +
        (bars ? '<small style="display:block;font-size:.58rem;color:var(--text-3)">' + U.esc(barsBreakdownText(it)) + '</small>' : '') + '</td>' +
        '<td class="num" data-label="الإجمالي" style="font-weight:800">' + U.formatCurrency(it.total) + '</td>' +
        '<td data-label=""><div style="display:flex;gap:.25rem">' +
        '<button class="btn btn--ghost btn--sm" data-act="edit" data-id="' + it.id + '" title="تعديل"><i class="bi bi-pencil"></i></button>' +
        '<button class="btn btn--danger-soft btn--sm" data-act="del" data-id="' + it.id + '" title="حذف"><i class="bi bi-trash3"></i></button>' +
        '</div></td>';
      body.appendChild(tr);
    });

    const summary = C.getQuoteSummary();
    $('itemsCountNote').textContent = items.length ? items.length + ' بند — إجمالي ' + U.formatCurrency(summary.grandTotal) : 'لا توجد بنود بعد';
    $('tSubtotal').textContent = U.formatCurrency(summary.subtotal);
    $('tTax').textContent = U.formatCurrency(summary.tax);
    $('tGrand').textContent = U.formatCurrency(summary.grandTotal);
    $('sideTotal').innerHTML = U.formatNumber(summary.grandTotal, 0) + ' <small>ر.س</small>';
    $('sideCount').textContent = items.length;
    $('sideArea').textContent = U.formatNumber(summary.totalArea) + ' م²';
    $('sideBars').textContent = totalBars;
    autoSave();
  }

  $('itemsBody').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    if (b.dataset.act === 'edit') startEdit(b.dataset.id);
    if (b.dataset.act === 'del') {
      const ok = await U.confirm({ title: 'حذف البند', message: 'هل تريد حذف هذا البند؟', confirmText: 'حذف', danger: true });
      if (ok) { C.removeItem(b.dataset.id); renderItems(); if (editingId === b.dataset.id) cancelEdit(); }
    }
  });

  /* ── كشوف القص ──────────────────────────────────────────────────────────── */
  function renderCuts() {
    const items = C.getItems().filter((it) => it.mode === 'workshop');
    const wrap = $('cutDetails'), sum = $('cutSummary');
    /* لا تُعد كتابة الحقل أثناء الكتابة فيه — حتى لا يقفز المؤشر */
    if (document.activeElement !== $('cutBarPrice')) $('cutBarPrice').value = S.getSettings().cutBarPrice || '';
    if (!items.length) {
      sum.innerHTML = '';
      wrap.innerHTML = '<p class="card__sub">لا توجد بنود مصنع بعد — أضف بنوداً من الحاسبة بوضع «تفصيل مصنع».</p>';
      return;
    }
    const codes = buildCodes(C.getItems());
    let totBars = 0, totPieces = 0, totWaste = 0, totStock = 0, totCost = 0;
    _cutAgg = { bySys: {}, items: [] };
    wrap.innerHTML = '';
    items.forEach((it, idx) => {
      /* التعشيق والتكلفة لكل قطاع على حدة — عود الضلفة لا يُقص منه حلق */
      const gc = itemGroupCost(it);
      let packsHtml = '';
      gc.groups.forEach((g) => {
        const lengths = [];
        g.lines.forEach((l) => { for (let i = 0; i < l.qty; i++) lengths.push(l.lenMm / 10); });
        try {
          const pack = M.packRodsDetailed(lengths);
          /* الهالك الصافي (بدون فاقد الشفرة) — لتوحيد النسبة مع لوحة المعاينة */
          totWaste += Math.max(0, pack.wasteMm - pack.kerfLossMm); totStock += pack.totalStockMm;
          /* تنبيه عند اختلاف عدّاد التسعير (المحافظ) عن التعشيق الدقيق */
          const diffNote = pack.rods.length !== g.bars
            ? ' <span class="chip chip--warning" style="font-size:.6rem">التعشيق الدقيق: ' + pack.rods.length + ' عود (التسعير يحسب ' + g.bars + ')</span>'
            : '';
          packsHtml += '<div style="padding:.45rem .9rem;font-size:.7rem;color:var(--text-2);background:var(--green-50);border-top:1px dashed var(--border)">' +
            '<strong>تعشيق ' + U.esc(g.name) + ' (' + g.bars + ' عود):</strong> ' +
            pack.rods.map((r, i) => 'عود ' + (i + 1) + ': [' + r.parts.join(' + ') + '] فضلة ' + U.formatNumber(r.rem, 1) + ' سم').join(' · ') +
            ' — هالك ' + U.formatNumber(pack.wastePct, 1) + '%' + diffNote + '</div>';
        } catch (e) {}
      });
      totBars += gc.bars;
      totPieces += gc.pieces;
      totCost += gc.cost;

      /* تجميع لتحليل التكلفة — حسب النظام ثم القطاع */
      const sysId = (it.unit && it.unit.id) || 'sliding';
      if (!_cutAgg.bySys[sysId]) _cutAgg.bySys[sysId] = { bars: 0, name: (M.findUnit(sysId) || {}).name || sysId, groups: {} };
      _cutAgg.bySys[sysId].bars += gc.bars;
      gc.groups.forEach((g) => {
        const gg = _cutAgg.bySys[sysId].groups[g.key] = _cutAgg.bySys[sysId].groups[g.key] || { name: g.name, bars: 0 };
        gg.bars += g.bars;
      });
      _cutAgg.items.push({
        it, sys: sysId, bars: gc.bars,
        groups: gc.groups.map((g) => ({ key: g.key, bars: g.bars })),
        sell: Number(it.total) || 0,
        area: Number(it.totalArea || (it.area || 0) * (it.qty || 0)) || 0,
        qty: Number(it.qty) || 0,
      });

      const groupChips = gc.groups.map((g) =>
        '<span class="chip chip--muted">' + U.esc(g.name) + ': ' + g.bars + ' عود' +
        '<span class="no-print">' + (g.price > 0 ? ' × ' + g.price + ' = ' + U.formatNumber(g.cost, 0) : ' — بلا سعر') + '</span></span>'
      ).join('');

      const div = document.createElement('div');
      div.className = 'cut-item';
      let html =
        '<div class="cut-item__head">' +
        (codes[it.id] ? '<span class="chip chip--info" style="font-family:monospace;direction:ltr">' + codes[it.id] + '</span>' : '') +
        '<span>' + (idx + 1) + '. ' + U.esc(it.description) + '</span>' +
        '<span class="chip chip--muted" style="direction:ltr">' + (it.width || 0) + '×' + (it.height || 0) + ' cm = ' + it.qty + ' PCS</span>' +
        groupChips +
        (gc.cost > 0 ? '<span class="chip chip--warning no-print">تكلفة: ' + U.formatNumber(gc.cost, 0) + ' ر.س</span>' : '') +
        '<span class="chip chip--success">' + gc.bars + ' عود</span></div>' +
        '<div class="table-wrap" style="border:none;border-radius:0"><table class="table"><thead><tr>' +
        '<th>الكود</th><th>القطعة</th><th>القطاع (العود)</th><th>الطول (سم)</th><th>العدد</th></tr></thead><tbody>';
      gc.groups.forEach((g) => {
        g.lines.forEach((l) => {
          html += '<tr><td>' + l.code + '</td><td>' + U.esc(l.name) + '</td><td>' + U.esc(g.name) + '</td><td class="num">' + U.formatNumber(l.lenMm / 10, 1) + '</td><td class="num">' + l.qty + '</td></tr>';
        });
      });
      /* قص الزجاج — بمقاس الحلق نفسه */
      if (it.width > 0 && it.height > 0) {
        html += '<tr style="background:var(--green-50)"><td>GL</td><td>زجاج</td><td>زجاج' +
          (it.glassType ? ' — ' + U.esc(it.glassType) : '') + '</td>' +
          '<td class="num" style="direction:ltr">' + U.formatNumber(it.width, 1) + ' × ' + U.formatNumber(it.height, 1) + '</td>' +
          '<td class="num">' + (it.qty || 1) + '</td></tr>';
      }
      html += '</tbody></table></div>' + packsHtml;
      div.innerHTML = html;
      wrap.appendChild(div);
    });
    const wastePct = totStock > 0 ? (totWaste / totStock) * 100 : 0;
    sum.innerHTML =
      '<div class="stat-card"><div class="label">إجمالي الأعواد (6م)</div><div class="value">' + totBars + '</div></div>' +
      '<div class="stat-card stat-card--info"><div class="label">عدد القطع</div><div class="value">' + totPieces + '</div></div>' +
      '<div class="stat-card stat-card--gold"><div class="label">نسبة الهالك</div><div class="value">' + U.formatNumber(wastePct, 1) + '<small>%</small></div></div>' +
      '<div class="stat-card"><div class="label">أمتار مستهلكة</div><div class="value">' + U.formatNumber(totStock / 1000, 1) + '<small>م</small></div></div>' +
      (totCost > 0
        ? '<div class="stat-card no-print"><div class="label">تكلفة الأعواد الإجمالية</div><div class="value">' + U.formatNumber(totCost, 0) + '<small>ر.س</small></div></div>'
        : '');

    renderCostPanel();
  }

  /* ── تحليل تكلفة الأعواد (اختياري) ──────────────────────────────────────── */
  let _cutAgg = { bySys: {}, items: [] };

  function renderCostPanel() {
    const panel = $('cutCostPanel');
    const sysIds = Object.keys(_cutAgg.bySys);
    if (!sysIds.length) { panel.classList.add('hidden'); return; }
    panel.classList.remove('hidden');
    const pp = S.getSettings().profilePrices || {};
    /* حقل سعر لكل قطاع داخل كل نظام — الحلق غير الضلفة */
    $('costPrices').innerHTML = sysIds.map((sid) => {
      const sys = _cutAgg.bySys[sid];
      const saved = pp[sid] || {};
      const fields = Object.keys(sys.groups).map((gk) => {
        const g = sys.groups[gk];
        const v = saved[gk] != null && saved[gk] !== '' ? saved[gk] : '';
        return '<div class="cost-price-field">' +
          '<label><span>' + U.esc(g.name) + '</span><span class="bars-n">' + g.bars + ' عود</span></label>' +
          '<input class="form-control" type="number" inputmode="decimal" min="0" step="1" placeholder="سعر العود..." value="' + v + '" data-cost-sys="' + sid + '" data-cost-group="' + gk + '">' +
          '</div>';
      }).join('');
      return '<div style="grid-column:1/-1;font-size:.72rem;font-weight:800;color:var(--green-700);margin-top:.3rem">' +
        U.esc(sys.name) + ' <span class="chip chip--muted">' + sys.bars + ' عود</span></div>' + fields;
    }).join('');
    renderCostStats();
  }

  /* تكلفة بند من التجميع — حسب سعر كل قطاع */
  function _aggItemCost(x) {
    let cost = 0, priced = 0;
    x.groups.forEach((g) => {
      const p = groupPriceFor(x.it, g.key);
      cost += g.bars * p;
      if (p > 0) priced += g.bars;
    });
    return { cost, priced };
  }

  function renderCostStats() {
    const items = _cutAgg.items;
    if (!items.length) return;
    let cost = 0, bars = 0, sell = 0, area = 0, pcs = 0, priced = 0;
    items.forEach((x) => {
      const c = _aggItemCost(x);
      cost += c.cost;
      priced += c.priced;
      bars += x.bars; sell += x.sell; area += x.area; pcs += x.qty;
    });

    const badge = $('costPanelBadge');
    if (cost > 0) { badge.classList.remove('hidden'); badge.textContent = 'التكلفة: ' + U.formatNumber(cost, 0) + ' ر.س'; }
    else badge.classList.add('hidden');

    if (cost <= 0) {
      $('costStats').innerHTML = '<p class="card__sub" style="grid-column:1/-1">اكتب سعراً واحداً على الأقل لعرض التحليل.</p>';
      $('costTarget').innerHTML = '';
      return;
    }

    const avgBar = bars > 0 ? cost / bars : 0;
    const perM2 = area > 0 ? cost / area : 0;
    const perPc = pcs > 0 ? cost / pcs : 0;
    const ratio = sell > 0 ? (cost / sell) * 100 : 0;
    const profit = sell - cost;
    const ratioCls = ratio <= 50 ? 'chip--success' : ratio <= 70 ? 'chip--warning' : 'chip--danger';
    const coverage = bars > 0 ? Math.round((priced / bars) * 100) : 0;

    $('costStats').innerHTML =
      '<div class="lc-chip lc-chip--gold"><div class="l">إجمالي التكلفة</div><div class="v">' + U.formatNumber(cost, 0) + '</div></div>' +
      '<div class="lc-chip"><div class="l">متوسط سعر العود الفعلي</div><div class="v">' + U.formatNumber(avgBar, 1) + '</div></div>' +
      '<div class="lc-chip"><div class="l">تكلفة المتر²</div><div class="v">' + U.formatNumber(perM2, 1) + '</div></div>' +
      '<div class="lc-chip"><div class="l">تكلفة النافذة الواحدة</div><div class="v">' + U.formatNumber(perPc, 0) + '</div></div>' +
      (sell > 0
        ? '<div class="lc-chip lc-chip--ink"><div class="l">التكلفة من سعر البيع <span class="chip ' + ratioCls + '">' + U.formatNumber(ratio, 0) + '%</span></div><div class="v">' + U.formatNumber(profit, 0) + ' ربح</div></div>'
        : '') +
      (coverage < 100
        ? '<div class="lc-chip"><div class="l">تغطية التسعير</div><div class="v" style="color:var(--warning)">' + coverage + '%</div></div>'
        : '');

    /* الهامش المستهدف وسعر البيع المقترح */
    const margin = Math.min(90, Math.max(0, U.parseNumber(S.getSettings().targetMargin) || 40));
    $('costTarget').innerHTML =
      '<span>هامش مستهدف:</span>' +
      '<input class="form-control" id="targetMarginInput" type="number" min="0" max="90" step="5" value="' + margin + '"> %' +
      '<span id="costTargetOut">' + _targetOutHTML(cost, area, sell, margin) + '</span>';
  }

  function _targetOutHTML(cost, area, sell, margin) {
    const suggestTotal = cost / (1 - Math.min(90, Math.max(0, margin)) / 100);
    const suggestM2 = area > 0 ? suggestTotal / area : 0;
    return '← سعر البيع المقترح: <span class="suggest">' + U.formatNumber(suggestM2, 0) + ' ر.س/م²</span> (إجمالي ' + U.formatNumber(suggestTotal, 0) + ' ر.س) ' +
      (sell > 0 && sell < suggestTotal
        ? '<span class="chip chip--warning">سعرك الحالي أقل من المستهدف بـ ' + U.formatNumber(suggestTotal - sell, 0) + ' ر.س</span>'
        : sell > 0 ? '<span class="chip chip--success">سعرك الحالي يحقق الهامش</span>' : '');
  }

  /* أحداث لوحة التكلفة: تحديث حي أثناء الكتابة، وإعادة بناء الكشف عند الانتهاء */
  $('costPrices').addEventListener('input', (e) => {
    const inp = e.target.closest('[data-cost-sys]');
    if (!inp) return;
    const all = { ...(S.getSettings().profilePrices || {}) };
    const sys = { ...(all[inp.dataset.costSys] || {}) };
    sys[inp.dataset.costGroup] = U.parseNumber(inp.value) || '';
    all[inp.dataset.costSys] = sys;
    S.patchSettings({ profilePrices: all });
    renderCostStats();
  });
  $('costPrices').addEventListener('change', () => renderCuts());
  $('costTarget').addEventListener('input', (e) => {
    if (e.target.id !== 'targetMarginInput') return;
    const margin = U.parseNumber(e.target.value) || 40;
    S.patchSettings({ targetMargin: margin });
    /* تحديث ناتج الاقتراح فقط — دون إعادة بناء الحقل حتى لا يفقد التركيز */
    let cost = 0, sell = 0, area = 0;
    _cutAgg.items.forEach((x) => {
      cost += _aggItemCost(x).cost; sell += x.sell; area += x.area;
    });
    const out = $('costTargetOut');
    if (out && cost > 0) out.innerHTML = _targetOutHTML(cost, area, sell, margin);
  });

  /* تسعير القص المباشر */
  const _cutPriceChanged = U.debounce(() => {
    S.patchSettings({ cutBarPrice: U.parseNumber($('cutBarPrice').value) || '' });
    renderCuts();
  }, 400);
  $('cutBarPrice').addEventListener('input', _cutPriceChanged);

  $('applyBarPriceBtn').onclick = async () => {
    const price = U.parseNumber($('cutBarPrice').value);
    if (price <= 0) { U.notify('أدخل سعر العود أولاً', 'warning'); return; }
    const wsItems = C.getItems().filter((it) => it.mode === 'workshop');
    if (!wsItems.length) { U.notify('لا توجد بنود مصنع', 'warning'); return; }
    const ok = await U.confirm({
      title: 'اعتماد سعر العود',
      message: 'سيُكتب السعر ' + price + ' ر.س في خانة «سعر العود» لكل بنود المصنع (' + wsItems.length + ' بند) ويعاد تسعيرها بعدد الأعواد × السعر. متابعة؟',
      confirmText: 'اعتماد',
    });
    if (!ok) return;
    S.patchSettings({ cutBarPrice: price });
    wsItems.forEach((it) => C.updateItem(it.id, { barPrice: price }));
    renderItems();
    renderCuts();
    U.notify('تم اعتماد السعر على ' + wsItems.length + ' بند وإعادة التسعير', 'success');
  };

  /* ── الفاتورة ───────────────────────────────────────────────────────────── */
  function stripDims(desc) {
    return String(desc || '').replace(/\s*أبعاد\s+[\d.]+\s*[×x]\s*[\d.]+\s*سم\s*/g, ' ').replace(/\s*مع\s+\d+\s+تقسيمات\s+\S+\s*/g, ' ').replace(/\s+/g, ' ').trim();
  }

  function mergedItems(items) {
    const map = new Map();
    items.forEach((it) => {
      const key = it.mode === 'workshop' && it.unit ? 'sys:' + it.unit.id : 'desc:' + stripDims(it.description);
      const ta = Number(it.totalArea || (it.area || 0) * (it.qty || 0)) || 0;
      if (!map.has(key)) {
        map.set(key, {
          description: it.mode === 'workshop' && it.unit ? 'توريد وتركيب ' + (SYS_DESC[it.unit.id] || it.unit.name) : stripDims(it.description),
          qty: 0, totalArea: 0, total: 0,
        });
      }
      const m = map.get(key);
      m.qty += Number(it.qty) || 0;
      m.totalArea += ta;
      m.total += Number(it.total) || 0;
    });
    return [...map.values()].map((m) => ({ ...m, price: m.totalArea > 0 ? m.total / m.totalArea : 0 }));
  }

  function renderInvoice() {
    const s = C.getQuoteSummary();
    $('invNum').textContent = s.quoteData.offerNum || '—';
    $('invDate').textContent = s.quoteData.offerDate || new Date().toISOString().split('T')[0];
    $('invPhone').textContent = s.quoteData.repPhone || '055 757 5418';
    $('invClient').textContent = s.quoteData.clientName || '—';
    const iban = (s.quoteData.iban || '').trim();
    $('invIbanRow').classList.toggle('hidden', !iban);
    $('invIban').textContent = iban || '—';

    const rows = invoiceMerged ? mergedItems(s.items) : s.items;
    const body = $('invBody');
    body.innerHTML = '';
    rows.forEach((it, i) => {
      const ta = Number(it.totalArea || (it.area || 0) * (it.qty || 0)) || 0;
      const unitPrice = invoiceMerged ? it.price : (it.barPrice > 0 && ta > 0 ? it.total / ta : it.price);
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + (i + 1) + '</td>' +
        '<td class="desc" contenteditable="true">' + U.esc(it.description) + '</td>' +
        '<td contenteditable="true">' + (it.qty || 0) + '</td>' +
        '<td contenteditable="true">' + U.formatNumber(ta) + '</td>' +
        '<td contenteditable="true">' + U.formatNumber(unitPrice) + '</td>' +
        '<td contenteditable="true">' + U.formatNumber(it.total) + '</td>';
      body.appendChild(tr);
    });
    $('invArea').textContent = U.formatNumber(s.totalArea) + ' م²';
    $('invSubtotal').textContent = U.formatCurrency(s.subtotal);
    $('invTax').textContent = U.formatCurrency(s.tax);
    $('invGrand').textContent = U.formatCurrency(s.grandTotal);
    $('invQuoteModeBtn').innerHTML = invoiceMerged
      ? '<i class="bi bi-list-ul"></i> تبديل: بنود تفصيلية'
      : '<i class="bi bi-collection"></i> تبديل: عرض مدمج';
    applyInvoiceTpl();
  }

  /* ── تخصيص تصميم الفاتورة (اختياري) ─────────────────────────────────────── */
  let _defInvFoot = null; /* نص التذييل الأصلي */
  function applyInvoiceTpl() {
    const t = S.getSettings().invoiceTpl || {};
    const paper = $('invoicePaper');
    if (!paper) return;
    let st = document.getElementById('invTplStyle');
    if (!st) { st = document.createElement('style'); st.id = 'invTplStyle'; document.head.appendChild(st); }
    st.textContent = t.color
      ? '.inv-head{border-bottom-color:' + t.color + '!important}' +
        '.inv-brand-name{color:' + t.color + '!important}' +
        '.inv-table th{background:' + t.color + '!important;color:#fff!important}' +
        '.inv-grand{border-color:' + t.color + '!important;color:' + t.color + '!important}'
      : '';
    const img = paper.querySelector('.inv-head img');
    if (img) img.style.display = t.hideLogo ? 'none' : '';
    const foot = paper.querySelector('.inv-foot');
    if (foot) {
      if (_defInvFoot === null) _defInvFoot = foot.textContent;
      foot.textContent = (t.footText || '').trim() || _defInvFoot;
    }
  }

  function openInvoiceTplModal() {
    const t = S.getSettings().invoiceTpl || {};
    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.innerHTML =
      '<div class="modal-dialog">' +
      '<h3><i class="bi bi-palette" style="color:var(--gold-600)"></i> تخصيص الفاتورة</h3>' +
      '<p>تنطبق على المعاينة والطباعة وتُحفظ للفواتير القادمة.</p>' +
      '<div class="form-field"><label>اللون الرئيسي (الترويسة والجدول)</label>' +
      '<input class="form-control" id="tplColor" type="color" value="' + (t.color || '#1b5e32') + '" style="height:42px;padding:.2rem"></div>' +
      '<div class="form-field"><label>نص التذييل (اتركه فارغاً للنص الافتراضي)</label>' +
      '<input class="form-control" id="tplFoot" type="text" value="' + U.esc(t.footText || '') + '" placeholder="مثال: شكراً لتعاملكم معنا — صالح 30 يوماً"></div>' +
      '<label class="switch" style="margin:.4rem 0 .8rem"><input type="checkbox" id="tplHideLogo"' + (t.hideLogo ? ' checked' : '') + '><span class="track"></span> إخفاء الشعار</label>' +
      '<div class="modal-actions">' +
      '<button class="btn btn--ghost" data-x="reset">إعادة الافتراضي</button>' +
      '<button class="btn btn--ghost" data-x="close">إلغاء</button>' +
      '<button class="btn btn--primary" data-x="save">حفظ</button>' +
      '</div></div>';
    document.body.appendChild(ov);
    ov.addEventListener('click', (e) => {
      if (e.target === ov || e.target.closest('[data-x="close"]')) { ov.remove(); return; }
      if (e.target.closest('[data-x="reset"]')) {
        S.patchSettings({ invoiceTpl: {} });
        applyInvoiceTpl();
        ov.remove();
        U.notify('عادت الفاتورة للتصميم الافتراضي', 'success');
        return;
      }
      if (e.target.closest('[data-x="save"]')) {
        S.patchSettings({ invoiceTpl: {
          color: ov.querySelector('#tplColor').value,
          footText: ov.querySelector('#tplFoot').value.trim(),
          hideLogo: ov.querySelector('#tplHideLogo').checked,
        } });
        applyInvoiceTpl();
        ov.remove();
        U.notify('تم حفظ تصميم الفاتورة', 'success');
      }
    });
  }
  $('invCustomizeBtn').onclick = openInvoiceTplModal;

  function openInvoice(merged) {
    if (!C.getItems().length) { U.notify('أضف بنوداً أولاً', 'warning'); return; }
    invoiceMerged = !!merged;
    returnView = 'calculator';
    renderInvoice();
    showView('invoice');
  }

  /* ── الملف الفني للعميل: مخططات ومقاسات + عرض سعر ──────────────────────── */
  const SYS_EN = {
    sliding: 'SLIDING WINDOW', casement: 'CASEMENT WINDOW', pushout: 'PROJECTED WINDOW',
    fixed: 'FIXED WINDOW', divided: 'DIVIDED WINDOW', door: 'HINGED DOOR',
    handrail: 'BALUSTRADE', structure: 'STRUCTURAL GLAZING', curtainwall: 'CURTAIN WALL',
  };

  /* خطوط الأبعاد الهندسية (مثل مخططات CAD) */
  function dimH(label, wpx) {
    const c = Math.round(wpx / 2);
    return '<svg width="' + wpx + '" height="16" viewBox="0 0 ' + wpx + ' 16" xmlns="http://www.w3.org/2000/svg">' +
      '<line x1="1" y1="8" x2="' + (wpx - 1) + '" y2="8" stroke="#9aa69d" stroke-width="1"/>' +
      '<line x1="1" y1="3" x2="1" y2="13" stroke="#9aa69d" stroke-width="1"/>' +
      '<line x1="' + (wpx - 1) + '" y1="3" x2="' + (wpx - 1) + '" y2="13" stroke="#9aa69d" stroke-width="1"/>' +
      '<rect x="' + (c - 26) + '" y="2" width="52" height="12" fill="#ffffff"/>' +
      '<text x="' + c + '" y="11.5" text-anchor="middle" font-size="9" font-weight="700" font-family="Cairo,sans-serif" fill="#3c463f">' + label + '</text></svg>';
  }
  function dimV(label, hpx) {
    const c = Math.round(hpx / 2);
    return '<svg width="16" height="' + hpx + '" viewBox="0 0 16 ' + hpx + '" xmlns="http://www.w3.org/2000/svg">' +
      '<line x1="8" y1="1" x2="8" y2="' + (hpx - 1) + '" stroke="#9aa69d" stroke-width="1"/>' +
      '<line x1="3" y1="1" x2="13" y2="1" stroke="#9aa69d" stroke-width="1"/>' +
      '<line x1="3" y1="' + (hpx - 1) + '" x2="13" y2="' + (hpx - 1) + '" stroke="#9aa69d" stroke-width="1"/>' +
      '<rect x="2" y="' + (c - 26) + '" width="12" height="52" fill="#ffffff"/>' +
      '<text x="11.5" y="' + c + '" text-anchor="middle" font-size="9" font-weight="700" font-family="Cairo,sans-serif" fill="#3c463f" transform="rotate(-90 11.5 ' + c + ')">' + label + '</text></svg>';
  }

  function openClientFile() {
    const s = C.getQuoteSummary();
    if (!s.items.length) { U.notify('أضف بنوداً أولاً', 'warning'); return; }
    const qd = s.quoteData;
    const codes = buildCodes(s.items);
    const phone = qd.repPhone || '055 757 5418';
    const today = qd.offerDate || new Date().toISOString().split('T')[0];
    const ref = qd.offerNum || ('EI-' + today.replace(/-/g, ''));

    /* بطاقات المخططات — لبنود المصنع ذات الأبعاد، بأسلوب اللوحات الهندسية */
    const wsItems = s.items.filter((it) => it.mode === 'workshop' && it.width > 0 && it.height > 0);
    const totalUnits = wsItems.reduce((t, it) => t + (Number(it.qty) || 1), 0);
    const cards = wsItems.map((it) => {
      const sysId = (it.unit && it.unit.id) || 'sliding';
      const u = M.findUnit(sysId);
      const svg = buildWindowSVG({ sys: sysId, w: it.width, h: it.height, leaves: it.leaves, divs: it.divs, divDir: it.divDir });
      /* نفس معادلة ارتفاع الرسم في buildWindowSVG لمطابقة خط البعد الرأسي */
      const ratio = Math.min(2.2, Math.max(0.35, (it.height || 1) / (it.width || 1)));
      const dh = Math.round(Math.min(190, Math.max(64, 150 * ratio)));
      const area = Number(it.totalArea || (it.area || 0) * (it.qty || 0)) || 0;
      return '<div class="dw-card">' +
        '<div class="dw-head">' +
        '<span class="dw-code">' + (codes[it.id] || '') + '</span>' +
        '<span class="dw-sys"><b>' + U.esc(u.name) + '</b><i>' + (SYS_EN[sysId] || '') + '</i></span>' +
        '<span class="dw-scale">SCALE NTS</span>' +
        '</div>' +
        '<div class="dw-stage">' +
        '<div class="dw-draw">' +
        '<div class="dw-row">' + dimV(it.height + ' cm', dh) + '<div class="dw-fig">' + svg + '</div></div>' +
        '<div class="dw-under">' + dimH(it.width + ' cm', 150) + '</div>' +
        '</div></div>' +
        '<table class="dw-spec"><tr>' +
        '<td><i>QTY · الكمية</i><b>' + (it.qty || 1) + '</b></td>' +
        '<td><i>AREA · المساحة</i><b>' + U.formatNumber(area) + ' م²</b></td>' +
        '<td><i>GLAZING · الزجاج</i><b>' + (it.glassEnabled ? 'مزدوج عازل' : 'سنجل') + (it.glassType ? ' — ' + U.esc(it.glassType) : '') + '</b></td>' +
        (it.colorOut || it.colorIn
          ? '<td><i>COLOR · اللون</i><b>' + U.esc(it.colorOut && it.colorIn ? (it.colorOut === it.colorIn ? it.colorOut : it.colorOut + ' / ' + it.colorIn) : (it.colorOut || it.colorIn)) + '</b></td>'
          : '') +
        ((u.needLeaves || sysId === 'sliding') ? '<td><i>LEAVES · الضلف</i><b>' + (it.leaves || u.leaves || 1) + '</b></td>' : '') +
        (u.needDivs ? '<td><i>DIV · التقسيمات</i><b>' + (it.divs || 1) + (it.divDir === 'H' ? ' أفقي' : ' عمودي') + '</b></td>' : '') +
        '</tr></table>' +
        '</div>';
    }).join('');

    /* جدول البنود والأسعار */
    const rows = s.items.map((it, i) => {
      const ta = Number(it.totalArea || (it.area || 0) * (it.qty || 0)) || 0;
      const unitPrice = ta > 0 ? (Number(it.total) || 0) / ta : (Number(it.price) || 0);
      return '<tr>' +
        '<td>' + (i + 1) + '</td>' +
        '<td class="lt">' + (codes[it.id] ? '<b class="code">' + codes[it.id] + '</b> ' : '') + U.esc(it.description) + '</td>' +
        '<td>' + (it.qty || 1) + '</td>' +
        '<td>' + U.formatNumber(ta) + '</td>' +
        '<td>' + U.formatNumber(unitPrice) + '</td>' +
        '<td><b>' + U.formatNumber(it.total) + '</b></td>' +
        '</tr>';
    }).join('');

    const html = '<!DOCTYPE html>\n<html lang="ar" dir="rtl"><head><meta charset="UTF-8">' +
      '<title>عرض فني ومقاسات — ' + U.esc(qd.clientName || 'عميلنا الكريم') + '</title>' +
      '<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Inter:wght@400;600;700&display=swap" rel="stylesheet">' +
      '<style>' +
      '@page{size:A4;margin:11mm 11mm 16mm}' +
      ':root{--ink:#15201a;--green:#1b5e32;--green-d:#10421f;--gold:#a07a1d;--line:#e2e8e3;--mute:#6b766e;--bg:#f6f8f6}' +
      '*{box-sizing:border-box;margin:0;padding:0}' +
      'body{font-family:Cairo,sans-serif;color:var(--ink);font-size:11.5px;line-height:1.65;background:#fff}' +
      '.en{font-family:Inter,Cairo,sans-serif;letter-spacing:.14em;direction:ltr}' +
      /* ترويسة */
      '.topline{height:4px;background:linear-gradient(90deg,var(--green-d),var(--green) 60%,var(--gold))}' +
      '.head{display:flex;justify-content:space-between;align-items:flex-end;padding:14px 0 12px;border-bottom:1px solid var(--line)}' +
      '.head img{height:46px;display:block;margin-bottom:5px}' +
      '.brand-en{font-size:8.5px;color:var(--gold);font-weight:700}' +
      '.brand-meta{font-size:8.5px;color:var(--mute);margin-top:2px}' +
      '.doc-id{text-align:left}' +
      '.doc-kind{font-size:8.5px;font-weight:700;color:var(--gold)}' +
      '.doc-id h1{font-size:21px;font-weight:900;color:var(--green-d);line-height:1.25}' +
      '.doc-id .sub{font-size:9.5px;color:var(--mute)}' +
      '.doc-meta{display:flex;gap:6px;justify-content:flex-end;margin-top:6px}' +
      '.doc-meta span{font-size:9px;border:1px solid var(--line);border-radius:3px;padding:1px 8px;color:var(--ink);background:var(--bg)}' +
      /* بطاقة العميل والإحصاءات */
      '.intro{display:flex;gap:0;border:1px solid var(--line);border-radius:6px;overflow:hidden;margin:14px 0 4px}' +
      '.intro .client{flex:1.4;padding:10px 16px;border-left:1px solid var(--line)}' +
      '.intro .client i{display:block;font-style:normal;font-size:8.5px;color:var(--mute);font-weight:700;letter-spacing:.05em}' +
      '.intro .client b{font-size:15px;font-weight:800;color:var(--green-d)}' +
      '.intro .client small{display:block;font-size:9px;color:var(--mute)}' +
      '.stat{flex:1;display:flex;text-align:center}' +
      '.stat div{flex:1;padding:10px 4px;border-left:1px solid var(--line)}' +
      '.stat div:last-child{border-left:none}' +
      '.stat i{display:block;font-style:normal;font-size:8px;color:var(--mute);font-weight:700;letter-spacing:.04em}' +
      '.stat b{font-size:14.5px;font-weight:900;color:var(--ink)}' +
      /* عناوين الأقسام */
      '.sec{display:flex;align-items:baseline;gap:10px;margin:20px 0 10px;border-bottom:2px solid var(--green);padding-bottom:5px}' +
      '.sec .n{font-family:Inter,sans-serif;font-size:17px;font-weight:700;color:var(--gold);direction:ltr}' +
      '.sec h2{font-size:13.5px;font-weight:900;color:var(--green-d)}' +
      '.sec .en-t{font-size:8px;color:var(--mute);font-weight:600;margin-inline-start:auto}' +
      /* لوحات المخططات */
      '.dw-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}' +
      '.dw-card{border:1px solid var(--line);border-radius:6px;overflow:hidden;break-inside:avoid;page-break-inside:avoid;background:#fff}' +
      '.dw-head{display:flex;align-items:center;gap:10px;background:var(--bg);border-bottom:1px solid var(--line);padding:6px 12px}' +
      '.dw-code{font-family:Inter,monospace;direction:ltr;font-weight:700;background:var(--green-d);color:#fff;border-radius:3px;padding:1px 10px;font-size:11px;letter-spacing:.08em}' +
      '.dw-sys{display:flex;flex-direction:column;line-height:1.3}' +
      '.dw-sys b{font-size:11px;font-weight:800}' +
      '.dw-sys i{font-style:normal;font-family:Inter,sans-serif;font-size:7.5px;letter-spacing:.16em;color:var(--mute);direction:ltr}' +
      '.dw-scale{margin-inline-start:auto;font-family:Inter,sans-serif;font-size:7.5px;letter-spacing:.14em;color:var(--mute);direction:ltr}' +
      '.dw-stage{padding:14px 10px 6px;display:flex;justify-content:center;background:' +
        'repeating-linear-gradient(0deg,transparent 0 11px,#f3f6f3 11px 12px),repeating-linear-gradient(90deg,transparent 0 11px,#f3f6f3 11px 12px)}' +
      '.dw-row{display:flex;align-items:center;gap:4px}' +
      '.dw-fig svg{display:block}' +
      '.dw-under{margin-top:3px;margin-inline-start:20px}' +
      '.dw-spec{width:100%;border-collapse:collapse;border-top:1px solid var(--line)}' +
      '.dw-spec td{padding:5px 6px;text-align:center;border-left:1px solid var(--line)}' +
      '.dw-spec td:last-child{border-left:none}' +
      '.dw-spec i{display:block;font-style:normal;font-size:7px;color:var(--mute);font-weight:700;letter-spacing:.04em}' +
      '.dw-spec b{font-size:10.5px;font-weight:800}' +
      /* جدول الأسعار */
      'table.price{width:100%;border-collapse:collapse;font-size:10.5px}' +
      'table.price thead th{background:var(--green-d);color:#fff;padding:7px 8px;font-weight:700;font-size:10px}' +
      'table.price thead th:first-child{border-radius:0 5px 0 0}' +
      'table.price thead th:last-child{border-radius:5px 0 0 0}' +
      'table.price td{border-bottom:1px solid var(--line);padding:6px 8px;text-align:center}' +
      'table.price tbody tr:nth-child(even){background:var(--bg)}' +
      'td.lt{text-align:right}' +
      'td .code{font-family:Inter,monospace;direction:ltr;color:var(--green);font-weight:700}' +
      '.tot-wrap{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;margin-top:12px}' +
      '.tot-note{font-size:9px;color:var(--mute);max-width:330px;padding-top:4px}' +
      '.totals{width:300px;border:1px solid var(--line);border-radius:6px;overflow:hidden}' +
      '.totals .r{display:flex;justify-content:space-between;padding:6px 14px;border-bottom:1px solid var(--line);font-size:11px}' +
      '.totals .grand{background:var(--green-d);color:#fff;font-weight:900;font-size:13px;border-bottom:none;padding:9px 14px}' +
      /* المواصفات */
      '.feat{display:grid;grid-template-columns:1fr 1fr;gap:6px 22px;font-size:10.5px;color:#2c352e}' +
      '.feat p{padding-right:14px;position:relative;break-inside:avoid}' +
      '.feat p b{color:var(--green-d)}' +
      '.feat p:before{content:"";position:absolute;right:0;top:7px;width:6px;height:6px;background:var(--gold)}' +
      /* الشروط والتوقيع */
      '.terms{font-size:9.5px;color:#444;background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:9px 14px;margin-top:14px}' +
      '.terms b{color:var(--green-d)}' +
      '.sign{display:flex;justify-content:space-between;margin-top:34px;font-size:10.5px;font-weight:800}' +
      '.sign div{width:210px;text-align:center;border-top:1.5px solid var(--ink);padding-top:6px}' +
      '.sign small{display:block;font-weight:400;font-size:8.5px;color:var(--mute)}' +
      '.foot{position:fixed;bottom:0;left:0;right:0;text-align:center;font-size:8px;color:#9aa39c;border-top:1px solid var(--line);padding-top:4px;background:#fff}' +
      'main{padding-bottom:30px}' +
      '</style></head><body>' +
      '<div class="topline"></div>' +
      '<header class="head"><div>' +
      '<img src="assets/logo-full.svg" alt="ابتكارات الشرق">' +
      '<div class="brand-en en">EAST INNOVATIONS &middot; ALUMINUM WORKS</div>' +
      '<div class="brand-meta">س.ت 1010172883 &middot; الرقم الضريبي 300066273500003</div>' +
      '</div><div class="doc-id">' +
      '<div class="doc-kind en">TECHNICAL PROPOSAL</div>' +
      '<h1>عرض فني ومقاسات</h1>' +
      '<div class="sub">مخططات الفتحات &middot; المواصفات &middot; جدول الأسعار</div>' +
      '<div class="doc-meta"><span class="en">REF ' + U.esc(ref) + '</span><span>' + today + '</span></div>' +
      '</div></header>' +
      '<main>' +
      '<div class="intro">' +
      '<div class="client"><i>CLIENT &middot; مقدم إلى السادة</i><b>' + U.esc(qd.clientName || 'عميلنا الكريم') + '</b>' +
      '<small>نتشرف بتقديم عرضنا الفني والمالي وفق المخططات والمواصفات التالية</small></div>' +
      '<div class="stat">' +
      '<div><i>ITEMS · البنود</i><b>' + s.itemCount + '</b></div>' +
      '<div><i>UNITS · الفتحات</i><b>' + (totalUnits || s.itemCount) + '</b></div>' +
      '<div><i>AREA · م²</i><b>' + U.formatNumber(s.totalArea) + '</b></div>' +
      '<div><i>TOTAL · ر.س</i><b>' + U.formatNumber(s.grandTotal, 0) + '</b></div>' +
      '</div></div>' +
      (cards
        ? '<div class="sec"><span class="n">01</span><h2>مخططات الفتحات والمقاسات</h2><span class="en-t en">ELEVATIONS &amp; DIMENSIONS</span></div>' +
          '<div class="dw-grid">' + cards + '</div>'
        : '') +
      '<div class="sec"><span class="n">' + (cards ? '02' : '01') + '</span><h2>جدول البنود والأسعار</h2><span class="en-t en">BILL OF QUANTITIES</span></div>' +
      '<table class="price"><thead><tr><th>#</th><th style="width:44%;text-align:right">البيان</th><th>الكمية</th><th>المساحة م²</th><th>سعر م²</th><th>الإجمالي ر.س</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table>' +
      '<div class="tot-wrap">' +
      '<div class="tot-note">جميع الأسعار بالريال السعودي. تشمل الأسعار التصنيع والتوريد والتركيب وفق المواصفات المبينة في هذا العرض.</div>' +
      '<div class="totals">' +
      '<div class="r"><span>المجموع قبل الضريبة</span><b>' + U.formatNumber(s.subtotal) + '</b></div>' +
      '<div class="r"><span>ضريبة القيمة المضافة 15%</span><b>' + U.formatNumber(s.tax) + '</b></div>' +
      '<div class="r grand"><span>الإجمالي شامل الضريبة</span><span>' + U.formatNumber(s.grandTotal) + ' ر.س</span></div>' +
      '</div></div>' +
      '<div class="sec"><span class="n">' + (cards ? '03' : '02') + '</span><h2>المواصفات والمزايا</h2><span class="en-t en">SPECIFICATIONS</span></div>' +
      '<div class="feat">' +
      '<p><b>القطاعات:</b> ألمنيوم بمواصفات خليجية، معالجة سطح مقاومة للأشعة والظروف المناخية.</p>' +
      '<p><b>التصنيع:</b> مقاسات دقيقة وفق المخططات المرفقة المعتمدة، وتشطيب زوايا متقن.</p>' +
      '<p><b>الزجاج:</b> مزدوج عازل للحرارة والصوت في البنود المبينة، بسماكات مطابقة للكود.</p>' +
      '<p><b>العزل:</b> تركيب احترافي مع إحكام كامل ضد تسرب الماء والهواء والغبار.</p>' +
      '<p><b>الإكسسوارات:</b> مفصلات وأقفال وعجلات أصلية عالية التحمل.</p>' +
      '<p><b>الضمان:</b> ضمان ضد عيوب التصنيع والتركيب، والتزام بمواعيد التسليم.</p>' +
      '</div>' +
      '<div class="terms"><b>الشروط العامة:</b> العرض ساري لمدة 15 يوماً من تاريخه &middot; الدفعات: 50% عند التعاقد، 25% عند توريد الحلوق، 25% عند التسليم &middot; الأسعار تشمل ضريبة القيمة المضافة كما هو مبين' +
      (qd.iban ? ' &middot; IBAN: <b class="en" style="letter-spacing:.03em">' + U.esc(qd.iban) + '</b>' : '') + '</div>' +
      '<div class="sign">' +
      '<div>اعتماد العميل<small>الاسم والتوقيع والتاريخ</small></div>' +
      '<div>ابتكارات الشرق<small>الإدارة — ' + U.esc(phone) + '</small></div>' +
      '</div></main>' +
      '<footer class="foot">ابتكارات الشرق &middot; EAST INNOVATIONS &middot; ' + U.esc(phone) + ' &middot; REF ' + U.esc(ref) + '</footer>' +
      '</body></html>';

    const win = window.open('', '_blank');
    if (!win) { U.notify('اسمح بفتح النوافذ المنبثقة لعرض الملف', 'warning'); return; }
    win.document.write(html);
    win.document.close();
    setTimeout(() => { try { win.print(); } catch (e) {} }, 800);
  }

  /* ── مشاركة واتساب ──────────────────────────────────────────────────────── */
  function shareWhatsApp() {
    const s = C.getQuoteSummary();
    if (!s.items.length) { U.notify('أضف بنوداً أولاً', 'warning'); return; }
    let txt = '*عرض سعر — ابتكارات الشرق*\n';
    if (s.quoteData.clientName) txt += 'العميل: ' + s.quoteData.clientName + '\n';
    if (s.quoteData.offerNum) txt += 'رقم العرض: ' + s.quoteData.offerNum + '\n';
    txt += '────────────\n';
    s.items.forEach((it, i) => { txt += (i + 1) + '. ' + it.description + ' — ' + U.formatCurrency(it.total) + '\n'; });
    txt += '────────────\n';
    txt += 'المجموع: ' + U.formatCurrency(s.subtotal) + '\nالضريبة 15%: ' + U.formatCurrency(s.tax) + '\n*الإجمالي: ' + U.formatCurrency(s.grandTotal) + '*';
    window.open('https://wa.me/?text=' + encodeURIComponent(txt), '_blank');
  }

  /* ── المشاريع ───────────────────────────────────────────────────────────── */
  async function saveProject() {
    const summary = C.getQuoteSummary();
    if (!summary.items.length) { U.notify('لا توجد بنود لحفظها كمشروع', 'warning'); return; }
    /* حفظ بنقرة واحدة: اسم العميل هو اسم المشروع — والمشروع الموجود يُحدَّث مباشرة */
    const client = $('clientName').value.trim();
    let name = client;
    if (!name) {
      name = await U.prompt({
        title: 'حفظ المشروع',
        message: 'لا يوجد اسم عميل — أدخل اسماً للمشروع',
        defaultValue: 'مشروع ' + new Date().toLocaleDateString('ar-SA'),
        placeholder: 'اسم المشروع...',
      });
      if (!name) return;
    }
    const list = S.getProjects();
    const existing = list.findIndex((p) => p.name === name);
    const entry = S.normalizeProject({
      ...(existing >= 0 ? list[existing] : {}), /* الحفاظ على بيانات التنفيذ والعمالة عند التحديث */
      id: existing >= 0 ? list[existing].id : 'p_' + Date.now().toString(36),
      name,
      savedAt: new Date().toISOString(),
      itemCount: summary.itemCount,
      grandTotal: summary.grandTotal,
      clientName: summary.quoteData.clientName || '',
      json: C.exportToJSON(),
      status: existing >= 0 ? list[existing].status : 'active',
      payments: existing >= 0 ? list[existing].payments : [],
    });
    if (existing >= 0) list[existing] = entry; else list.unshift(entry);
    if (S.setProjects(list)) {
      U.notify(existing >= 0 ? 'تم تحديث المشروع «' + name + '»' : 'تم حفظ المشروع «' + name + '»', 'success');
      updateNavCounts();
    }
  }

  let projSearch = '', projSort = 'date_desc', projFilter = '';

  function filteredProjects() {
    let list = S.getProjects();
    if (projSearch) {
      const q = projSearch.toLowerCase();
      list = list.filter((p) => (p.name || '').toLowerCase().includes(q) || (p.clientName || '').toLowerCase().includes(q));
    }
    if (projFilter) list = list.filter((p) => p.status === projFilter);
    const [k, dir] = projSort.split('_');
    list.sort((a, b) => {
      let va, vb;
      if (k === 'name') { va = a.name || ''; vb = b.name || ''; }
      else if (k === 'total') { va = a.grandTotal || 0; vb = b.grandTotal || 0; }
      else { va = a.savedAt || ''; vb = b.savedAt || ''; }
      return (va < vb ? -1 : va > vb ? 1 : 0) * (dir === 'asc' ? 1 : -1);
    });
    return list;
  }

  /* ── تكلفة العمالة ومدة التنفيذ (اختياري لكل مشروع) ─────────────────────── */
  function patchProject(id, patch) {
    const list = S.getProjects();
    const p = list.find((x) => x.id === id);
    if (!p) return;
    Object.assign(p, patch);
    S.setProjects(list);
  }
  function laborOf(p) {
    const start = p.startDate ? new Date(p.startDate) : null;
    const days = start && !isNaN(start) ? Math.max(1, Math.ceil((Date.now() - start.getTime()) / 86400000)) : 0;
    const cost = days * (Number(p.workers) || 0) * (Number(p.dailyWage) || 0);
    return { days, cost };
  }

  function statusChip(p) {
    const st = S.PROJECT_STATUSES.find((x) => x.id === p.status) || S.PROJECT_STATUSES[0];
    return '<span class="chip chip--' + st.color + '">' + st.name + '</span>';
  }

  function renderProjects() {
    const wrap = $('projectsList');
    const list = filteredProjects();
    updateNavCounts();
    if (!list.length) { wrap.innerHTML = '<p class="card__sub">لا توجد مشاريع مطابقة.</p>'; return; }
    wrap.innerHTML = '';
    list.forEach((p) => {
      const paid = S.paidAmount(p);
      const pct = p.grandTotal > 0 ? Math.min(100, (paid / p.grandTotal) * 100) : 0;
      const div = document.createElement('div');
      div.className = 'proj-card';
      div.innerHTML =
        '<div class="proj-card__top"><div style="flex:1;min-width:0">' +
        '<div class="proj-card__name">' + U.esc(p.name) + ' ' + statusChip(p) + '</div>' +
        '<div class="proj-card__meta">' +
        (p.clientName ? '<span><i class="bi bi-person"></i> ' + U.esc(p.clientName) + '</span>' : '') +
        '<span><i class="bi bi-calendar3"></i> ' + U.formatDate(p.savedAt) + '</span>' +
        '<span><i class="bi bi-list-ol"></i> ' + (p.itemCount || 0) + ' بند</span>' +
        '<span style="font-weight:800;color:var(--green-700)">' + U.formatCurrency(p.grandTotal) + '</span>' +
        (p.startDate ? '<span><i class="bi bi-stopwatch"></i> تنفيذ ' + laborOf(p).days + ' يوم</span>' : '') +
        (laborOf(p).cost > 0 ? '<span><i class="bi bi-people"></i> عمالة ' + U.formatNumber(laborOf(p).cost, 0) + '</span>' : '') +
        '</div></div>' +
        '<select class="form-control" style="width:auto;font-size:.72rem;padding:.3rem .5rem" data-act="status" data-id="' + p.id + '">' +
        S.PROJECT_STATUSES.map((s) => '<option value="' + s.id + '"' + (s.id === p.status ? ' selected' : '') + '>' + s.name + '</option>').join('') +
        '</select></div>' +
        '<div class="proj-card__pay">' +
        '<span>المسدد: <strong>' + U.formatCurrency(paid) + '</strong> (' + Math.round(pct) + '%)</span>' +
        '<div class="progress"><span style="width:' + pct + '%"></span></div>' +
        '<span>المتبقي: <strong>' + U.formatCurrency(Math.max(0, (p.grandTotal || 0) - paid)) + '</strong></span>' +
        '</div>' +
        '<div class="proj-card__actions">' +
        '<button class="btn btn--gold btn--sm" data-act="pay" data-id="' + p.id + '"><i class="bi bi-wallet2"></i> الدفعات (' + (p.payments || []).length + ')</button>' +
        '<button class="btn btn--secondary btn--sm" data-act="restore" data-id="' + p.id + '"><i class="bi bi-box-arrow-in-down"></i> استعادة</button>' +
        '<button class="btn btn--secondary btn--sm" data-act="dup" data-id="' + p.id + '"><i class="bi bi-files"></i> نسخ</button>' +
        '<button class="btn btn--danger-soft btn--sm" data-act="delproj" data-id="' + p.id + '"><i class="bi bi-trash3"></i> حذف</button>' +
        '</div>';
      wrap.appendChild(div);
    });
  }

  $('projectsList').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.dataset.id;
    const act = b.dataset.act;
    if (act === 'pay') openPaymentsModal(id);
    if (act === 'restore') {
      const p = S.getProjects().find((x) => x.id === id);
      if (!p) return;
      if (C.getItems().length) {
        const ok = await U.confirm({ title: 'استعادة مشروع', message: 'سيستبدل هذا العملَ الحالي في الحاسبة. متابعة؟', confirmText: 'استعادة' });
        if (!ok) return;
      }
      if (C.importFromJSON(p.json)) {
        const qd = C.getQuoteData();
        $('clientName').value = qd.clientName || '';
        $('offerNum').value = qd.offerNum || '';
        $('repPhone').value = qd.repPhone || '';
        $('offerDate').value = qd.offerDate || '';
        $('ibanInput').value = qd.iban || '';
        renderItems();
        showView('calculator');
        U.notify('تم استعادة «' + p.name + '»', 'success');
      } else U.notify('تعذّر استعادة المشروع', 'danger');
    }
    if (act === 'dup') {
      const list = S.getProjects();
      const p = list.find((x) => x.id === id);
      if (!p) return;
      const copy = { ...p, id: 'p_' + Date.now().toString(36), name: p.name + ' (نسخة)', savedAt: new Date().toISOString(), payments: [], status: 'active' };
      list.unshift(copy);
      S.setProjects(list);
      renderProjects();
      U.notify('تم إنشاء نسخة', 'success');
    }
    if (act === 'delproj') {
      const ok = await U.confirm({ title: 'حذف المشروع', message: 'سيُحذف المشروع ودفعاته نهائياً. متابعة؟', confirmText: 'حذف', danger: true });
      if (!ok) return;
      const pw = await U.promptPassword({ title: 'حذف المشروع', message: 'أدخل الرقم السري لتأكيد حذف المشروع.', placeholder: 'الرقم السري' });
      if (pw === null) return;
      if (pw !== DELETE_PASSWORD) { U.notify('الرقم السري غير صحيح — لم يتم الحذف', 'danger'); return; }
      S.setProjects(S.getProjects().filter((x) => x.id !== id));
      renderProjects();
      U.notify('تم الحذف', 'success');
    }
  });

  $('projectsList').addEventListener('change', (e) => {
    const sel = e.target.closest('[data-act="status"]');
    if (!sel) return;
    S.setProjectStatus(sel.dataset.id, sel.value);
    renderProjects();
  });

  $('projSearch').addEventListener('input', (e) => { projSearch = e.target.value.trim(); renderProjects(); });
  $('projSort').addEventListener('change', (e) => { projSort = e.target.value; renderProjects(); });
  $('projFilter').addEventListener('change', (e) => { projFilter = e.target.value; renderProjects(); });

  /* نافذة الدفعات */
  function openPaymentsModal(projectId) {
    const p = S.getProjects().find((x) => x.id === projectId);
    if (!p) return;
    const paid = S.paidAmount(p);
    const remaining = Math.max(0, (p.grandTotal || 0) - paid);
    const ov = document.createElement('div');
    ov.className = 'modal-overlay';
    ov.innerHTML =
      '<div class="modal-dialog modal-dialog--lg">' +
      '<h3><i class="bi bi-wallet2"></i> دفعات «' + U.esc(p.name) + '»</h3>' +
      '<p>الإجمالي: <strong>' + U.formatCurrency(p.grandTotal) + '</strong> — المسدد: <strong style="color:var(--success)">' + U.formatCurrency(paid) + '</strong> — المتبقي: <strong style="color:var(--danger)">' + U.formatCurrency(remaining) + '</strong></p>' +
      '<div id="payList" style="margin-bottom:1rem"></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:.6rem">' +
      '<div class="form-field"><label>الوصف</label><select class="form-control" id="payLabel" style="margin-bottom:0">' +
      '<option>دفعة العقد 50%</option><option>دفعة الحلوق 25%</option><option>دفعة الزجاج 25%</option><option>دفعة إضافية</option>' +
      '</select></div>' +
      '<div class="form-field"><label>المبلغ (ر.س)</label><input class="form-control" id="payAmount" type="number" min="0" step="0.01" style="margin-bottom:0" placeholder="' + remaining.toFixed(2) + '"></div>' +
      '</div>' +
      '<details style="margin-top:1rem"' + (p.startDate || Number(p.dailyWage) > 0 ? ' open' : '') + '>' +
      '<summary style="cursor:pointer;font-weight:800;font-size:.78rem;color:var(--green-700)"><i class="bi bi-people"></i> التنفيذ والعمالة (اختياري)</summary>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:.6rem;margin-top:.6rem">' +
      '<div class="form-field"><label>تاريخ بدء التنفيذ</label><input class="form-control" id="prjStart" type="date" value="' + (p.startDate || '') + '" style="margin-bottom:0"></div>' +
      '<div class="form-field"><label>عدد العمال</label><input class="form-control" id="prjWorkers" type="number" min="0" step="1" value="' + (p.workers || '') + '" style="margin-bottom:0"></div>' +
      '<div class="form-field"><label>أجرة اليوم (ر.س)</label><input class="form-control" id="prjWage" type="number" min="0" step="1" value="' + (p.dailyWage || '') + '" style="margin-bottom:0"></div>' +
      '</div><div id="laborOut" style="font-size:.74rem;color:var(--text-2);margin-top:.5rem"></div></details>' +
      '<div class="modal-actions" style="margin-top:1rem">' +
      '<button class="btn btn--ghost" data-x="close">إغلاق</button>' +
      '<button class="btn btn--primary" data-x="add"><i class="bi bi-plus-lg"></i> تسجيل الدفعة</button>' +
      '</div></div>';
    document.body.appendChild(ov);

    function renderPayList() {
      const cur = S.getProjects().find((x) => x.id === projectId);
      const el = ov.querySelector('#payList');
      if (!cur) { ov.remove(); return; }
      if (!cur.payments.length) { el.innerHTML = '<p style="font-size:.75rem;color:var(--text-3)">لا توجد دفعات مسجلة.</p>'; return; }
      el.innerHTML = cur.payments.map((pay) =>
        '<div class="list-row"><div class="grow"><div class="t1">' + U.esc(pay.label || 'دفعة') + '</div>' +
        '<div class="t2">' + U.formatDate(pay.date) + '</div></div>' +
        '<strong>' + U.formatCurrency(pay.amount) + '</strong>' +
        '<button class="btn btn--danger-soft btn--sm" data-pay-del="' + pay.id + '"><i class="bi bi-x-lg"></i></button></div>'
      ).join('');
    }
    renderPayList();

    /* عرض مدة التنفيذ وتكلفة العمالة والصافي */
    function renderLabor() {
      const cur = S.getProjects().find((x) => x.id === projectId);
      const out = ov.querySelector('#laborOut');
      if (!cur || !out) return;
      const li = laborOf(cur);
      if (!cur.startDate) { out.textContent = 'حدّد تاريخ البدء لحساب المدة وتكلفة العمالة.'; return; }
      out.innerHTML = 'المدة حتى اليوم: <strong>' + li.days + ' يوم</strong>' +
        (li.cost > 0
          ? ' · تكلفة العمالة: <strong style="color:var(--warning)">' + U.formatCurrency(li.cost) + '</strong>' +
            ' · الصافي بعد العمالة: <strong style="color:var(--green-700)">' + U.formatCurrency((cur.grandTotal || 0) - li.cost) + '</strong>'
          : ' — أدخل عدد العمال وأجرة اليوم لحساب التكلفة.');
    }
    renderLabor();

    ov.addEventListener('change', (e) => {
      if (e.target.id === 'prjStart') { patchProject(projectId, { startDate: e.target.value }); renderLabor(); }
      if (e.target.id === 'prjWorkers') { patchProject(projectId, { workers: U.parseNumber(e.target.value) }); renderLabor(); }
      if (e.target.id === 'prjWage') { patchProject(projectId, { dailyWage: U.parseNumber(e.target.value) }); renderLabor(); }
    });

    const closeOv = () => { document.removeEventListener('keydown', onKey); ov.remove(); renderProjects(); renderDashboard(); };
    const onKey = (e) => { if (e.key === 'Escape') closeOv(); };
    document.addEventListener('keydown', onKey);

    ov.addEventListener('click', async (e) => {
      if (e.target === ov || e.target.closest('[data-x="close"]')) { closeOv(); return; }
      const del = e.target.closest('[data-pay-del]');
      if (del) {
        S.removePayment(projectId, del.dataset.payDel);
        renderPayList();
        return;
      }
      if (e.target.closest('[data-x="add"]')) {
        const amount = U.parseNumber(ov.querySelector('#payAmount').value);
        if (amount <= 0) { U.notify('أدخل مبلغاً صحيحاً', 'warning'); return; }
        S.addPayment(projectId, { amount, label: ov.querySelector('#payLabel').value });
        ov.querySelector('#payAmount').value = '';
        U.notify('تم تسجيل الدفعة', 'success');
        renderPayList();
      }
    });
  }

  /* ── مخزون الزجاج ───────────────────────────────────────────────────────── */
  function renderGlass() {
    const stock = S.getGlassStock();
    const body = $('glassBody');
    body.innerHTML = '';
    let total = 0, low = 0, value = 0;
    S.GLASS_TYPES.forEach((g) => {
      const r = stock[g.id];
      total += r.stock; value += r.stock * r.price;
      const isLow = r.stock <= r.min;
      const isOut = r.stock <= 0;
      if (isLow) low++;
      const tr = document.createElement('tr');
      tr.innerHTML =
        '<td style="font-weight:700">' + g.name + '</td>' +
        '<td class="num">' + g.thickness + ' مم</td>' +
        '<td><div class="glass-qty">' +
        '<button class="btn btn--secondary btn--sm" data-g="' + g.id + '" data-d="-1">−</button>' +
        '<input class="form-control" type="number" min="0" step="0.5" value="' + r.stock + '" data-g="' + g.id + '" data-f="stock">' +
        '<button class="btn btn--secondary btn--sm" data-g="' + g.id + '" data-d="1">+</button>' +
        '</div></td>' +
        '<td><input class="form-control" style="width:70px" type="number" min="0" step="0.5" value="' + r.min + '" data-g="' + g.id + '" data-f="min"></td>' +
        '<td><input class="form-control" style="width:80px" type="number" min="0" step="1" value="' + r.price + '" data-g="' + g.id + '" data-f="price"></td>' +
        '<td>' + (isOut ? '<span class="chip chip--danger">نفد</span>' : isLow ? '<span class="chip chip--warning">منخفض</span>' : '<span class="chip chip--success">متوفر</span>') + '</td>';
      body.appendChild(tr);
    });
    $('glassTotal').innerHTML = U.formatNumber(total, 1) + ' <small>م²</small>';
    $('glassLowCount').textContent = low;
    $('glassValue').innerHTML = U.formatNumber(value, 0) + ' <small>ر.س</small>';
  }

  function glassMutate(fn) {
    const stock = S.getGlassStock();
    fn(stock);
    S.setGlassStock(stock);
    renderGlass();
  }

  $('glassBody').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-d]');
    if (!b) return;
    glassMutate((st) => { st[b.dataset.g].stock = Math.max(0, st[b.dataset.g].stock + Number(b.dataset.d)); });
  });

  $('glassBody').addEventListener('change', (e) => {
    const inp = e.target.closest('input[data-f]');
    if (!inp) return;
    glassMutate((st) => { st[inp.dataset.g][inp.dataset.f] = Math.max(0, U.parseNumber(inp.value)); });
  });

  /* ── الإدارة ────────────────────────────────────────────────────────────── */
  function renderAdmin() {
    $('adminUsage').textContent = S.usageKB() + ' / 5120 KB';
    $('adminProjects').textContent = S.getProjects().length;
    $('adminItems').textContent = C.getItems().length;
    $('minAreaToggle').checked = !!S.getSettings().minArea;
  }

  let importMerge = false;
  $('importReplaceBtn').onclick = () => { importMerge = false; $('importFile').click(); };
  $('importMergeBtn').onclick = () => { importMerge = true; $('importFile').click(); };
  $('importFile').addEventListener('change', (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const res = S.importData(parsed, { merge: importMerge });
        U.notify(res.msg, res.ok ? 'success' : 'danger');
        if (res.ok) {
          /* ملف عرض واحد؟ حمّله مباشرة في الحاسبة */
          if (parsed && parsed.items && parsed.quoteData && C.importFromJSON(parsed)) {
            const qd = C.getQuoteData();
            $('clientName').value = qd.clientName || '';
            $('offerNum').value = qd.offerNum || '';
            $('repPhone').value = qd.repPhone || '';
            $('offerDate').value = qd.offerDate || '';
            $('ibanInput').value = qd.iban || '';
            renderItems();
          }
          renderAdmin(); renderProjects(); renderGlass(); renderDashboard(); updateNavCounts();
        }
      } catch (err) { U.notify('ملف JSON غير صالح', 'danger'); }
      e.target.value = '';
    };
    reader.readAsText(f);
  });

  $('exportAllBtn').onclick = () => S.exportAll();
  $('exportProjectsBtn').onclick = () => S.exportProjects();
  $('exportProjectsCSVBtn').onclick = () => S.exportProjectsCSV();
  $('exportGlassBtn2').onclick = () => S.exportGlass();
  $('exportGlassBtn').onclick = () => S.exportGlass();
  $('exportQuoteBtn').onclick = () => {
    const blob = new Blob([C.exportToJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'quote-' + new Date().toISOString().split('T')[0] + '.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  };

  $('clearStorageBtn').onclick = async () => {
    const ok = await U.confirm({ title: 'مسح كل البيانات', message: 'سيُحذف كل شيء: المشاريع، المخزون، الإعدادات، والعرض الحالي. لا يمكن التراجع! ننصح بتصدير نسخة احتياطية أولاً.', confirmText: 'مسح نهائي', danger: true });
    if (!ok) return;
    Object.values(S.KEYS).forEach((k) => S.remove(k));
    location.reload();
  };

  $('minAreaToggle').addEventListener('change', (e) => {
    S.patchSettings({ minArea: e.target.checked });
    C.setMinAreaEnabled(e.target.checked);
    C.recalculateAll();
    renderItems();
    logActivity('الحد الأدنى للمساحة: ' + (e.target.checked ? 'تفعيل' : 'إيقاف'));
  });

  /* سرّي: 10 ضغطات متتالية على مفتاح الحد الأدنى تعرض سجل النشاط */
  let _minAreaTaps = 0, _minAreaTimer = null;
  $('minAreaToggle').closest('.switch').addEventListener('click', (e) => {
    if (e.target.id !== 'minAreaToggle') return; /* ضغطة واحدة لكل نقرة فعلية */
    _minAreaTaps++;
    clearTimeout(_minAreaTimer);
    _minAreaTimer = setTimeout(() => { _minAreaTaps = 0; }, 1500);
    if (_minAreaTaps >= 10) { _minAreaTaps = 0; showActivityLog(); }
  });

  /* ── المزامنة السحابية (اختيارية) ───────────────────────────────────────
     تكتب نسخة كاملة تلقائياً في ملف يختاره المستخدم عبر File System Access API.
     إن وُضع الملف داخل مجلد Google Drive / OneDrive فهو نسخ سحابي فعلي. */
  const SYNC_SUPPORTED = 'showSaveFilePicker' in window;
  let _syncHandle = null;

  function _syncIdb() {
    return new Promise((res, rej) => {
      const r = indexedDB.open('ei_sync', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('h');
      r.onsuccess = () => res(r.result);
      r.onerror = () => rej(r.error);
    });
  }
  async function _syncGetSaved() {
    try {
      const db = await _syncIdb();
      return await new Promise((res) => {
        const t = db.transaction('h').objectStore('h').get('file');
        t.onsuccess = () => res(t.result || null);
        t.onerror = () => res(null);
      });
    } catch (e) { return null; }
  }
  async function _syncSaveHandle(h) {
    try {
      const db = await _syncIdb();
      await new Promise((res) => {
        const t = db.transaction('h', 'readwrite').objectStore('h').put(h, 'file');
        t.onsuccess = res; t.onerror = res;
      });
    } catch (e) {}
  }
  function _syncStatus(msg, ok) {
    const el = $('syncStatus');
    if (el) { el.textContent = msg; el.style.color = ok ? 'var(--success)' : ''; }
  }
  function _syncPayload() {
    return JSON.stringify({
      _meta: { version: S.VERSION, syncedAt: new Date().toISOString(), brand: 'EAST INNOVATIONS — ابتكارات الشرق' },
      projects: S.get(S.KEYS.PROJECTS, []),
      glassInv: S.get(S.KEYS.GLASS_INV, {}),
      autoSave: S.get(S.KEYS.AUTO_SAVE, null),
      settings: S.get(S.KEYS.SETTINGS, {}),
    });
  }
  async function syncWrite(manual) {
    if (!_syncHandle) return false;
    try {
      let perm = await _syncHandle.queryPermission({ mode: 'readwrite' });
      if (perm !== 'granted' && manual) perm = await _syncHandle.requestPermission({ mode: 'readwrite' });
      if (perm !== 'granted') { _syncStatus('بحاجة لإذن — اضغط «مزامنة الآن»'); return false; }
      const w = await _syncHandle.createWritable();
      await w.write(_syncPayload());
      await w.close();
      _syncStatus('آخر مزامنة: ' + new Date().toLocaleTimeString('ar-SA', { hour: '2-digit', minute: '2-digit' }) + ' — ' + (_syncHandle.name || ''), true);
      return true;
    } catch (e) { _syncStatus('تعذرت الكتابة — أعد اختيار الملف'); return false; }
  }
  const _syncDebounced = U.debounce(() => syncWrite(false), 4000);
  window.AppSync = { schedule() { if (_syncHandle) _syncDebounced(); } };

  $('syncPickBtn').onclick = async () => {
    if (!SYNC_SUPPORTED) { U.notify('المتصفح لا يدعم هذه الخاصية — استخدم Chrome أو Edge', 'warning'); return; }
    try {
      const h = await window.showSaveFilePicker({
        suggestedName: 'east-innovations-sync.json',
        types: [{ description: 'JSON', accept: { 'application/json': ['.json'] } }],
      });
      _syncHandle = h;
      await _syncSaveHandle(h);
      if (await syncWrite(true)) U.notify('تم تفعيل المزامنة — ضع الملف داخل مجلد متزامن مع السحابة ليُرفع تلقائياً', 'success', 6000);
    } catch (e) { /* أُلغي الاختيار */ }
  };
  $('syncNowBtn').onclick = async () => {
    if (!_syncHandle) { U.notify('اختر ملف المزامنة أولاً', 'warning'); return; }
    if (await syncWrite(true)) U.notify('تمت المزامنة', 'success');
  };
  /* استرجاع الملف المحفوظ عند الإقلاع */
  (async () => {
    if (!SYNC_SUPPORTED) { _syncStatus('غير مدعومة في هذا المتصفح'); return; }
    _syncHandle = await _syncGetSaved();
    if (!_syncHandle) return;
    const perm = await _syncHandle.queryPermission({ mode: 'readwrite' });
    if (perm === 'granted') { _syncStatus('مفعّلة — ' + (_syncHandle.name || ''), true); }
    else _syncStatus('مفعّلة (بحاجة لإذن) — اضغط «مزامنة الآن» مرة واحدة');
  })();

  /* ── لوحة المعلومات ─────────────────────────────────────────────────────── */
  function renderDashboard() {
    const projects = S.getProjects();
    const totalSales = projects.reduce((s, p) => s + (p.grandTotal || 0), 0);
    const totalPaid = projects.reduce((s, p) => s + S.paidAmount(p), 0);
    const due = Math.max(0, totalSales - totalPaid);

    $('dashTotalSales').innerHTML = U.formatNumber(totalSales, 0) + ' <small>ر.س</small>';
    $('dashPaid').innerHTML = U.formatNumber(totalPaid, 0) + ' <small>ر.س</small>';
    $('dashPaidPct').textContent = totalSales > 0 ? Math.round((totalPaid / totalSales) * 100) + '% من الإجمالي' : '';
    $('dashDue').innerHTML = U.formatNumber(due, 0) + ' <small>ر.س</small>';
    $('dashProjectsCount').textContent = projects.length;
    const active = projects.filter((p) => p.status === 'active').length;
    const paidC = projects.filter((p) => p.status === 'paid').length;
    $('dashProjectsNote').textContent = active + ' قيد التنفيذ · ' + paidC + ' مسدد';
    const unpaidCount = projects.filter((p) => S.paidAmount(p) < (p.grandTotal || 0) - 0.01).length;
    $('dashDueNote').textContent = unpaidCount ? 'في ' + unpaidCount + ' مشروع' : '';

    /* مفتاح شهر محلي (يتجنب انزياح UTC في المناطق الزمنية الموجبة مثل السعودية) */
    const monthKey = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    const projMonth = (p) => { const d = new Date(p.savedAt || 0); return isNaN(d) ? '' : monthKey(d); };
    const nowKey = monthKey(new Date());
    const thisMonth = projects.filter((p) => projMonth(p) === nowKey);
    $('dashSalesNote').textContent = thisMonth.length ? thisMonth.length + ' مشروع هذا الشهر' : '';

    /* الرسم الشهري */
    const chart = $('dashChart');
    const months = [];
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      months.push({ key: monthKey(d), label: new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { month: 'short' }).format(d), total: 0 });
    }
    projects.forEach((p) => {
      const k = projMonth(p);
      const m = months.find((x) => x.key === k);
      if (m) m.total += p.grandTotal || 0;
    });
    const max = Math.max(1, ...months.map((m) => m.total));
    chart.innerHTML = months.map((m) =>
      '<div class="bar-col"><div class="bar" style="height:' + Math.max(2, (m.total / max) * 100) + '%">' +
      '<span class="bar-val">' + (m.total > 0 ? U.formatNumber(m.total / 1000, 0) + 'k' : '') + '</span></div>' +
      '<span class="bar-label">' + m.label + '</span></div>'
    ).join('');

    /* تنبيهات المخزون */
    const stock = S.getGlassStock();
    const alerts = S.GLASS_TYPES.filter((g) => stock[g.id].stock <= stock[g.id].min);
    $('dashAlerts').innerHTML = alerts.length
      ? alerts.map((g) => {
        const r = stock[g.id];
        const out = r.stock <= 0;
        return '<div class="list-row"><div class="grow"><div class="t1">' + g.name + '</div>' +
          '<div class="t2">المتوفر: ' + U.formatNumber(r.stock, 1) + ' م² — حد التنبيه: ' + r.min + '</div></div>' +
          '<span class="chip ' + (out ? 'chip--danger' : 'chip--warning') + '">' + (out ? 'نفد' : 'منخفض') + '</span></div>';
      }).join('')
      : '<p class="card__sub">المخزون بحالة جيدة</p>';

    /* أحدث المشاريع */
    const recent = projects.slice().sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || '')).slice(0, 5);
    $('dashRecent').innerHTML = recent.length
      ? recent.map((p) =>
        '<div class="list-row"><div class="grow"><div class="t1">' + U.esc(p.name) + '</div>' +
        '<div class="t2">' + U.formatDate(p.savedAt) + (p.clientName ? ' · ' + U.esc(p.clientName) : '') + '</div></div>' +
        '<strong style="font-size:.78rem">' + U.formatNumber(p.grandTotal, 0) + '</strong> ' + statusChip(p) + '</div>'
      ).join('')
      : '<div class="empty-state"><i class="bi bi-folder-plus"></i><p>لا توجد مشاريع بعد — ابدأ بعرض سعر واحفظه كمشروع</p>' +
        '<button class="btn btn--primary btn--sm" data-view="calculator">إنشاء عرض جديد</button></div>';
  }

  function updateNavCounts() {
    $('navProjectsCount').textContent = S.getProjects().length;
  }

  /* ── ربط الأحداث ────────────────────────────────────────────────────────── */
  $('addItemBtn').onclick = addOrUpdateItem;
  $('quickDimsBtn').onclick = openQuickDims;
  $('cancelEditBtn').onclick = cancelEdit;

  ['itemWidth', 'itemHeight', 'itemQty'].forEach((id) => $(id).addEventListener('input', () => { autoArea(); if (mode === 'workshop') { genDescription(); renderLivePanel(); } }));
  ['itemDivs', 'itemDivDir', 'itemLeaves'].forEach((id) => $(id).addEventListener('input', () => { if (mode === 'workshop') { genDescription(); renderLivePanel(); } }));
  ['itemPrice', 'itemBarPrice'].forEach((id) => $(id).addEventListener('input', () => { if (mode === 'workshop') renderLivePanel(); }));

  /* أسعار القطاعات في النموذج: تحديث حي + حفظ تلقائي كافتراضي للنظام */
  $('profilePricesGrid').addEventListener('input', (e) => {
    const inp = e.target.closest('[data-profile-key]');
    if (!inp) return;
    const all = { ...(S.getSettings().profilePrices || {}) };
    const sys = { ...(all[activeSystem] || {}) };
    sys[inp.dataset.profileKey] = U.parseNumber(inp.value) || '';
    all[activeSystem] = sys;
    S.patchSettings({ profilePrices: all });
    renderLivePanel();
  });
  $('itemGlassEnabled').addEventListener('change', () => { if (mode === 'workshop') { genDescription(); suggestPrice(); renderLivePanel(); } });

  /* نوع الزجاج والألوان: إظهار حقل الكتابة اليدوية عند «آخر…» وتحديث الوصف */
  [['itemGlassType', 'itemGlassTypeCustom'], ['itemColorOut', 'itemColorOutCustom'], ['itemColorIn', 'itemColorInCustom']].forEach(([selId, customId]) => {
    $(selId).addEventListener('change', () => {
      const custom = $(selId).value === '__custom';
      $(customId).classList.toggle('hidden', !custom);
      if (custom) $(customId).focus();
      genDescription();
    });
    $(customId).addEventListener('input', genDescription);
  });

  /* إدخال سريع بـ Enter */
  ['itemWidth', 'itemHeight', 'itemQty', 'itemArea', 'itemPrice', 'itemBarPrice'].forEach((id) => {
    $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); addOrUpdateItem(); } });
  });

  /* بيانات العرض → الحاسبة (الهاتف والآيبان يُحفظان كافتراضي للعروض القادمة) */
  [['clientName', 'clientName'], ['offerNum', 'offerNum'], ['repPhone', 'repPhone'], ['offerDate', 'offerDate'], ['ibanInput', 'iban']].forEach(([id, key]) => {
    $(id).addEventListener('input', (e) => {
      C.setQuoteData({ [key]: e.target.value });
      if (key === 'repPhone') S.patchSettings({ lastRepPhone: e.target.value.trim() });
      if (key === 'iban') S.patchSettings({ lastIban: e.target.value.trim() });
      autoSave();
    });
  });

  /* رقم عرض تلقائي: EI-سنةشهر-تسلسل (قابل للتعديل) */
  function genOfferNum() {
    const seq = (Number(S.getSettings().offerSeq) || 0) + 1;
    S.patchSettings({ offerSeq: seq });
    const d = new Date();
    return 'EI-' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(seq).padStart(3, '0');
  }

  /* تعبئة افتراضيات العرض: الهاتف والآيبان المحفوظان + رقم عرض جديد إن لم يوجد */
  function fillQuoteDefaults() {
    const st = S.getSettings();
    if (!$('repPhone').value && st.lastRepPhone) { $('repPhone').value = st.lastRepPhone; C.setQuoteData({ repPhone: st.lastRepPhone }); }
    if (!$('ibanInput').value && st.lastIban) { $('ibanInput').value = st.lastIban; C.setQuoteData({ iban: st.lastIban }); }
    if (!$('offerNum').value) { const n = genOfferNum(); $('offerNum').value = n; C.setQuoteData({ offerNum: n }); }
  }

  $('openInvoiceBtn').onclick = () => openInvoice(false);
  $('openCutsBtn').onclick = () => showView('cuts');
  $('clientFileBtn').onclick = openClientFile;
  $('waShareBtn').onclick = shareWhatsApp;
  $('saveProjectBtn').onclick = saveProject;
  $('saveProjectBtn2').onclick = saveProject;

  $('clearWorkBtn').onclick = async () => {
    if (!C.getItems().length) return;
    const ok = await U.confirm({ title: 'مسح العمل الحالي', message: 'سيُمسح كل بنود العرض الحالي. متابعة؟', confirmText: 'مسح', danger: true });
    if (!ok) return;
    C.clearItems();
    S.remove(S.KEYS.AUTO_SAVE);
    renderItems();
    cancelEdit();
    U.notify('تم مسح العمل الحالي', 'success');
  };

  $('newQuoteBtn').onclick = async () => {
    if (C.getItems().length) {
      const ok = await U.confirm({ title: 'عرض جديد', message: 'العمل الحالي محفوظ تلقائياً — هل تريد البدء بعرض جديد فارغ؟', confirmText: 'عرض جديد' });
      if (!ok) return;
      C.clearItems();
      C.setQuoteData({ clientName: '', offerNum: '', repPhone: '', iban: '' });
      ['clientName', 'offerNum', 'repPhone', 'ibanInput'].forEach((id) => { $(id).value = ''; });
      S.remove(S.KEYS.AUTO_SAVE);
      fillQuoteDefaults(); /* رقم عرض جديد + الهاتف والآيبان المحفوظان */
      renderItems();
    }
    showView('calculator');
  };

  $('invBackBtn').onclick = () => showView(returnView);
  $('invPrintBtn').onclick = () => window.print();
  $('invQuoteModeBtn').onclick = () => { invoiceMerged = !invoiceMerged; renderInvoice(); };
  $('printCutsBtn').onclick = () => { showView('cuts'); setTimeout(() => window.print(), 100); };
  $('printGlassBtn').onclick = () => { showView('glass'); setTimeout(() => window.print(), 100); };

  /* ── الإقلاع ────────────────────────────────────────────────────────────── */
  function init() {
    buildSysGrid();
    setMode();
    $('offerDate').value = new Date().toISOString().split('T')[0];
    C.setMinAreaEnabled(!!S.getSettings().minArea);
    restoreAutoSave();
    fillQuoteDefaults();
    renderItems();
    updateNavCounts();
    renderDashboard();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
/* v12.2 — helpers + تنقل محسّن */
