/**
 * Glass System v2 — نظام إدارة الزجاج
 * ─────────────────────────────────────────────────────────────────────────────
 * الإصلاحات في v2:
 *   ✅ إزالة الحلقة اللانهائية في MutationObserver (debounce بـ flag + timeout)
 *   ✅ إصلاح توقيت patch لـ renderItemsTable (يُعاد المحاولة حتى يتوفر window.UI)
 *   ✅ فصل renderGlassInventory عن المراقب (لا يُستدعى من داخل observer)
 *   ✅ إضافة لوني الزجاج الداخلي والخارجي
 *
 * لا يُعدَّل أي كود للألومنيوم أو القص — هذا الملف إضافة مستقلة.
 * ─────────────────────────────────────────────────────────────────────────────
 */
(function () {
  'use strict';

  /* ── Logger مشروط — لا يظهر في الإنتاج ── */
  var _isDev = (typeof window !== 'undefined' && window.location &&
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'));
  var _log = { warn: function() {}, error: function() {} };
  if (_isDev) {
    _log.warn  = Function.prototype.bind.call(console.warn,  console);
    _log.error = Function.prototype.bind.call(console.error, console);
  }

  /* ══════════════════════════════════════════════════════════════════════════
     1. ثوابت وبيانات
     ══════════════════════════════════════════════════════════════════════════ */

  const CLEARANCE_PER_SIDE = {
    sliding:     3.5,
    casement:    3.0,
    pushout:     3.0,
    fixed:       2.5,
    divided:     3.5,
    door:        4.0,
    handrail:    null,
    structure:   2.0,
    curtainwall: 2.0,
  };

  const GLASS_TYPES = [
    { id: 'clear6',     name: 'شفاف 6 مم',       thickness: 6,  defaultPrice: 80  },
    { id: 'sekurit10',  name: 'سيكوريت 10 مم',    thickness: 10, defaultPrice: 160 },
    { id: 'double24',   name: 'دبل جلاس 24 مم',   thickness: 24, defaultPrice: 320 },
    { id: 'reflective', name: 'عاكس',             thickness: 6,  defaultPrice: 140 },
    { id: 'frosted',    name: 'فروستد',            thickness: 6,  defaultPrice: 100 },
    { id: 'bronze',     name: 'برونز',             thickness: 6,  defaultPrice: 110 },
  ];

  /** ألوان الزجاج المتاحة (داخلي / خارجي) */
  const GLASS_COLORS = [
    { id: 'clear',      name: 'شفاف',          hex: '#e8f4f8' },
    { id: 'bronze',     name: 'برونز',          hex: '#c8a96e' },
    { id: 'dark_grey',  name: 'رمادي غامق',     hex: '#5a5a5a' },
    { id: 'light_grey', name: 'رمادي فاتح',     hex: '#b0b8c1' },
    { id: 'blue',       name: 'أزرق',            hex: '#4a90d9' },
    { id: 'green',      name: 'أخضر',            hex: '#5a8a5a' },
    { id: 'gold',       name: 'ذهبي عاكس',      hex: '#d4a829' },
    { id: 'silver',     name: 'فضي عاكس',       hex: '#c0c0c0' },
  ];

  // يُطابق AppStorage.KEYS.GLASS_INV — لا تغيّر هذه القيمة
  var GLASS_INV_KEY = 'glass_inv_v1';
  let glassStock = {};

  function parseNumber(value, fallback = 0) {
    const result = Number(value);
    return Number.isFinite(result) ? result : fallback;
  }

  function toFixedNumber(value, digits = 2) {
    return Number(parseNumber(value).toFixed(digits));
  }

  function getGlassTypeDef(id) {
    return GLASS_TYPES.find((glass) => glass.id === id) || GLASS_TYPES[0];
  }

  function getGlassColorDef(id) {
    return GLASS_COLORS.find((color) => color.id === id) || GLASS_COLORS[0];
  }

  function updateGlassRecord(id, updates) {
    _ensureGlass(id);
    glassStock[id] = Object.assign({}, glassStock[id], updates);
    saveGlassStock();
    renderGlassInventory();
  }

  /* ══════════════════════════════════════════════════════════════════════════
     2. خوارزمية الحساب
     ══════════════════════════════════════════════════════════════════════════ */

  function calcGlassArea(widthCm, heightCm, sysId) {
    const clrPerSide = CLEARANCE_PER_SIDE[sysId];
    if (clrPerSide === null || clrPerSide === undefined) return 0;
    const effectiveW = Math.max(0, parseNumber(widthCm) - clrPerSide * 2);
    const effectiveH = Math.max(0, parseNumber(heightCm) - clrPerSide * 2);
    return (effectiveW * effectiveH) / 10000;
  }

  function getSysId(item) {
    const uid = item?.unit?.id ?? item?.unit ?? '';
    return CLEARANCE_PER_SIDE.hasOwnProperty(uid) ? uid : 'fixed';
  }

  function getGlassData(item) {
    if (!item || !item.width || !item.height) return null;
    const sysId = getSysId(item);
    if (CLEARANCE_PER_SIDE[sysId] === null) return null;

    const clrPerSide   = CLEARANCE_PER_SIDE[sysId] ?? 3.0;
    const widthCm      = parseNumber(item.width);
    const heightCm     = parseNumber(item.height);
    const qty          = Math.max(1, parseNumber(item.qty, 1));
    const glassTypeId  = item.glassType || 'clear6';
    const innerColorId = item.glassInnerColor || 'clear';
    const outerColorId = item.glassOuterColor || 'clear';
    const glassTypeDef = getGlassTypeDef(glassTypeId);
    const innerColor   = getGlassColorDef(innerColorId);
    const outerColor   = getGlassColorDef(outerColorId);

    const areaPerPiece = calcGlassArea(widthCm, heightCm, sysId);
    const totalArea    = areaPerPiece * qty;

    return {
      area:             toFixedNumber(areaPerPiece, 3),
      totalArea:        toFixedNumber(totalArea, 3),
      glassType:        glassTypeId,
      glassTypeName:    glassTypeDef.name,
      glassThickness:   glassTypeDef.thickness,
      clearancePerSide: clrPerSide,
      effectiveW:       toFixedNumber(Math.max(0, widthCm - clrPerSide * 2), 1),
      effectiveH:       toFixedNumber(Math.max(0, heightCm - clrPerSide * 2), 1),
      qty,
      innerColorId,
      innerColorName:   innerColor.name,
      innerColorHex:    innerColor.hex,
      outerColorId,
      outerColorName:   outerColor.name,
      outerColorHex:    outerColor.hex,
    };
  }

  function calcProjectGlassNeeds() {
    var items = (window.Calculator && window.Calculator.getItems) ? (window.Calculator.getItems() || []) : [];
    var needs = {};
    items.forEach(function (item) {
      var gd = getGlassData(item);
      if (!gd || gd.totalArea <= 0) return;
      needs[gd.glassType] = toFixedNumber((needs[gd.glassType] || 0) + gd.totalArea, 3);
    });
    return needs;
  }

  /* ══════════════════════════════════════════════════════════════════════════
     3. التخزين
     ══════════════════════════════════════════════════════════════════════════ */

  function loadGlassStock() {
    glassStock = {};
    try {
      // استخدم AppStorage إذا كان متاحاً (يدعم التحقق والتنظيف التلقائي)
      var storage = window.AppStorage;
      var raw;
      if (storage) {
        raw = storage.get(GLASS_INV_KEY, null);
        // تحقق من صحة البيانات باستخدام المدقق المُحسَّن
        if (raw) {
          glassStock = storage.validateGlassStock ? storage.validateGlassStock(raw) : (raw || {});
        }
      } else {
        var rawStr = localStorage.getItem(GLASS_INV_KEY);
        if (rawStr) glassStock = JSON.parse(rawStr) || {};
      }
    } catch (e) {
      _log.warn('[GLASS] failed to load stock', e);
      glassStock = {};
    }

    // تهيئة الأنواع غير الموجودة بقيم افتراضية
    GLASS_TYPES.forEach(function (g) {
      if (!glassStock[g.id]) {
        glassStock[g.id] = { stock: 0, min: 10, price: g.defaultPrice };
      } else {
        // تأكد من صحة القيم الموجودة
        var r = glassStock[g.id];
        if (typeof r.stock !== 'number' || !isFinite(r.stock)) r.stock = 0;
        if (typeof r.min   !== 'number' || !isFinite(r.min))   r.min   = 10;
        if (typeof r.price !== 'number' || !isFinite(r.price) || r.price <= 0) r.price = g.defaultPrice;
      }
    });
  }

  function saveGlassStock() {
    try {
      var storage = window.AppStorage;
      if (storage) {
        var ok = storage.set(GLASS_INV_KEY, glassStock);
        if (!ok) _log.warn('[GLASS] AppStorage.set failed for glass stock');
        return ok;
      }
      // احتياطي مباشر
      localStorage.setItem(GLASS_INV_KEY, JSON.stringify(glassStock));
      return true;
    } catch (e) {
      _log.warn('[GLASS] failed to save stock', e);
      return false;
    }
  }

  /* ══════════════════════════════════════════════════════════════════════════
     4. تصيير قسم مخزون الزجاج
     ══════════════════════════════════════════════════════════════════════════ */

  // ── حماية: لا نُعيد رسم المخزون إذا كان الرسم جارياً ─────────────────────
  var _glassInvRendering = false;

  function renderGlassInventory() {
    if (_glassInvRendering) return;
    _glassInvRendering = true;
    try {
      _doRenderGlassInventory();
    } finally {
      _glassInvRendering = false;
    }
  }

  function _doRenderGlassInventory() {
    var container = document.getElementById('glassInvSection');
    if (!container) return;

    var needs      = calcProjectGlassNeeds();
    var totalNeed  = 0;
    var totalStock = 0;
    Object.keys(needs).forEach(function (k) { totalNeed  += needs[k]; });
    GLASS_TYPES.forEach(function (g)  { totalStock += (glassStock[g.id] || {}).stock || 0; });

    const anyLow = GLASS_TYPES.some(function (g) {
      const record = glassStock[g.id] || {};
      const available = parseNumber(record.stock);
      const minimum = parseNumber(record.min, 10);
      const needed = parseNumber(needs[g.id]);
      return available <= minimum || (needed > 0 && available < needed);
    });

    let html = '<div class="inv-win-section" id="invSec-glass">'
      + '<div class="inv-win-header" style="border-bottom-color:#2563eb">'
      + '<div class="inv-win-header-left">'
      + '<div class="inv-win-icon" style="background:rgba(96,165,250,.15);color:#2563eb;border:1px solid rgba(96,165,250,.3);font-size:1.3rem">🪟</div>'
      + '<div>'
      + '<div class="inv-win-name" style="color:#1d4ed8">مخزون الزجاج</div>'
      + '<div class="inv-win-desc">كميات الزجاج بالمتر المربع — الاحتياجات تُحسب تلقائياً من المشروع الحالي</div>'
      + '</div></div>'
      + '<div class="inv-win-actions">'
      + (anyLow ? '<span class="inv-low-badge">⚠ تحقق من المخزون</span>' : '')
      + '<span class="inv-sec-total" style="background:rgba(37,99,235,.1);border-color:rgba(37,99,235,.3);color:#1d4ed8">'
      + totalStock.toFixed(1) + ' م²</span>'
      + '</div></div>'
      + '<div class="inv-table-wrap"><div class="inv-tbl-scroll"><table class="inv-tbl">'
      + '<thead><tr>'
      + '<th>#</th><th>نوع الزجاج</th><th>المتوفر (م²)</th>'
      + '<th style="color:#1d4ed8">المطلوب للمشروع</th>'
      + '<th>الحد الأدنى</th><th>الحالة</th><th>السعر/م²</th><th>إجراء</th>'
      + '</tr></thead><tbody>';

    GLASS_TYPES.forEach(function (g, i) {
      const record = glassStock[g.id] || { stock: 0, min: 10, price: g.defaultPrice };
      const avail  = toFixedNumber(record.stock, 2);
      const min    = toFixedNumber(record.min ?? 10, 2);
      const price  = toFixedNumber(record.price ?? g.defaultPrice, 2);
      const needed = toFixedNumber(needs[g.id], 2);

      let stCls = 'is-ok';
      let stLabel = 'متوفر';
      if (avail <= 0) {
        stCls = 'is-empty'; stLabel = 'نفذ';
      } else if (needed > 0 && avail < needed) {
        stCls = 'is-low'; stLabel = 'غير كافٍ';
      } else if (avail <= min) {
        stCls = 'is-low'; stLabel = 'منخفض';
      } else {
        stCls = 'is-ok'; stLabel = 'متوفر';
      }

      var needCell = needed > 0
        ? '<strong style="color:' + (avail >= needed ? '#0d7a45' : '#ba1a1a') + '">' + needed.toFixed(2) + ' م²</strong>'
        : '<span style="color:var(--md-outline,#6f8578)">—</span>';

      html += '<tr>'
        + '<td>' + (i + 1) + '</td>'
        + '<td><span class="inv-piece-name" style="color:#1d4ed8">' + g.name + '</span>'
        + '<span class="inv-price-sub">سماكة ' + g.thickness + ' مم</span></td>'
        + '<td><div class="inv-stock-wrap">'
        + '<button type="button" class="inv-qty-btn inv-qty-sub" data-action="adjust-stock" data-glass-id="' + g.id + '" data-delta="-1"><i class="bi bi-dash"></i></button>'
        + '<input type="number" class="inv-stock-input" value="' + avail + '" min="0" step="0.5"'
        + ' data-action="set-stock" data-glass-id="' + g.id + '" style="width:70px">'
        + '<button type="button" class="inv-qty-btn inv-qty-add" data-action="adjust-stock" data-glass-id="' + g.id + '" data-delta="1"><i class="bi bi-plus"></i></button>'
        + '<span class="inv-stock-unit">م²</span></div></td>'
        + '<td style="text-align:center">' + needCell + '</td>'
        + '<td><input type="number" class="inv-min-input" value="' + min + '" min="0" step="0.5"'
        + ' data-action="set-min" data-glass-id="' + g.id + '"></td>'
        + '<td><span class="inv-status ' + stCls + '">' + stLabel + '</span></td>'
        + '<td><div style="display:flex;align-items:center;gap:.25rem">'
        + '<input type="number" class="inv-stock-input" value="' + price + '" min="0" step="1"'
        + ' data-action="set-price" data-glass-id="' + g.id + '" style="width:68px">'
        + '<span class="inv-stock-unit">ر.س</span></div></td>'
        + '<td><button type="button" class="button button--ghost btn-sm" title="خصم الكمية المطلوبة"'
        + ' data-action="deduct" data-glass-id="' + g.id + '">'
        + '<i class="bi bi-arrow-down-circle-fill"></i></button></td>'
        + '</tr>';
    });

    html += '</tbody></table></div>'
      + '<div class="inv-sec-footer">'
      + '<span>إجمالي الزجاج المطلوب للمشروع</span>'
      + '<strong style="color:#1d4ed8">' + totalNeed.toFixed(2) + ' م²</strong>'
      + '</div></div>'
      + '<div style="padding:.6rem 1rem;background:rgba(37,99,235,.06);border:1px solid rgba(37,99,235,.18);'
      + 'border-top:none;border-radius:0 0 12px 12px;display:flex;gap:.5rem;flex-wrap:wrap;align-items:center">'
      + '<button type="button" class="button button--ghost btn-sm" style="color:#1d4ed8;border-color:rgba(37,99,235,.35)"'
      + ' data-action="deduct-all">'
      + '<i class="bi bi-arrow-down-circle-fill"></i> خصم الكل من المشروع</button>'
      + '<button type="button" class="button button--ghost btn-sm" data-action="refresh-needs">'
      + '<i class="bi bi-arrow-clockwise"></i> تحديث الاحتياجات</button>'
      + '</div>'; 

    container.innerHTML = html;
    _updateGlassSummaryPanelFull(needs);
  }

  /* ══════════════════════════════════════════════════════════════════════════
     5. إجراءات مخزون الزجاج
     ══════════════════════════════════════════════════════════════════════════ */

  function _ensureGlass(id) {
    var g = getGlassTypeDef(id);
    if (!glassStock[id]) glassStock[id] = { stock: 0, min: 10, price: g.defaultPrice };
  }

  window.glassSetStock = function (id, val) {
    updateGlassRecord(id, { stock: Math.max(0, parseNumber(val)) });
  };

  window.glassAdjustStock = function (id, delta) {
    _ensureGlass(id);
    updateGlassRecord(id, { stock: Math.max(0, (glassStock[id].stock || 0) + parseNumber(delta)) });
  };

  window.glassSetMin = function (id, val) {
    updateGlassRecord(id, { min: Math.max(0, parseNumber(val)) });
  };

  window.glassSetPrice = function (id, val) {
    updateGlassRecord(id, { price: Math.max(0, parseNumber(val)) });
  };
  window.glassDeductStock = function (id) {
    const needs = calcProjectGlassNeeds();
    const needed = toFixedNumber(needs[id], 2);
    const glassName = getGlassTypeDef(id).name || id;
    if (needed <= 0) {
      _toast('لا يوجد احتياج من ' + glassName + ' في المشروع', 'warning');
      return;
    }
    _ensureGlass(id);
    const avail = parseNumber(glassStock[id].stock);
    if (avail < needed) {
      _toast('⚠ مطلوب ' + needed.toFixed(2) + ' م² — متوفر ' + avail.toFixed(2) + ' م² — نقص ' + (needed - avail).toFixed(2) + ' م²', 'warning');
    }
    updateGlassRecord(id, { stock: Math.max(0, avail - needed) });
    if (avail >= needed) _toast('تم خصم ' + needed.toFixed(2) + ' م² من ' + glassName, 'success');
  };
  window.glassDeductAll = function () {
    const needs = calcProjectGlassNeeds();
    const total = Object.values(needs).reduce(function (sum, value) { return sum + parseNumber(value); }, 0);
    if (total <= 0) {
      _toast('لا توجد بنود زجاج في المشروع الحالي', 'warning');
      return;
    }

    const shortages = [];
    Object.keys(needs).forEach(function (id) {
      const needed = parseNumber(needs[id]);
      _ensureGlass(id);
      const avail = parseNumber(glassStock[id].stock);
      if (avail < needed) {
        const gn = getGlassTypeDef(id).name || id;
        shortages.push(gn + ': نقص ' + (needed - avail).toFixed(2) + ' م²');
      }
      glassStock[id].stock = Math.max(0, avail - needed);
    });

    saveGlassStock();
    renderGlassInventory();
    _toast('تم خصم جميع احتياجات الزجاج من المخزون', 'success');
    if (shortages.length) {
      setTimeout(function () { _toast('⚠ ' + shortages.join(' | '), 'warning'); }, 700);
    }
  };
  window.glassRefreshNeeds = function () {
    renderGlassInventory();
    _scheduleAppendColumns();
  };

  function _toast(msg, type) {
    if (typeof window.invShowToast === 'function') { window.invShowToast(msg, type || 'success'); return; }
    if (window.Utils && window.Utils.showNotification) { window.Utils.showNotification(msg, type || 'success'); }
  }

  /* ══════════════════════════════════════════════════════════════════════════
     6. عمود الزجاج في جدول البنود — آمن من الحلقات
     ══════════════════════════════════════════════════════════════════════════ */

  // ── الحماية الرئيسية: mutex بسيط يمنع التداخل ──────────────────────────
  var _colBusy    = false;
  var _colPending = false;

  /** جدوِل appendGlassColumns بأمان — لا تُشغّلها إذا كانت تعمل */
  function _scheduleAppendColumns() {
    if (_colBusy) { _colPending = true; return; }
    _colBusy = true;
    _colPending = false;
    setTimeout(function () {
      try { _doAppendGlassColumns(); } catch (e) { _log.warn('[GLASS] appendColumns failed', e); }
      _colBusy = false;
      if (_colPending) { _colPending = false; _scheduleAppendColumns(); }
    }, 0);
  }

  function _doAppendGlassColumns() {
    var items = window.Calculator ? window.Calculator.getItems() : [];
    var tbody = document.getElementById('itemsBody');
    if (!tbody) return;

    tbody.querySelectorAll('tr').forEach(function (row, idx) {
      Array.from(row.querySelectorAll('td.glass-col')).forEach(function (td) { td.remove(); });
      var tds = row.querySelectorAll('td');
      if (!tds.length) return;

      // أدرج قبل عمود "الإجمالي" (العمود ما قبل الأخير)
      var beforeLast = tds[tds.length - 2];
      var item = items[idx];
      var gd   = item ? getGlassData(item) : null;

      var td = document.createElement('td');
      td.className = 'glass-col';
      td.style.cssText = 'text-align:center;font-size:.82rem;'
        + 'background:transparent;'
        + 'border-right:1px solid var(--md-outline-variant,#bfcfc4);'
        + 'border-left:1px solid var(--md-outline-variant,#bfcfc4);'
        + 'min-width:90px;';

      if (gd && gd.totalArea > 0) {
        td.innerHTML = '<strong style="color:var(--md-on-surface,#0f1f14)">' + gd.totalArea.toFixed(2) + '</strong>'
          + '<small style="display:block;font-size:.6rem;color:#6f8578;margin-top:1px">' + gd.glassTypeName + '</small>'
          + '<div style="display:flex;gap:3px;justify-content:center;margin-top:3px">'
          + '<span title="داخلي: ' + gd.innerColorName + '" style="width:14px;height:14px;border-radius:3px;border:1px solid rgba(0,0,0,.2);background:' + gd.innerColorHex + ';display:inline-block;cursor:default"></span>'
          + '<span title="خارجي: ' + gd.outerColorName + '" style="width:14px;height:14px;border-radius:3px;border:1px solid rgba(0,0,0,.2);background:' + gd.outerColorHex + ';display:inline-block;cursor:default"></span>'
          + '</div>';
      } else {
        td.innerHTML = '<span style="color:var(--md-outline,#6f8578);font-size:.72rem">—</span>';
      }

      if (beforeLast) row.insertBefore(td, beforeLast);
      else row.appendChild(td);
    });
  }

  /* ══════════════════════════════════════════════════════════════════════════
     7. تصحيح renderItemsTable — آمن من التكرار
     ══════════════════════════════════════════════════════════════════════════ */

  /**
   * يحاول تصحيح window.UI.renderItemsTable.
   * يُعاد المحاولة حتى 10 مرات كل ثانية حتى يتوفر window.UI.
   */
  var _patchAttempts = 0;
  function _tryPatchRenderItemsTable() {
    var origFn = window.UI && window.UI.renderItemsTable;
    if (!origFn) {
      if (++_patchAttempts < 10) { setTimeout(_tryPatchRenderItemsTable, 1000); }
      return;
    }
    if (origFn._glassPatched) return; // تم التصحيح مسبقاً

    var wrapped = function () {
      try { origFn.apply(this, arguments); } catch (e) { _log.warn('[GLASS] origFn failed', e); }
      // نستخدم _scheduleAppendColumns لضمان عدم التداخل
      _scheduleAppendColumns();
    };
    if (origFn._cutPatched) wrapped._cutPatched = true;
    wrapped._glassPatched = true;
    window.UI.renderItemsTable = wrapped;
  }

  /* ══════════════════════════════════════════════════════════════════════════
     8. MutationObserver — آمن من الحلقات اللانهائية
     ══════════════════════════════════════════════════════════════════════════ */

  var _observerDebounceTimer = null;

  function _observeItemsTable() {
    var tbody = document.getElementById('itemsBody');
    if (!tbody || tbody._glassObserver) return;

    tbody._glassObserver = new MutationObserver(function (mutations) {
      // تجاهل التغييرات التي أحدثناها نحن (glass-col)
      var externalChange = mutations.some(function (m) {
        return Array.from(m.addedNodes).some(function (n) {
          return !(n.classList && n.classList.contains('glass-col'));
        }) || Array.from(m.removedNodes).some(function (n) {
          return !(n.classList && n.classList.contains('glass-col'));
        });
      });
      if (!externalChange) return;

      // debounce: لا تُشغّل أكثر من مرة كل 150ms
      if (_observerDebounceTimer) clearTimeout(_observerDebounceTimer);
      _observerDebounceTimer = setTimeout(function () {
        _observerDebounceTimer = null;
        _scheduleAppendColumns();
        // تحديث المخزون مؤجل لمدة أطول لتجنب تحديث متكرر
        setTimeout(function () { try { renderGlassInventory(); } catch (e) {} }, 300);
      }, 150);
    });

    tbody._glassObserver.observe(tbody, { childList: true, subtree: false }); // subtree:false أكثر أماناً
  }

  /* ══════════════════════════════════════════════════════════════════════════
     9. ربط نوع الزجاج والألوان على البند عند الإضافة
     ══════════════════════════════════════════════════════════════════════════ */

  function _hookAddItemBtn() {
    var btn = document.getElementById('addItemBtn');
    if (!btn || btn._glassHooked) return;
    btn._glassHooked = true;
    btn.addEventListener('click', function () {
      setTimeout(function () {
        try {
          var items = window.Calculator ? window.Calculator.getItems() : [];
          if (!items.length) return;
          var last = items[items.length - 1];
          var typeEl       = document.getElementById('itemGlassType');
          var innerColorEl = document.getElementById('itemGlassInnerColor');
          var outerColorEl = document.getElementById('itemGlassOuterColor');
          if (typeEl       && typeEl.value)       last.glassType       = typeEl.value;
          if (innerColorEl && innerColorEl.value)  last.glassInnerColor = innerColorEl.value;
          if (outerColorEl && outerColorEl.value)  last.glassOuterColor = outerColorEl.value;
          _scheduleAppendColumns();
          setTimeout(renderGlassInventory, 200);
        } catch (e) {}
      }, 150);
    });
  }

  function _hookQuickAddSync() {
    ['quickAddGlassType', 'quickAddInnerColor', 'quickAddOuterColor'].forEach(function (srcId) {
      var el = document.getElementById(srcId);
      if (!el || el._glassSyncHooked) return;
      el._glassSyncHooked = true;
      var targetId = srcId
        .replace('quickAddGlassType',    'itemGlassType')
        .replace('quickAddInnerColor',   'itemGlassInnerColor')
        .replace('quickAddOuterColor',   'itemGlassOuterColor');
      el.addEventListener('change', function () {
        var t = document.getElementById(targetId);
        if (t) t.value = el.value;
        // مزامنة select المرئي أيضاً
        if (targetId === 'itemGlassType') {
          var vis = document.getElementById('itemGlassTypeSelect');
          if (vis) vis.value = el.value;
        }
      });
    });
  }

  function _bindInventoryActions() {
    var container = document.getElementById('glassInvSection');
    if (!container || container._glassActionsBound) return;
    container._glassActionsBound = true;

    container.addEventListener('click', function (event) {
      var target = event.target.closest('[data-action]');
      if (!target) return;
      event.preventDefault();
      var action = target.dataset.action;
      var id = target.dataset.glassId;
      if (action === 'adjust-stock' && id) {
        var delta = parseNumber(target.dataset.delta) || 0;
        window.glassAdjustStock(id, delta);
      }
      if (action === 'deduct' && id) {
        window.glassDeductStock(id);
      }
      if (action === 'deduct-all') {
        window.glassDeductAll();
      }
      if (action === 'refresh-needs') {
        window.glassRefreshNeeds();
      }
    });

    container.addEventListener('change', function (event) {
      var input = event.target.closest('[data-action="set-stock"], [data-action="set-price"], [data-action="set-min"]');
      if (!input) return;
      var id = input.dataset.glassId;
      if (!id) return;
      if (input.dataset.action === 'set-stock') window.glassSetStock(id, input.value);
      if (input.dataset.action === 'set-price') window.glassSetPrice(id, input.value);
      if (input.dataset.action === 'set-min') window.glassSetMin(id, input.value);
    });
  }

  function _hookVisibleGlassSelects() {
    var mappings = [
      { visual: 'itemGlassTypeSelect', hidden: 'itemGlassType' },
      { visual: 'itemGlassInnerColorSel', hidden: 'itemGlassInnerColor', dotId: 'innerColorDot' },
      { visual: 'itemGlassOuterColorSel', hidden: 'itemGlassOuterColor', dotId: 'outerColorDot' }
    ];
    mappings.forEach(function (map) {
      var sel = document.getElementById(map.visual);
      if (!sel || sel._glassVisibleHooked) return;
      sel._glassVisibleHooked = true;
      sel.addEventListener('change', function () {
        var hidden = document.getElementById(map.hidden);
        if (hidden) hidden.value = sel.value;
        if (map.dotId) {
          var dot = document.getElementById(map.dotId);
          if (dot) dot.style.background = sel.options[sel.selectedIndex]?.dataset?.hex || '';
        }
      });
    });
  }

  /* ══════════════════════════════════════════════════════════════════════════
     10. كشف الزجاج للطباعة
     ══════════════════════════════════════════════════════════════════════════ */

  function buildGlassPrintTable() {
    var items = (window.Calculator && window.Calculator.getItems) ? (window.Calculator.getItems() || []) : [];
    var glassItems = items.map(function (item) {
      var gd = getGlassData(item);
      return gd ? { item: item, gd: gd } : null;
    }).filter(function (entry) { return entry; });

    if (!glassItems.length) return '';

    var rows = '';
    glassItems.forEach(function (entry, i) {
      var item = entry.item;
      var gd = entry.gd;
      rows += '<tr>'
        + '<td>' + (i + 1) + '</td>'
        + '<td style="text-align:right">' + _esc(item.description || '—') + '</td>'
        + '<td>' + gd.effectiveW.toFixed(1) + ' سم</td>'
        + '<td>' + gd.effectiveH.toFixed(1) + ' سم</td>'
        + '<td>' + gd.qty + '</td>'
        + '<td><strong>' + gd.area.toFixed(3) + '</strong></td>'
        + '<td><strong>' + gd.totalArea.toFixed(3) + '</strong></td>'
        + '<td>' + gd.glassTypeName + '</td>'
        + '<td><span style="display:inline-flex;align-items:center;gap:4px">'
        + '<span style="width:12px;height:12px;border-radius:3px;border:1px solid #ccc;background:' + gd.innerColorHex + ';display:inline-block"></span>'
        + gd.innerColorName + '</span></td>'
        + '<td><span style="display:inline-flex;align-items:center;gap:4px">'
        + '<span style="width:12px;height:12px;border-radius:3px;border:1px solid #ccc;background:' + gd.outerColorHex + ';display:inline-block"></span>'
        + gd.outerColorName + '</span></td>'
        + '</tr>';
    });

    var totalM2 = glassItems.reduce(function (sum, entry) {
      return sum + (entry.gd ? entry.gd.totalArea : 0);
    }, 0);

    return '<div class="gl-section">'
      + '<div class="gl-title"><span class="gl-icon">🪟</span> مقاسات الزجاج المطلوبة</div>'
      + '<table class="gl-tbl">'
      + '<thead><tr>'
      + '<th>#</th><th>الوصف</th><th>عرض الزجاج</th><th>ارتفاع الزجاج</th>'
      + '<th>الكمية</th><th>م²/قطعة</th><th>إجمالي م²</th><th>النوع</th>'
      + '<th>لون داخلي</th><th>لون خارجي</th>'
      + '</tr></thead>'
      + '<tbody>' + rows + '</tbody>'
      + '<tfoot><tr>'
      + '<td colspan="6" style="text-align:right;font-weight:700;background:#dbeafe">إجمالي مساحة الزجاج</td>'
      + '<td colspan="4" style="background:#dbeafe"><strong style="color:#1d4ed8">' + totalM2.toFixed(3) + ' م²</strong></td>'
      + '</tr></tfoot>'
      + '</table></div>';
  }

  function _openGlassWorksheetWindow() {
    var glassTable = buildGlassPrintTable();
    if (!glassTable) {
      _toast('لا توجد بنود زجاج لطباعتها', 'warning');
      return;
    }
    var qd   = window.Calculator ? window.Calculator.getQuoteData()   : {};
    var ci   = window.Calculator ? window.Calculator.getCompanyInfo() : {};
    var san  = window.Utils ? window.Utils.sanitizeHtml : _esc;
    var fmtD = window.Utils ? window.Utils.formatDate   : function (s) { return s || '—'; };

    var html = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n'
      + '<meta charset="UTF-8">\n'
      + '<title>كشف الزجاج — ' + _esc(qd.clientName || '') + '</title>\n'
      + '<style>\n'
      + '* { box-sizing:border-box;margin:0;padding:0 }\n'
      + 'body { font-family:"Cairo","Segoe UI",Tahoma,sans-serif;padding:20px;color:#0f1f14;font-size:13px }\n'
      + '.hdr { display:flex;justify-content:space-between;align-items:flex-start;padding-bottom:14px;border-bottom:3px solid #2563eb;margin-bottom:18px }\n'
      + '.co-name { font-size:20px;font-weight:900;color:#1d4ed8 }\n'
      + '.co-sub { font-size:11px;color:#6f8578;margin-top:3px }\n'
      + '.doc-title { font-size:18px;font-weight:800;color:#2563eb }\n'
      + '.doc-sub { font-size:11px;color:#6f8578;margin-top:3px }\n'
      + '.client-bar { background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;padding:10px 16px;margin-bottom:18px;display:flex;gap:28px;flex-wrap:wrap }\n'
      + '.client-bar span { font-size:12px }\n'
      + '.gl-section { margin-bottom:18px }\n'
      + '.gl-title { font-size:15px;font-weight:800;color:#1d4ed8;margin-bottom:10px;padding-right:10px;border-right:4px solid #2563eb;display:flex;align-items:center;gap:8px }\n'
      + '.gl-icon { font-size:18px }\n'
      + '.gl-tbl { width:100%;border-collapse:collapse }\n'
      + '.gl-tbl th { background:#dbeafe;color:#1d4ed8;font-weight:700;font-size:11px;padding:7px 8px;text-align:center;border:1px solid #bfdbfe }\n'
      + '.gl-tbl td { padding:6px 8px;text-align:center;border:1px solid #dbeafe;font-size:11px }\n'
      + '.gl-tbl tr:nth-child(even) td { background:#eff6ff }\n'
      + '.gl-tbl tfoot td { background:#dbeafe;font-weight:700;padding:7px 8px;border:1px solid #bfdbfe }\n'
      + '.foot { margin-top:20px;text-align:center;font-size:10px;color:#899a8f;padding-top:10px;border-top:1px solid #dbeafe }\n'
      + '@media print { body{padding:10px} .gl-tbl tr{page-break-inside:avoid} }\n'
      + '</style></head><body>\n'
      + '<div class="hdr"><div>'
      + '<div class="co-name">' + _esc(ci.name || '') + '</div>'
      + '<div class="co-sub">' + _esc(ci.nameEn || '') + (ci.commercialReg ? ' | س.ت: ' + ci.commercialReg : '') + '</div>'
      + '</div><div style="text-align:left">'
      + '<div class="doc-title">كشف الزجاج المطلوب</div>'
      + '<div class="doc-sub">التاريخ: ' + fmtD(qd.offerDate) + ' | رقم العرض: ' + _esc(qd.offerNum || '—') + '</div>'
      + '</div></div>\n'
      + '<div class="client-bar">'
      + '<span>العميل: <strong>' + _esc(qd.clientName || '—') + '</strong></span>'
      + '<span>هاتف: <strong>' + _esc(qd.repPhone || (ci.phone || '—')) + '</strong></span>'
      + '</div>\n'
      + glassTable
      + '<div class="foot">' + _esc(ci.name || '') + (ci.nameEn ? ' | ' + _esc(ci.nameEn) : '') + (ci.phone ? ' | ' + ci.phone : '') + '</div>'
      + '</body></html>';

    var win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
      setTimeout(function () { win.print(); }, 400);
    } else {
      _toast('السماح بالنوافذ المنبثقة مطلوب لطباعة كشف الزجاج', 'warning');
    }
  }

  function _hookWorkshopPrint() {
    var btn = document.getElementById('printWorkshopBtn');
    if (!btn || btn._glassWorkshopHooked) return;
    btn._glassWorkshopHooked = true;
    btn.addEventListener('click', function () {
      setTimeout(_openGlassWorksheetWindow, 500);
    });
  }

  function _esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  /* ══════════════════════════════════════════════════════════════════════════
     11. CSS
     ══════════════════════════════════════════════════════════════════════════ */

  function _injectCSS() {
    if (document.getElementById('glass-system-css')) return;
    var s = document.createElement('style');
    s.id = 'glass-system-css';
    s.textContent = [
      'th.glass-col-hdr{background:var(--md-surface-container-low,#f1f7f3)!important;color:var(--md-on-surface,#0f1f14)!important;font-weight:700;font-size:.79rem;border-right:1px solid var(--md-outline-variant,#bfcfc4)!important;border-left:1px solid var(--md-outline-variant,#bfcfc4)!important;}',
      'td.glass-col-cell{text-align:center;font-weight:600;color:var(--md-on-surface,#0f1f14);font-size:.82rem;border-right:1px solid var(--md-outline-variant,#bfcfc4)!important;border-left:1px solid var(--md-outline-variant,#bfcfc4)!important;}',
      '#glassInvSection{margin-top:1rem;}',
      '.glass-inv-card{background:var(--md-surface-container-low,#f1f7f3);border:1px solid var(--md-outline-variant,#bfcfc4);border-radius:10px;padding:.75rem 1rem;margin-bottom:.6rem;}',
      '.glass-inv-card .gi-name{font-weight:700;color:var(--md-on-surface,#0f1f14);font-size:.88rem;}',
      '.glass-inv-card .gi-stock{font-size:.82rem;color:#374151;}',
      '.glass-inv-card .gi-needed{font-size:.82rem;color:#6b7280;}',
      '.glass-inv-card.low-stock{border-color:#ef4444;background:rgba(239,68,68,.07);}',
      '.glass-inv-card.low-stock .gi-name{color:#dc2626;}',
      '.glass-color-dot{display:inline-block;width:13px;height:13px;border-radius:50%;border:1.5px solid rgba(0,0,0,.18);vertical-align:middle;margin-left:4px;}',
      '.glass-summary-panel{background:var(--md-surface-container-low,#f1f7f3);border:1px solid var(--md-outline-variant,#bfcfc4);border-radius:10px;padding:.65rem .9rem;margin-top:.5rem;}',
      '.glass-summary-panel .gs-title{font-weight:700;color:var(--md-on-surface,#0f1f14);font-size:.85rem;margin-bottom:.4rem;}',
      '.glass-summary-item{display:flex;justify-content:space-between;font-size:.8rem;color:#374151;padding:.15rem 0;}',
      '.glass-summary-item .gs-area{font-weight:600;color:var(--md-primary,#1b5e32);}',
      '@keyframes glass-pulse{0%,100%{opacity:1;transform:scale(1)}50%{opacity:.55;transform:scale(1.15)}}'
    ].join('');
    document.head.appendChild(s);
  }

  /* ══════════════════════════════════════════════════════════════════════════════
     12a. ربط قوي مع لوحة المخزون
     ══════════════════════════════════════════════════════════════════════════ */

  /**
   * يراقب inventoryPanel: عند إزالة "hidden" يُعيد رسم مخزون الزجاج تلقائياً.
   */
  function _watchInventoryPanel() {
    var panel = document.getElementById('inventoryPanel');
    if (!panel || panel._glassWatched) return;
    panel._glassWatched = true;
    var _wasHidden = panel.classList.contains('hidden');
    var _panelTimer = null;
    new MutationObserver(function () {
      var isHidden = panel.classList.contains('hidden');
      if (_wasHidden && !isHidden) {
        if (_panelTimer) clearTimeout(_panelTimer);
        _panelTimer = setTimeout(function () {
          _panelTimer = null;
          renderGlassInventory();
        }, 80);
      }
      _wasHidden = isHidden;
    }).observe(panel, { attributes: true, attributeFilter: ['class'] });
  }

  /**
   * يُحدِّث شارة التحذير على زر/رابط المخزون في شريط التنقل.
   * يُظهر عدد أنواع الزجاج ذات نقص.
   */
  function _updateGlassNavBadge() {
    var needs = calcProjectGlassNeeds();
    var shortCount = 0;
    GLASS_TYPES.forEach(function (g) {
      var avail  = (glassStock[g.id] || {}).stock || 0;
      var needed = needs[g.id] || 0;
      if (needed > 0 && avail < needed) shortCount++;
    });

    // أي زر/رابط يشير لصفحة المخزون أو لوحته
    var navBtns = document.querySelectorAll('a[href="Stock.html"], [aria-label*="مخزون"]');
    navBtns.forEach(function (btn) {
      var badge = btn.querySelector('.glass-nav-badge');
      if (shortCount > 0) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'glass-nav-badge';
          badge.style.cssText = 'display:inline-flex;align-items:center;justify-content:center;'
            + 'background:#ef4444;color:#fff;border-radius:999px;font-size:10px;font-weight:700;'
            + 'min-width:16px;height:16px;padding:0 3px;margin-right:4px;vertical-align:middle';
          btn.appendChild(badge);
        }
        badge.textContent = shortCount;
        badge.title = shortCount + ' نوع زجاج أقل من المطلوب';
      } else if (badge) {
        badge.remove();
      }
    });

    // نبضة حمراء على رأس قسم الزجاج داخل اللوحة
    var secIcon = document.querySelector('#invSec-glass .inv-win-icon');
    if (secIcon) {
      if (shortCount > 0) {
        secIcon.style.animation = 'glass-pulse 1.4s infinite';
        secIcon.style.borderColor = 'rgba(239,68,68,.6)';
      } else {
        secIcon.style.animation = '';
        secIcon.style.borderColor = '';
      }
    }
  }

  /**
   * يُحدِّث لوحة ملخص الزجاج الجانبية بالتكلفة التقديرية وتوصيات الشراء.
   * يُستدعى بعد كل renderGlassInventory.
   */

  function _updateGlassSummaryPanelFull(needs) {
    var panel = document.getElementById('glassSummaryItems');
    if (!panel) return;

    var totalCost = 0;
    var totalNeed = 0;
    var rows      = '';
    var orderRows = '';

    GLASS_TYPES.forEach(function (g) {
      var d       = glassStock[g.id] || {};
      var avail   = parseFloat((d.stock || 0).toFixed(2));
      var min     = parseFloat((d.min   || 10).toFixed(2));
      var price   = parseFloat((d.price || g.defaultPrice).toFixed(2));
      var needed  = parseFloat((needs[g.id] || 0).toFixed(2));
      if (avail <= 0 && needed <= 0) return;

      var deficit  = parseFloat(Math.max(0, needed - avail).toFixed(2));
      var lineCost = needed > 0 ? needed * price : 0;
      totalCost   += lineCost;
      totalNeed   += needed;

      var hasAlert = (needed > 0 && avail < needed) || avail <= min;
      var stClr    = (needed > 0 && avail < needed) ? '#ba1a1a' : (avail <= min ? '#d97706' : '#0d7a45');

      rows += '<div class="inv-sum-item' + (hasAlert ? ' inv-alert-row' : '') + '">'
        + '<div><span style="color:#1d4ed8;font-weight:600">' + g.name + '</span>'
        + (needed > 0
          ? '<div style="font-size:10px;color:#6b7280">مطلوب: <strong style="color:' + stClr + '">' + needed.toFixed(2) + ' م²</strong></div>'
          : '')
        + '</div>'
        + '<div style="text-align:left">'
        + '<strong>' + avail.toFixed(1) + ' م²</strong>'
        + (lineCost > 0
          ? '<div style="font-size:10px;color:#6b7280">' + Math.round(lineCost) + ' ر.س</div>'
          : '')
        + '</div></div>';

      if (deficit > 0) {
        orderRows += '<div style="display:flex;justify-content:space-between;font-size:11px;'
          + 'padding:3px 0;border-bottom:1px dashed rgba(239,68,68,.15)">'
          + '<span style="color:#1d4ed8">' + g.name + '</span>'
          + '<span style="color:#ba1a1a;font-weight:700">اطلب ' + (deficit + 2).toFixed(1) + ' م²</span>'
          + '</div>';
      }
    });

    if (!rows) {
      panel.innerHTML = '<div class="inv-sum-item"><span style="color:var(--md-outline,#6f8578)">لا توجد بيانات</span></div>';
      _updateGlassNavBadge();
      return;
    }

    rows += '<div style="border-top:1px solid rgba(37,99,235,.2);margin-top:.4rem;padding-top:.4rem">'
      + '<div style="display:flex;justify-content:space-between;font-size:12px;font-weight:600;color:#374151">إجمالي الزجاج</div>'
      + '<div style="font-size:12px;font-weight:700;color:#1d4ed8">' + totalNeed.toFixed(2) + ' م²</div>'
      + '</div>';

    panel.innerHTML = rows;
    if (orderRows) {
      panel.innerHTML += '<div style="margin-top:.5rem;padding:.4rem .6rem;background:rgba(239,68,68,.06);border-radius:8px;border:1px solid rgba(239,68,68,.15)">'
        + '<div style="font-size:10px;font-weight:700;color:#b91c1c;margin-bottom:.25rem">يحتاج طلبية:</div>'
        + orderRows + '</div>';
    }
    _updateGlassNavBadge();
  }

  /* ══════════════════════════════════════════════════════════════════════════
     13. التهيئة والواجهة العامة
     ══════════════════════════════════════════════════════════════════════════ */

  function _init() {
    _injectCSS();
    loadGlassStock();
    _tryPatchRenderItemsTable();

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', _onDOMReady);
    } else {
      _onDOMReady();
    }
  }

  function _onDOMReady() {
    _observeItemsTable();
    _watchInventoryPanel();
    _hookAddItemBtn();
    _hookQuickAddSync();
    _bindInventoryActions();
    _hookVisibleGlassSelects();
    _hookWorkshopPrint();
    renderGlassInventory();
    _scheduleAppendColumns();
  }

  // ── الواجهة العامة ──────────────────────────────────────────────────────────
  window.GlassSystem = Object.freeze({
    VERSION:              '11.0.0',
    getGlassData:         getGlassData,
    calcProjectGlassNeeds: calcProjectGlassNeeds,
    buildGlassPrintTable: buildGlassPrintTable,
    renderGlassInventory: renderGlassInventory,
    loadGlassStock:       loadGlassStock,
    saveGlassStock:       saveGlassStock
  });

  _init();

  console.info('✓ GlassSystem v11.0.0 loaded');

})();