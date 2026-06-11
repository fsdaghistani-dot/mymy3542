/* ============================================================
   app-inline.js
   سكربتات كانت مدمجة داخل index.html — نُقلت هنا حرفياً (بنفس
   الترتيب والتوقيت) لتنظيف الصفحة دون تغيير أي سلوك.
   ============================================================ */


/* ===== block 1 (was index.html) ===== */

        /* مزامنة حالة الحفظ في الشريط الجانبي */
        (function() {
          function syncSaveStatus() {
            var src = document.getElementById('adminStorageStatus');
            var dst = document.getElementById('adminStorageStatus2');
            if (src && dst) dst.textContent = src.textContent || '—';
          }
          var obs = new MutationObserver(syncSaveStatus);
          document.addEventListener('DOMContentLoaded', function() {
            var el = document.getElementById('adminStorageStatus');
            if (el) obs.observe(el, { childList: true, characterData: true, subtree: true });
            syncSaveStatus();
          });
        })();
        



/* ===== block 2 (was index.html) ===== */

/* Fast panel — area & total live calc (throttled) */
(function () {
  const SYS_DESC = {
    sliding: 'توريد وتركيب نافذة سحاب',
    casement: 'توريد وتركيب نافذة مفصلي',
    fixed: 'توريد وتركيب نافذة ثابت',
    door: 'توريد وتركيب باب ألومنيوم',
    pushout: 'توريد وتركيب نافذة دفع خارجي',
    divided: 'توريد وتركيب نافذة مقسّمة',
    handrail: 'توريد وتركيب درابزين بلكونة',
    structure: 'توريد وتركيب واجهة استراكشر',
    curtainwall: 'توريد وتركيب واجهة كارتن وول'
  };
  const SYS_HINTS = {
    sliding: '<strong>سحاب:</strong> ضلفتان أفقيتان — يُحسب الحلق والضلفة والكعب تلقائياً.',
    casement: '<strong>مفصلي:</strong> حدد عدد الألواح والبركلوز (18 أو 24 مم) لحساب الدرفة والكلوس.',
    pushout: '<strong>دفع خارجي:</strong> درفة واحدة تُفتح للخارج — حسابات الدرفة والبركلوز.',
    fixed: '<strong>ثابت:</strong> حلق فقط بدون ضلفة — يمكن إضافة تقسيمات داخلية.',
    divided: '<strong>مقسّم:</strong> حدد عدد المقسّمات واتجاهها (رأسي/أفقي).',
    door: '<strong>باب:</strong> أدخل عدد الألواح إن كان الباب مزدوجاً.',
    handrail: '<strong>درابزين:</strong> يُحسب بالأعمدة الرأسية والسكك الأفقية — بدون زجاج.',
    structure: '<strong>ستراكشر:</strong> حدد التقسيمات لحساب التي بار والأغطية — تثبيت أمامي للزجاج.',
    curtainwall: '<strong>كارتن وول:</strong> الموليون والترانسوم والبار الضاغط يُحسبون حسب التقسيمات.'
  };
  let curSys = 'sliding';

  /* ══ Profile & Color data ══ */
  const CALC_PROFILES = {
    sliding: [
      { id:'royal', name:'رويال',    price:150 },
      { id:'sl10',  name:'سحاب 10', price:140 },
      { id:'sl12',  name:'سحاب 12', price:160 }
    ],
    casement: [
      { id:'ca10', name:'قطاع 10', price:130 },
      { id:'ca12', name:'قطاع 12', price:145 },
      { id:'tb10', name:'تيوب 10', price:120 },
      { id:'tb12', name:'تيوب 12', price:135 }
    ]
  };
  let calcActiveProfile = { sliding:'royal', casement:'ca10' };

  /* ── render profile buttons ── */
  function renderCalcProfiles(sysId) {
    const row   = g('calcProfileRow');
    const btns  = g('calcProfileBtns');
    const label = g('calcProfileLabel');
    const profiles = CALC_PROFILES[sysId];
    if (!row || !btns) return;
    if (!profiles) { row.classList.add('hidden'); return; }
    row.classList.remove('hidden');
    if (label) label.textContent = (sysId === 'sliding') ? 'قطاع السحاب:' : 'قطاع المفصلي:';
    const activePid = calcActiveProfile[sysId] || profiles[0].id;
    btns.innerHTML = profiles.map(p => {
      const active = p.id === activePid ? ' active' : '';
      return `<button type="button" class="calc-profile-btn${active}" data-sys="${sysId}" data-pid="${p.id}">
        ${p.name} <span class="cpb-price">${p.price} ر.س</span>
      </button>`;
    }).join('');
    /* set bar price to active profile */
    const activeProf = profiles.find(p => p.id === activePid) || profiles[0];
    const barEl = g('itemBarPrice');
    if (barEl && (!barEl.value || barEl.value === '0')) barEl.value = activeProf.price;
  }

  /* ── profile button click ── */
  document.addEventListener('click', function(e) {
    const btn = e.target.closest('.calc-profile-btn');
    if (!btn) return;
    const sysId = btn.dataset.sys;
    const pid   = btn.dataset.pid;
    calcActiveProfile[sysId] = pid;
    /* re-render buttons */
    document.querySelectorAll('#calcProfileBtns .calc-profile-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    /* update bar price */
    const prof = (CALC_PROFILES[sysId] || []).find(p => p.id === pid);
    const barEl = g('itemBarPrice');
    if (barEl && prof) barEl.value = prof.price;
    /* update description */
    updateDescWithMeta();
  });

  /* ── glass custom color: swap select ↔ input in-place ── */
  function handleGlassColorChange(selId, customId, dotId) {
    const sel    = g(selId);
    const custom = g(customId);
    const dot    = g(dotId);
    if (!sel || !custom) return;
    const isCustom = sel.value === 'custom';
    sel.style.display    = isCustom ? 'none'  : '';
    custom.style.display = isCustom ? ''      : 'none';
    if (!isCustom) {
      custom.value = '';
      const opt = sel.options[sel.selectedIndex];
      if (dot) dot.style.background = (opt && opt.dataset.hex) || '#e8f4f8';
    } else {
      if (dot) dot.style.background = '#e0e0e0';
      custom.focus();
    }
  }

  function resetGlassColors() {
    ['itemGlassInnerColorSel','itemGlassOuterColorSel'].forEach(selId => {
      const sel = g(selId);
      if (!sel) return;
      sel.value = 'clear';
      sel.style.display = '';
    });
    const ic = g('innerColorCustom'); if (ic) { ic.value=''; ic.style.display='none'; }
    const oc = g('outerColorCustom'); if (oc) { oc.value=''; oc.style.display='none'; }
    const d1 = g('innerColorDot'); if (d1) d1.style.background = '#e8f4f8';
    const d2 = g('outerColorDot'); if (d2) d2.style.background = '#e8f4f8';
  }

  document.addEventListener('change', function(e) {
    if (e.target.id === 'itemGlassInnerColorSel')
      handleGlassColorChange('itemGlassInnerColorSel','innerColorCustom','innerColorDot');
    if (e.target.id === 'itemGlassOuterColorSel')
      handleGlassColorChange('itemGlassOuterColorSel','outerColorCustom','outerColorDot');
  });

  /* ── inject profile into description ── */
  function updateDescWithMeta() {
    const desc = g('itemDesc');
    if (!desc) return;
    let base = desc.value.replace(/\s*[–—-]\s*قطاع[^،\n]*/g, '').trim();
    const profiles = CALC_PROFILES[curSys];
    if (profiles) {
      const pid  = calcActiveProfile[curSys] || profiles[0].id;
      const prof = profiles.find(p => p.id === pid) || profiles[0];
      base += ` — قطاع ${prof.name}`;
    }
    desc.value = base;
  }

  function updateSysHint(sysId) {
    const hint = g('sysActiveHint');
    const glassGrp = g('glassOptionsGroup');
    if (hint) hint.innerHTML = SYS_HINTS[sysId] || '';
    if (glassGrp) glassGrp.classList.toggle('hidden', sysId === 'handrail');
    renderCalcProfiles(sysId);
    updateDescWithMeta();
  }
  let refreshTimeout = null;
  const g = id => document.getElementById(id);

  function calcArea() {
    const w = parseFloat(g('itemWidth')?.value) || 0;
    const h = parseFloat(g('itemHeight')?.value) || 0;
    if (w <= 0 || h <= 0) return 0;
    const raw = w * h / 10000;
    const minEnabled = g('minAreaToggle')?.checked ?? true;
    const result = (minEnabled && raw < 1) ? 1 : raw;
    const aOut = g('fastAreaOut');
    if (aOut) {
      aOut.title = (minEnabled && raw < 1)
        ? `المساحة الفعلية ${raw.toFixed(2)} م² — طُبّق الحد الأدنى 1 م²`
        : '';
    }
    return result;
  }

function refreshFast() {
    const unitSelect = g('itemUnit');
    const unit = unitSelect ? unitSelect.value : 'م²';
    
    let baseValue = 0;
    if (unit === 'م²') {
        // Square meters: area from width and height
        baseValue = calcArea();
    } else if (unit === 'م') {
        // Linear meters: use width as length (convert cm to m)
        const w = parseFloat(g('itemWidth')?.value) || 0;
        baseValue = w / 100; // cm to m
    } else if (unit === 'م³') {
        // Cubic meters: area * assumed thickness (5cm) for now
        const area = calcArea();
        const thicknessM = 0.05; // 5cm assumed thickness
        baseValue = area * thicknessM;
    } else {
        // Fallback to area
        baseValue = calcArea();
    }
    
    const p = parseFloat(g('itemPrice')?.value) || 0;
    const q = parseInt(g('itemQty')?.value) || 1;
    const aOut = g('fastAreaOut');
    const aUnit = g('fastAreaUnit');
    const tOut = g('fastTotalOut');
    const aField = g('itemArea');
    const unitSuffix = unit === 'م²' ? 'م²' : unit === 'م' ? 'م' : unit === 'م³' ? 'م³' : 'م²';

    const areaLbl = g('fastAreaLabel');
    if (areaLbl) areaLbl.textContent = unit === 'م' ? 'الطول' : unit === 'م³' ? 'الحجم' : 'المساحة';
    if (aUnit) aUnit.textContent = unitSuffix;
    if (aOut) {
      if (unit === 'م') aOut.title = 'الطول بالأمتار';
      else if (unit === 'م³') aOut.title = 'الحجم بالأمتار المكعبة';
      else aOut.title = '';
    }

    if (baseValue > 0) {
        if (aOut) aOut.textContent = baseValue.toFixed(2);
        if (aField) aField.value = baseValue.toFixed(2);
        if (tOut) tOut.textContent = (baseValue * p * q).toLocaleString('ar-SA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ر.س';
    } else {
        if (aOut) aOut.textContent = '—';
        if (aUnit) aUnit.textContent = 'م²';
        if (aOut) aOut.title = '';
        if (tOut) tOut.textContent = '— ر.س';
    }
}

  function activateSystemButton(button) {
    if (!button) return;

    document.querySelectorAll('#sysRow .sys-fast-btn').forEach(x => {
      x.classList.remove('active');
      x.setAttribute('aria-pressed', 'false');
    });
    button.classList.add('active');
    button.setAttribute('aria-pressed', 'true');

    curSys = button.dataset.sys;
    resetGlassColors();
    updateSysHint(curSys);
    const desc = g('itemDesc');
    if (desc && (!desc.value || Object.values(SYS_DESC).includes(desc.value))) {
      desc.value = SYS_DESC[curSys] || '';
    }

    refreshFast();

    const hiddenGrid = document.getElementById('unitTypeGrid');
    if (hiddenGrid) {
      hiddenGrid.querySelectorAll('.sys-unit-btn').forEach(function(x){ x.classList.remove('active'); });
      const targetBtn = hiddenGrid.querySelector('[data-uid="' + curSys + '"]');
      if (targetBtn) { targetBtn.classList.add('active'); targetBtn.click(); }
    }

    const itemModeEl = document.getElementById('itemMode');
    if (itemModeEl) itemModeEl.value = 'workshop';
    if (typeof AdaptiveUI !== 'undefined') {
      AdaptiveUI.handleModeChange('workshop');
      AdaptiveUI.handleUnitTypeChange(curSys);
    }

    if (desc) {
      desc.value = SYS_DESC[curSys] || desc.value;
    }
  }

  function initSystemButtons() {
    document.querySelectorAll('#sysRow .sys-fast-btn').forEach(btn => {
      if (btn._sysButtonBound) return;
      btn._sysButtonBound = true;
      btn.addEventListener('click', () => activateSystemButton(btn));
    });

    document.querySelectorAll('.bead-btn').forEach(b => {
      if (b._beadButtonBound) return;
      b._beadButtonBound = true;
      b.addEventListener('click', () => {
        document.querySelectorAll('.bead-btn').forEach(x => {
          x.classList.remove('active');
          x.setAttribute('aria-pressed', 'false');
        });
        b.classList.add('active');
        b.setAttribute('aria-pressed', 'true');
        const ariaLive = document.getElementById('ariaLiveRegion');
        if (ariaLive) ariaLive.textContent = 'تم اختيار البركلوز ' + b.dataset.bead + ' مم';
      });
    });
  }

  // استخدم DOMContentLoaded لضمان جاهزية العناصر
  document.addEventListener('DOMContentLoaded', initSystemButtons);

  // كما ننتظر appReady لتأكيد تحميل bundle.min.js
  window.addEventListener('appReady', initSystemButtons);

  // Ensure unit selection works even if AdaptiveUI/bundle re-renders visibility
  // - handle hidden grid buttons (#unitTypeGrid .sys-unit-btn)
  const unitTypeGridEl = document.getElementById('unitTypeGrid');
  if (unitTypeGridEl) {
    unitTypeGridEl.addEventListener('click', (e) => {
      const btn = e.target.closest('.sys-unit-btn');
      if (!btn) return;
      const uid = btn.dataset.uid;
      if (!uid) return;

      unitTypeGridEl.querySelectorAll('.sys-unit-btn').forEach(x => x.classList.remove('active'));
      btn.classList.add('active');

      // update visible chips too (keeps UI consistent)
      document.querySelectorAll('#sysRow .sys-fast-btn').forEach(x => {
        const match = x.dataset.sys === uid;
        x.classList.toggle('active', match);
        x.setAttribute('aria-pressed', match ? 'true' : 'false');
      });

      // sync description/visibility
      if (typeof AdaptiveUI !== 'undefined' && AdaptiveUI.handleUnitTypeChange) {
        AdaptiveUI.handleUnitTypeChange(uid);
      }

      // sync hidden mode for workshop calculations
      const modeEl = document.getElementById('itemMode');
      if (modeEl) modeEl.value = 'workshop';

      // trigger area/total refresh so pricing updates
      if (typeof refreshFast === 'function') refreshFast();
    });
  }




  ['itemWidth', 'itemHeight', 'itemQty', 'itemPrice', 'itemUnit'].forEach(id => {
    const el = g(id);
    if (el) {
        const eventType = id === 'itemUnit' ? 'change' : 'input';
        el.addEventListener(eventType, () => {
            if (refreshTimeout) clearTimeout(refreshTimeout);
            refreshTimeout = setTimeout(refreshFast, 100);
        });
    }
  });

  ['itemDesc', 'itemWidth', 'itemHeight', 'itemQty', 'itemPrice', 'itemLeaves', 'itemBarPrice'].forEach(id => {
    const el = g(id);
    if (el) el.addEventListener('keydown', e => {
      if (e.key === 'Enter') { e.preventDefault(); g('addItemBtn')?.click(); }
    });
  });

  setTimeout(() => { updateSysHint(curSys); refreshFast(); }, 200);
  window.activateSystemButton = activateSystemButton;
  window.refreshFast = refreshFast;
  window.updateSysHint = updateSysHint;
})();

/* ══ Custom Desc Dropdown — السهم ▼ يفتح بنود النظام الحالي ══ */
(function() {
  'use strict';

  var _open = false;

  function _getSysItems() {
    if (typeof DESC_CATEGORIES === 'undefined') return [];
    /* curSys مُعرَّف في السكريبت الرئيسي الذي يدير النظام */
    var sysId = (typeof curSys !== 'undefined' ? curSys : null)
             || (document.querySelector('#sysRow .sys-fast-btn.active') || {}).dataset?.sys
             || 'sliding';
    var cat = DESC_CATEGORIES.find(function(c){ return c.id === sysId; });
    return cat ? cat.items : [];
  }

  function _buildList() {
    var list = document.getElementById('descDropdownList');
    if (!list) return;
    var items = _getSysItems();
    if (!items.length) { list.innerHTML = '<p style="padding:.75rem 1rem;color:#888;font-size:.82rem;text-align:center;">لا توجد اقتراحات</p>'; return; }
    list.innerHTML = items.map(function(item) {
      return '<button type="button" class="ddc-item" data-val="' + item.replace(/"/g,'&quot;') + '">'
           + item + '</button>';
    }).join('');
  }

  function openDropdown() {
    var list  = document.getElementById('descDropdownList');
    var icon  = document.getElementById('descArrowIcon');
    if (!list) return;
    _buildList();
    list.style.display = 'block';
    icon && icon.classList.replace('bi-chevron-down','bi-chevron-up');
    _open = true;
  }

  function closeDropdown() {
    var list = document.getElementById('descDropdownList');
    var icon = document.getElementById('descArrowIcon');
    if (!list) return;
    list.style.display = 'none';
    icon && icon.classList.replace('bi-chevron-up','bi-chevron-down');
    _open = false;
  }

  function toggleDropdown() {
    _open ? closeDropdown() : openDropdown();
  }

  function _pick(value) {
    var input = document.getElementById('itemDesc');
    if (input) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    }
    if (typeof window.pickDesc === 'function') {
      var orig = window.closeDescPicker;
      window.closeDescPicker = function(){};
      window.pickDesc(value);
      window.closeDescPicker = orig;
    }
    closeDropdown();
    if (window.Utils && window.Utils.showNotification)
      window.Utils.showNotification('تم اختيار البند', 'success', 1600);
  }

  /* تحديث القائمة عند تغيير النظام */
  window.renderInlineSuggestions = (function(_orig){
    return function(sysId) {
      if (typeof _orig === 'function') _orig(sysId);
      if (_open) _buildList(); /* أعد البناء إذا كانت مفتوحة */
    };
  })(window.renderInlineSuggestions);

  document.addEventListener('DOMContentLoaded', function() {
    /* زر السهم فقط يفتح القائمة */
    var arrow = document.getElementById('descDropdownArrow');
    if (arrow) arrow.addEventListener('click', function(e){ e.stopPropagation(); toggleDropdown(); });

    /* تفويض النقر على عناصر القائمة */
    var list = document.getElementById('descDropdownList');
    if (list) {
      list.addEventListener('click', function(e) {
        var btn = e.target.closest('.ddc-item');
        if (btn) _pick(btn.dataset.val);
      });
    }

    /* إغلاق عند النقر خارج القائمة */
    document.addEventListener('click', function(e) {
      var wrap = document.getElementById('descDropdownWrap');
      if (wrap && !wrap.contains(e.target)) closeDropdown();
    });
  });

  /* CSS */
  var s = document.createElement('style');
  s.textContent = [
    '.ddc-item{display:block;width:100%;padding:.55rem 1rem;background:none;border:none;',
      'text-align:right;font-family:inherit;font-size:.83rem;',
      'color:var(--md-on-surface-variant,#3f5246);cursor:pointer;',
      'border-bottom:1px solid var(--md-outline-variant,#e0e9e3);',
      'transition:background .12s,color .12s;}',
    '.ddc-item:last-child{border-bottom:none;}',
    '.ddc-item:hover{background:rgba(27,94,50,.07);color:var(--md-primary,#1b5e32);}',
    '#descDropdownList::-webkit-scrollbar{width:4px;}',
    '#descDropdownList::-webkit-scrollbar-thumb{background:var(--md-outline-variant,#bfcfc4);border-radius:4px;}'
  ].join('');
  document.head.appendChild(s);

}());

/* Add item with notification feedback */
document.getElementById('addItemBtn')?.addEventListener('click', () => {
  const ariaLive = document.getElementById('ariaLiveRegion');
  if (ariaLive) ariaLive.textContent = 'تم إضافة البند';
});

/* ════════════════════════════════════════════════════════
   BATCH DIMENSIONS MODAL — إدخال جماعي للمقاسات
   ════════════════════════════════════════════════════════ */
(function() {
  const MODAL   = () => document.getElementById('batchDimsModal');
  const TBODY   = () => document.getElementById('bdmRows');
  const DEFAULT_ROWS = 8;
  let _currentSys   = 'sliding';
  let _currentPrice = 320;

  /* ── أسماء الأنظمة ── */
  const SYS_NAMES = {
    sliding:'نافذة سحاب', casement:'نافذة مفصلي', pushout:'نافذة دفع خارجي',
    fixed:'نافذة ثابت', divided:'نافذة مقسّمة', door:'باب مفصلي',
    handrail:'درابزين بلكونة', structure:'واجهة استراكشر', curtainwall:'واجهة كارتن وول'
  };

  /* ── فتح النافذة ── */
  function openModal() {
    // اقرأ النظام والسعر الحاليين من الفورم الرئيسي
    // نقرأ من #sysRow أولاً (المرئي الحقيقي) ثم #unitTypeGrid احتياطياً
    var activeSysBtn = document.querySelector('#sysRow .sys-fast-btn.active')
                    || document.querySelector('#unitTypeGrid .sys-unit-btn.active');
    _currentSys = activeSysBtn?.dataset?.sys || activeSysBtn?.dataset?.uid || 'sliding';
    const priceEl = document.getElementById('itemPrice');
    _currentPrice = parseFloat(priceEl?.value) || 320;

    // حدّث تسمية النظام والسعر
    const sysLbl = document.getElementById('bdmSysLabel');
    if (sysLbl) sysLbl.textContent = SYS_NAMES[_currentSys] || _currentSys;
    const priceInput = document.getElementById('bdmPrice');
    if (priceInput) priceInput.value = _currentPrice;

    // أنشئ الصفوف الافتراضية إذا كان الجدول فارغاً
    const tbody = TBODY();
    if (tbody && tbody.querySelectorAll('tr').length === 0) {
      for (let i = 0; i < DEFAULT_ROWS; i++) addRow();
    }

    const m = MODAL();
    if (m) { m.style.display = 'flex'; setTimeout(() => { m.style.opacity = '1'; }, 10); }
    // فوكس على أول خانة عرض
    setTimeout(() => {
      tbody?.querySelector('input.bdm-w')?.focus();
    }, 80);
    updateSummary();
  }

  /* ── إغلاق النافذة ── */
  function closeModal() {
    const m = MODAL();
    if (m) m.style.display = 'none';
  }

  /* ── بناء صف واحد ── */
  let _rowIdx = 0;
  function addRow(w, h, qty, desc) {
    const tbody = TBODY();
    if (!tbody) return;
    _rowIdx++;
    const ri = _rowIdx;
    const tr = document.createElement('tr');
    tr.dataset.ri = ri;
    tr.style.cssText = 'border-bottom:1px solid #f0f0f0;transition:background .1s;';
    tr.innerHTML = `
      <td style="text-align:center;padding:5px 4px;font-size:11px;color:#aaa;">${tbody.rows.length + 1}</td>
      <td style="padding:4px 5px;">
        <input type="text" class="bdm-desc" placeholder="اختياري…" tabindex="-1"
          style="width:100%;border:1px solid #e0e0e0;border-radius:6px;padding:5px 8px;font-size:12px;font-family:inherit;outline:none;color:#888;"
          value="${desc || ''}">
      </td>
      <td style="padding:4px 5px;">
        <input type="number" class="bdm-w" placeholder="عرض" min="1" inputmode="decimal"
          style="width:100%;border:2px solid #c8e6c9;border-radius:6px;padding:5px 8px;font-size:14px;font-weight:700;font-family:inherit;text-align:center;outline:none;background:#f8fdf9;"
          value="${w || ''}">
      </td>
      <td style="padding:4px 5px;">
        <input type="number" class="bdm-h" placeholder="طول" min="1" inputmode="decimal"
          style="width:100%;border:2px solid #c8e6c9;border-radius:6px;padding:5px 8px;font-size:14px;font-weight:700;font-family:inherit;text-align:center;outline:none;background:#f8fdf9;"
          value="${h || ''}">
      </td>
      <td style="padding:4px 5px;">
        <input type="number" class="bdm-qty" placeholder="1" min="1" max="99" tabindex="-1"
          style="width:100%;border:1px solid #e0e0e0;border-radius:6px;padding:5px 8px;font-size:13px;font-family:inherit;text-align:center;outline:none;"
          value="${qty || 1}">
      </td>
      <td style="text-align:center;padding:4px 5px;">
        <span class="bdm-area" style="font-size:12px;color:#1b5e32;font-weight:700;">—</span>
      </td>
      <td style="text-align:center;padding:4px;">
        <button type="button" class="bdm-del" tabindex="-1" style="background:none;border:none;color:#ccc;cursor:pointer;font-size:14px;padding:2px 4px;border-radius:4px;transition:color .15s;" title="حذف هذا الصف">✕</button>
      </td>`;
    tbody.appendChild(tr);
    renumberRows();
    attachRowEvents(tr);
    calcRowArea(tr);
    updateSummary();
    return tr;
  }

  /* ── ترقيم الصفوف ── */
  function renumberRows() {
    TBODY()?.querySelectorAll('tr').forEach((tr, i) => {
      const td = tr.cells[0];
      if (td) td.textContent = i + 1;
    });
  }

  /* ── حساب مساحة صف ── */
  function calcRowArea(tr) {
    const w   = parseFloat(tr.querySelector('.bdm-w')?.value)   || 0;
    const h   = parseFloat(tr.querySelector('.bdm-h')?.value)   || 0;
    const qty = parseInt(tr.querySelector('.bdm-qty')?.value, 10) || 1;
    const areaEl = tr.querySelector('.bdm-area');
    if (!areaEl) return 0;
    if (w > 0 && h > 0) {
      const a = w * h / 10000 * qty;
      areaEl.textContent = a.toFixed(2);
      areaEl.style.color = '#1b5e32';
      tr.style.background = '#f8fdf9';
    } else {
      areaEl.textContent = '—';
      areaEl.style.color = '#ccc';
      tr.style.background = '';
    }
    return (w > 0 && h > 0) ? w * h / 10000 * qty : 0;
  }

  /* ── تلوين حقل عند التركيز + تنقل لوحة المفاتيح ── */
  function attachRowEvents(tr) {
    tr.querySelectorAll('input').forEach(inp => {
      inp.addEventListener('focus', () => {
        inp.style.borderColor = '#1b5e32';
        inp.style.boxShadow = '0 0 0 2px rgba(27,94,50,.15)';
      });
      inp.addEventListener('blur', () => {
        inp.style.borderColor = '#e0e0e0';
        inp.style.boxShadow = '';
      });
      inp.addEventListener('input', () => { calcRowArea(tr); updateSummary(); });

      inp.addEventListener('keydown', e => {
        if (e.key !== 'Enter' && e.key !== 'Tab') return;

        /* ── منطق التنقل: عرض → ارتفاع → عرض الصف التالي ── */
        const isW = inp.classList.contains('bdm-w');
        const isH = inp.classList.contains('bdm-h');

        // Enter أو Tab على حقل العرض → انتقل لحقل الارتفاع في نفس الصف
        if (isW) {
          e.preventDefault();
          tr.querySelector('.bdm-h')?.focus();
          return;
        }

        // Enter أو Tab على حقل الارتفاع → انتقل لحقل العرض في الصف التالي
        if (isH) {
          e.preventDefault();
          const rows = Array.from(TBODY()?.querySelectorAll('tr') || []);
          const curIdx = rows.indexOf(tr);
          const nextRow = rows[curIdx + 1];
          if (nextRow) {
            nextRow.querySelector('.bdm-w')?.focus();
          } else {
            // آخر صف — أنشئ صفاً جديداً وانتقل إليه
            addRow();
            setTimeout(() => TBODY()?.querySelector('tr:last-child .bdm-w')?.focus(), 30);
          }
          return;
        }

        // Enter على حقل العدد → انتقل لعرض الصف التالي
        if (e.key === 'Enter') {
          e.preventDefault();
          const rows = Array.from(TBODY()?.querySelectorAll('tr') || []);
          const curIdx = rows.indexOf(tr);
          const nextRow = rows[curIdx + 1];
          if (nextRow) nextRow.querySelector('.bdm-w')?.focus();
          else { addRow(); setTimeout(() => TBODY()?.querySelector('tr:last-child .bdm-w')?.focus(), 30); }
        }
      });
    });
    tr.querySelector('.bdm-del')?.addEventListener('click', () => {
      tr.style.transform = 'scaleY(0)';
      tr.style.opacity = '0';
      tr.style.transition = 'transform .15s,opacity .15s';
      setTimeout(() => { tr.remove(); renumberRows(); updateSummary(); }, 160);
    });
    tr.querySelector('.bdm-del')?.addEventListener('mouseenter', function() { this.style.color = '#e53935'; });
    tr.querySelector('.bdm-del')?.addEventListener('mouseleave', function() { this.style.color = '#ccc'; });
  }

  /* ── تحديث الملخص ── */
  function updateSummary() {
    const rows = TBODY()?.querySelectorAll('tr') || [];
    let valid = 0, totalArea = 0;
    const price = parseFloat(document.getElementById('bdmPrice')?.value) || _currentPrice;
    rows.forEach(tr => {
      const w = parseFloat(tr.querySelector('.bdm-w')?.value) || 0;
      const h = parseFloat(tr.querySelector('.bdm-h')?.value) || 0;
      const q = parseInt(tr.querySelector('.bdm-qty')?.value, 10) || 1;
      if (w > 0 && h > 0) { valid++; totalArea += w * h / 10000 * q; }
    });
    const setEl = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
    setEl('bdmCountValid', valid);
    setEl('bdmTotalM2', totalArea.toFixed(2));
    setEl('bdmTotalPrice', Math.round(totalArea * price).toLocaleString('ar-SA') + ' ر.س');
  }

  /* ── تحليل النص المُلصق (نسخة محسّنة) ── */
  function parsePastedText(text) {
    if (!text || !text.trim()) return { items: [], skipped: 0, rawLines: 0 };

    // فصل الأسطر + دعم فاصلة منقوطة كفاصل بين الأسطر
    const lines = text
      .replace(/;/g, '\n')
      .split(/\n/)
      .map(l => l.trim())
      .filter(l => l.length > 0);

    const rawLines = lines.length;
    const items = [];
    let skipped = 0;

    lines.forEach(function(line) {
      // استخرج كل الأرقام من السطر بغض النظر عن الفواصل
      // يدعم: × x X * - / , | مسافة وأي نص عربي/لاتيني
      var nums = [];
      var numReg = /\d+(?:\.\d+)?/g;
      var m;
      while ((m = numReg.exec(line)) !== null) {
        nums.push(parseFloat(m[0]));
      }

      if (nums.length < 2) { skipped++; return; }

      var w, h, qty = 1;
      if (nums.length === 2) {
        w = nums[0]; h = nums[1];
      } else {
        w = nums[0]; h = nums[1];
        // الرقم الثالث: إذا كان صغيراً (1-50) وصحيحاً فهو كمية
        var maybeQty = nums[2];
        qty = (maybeQty >= 1 && maybeQty <= 50 && Number.isInteger(maybeQty)) ? maybeQty : 1;
      }

      // تحقق من صحة الأبعاد (بين 10 و 2000 سم)
      if (w < 10 || w > 2000 || h < 10 || h > 2000) { skipped++; return; }
      if (qty < 1 || qty > 99) qty = 1;

      items.push({ w: w, h: h, qty: qty });
    });

    return { items: items, skipped: skipped, rawLines: rawLines };
  }

  /* ── جمع الصفوف الصالحة (قراءة واحدة، أداء أعلى) ── */
  function collectValidRows() {
    const rows = TBODY()?.querySelectorAll('tr') || [];
    const out = [];
    rows.forEach(tr => {
      const w   = parseFloat(tr.querySelector('.bdm-w')?.value)    || 0;
      const h   = parseFloat(tr.querySelector('.bdm-h')?.value)    || 0;
      const qty = parseInt(tr.querySelector('.bdm-qty')?.value, 10) || 1;
      const desc = (tr.querySelector('.bdm-desc')?.value || '').trim();
      if (w > 0 && h > 0) out.push({ w, h, qty: (qty >= 1 ? qty : 1), desc });
    });
    return out;
  }

  /* ── إضافة جميع البنود للفاتورة ──
     المصدر الوحيد للنظام = _currentSys المعروض للمستخدم في النافذة (bdmSysLabel).
     لا نقرأ من أزرار قد تكون غير متزامنة. نفعّل النظام مرة واحدة لمزامنة المحرك
     الداخلي، ثم نضيف كل البنود بنظام مقفل — هذا يمنع نهائياً ظهور "استركشر" بدل "سحاب". */
  let _adding = false;
  function confirmAddAll() {
    if (_adding) return;            // حماية من الضغط المزدوج → تفادي التكرار
    _adding = true;
    const confirmBtn = document.getElementById('bdmConfirm');
    if (confirmBtn) { confirmBtn.disabled = true; confirmBtn.style.opacity = '0.6'; }
    const sysId = _currentSys || 'sliding';

    // 1) فعّل النظام فعلياً مرة واحدة (يزامن: الشريط المرئي + الشبكة المخفية + متغير المحرك الداخلي n)
    const sysBtn  = document.querySelector(`#sysRow .sys-fast-btn[data-sys="${sysId}"]`);
    const gridBtn = document.querySelector(`#unitTypeGrid .sys-unit-btn[data-uid="${sysId}"]`);
    if (sysBtn && typeof sysBtn.click === 'function')      sysBtn.click();
    else if (gridBtn && typeof gridBtn.click === 'function') gridBtn.click();

    const modeEl = document.getElementById('itemMode');
    if (modeEl) modeEl.value = 'workshop';

    // 2) امهل المحرك لحظة لإكمال تغيير النظام قبل الإضافة (نفس منطق الإضافة المفردة)
    setTimeout(() => flushBatchItems(sysId), 150);
  }

  function _resetAddingState() {
    _adding = false;
    const confirmBtn = document.getElementById('bdmConfirm');
    if (confirmBtn) { confirmBtn.disabled = false; confirmBtn.style.opacity = ''; }
  }

  function flushBatchItems(sysId) {
    try {
    if (!window.Calculator || typeof window.Calculator.addItem !== 'function') {
      if (window.Utils) window.Utils.showNotification('المحرك غير جاهز بعد — حاول مجدداً بعد لحظة', 'warning', 4000);
      return;
    }

    const validRows = collectValidRows();
    const price   = parseFloat(document.getElementById('bdmPrice')?.value) || _currentPrice;
    const sysName = SYS_NAMES[sysId] || sysId;
    const unitDef = window.Manufacturing?.UNITS?.find(u => u.id === sysId) || null;
    if (!unitDef && window.Utils) {
      window.Utils.showNotification('تحذير: النظام "' + sysName + '" غير معرّف بالكامل — قد يكون حساب القص غير دقيق', 'warning', 5000);
    }
    const unit = unitDef || { id: sysId, name: sysName };

    let added = 0;
    validRows.forEach(({ w, h, qty, desc }) => {
      const area      = w * h / 10000;
      const totalArea = area * qty;
      const descFinal = desc || `توريد وتركيب ${sysName} أبعاد ${w}×${h} سم`;
      window.Calculator.addItem({
        description: descFinal,
        mode: 'workshop',
        unitType: 'م²',
        unit: unit,
        systemId: sysId,
        systemLocked: true,           // ثقة مطلقة بالنظام — لا تصحيح من الأزرار المرئية
        area, totalArea, qty, price,
        width: w, height: h, widthCm: w, heightCm: h,
        leaves: 1, divs: 1, divDir: 'V', bead: 18, barPrice: 0
      });
      added++;
    });

    if (added > 0) {
      if (window.UI) {
        window.UI.renderItemsTable();
        window.UI.updatePreview();
      }
      if (window.Utils) window.Utils.showNotification(`تمت إضافة ${added} بند (${sysName}) بنجاح ✓`, 'success');
      closeModal();
      const tbody = TBODY();
      if (tbody) { tbody.innerHTML = ''; _rowIdx = 0; }
    } else {
      if (window.Utils) window.Utils.showNotification('لا توجد بنود صالحة — تأكد من المقاسات', 'warning');
    }
    } finally {
      _resetAddingState();
    }
  }

  /* ── تشغيل الأحداث عند تحميل الصفحة ── */
  document.addEventListener('DOMContentLoaded', () => {
    // زر فتح النافذة
    document.getElementById('batchDimsBtn')?.addEventListener('click', openModal);

    // أزرار إغلاق
    document.getElementById('bdmClose')?.addEventListener('click', closeModal);
    document.getElementById('bdmCancel')?.addEventListener('click', closeModal);

    // إغلاق عند الضغط خارج الـ dialog
    MODAL()?.addEventListener('click', e => {
      if (e.target === MODAL()) closeModal();
    });

    // Escape
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && MODAL()?.style.display === 'flex') closeModal();
    });

    // زر إضافة صف
    document.getElementById('bdmAddRow')?.addEventListener('click', () => {
      addRow();
      setTimeout(() => TBODY()?.querySelector('tr:last-child .bdm-w')?.focus(), 30);
    });

    // زر تأكيد الإضافة
    document.getElementById('bdmConfirm')?.addEventListener('click', confirmAddAll);

    // تحديث الملخص عند تغيير السعر أو الكمية الافتراضية
    document.getElementById('bdmPrice')?.addEventListener('input', updateSummary);
    document.getElementById('bdmDefaultQty')?.addEventListener('input', () => {
      const defQty = parseInt(document.getElementById('bdmDefaultQty')?.value, 10) || 1;
      TBODY()?.querySelectorAll('tr').forEach(tr => {
        const qEl = tr.querySelector('.bdm-qty');
        if (qEl && (!qEl.value || qEl.value === '1')) qEl.value = defQty;
      });
      updateSummary();
    });

    // تطبيق النص الملصق
    function applyPasteText() {
      const txt = document.getElementById('bdmPasteArea')?.value || '';
      const result = parsePastedText(txt);
      const items = result.items;

      if (!items.length) {
        if (window.Utils) window.Utils.showNotification('لم يُتعرَّف على أي مقاسات — تأكد أن كل سطر يحتوي رقمين على الأقل', 'warning', 4000);
        return;
      }

      // ترتيب المقاسات تنازلياً حسب المساحة
      items.sort((a, b) => (b.w * b.h) - (a.w * a.h));

      // أضف الصفوف
      items.forEach(it => addRow(it.w, it.h, it.qty));
      document.getElementById('bdmPasteArea').value = '';

      // إشعار ذكي يخبر المستخدم بما تم
      let msg = `✓ تم تحليل ${items.length} مقاس وترتيبها حسب المساحة`;
      if (result.skipped > 0) {
        msg += ` — تجاهلت ${result.skipped} سطر غير مفهوم`;
      }
      const notifType = result.skipped > 0 ? 'warning' : 'success';
      if (window.Utils) window.Utils.showNotification(msg, notifType, 4000);

      // تحديث ملخص الـ modal
      updateSummary();
    }

    document.getElementById('bdmPasteApply')?.addEventListener('click', applyPasteText);

    // لصق تلقائي عند Ctrl+V داخل الـ textarea
    document.getElementById('bdmPasteArea')?.addEventListener('paste', () => {
      setTimeout(applyPasteText, 80);
    });

    // تطبيق بمجرد ضغط Ctrl+Enter في textarea
    document.getElementById('bdmPasteArea')?.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.ctrlKey) {
        e.preventDefault();
        applyPasteText();
      }
    });
  });

  // تعريض الوظيفة للخارج إن احتيج
  window.BatchDims = { open: openModal, close: closeModal };
})();

/* Light-only UI enforced; theme toggle removed. */
/* Quick add modal */
let quickAddLastFocus = null;
function _getQuickAddModal() { return document.getElementById('quickAddModal'); }
function _getQuickAddDialog() { return _getQuickAddModal()?.querySelector('.quick-add-modal__dialog'); }

function _getQuickAddField(id) {
  return document.getElementById(id);
}

function _clearQuickAddValidation() {
  _getQuickAddModal()?.querySelectorAll('.form-control').forEach(el => el.classList.remove('input-error'));
}

function _validateQuickAdd() {
  const sys = _getQuickAddField('quickAddSys')?.value || '';
  const width = parseFloat(_getQuickAddField('quickAddWidth')?.value) || 0;
  const height = parseFloat(_getQuickAddField('quickAddHeight')?.value) || 0;
  const qty = parseInt(_getQuickAddField('quickAddQty')?.value, 10) || 0;
  const price = parseFloat(_getQuickAddField('quickAddPrice')?.value);
  const errors = [];
  if (!sys) errors.push('quickAddSys');
  if (width <= 0) errors.push('quickAddWidth');
  if (height <= 0) errors.push('quickAddHeight');
  if (qty <= 0) errors.push('quickAddQty');
  if (Number.isNaN(price) || price < 0) errors.push('quickAddPrice');
  return errors;
}

function _trapQuickAddFocus(event) {
  const quickAddModal = _getQuickAddModal();
  if (event.key !== 'Tab' || !quickAddModal || quickAddModal.classList.contains('hidden')) return;
  const focusable = Array.from(quickAddModal.querySelectorAll('button, input, select, textarea, [tabindex]:not([tabindex="-1"])'))
    .filter(el => !el.disabled && el.offsetParent !== null);
  if (!focusable.length) return;
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

function closeQuickAddModal() {
  const quickAddModal = _getQuickAddModal();
  if (!quickAddModal) return;
  quickAddModal.setAttribute('aria-hidden', 'true');
  quickAddModal.classList.remove('active');
  window.removeEventListener('keydown', _trapQuickAddFocus);
  setTimeout(() => quickAddModal.classList.add('hidden'), 220);
  if (quickAddLastFocus && typeof quickAddLastFocus.focus === 'function') {
    quickAddLastFocus.focus();
  } else {
    document.getElementById('quickAddBtn')?.focus();
  }
}

function openQuickAddModal() {
  const quickAddModal = _getQuickAddModal();
  if (!quickAddModal) return;
  quickAddLastFocus = document.activeElement;
  _clearQuickAddValidation();
  quickAddModal.classList.remove('hidden');
  quickAddModal.setAttribute('aria-hidden', 'false');
  window.addEventListener('keydown', _trapQuickAddFocus);
  setTimeout(() => {
    quickAddModal.classList.add('active');
    _getQuickAddField('quickAddSys')?.focus();
  }, 10);
}

function _showQuickAddValidation(errors) {
  _clearQuickAddValidation();
  errors.forEach((id) => {
    const el = _getQuickAddField(id);
    if (el) el.classList.add('input-error');
  });
  _getQuickAddField(errors[0])?.focus();
  window.Utils?.showNotification?.('يرجى تعبئة الحقول المطلوبة بشكل صحيح.', 'warning');
}

document.addEventListener('DOMContentLoaded', () => {
  const quickAddModal = _getQuickAddModal();
  if (!quickAddModal) return;

  const quickAddDialog = _getQuickAddDialog();
  quickAddDialog?.setAttribute('tabindex', '-1');
  _getQuickAddField('quickAddBtn')?.addEventListener('click', openQuickAddModal);
  _getQuickAddField('quickAddModalClose')?.addEventListener('click', closeQuickAddModal);

  quickAddModal.addEventListener('click', (event) => {
    if (event.target === quickAddModal) closeQuickAddModal();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !quickAddModal.classList.contains('hidden')) {
      closeQuickAddModal();
    }
  });

  quickAddModal.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    const targetName = event.target?.tagName;
    if (targetName === 'INPUT' || targetName === 'SELECT') {
      event.preventDefault();
      _getQuickAddField('quickAddModalAdd')?.click();
    }
  });

  _getQuickAddField('quickAddModalAdd')?.addEventListener('click', () => {
    const errors = _validateQuickAdd();
    if (errors.length) {
      _showQuickAddValidation(errors);
      return;
    }

    const ariaLive = document.getElementById('ariaLiveRegion');
    if (ariaLive) ariaLive.textContent = 'تم إضافة البند من الإدخال السريع';

    const sys = _getQuickAddField('quickAddSys')?.value || 'sliding';
    const bead = _getQuickAddField('quickAddBead')?.value || '18';
    const width = _getQuickAddField('quickAddWidth')?.value || '0';
    const height = _getQuickAddField('quickAddHeight')?.value || '0';
    const qty = _getQuickAddField('quickAddQty')?.value || '1';
    const price = _getQuickAddField('quickAddPrice')?.value || '0';

    const desc = SYS_DESC[sys] || '';
    const qaGlassType = _getQuickAddField('quickAddGlassType')?.value || 'clear6';
    const qaInnerColor = _getQuickAddField('quickAddInnerColor')?.value || 'clear';
    const qaOuterColor = _getQuickAddField('quickAddOuterColor')?.value || 'clear';

    [
      ['itemDesc', desc],
      ['itemWidth', width],
      ['itemHeight', height],
      ['itemQty', qty],
      ['itemPrice', price],
      ['itemGlassType', qaGlassType],
      ['itemGlassTypeSelect', qaGlassType],
      ['itemGlassInnerColor', qaInnerColor],
      ['itemGlassInnerColorSel', qaInnerColor],
      ['itemGlassOuterColor', qaOuterColor],
      ['itemGlassOuterColorSel', qaOuterColor],
    ].forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) el.value = value;
    });

    const innerSel = document.getElementById('itemGlassInnerColorSel');
    const outerSel = document.getElementById('itemGlassOuterColorSel');
    if (innerSel) {
      const opt = innerSel.options[innerSel.selectedIndex];
      const dot1=document.getElementById('innerColorDot'); if(dot1) dot1.style.background = (opt&&opt.dataset&&opt.dataset.hex)||'#e8f4f8';
    }
    if (outerSel) {
      const opt = outerSel.options[outerSel.selectedIndex];
      const dot2=document.getElementById('outerColorDot'); if(dot2) dot2.style.background = (opt&&opt.dataset&&opt.dataset.hex)||'#e8f4f8';
    }

    document.querySelectorAll('#sysRow .sys-fast-btn').forEach(btn => {
      btn.classList.remove('active');
      btn.setAttribute('aria-pressed', 'false');
      if (btn.dataset.sys === sys) {
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
      }
    });

    const hiddenGrid = document.getElementById('unitTypeGrid');
    if (hiddenGrid) {
      hiddenGrid.querySelectorAll('.sys-unit-btn').forEach(b => b.classList.remove('active'));
      const targetBtn = hiddenGrid.querySelector(`[data-uid="${sys}"]`);
      if (targetBtn) { targetBtn.classList.add('active'); targetBtn.click(); }
    }
    if (typeof AdaptiveUI !== 'undefined') {
      AdaptiveUI.handleModeChange('workshop');
      AdaptiveUI.handleUnitTypeChange(sys);
    }

    document.querySelectorAll('.bead-btn').forEach(btn => {
      btn.classList.remove('active');
      btn.setAttribute('aria-pressed', 'false');
      if (btn.dataset.bead === bead) {
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
      }
    });

    (function(){const _qf=_getQuickAddField('itemMode'); if(_qf) _qf.value='workshop';})();

    /* ══ إصلاح: بناء الوصف مع المقاسات قبل الإضافة ══ */
    (function() {
      const SYS_NAMES = {
        sliding:    'نافذة سحاب',
        casement:   'نافذة مفصلي',
        pushout:    'نافذة دفع خارجي',
        fixed:      'نافذة ثابت',
        divided:    'نافذة مقسّمة',
        door:       'باب مفصلي',
        handrail:   'درابزين بلكونة',
        structure:  'واجهة استراكشر',
        curtainwall:'واجهة كارتن وول'
      };
      const descEl = document.getElementById('itemDesc');
      const wEl    = document.getElementById('itemWidth');
      const hEl    = document.getElementById('itemHeight');
      if (!descEl) return;
      const w = parseFloat(wEl?.value) || 0;
      const h = parseFloat(hEl?.value) || 0;
      const sysName = SYS_NAMES[sys] || sys;
      const dimsStr = (w > 0 && h > 0) ? ` أبعاد ${w}×${h} سم` : '';
      descEl.value = `توريد وتركيب ${sysName}${dimsStr}`;
    })();

    _getQuickAddField('itemWidth')?.dispatchEvent(new Event('input'));
    /* تأخير بسيط لضمان اكتمال تغيير النظام (ستراكشر/سحاب…) قبل إضافة البند،
       وإلا قد يُسجَّل البند بالنظام السابق — هذا سبب ظهور "سحاب" بدل "ستراكشر" */
    setTimeout(function() {
      _getQuickAddField('addItemBtn')?.click();
      closeQuickAddModal();
    }, 120);
  });
});



/* ===== block 3 (was index.html) ===== */

/* Header scroll effect — transforms at 8px */
(function() {
  const header = document.getElementById('mainHeader');
  let ticking = false;
  function onScroll() {
    if (!ticking) {
      requestAnimationFrame(() => {
        if (window.scrollY > 8) {
          header.classList.add('scrolled');
        } else {
          header.classList.remove('scrolled');
        }
        ticking = false;
      });
      ticking = true;
    }
  }
  window.addEventListener('scroll', onScroll, { passive: true });
})();



/* ===== block 4 (was index.html) ===== */

/* ═══════════════════════════════════════════════════════════════
   إصلاح حاسم: ضمان النظام الصحيح على كل بند (سحاب/ستراكشر/كارتن وول…)
   ─────────────────────────────────────────────────────────────
   السبب الجذري: المتغير الداخلي n في bundle.min.js يُحدَّث فقط عند نقر
   أزرار الشبكة المخفية (#unitTypeGrid)، وهي داخل display:none فلا يصلها
   النقر بشكل موثوق. لذلك قد يبقى النظام = sliding (سحاب) ويُحسب القص خطأ.
   الحل: نعترض Calculator.addItem ونصحّح حقل unit من الزر المرئي النشط.
   ═══════════════════════════════════════════════════════════════ */
(function() {
  'use strict';

  /* اقرأ النظام الصحيح من الزر المرئي النشط في الواجهة */
  function getActiveSystemId() {
    var btn = document.querySelector('#sysRow .sys-fast-btn.active')
           || document.querySelector('#unitTypeGrid .sys-unit-btn.active');
    return btn ? (btn.dataset.sys || btn.dataset.uid) : null;
  }

  /* استخرج id النظام من قيمة unit مهما كان شكلها */
  function unitIdOf(u) {
    if (!u) return null;
    if (typeof u === 'string') return u;
    if (typeof u === 'object' && u.id) return u.id;
    return null;
  }

  function installGuard() {
    if (!window.Calculator || typeof window.Calculator.addItem !== 'function') return false;
    if (window.Calculator.addItem._sysGuard) return true;

    var origAddItem = window.Calculator.addItem.bind(window.Calculator);

    window.Calculator.addItem = function(data) {
      try {
        data = data || {};
        var passedSys = unitIdOf(data.unit) || data.systemId;

        /* ── نظام مقفل (الإدخال الجماعي وغيره): ثقة مطلقة، لا تصحيح إطلاقاً ──
           هذا يمنع تحويل "سحاب" إلى "استركشر" عندما تكون الأزرار المرئية غير متزامنة. */
        if (data.systemLocked && passedSys) {
          var lockedUnit = null;
          if (window.Manufacturing && Array.isArray(window.Manufacturing.UNITS)) {
            lockedUnit = window.Manufacturing.UNITS.find(function(u){ return u.id === passedSys; });
          }
          data.unit = lockedUnit || { id: passedSys };
          data.systemId = passedSys;
          return origAddItem(data);
        }

        var activeSys = getActiveSystemId();

        /* القاعدة:
           - إن مُرِّر نظام صريح غير "sliding" نثق به (مثل confirmAddAll).
           - إن لم يُمرَّر نظام، أو مُرِّر sliding بينما الزر المرئي يقول غير ذلك،
             نصحّحه من الزر المرئي النشط — هذا يمنع الخلط. */
        var finalSys = passedSys;
        if (!finalSys) {
          finalSys = activeSys || 'sliding';
        } else if (finalSys === 'sliding' && activeSys && activeSys !== 'sliding') {
          /* الزر المرئي يقول ستراكشر/كارتن وول… لكن البند يحمل سحاب → صحّح */
          finalSys = activeSys;
        }

        /* ابنِ كائن unit كامل من Manufacturing.UNITS إن أمكن */
        var unitObj = null;
        if (window.Manufacturing && Array.isArray(window.Manufacturing.UNITS)) {
          unitObj = window.Manufacturing.UNITS.find(function(u){ return u.id === finalSys; });
        }
        data.unit = unitObj || { id: finalSys };
        data.systemId = finalSys;
      } catch (e) { /* في حال أي خطأ نمرر البيانات كما هي */ }

      return origAddItem(data);
    };
    window.Calculator.addItem._sysGuard = true;
    return true;
  }

  /* ثبّت الحارس بمجرد جاهزية Calculator */
  if (!installGuard()) {
    window.addEventListener('appReady', installGuard);
    var tries = 0;
    var iv = setInterval(function() {
      tries++;
      if (installGuard() || tries > 40) clearInterval(iv);
    }, 150);
  }
})();



/* ===== block 5 (was index.html) ===== */

/* ══ Inline Invoice Editing ══
   يجعل خلايا الجدول قابلة للتعديل بمجرد رسمها من bundle.min.js
   عبر MutationObserver على invTableBody
*/
(function() {
  /* الأعمدة القابلة للتعديل: 1=الوصف, 2=الكمية, 4=السعر */
  const EDITABLE_COLS = [1, 2, 4];

  function makeRowEditable(row) {
    if (row._editReady) return;
    row._editReady = true;
    row.querySelectorAll('td').forEach(function(td, i) {
      if (EDITABLE_COLS.includes(i)) {
        td.setAttribute('contenteditable', 'true');
        td.setAttribute('title', 'انقر للتعديل');
      }
    });
  }

  function observeTable() {
    const tbody = document.getElementById('invTableBody');
    if (!tbody) return;

    /* جعل الصفوف الموجودة قابلة للتعديل */
    tbody.querySelectorAll('tr').forEach(makeRowEditable);

    /* مراقبة الصفوف الجديدة */
    const obs = new MutationObserver(function(mutations) {
      mutations.forEach(function(m) {
        m.addedNodes.forEach(function(node) {
          if (node.nodeName === 'TR') makeRowEditable(node);
        });
      });
    });
    obs.observe(tbody, { childList: true });
  }

  /* تشغيل عند فتح الفاتورة */
  document.addEventListener('click', function(e) {
    if (e.target.closest('#printInvoiceBtn') || e.target.closest('[data-action="show-invoice"]')) return;
    /* نراقب متى يصبح officialInvoiceSection مرئياً */
  });

  /* مراقبة إزالة hidden من officialInvoiceSection */
  const section = document.getElementById('officialInvoiceSection');
  if (section) {
    const sObs = new MutationObserver(function() {
      if (!section.classList.contains('hidden')) {
        setTimeout(observeTable, 100);
      }
    });
    sObs.observe(section, { attributes: true, attributeFilter: ['class'] });
  }

  /* تشغيل فوري في حال كانت الصفحة تبدأ بالفاتورة مباشرة */
  document.addEventListener('DOMContentLoaded', function() {
    const s = document.getElementById('officialInvoiceSection');
    if (s && !s.classList.contains('hidden')) observeTable();
  });
})();

/* ══ إصلاح: إضافة المقاسات لعمود الوصف في جدول الفاتورة الداخلية ══ */
(function() {
  function patchInvRows() {
    const calc = window.Calculator;
    if (!calc) return;
    const items = calc.getItems ? calc.getItems() : [];
    if (!items.length) return;
    const rows = document.querySelectorAll('#invTableBody tr');
    rows.forEach(function(row, idx) {
      const item = items[idx];
      if (!item) return;
      const w = Number(item.width || item.widthCm) || 0;
      const h = Number(item.height || item.heightCm) || 0;
      if (w <= 0 || h <= 0) return;
      const descCell = row.cells[1];
      if (!descCell) return;
      const txt = descCell.textContent || '';
      const hasDims = /\d+[×x]\d+/.test(txt);
      if (!hasDims) {
        descCell.textContent = txt.trim() + ' (' + w + '\u00d7' + h + ' \u0633\u0645)';
      }
    });
  }
  document.addEventListener('click', function(e) {
    if (e.target.closest('#toggleInvoiceBtn')) setTimeout(patchInvRows, 250);
  });
})();



/* ===== block 6 (was index.html) ===== */

/* ══════════════════════════════════════════════
   INVENTORY MANAGEMENT — Full System
   نظام إدارة مخزون العواد والأسعار
   ══════════════════════════════════════════════ */
'use strict';

/* ── Utility helpers ── */
function invSetText(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}
function invEsc(s) {
  return String(s).replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
}
function invShowToast(msg, type) {
  const container = document.getElementById('invToastContainer');
  const toast = document.createElement('div');
  // Use correct CSS classes that match the stylesheet (t-success, t-error, t-warning, t-info)
  toast.className = 'inv-toast t-' + (type||'info');
  const iconMap = {success:'bi-check-circle-fill', error:'bi-x-circle-fill', warning:'bi-exclamation-triangle-fill', info:'bi-info-circle-fill'};
  toast.innerHTML = `<i class="bi ${iconMap[type]||iconMap.info}"></i> ${invEsc(msg)}`;
  if (container) {
    container.appendChild(toast);
    setTimeout(()=>{ toast.style.opacity='0'; toast.style.transition='opacity 0.4s'; setTimeout(()=>toast.remove(),400); }, 2500);
  } else {
    document.body.appendChild(toast);
    toast.style.cssText = 'position:fixed;bottom:24px;left:50%;transform:translateX(-50%);padding:10px 20px;border-radius:10px;font-size:13px;font-weight:600;z-index:9999;pointer-events:none;opacity:1;transition:opacity 0.4s;' +
      (type==='error'?'background:#fef2f2;color:#b91c1c;border:1px solid #fecaca':
       type==='success'?'background:#f0fdf4;color:#15803d;border:1px solid #bbf7d0':
       type==='warning'?'background:#fffbeb;color:#b45309;border:1px solid #fde68a':
       'background:#eff6ff;color:#1d4ed8;border:1px solid #bfdbfe');
    setTimeout(()=>{ toast.style.opacity='0'; setTimeout(()=>toast.remove(),400); }, 2500);
  }
}
function invShowConfirm(title, msg, confirmLabel, isDanger, onConfirm) {
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.45);backdrop-filter:blur(6px);z-index:9998;display:flex;align-items:center;justify-content:center;padding:1rem';
  ov.innerHTML = '<div style="background:#fff;border-radius:16px;padding:1.5rem;max-width:380px;width:100%;box-shadow:0 8px 32px rgba(0,0,0,.15)">' +
    '<h4 style="margin:0 0 .5rem;font-size:1rem;color:#111">' + invEsc(title) + '</h4>' +
    '<p style="margin:0 0 1.25rem;font-size:.875rem;color:#555">' + invEsc(msg) + '</p>' +
    '<div style="display:flex;gap:.5rem;justify-content:flex-end">' +
    '<button id="_invCancelBtn" style="padding:.45rem 1rem;border:1px solid #ddd;border-radius:8px;background:#fff;cursor:pointer;font-size:.875rem">إلغاء</button>' +
    '<button id="_invConfirmBtn" style="padding:.45rem 1rem;border:none;border-radius:8px;background:' + (isDanger?'#dc2626':'#1b5e32') + ';color:#fff;cursor:pointer;font-size:.875rem;font-weight:600">' + invEsc(confirmLabel||'تأكيد') + '</button>' +
    '</div></div>';
  document.body.appendChild(ov);
  ov.querySelector('#_invConfirmBtn').onclick = () => { ov.remove(); if(onConfirm) onConfirm(); };
  ov.querySelector('#_invCancelBtn').onclick = () => ov.remove();
  ov.onclick = e => { if(e.target===ov) ov.remove(); };
}

/* ── Data ── */
const SLIDING_PIECES = [{code:'FR-H',name:'حلق أفقي',stock:0,min:5},{code:'FR-V',name:'حلق عمودي',stock:0,min:5},{code:'SH-W',name:'عرض ضلفة سحاب',stock:0,min:8},{code:'SH-H',name:'ارتفاع ضلفة سحاب',stock:0,min:8},{code:'KB-S',name:'كعب سحاب',stock:0,min:4}];
const CASEMENT_PIECES = [{code:'FR-H',name:'حلق أفقي',stock:0,min:5},{code:'FR-V',name:'حلق عمودي',stock:0,min:5},{code:'CA-DH',name:'درفة أفقي',stock:0,min:8},{code:'CA-DV',name:'درفة رأسي',stock:0,min:8},{code:'CA-H',name:'البركلوز أفقي',stock:0,min:6},{code:'CA-V',name:'البركلوز رأسي',stock:0,min:6}];
const INV_SLIDING_PROFILES = [
  { id:'royal', name:'رويال',    defaultPrice:150 },
  { id:'sl10',  name:'سحاب 10', defaultPrice:140 },
  { id:'sl12',  name:'سحاب 12', defaultPrice:160 }
];
const INV_CASEMENT_PROFILES = [
  { id:'ca10', name:'قطاع 10', defaultPrice:130 },
  { id:'ca12', name:'قطاع 12', defaultPrice:145 },
  { id:'tb10', name:'تيوب 10', defaultPrice:120 },
  { id:'tb12', name:'تيوب 12', defaultPrice:135 }
];

const DEFAULT_WINDOW_TYPES = [
  { id:'sliding',  name:'سحاب',   icon:'🪟', iconClass:'wi-sliding',  desc:'نافذة سحاب — اختر القطاع المستخدم',   pieces: SLIDING_PIECES },
  { id:'casement', name:'مفصلي',  icon:'🚪', iconClass:'wi-casement', desc:'شباك مفصلي — اختر القطاع المستخدم',  pieces: CASEMENT_PIECES },
  { id:'pushout',  name:'دفع خارجي', icon:'↗️', iconClass:'wi-pushout',  desc:'نافذة دفع خارجي — فتح للخارج',
    pieces:[{code:'FR-H',name:'حلق أفقي',stock:0,min:5},{code:'FR-V',name:'حلق عمودي',stock:0,min:5},{code:'PO-DH',name:'درفة أفقي',stock:0,min:8},{code:'PO-DV',name:'درفة رأسي',stock:0,min:8},{code:'PO-H',name:'البركلوز أفقي',stock:0,min:6},{code:'PO-V',name:'البركلوز رأسي',stock:0,min:6}]},
  { id:'fixed',    name:'ثابت',       icon:'🔲', iconClass:'wi-fixed',    desc:'نافذة ثابتة — بدون فتح',
    pieces:[{code:'FR-H',name:'حلق أفقي',stock:0,min:5},{code:'FR-V',name:'حلق عمودي',stock:0,min:5}]},
  { id:'divided',  name:'مقسّم',      icon:'⊞', iconClass:'wi-divided',  desc:'نافذة مقسّمة — مع مقسّمات داخلية',
    pieces:[{code:'FR-H',name:'حلق أفقي',stock:0,min:5},{code:'FR-V',name:'حلق عمودي',stock:0,min:5},{code:'ML-V',name:'مقسّم رأسي',stock:0,min:4},{code:'ML-CH',name:'رأس مقسّم أفقي',stock:0,min:4},{code:'ML-H',name:'مقسّم أفقي',stock:0,min:4},{code:'ML-CV',name:'رأس مقسّم رأسي',stock:0,min:4}]},
  { id:'door',     name:'باب',        icon:'🚪', iconClass:'wi-door',     desc:'باب ألومنيوم — مفصلي أو مزدوج',
    pieces:[{code:'FR-H',name:'عتبة علوية/سفلية',stock:0,min:5},{code:'FR-V',name:'قائم عمودي',stock:0,min:5},{code:'MS-V',name:'قائم وسطي',stock:0,min:3},{code:'MS-H',name:'عتبة وسطى',stock:0,min:3},{code:'DR-SV',name:'شنكل رأسي',stock:0,min:6},{code:'DR-KH',name:'كعب أفقي',stock:0,min:4},{code:'DR-KB',name:'كعب سفلي',stock:0,min:4}]},
  { id:'handrail', name:'درابزين',    icon:'📏', iconClass:'wi-handrail', desc:'درابزين بلكونة — عمودي وأفقي',
    pieces:[{code:'HR-V',name:'عمود رأسي',stock:0,min:10},{code:'HR-HT',name:'سكة أفقية علوية',stock:0,min:5},{code:'HR-HB',name:'سكة أفقية سفلية',stock:0,min:5}]},
  { id:'structure',   name:'ستراكشر',    icon:'🔩', iconClass:'wi-structure',   desc:'نظام ستراكشر — تثبيت أمامي للزجاج',
    pieces:[{code:'ST-JD',name:'جداري',stock:0,min:5},{code:'ST-TR',name:'ترامزين',stock:0,min:5},{code:'ST-HA',name:'حلق استركشر',stock:0,min:5},{code:'ST-DA',name:'ضلفه استركشر',stock:0,min:5},{code:'ST-HA2',name:'حلق ادبتر',stock:0,min:5},{code:'ST-DA2',name:'ضلفه ادبتر',stock:0,min:5}]},
  { id:'curtainwall', name:'كارتن وول',   icon:'🏢', iconClass:'wi-curtainwall', desc:'كارتن وول — نظام واجهات زجاجية',
    pieces:[{code:'CW-TR',name:'ترامزين',stock:0,min:5},{code:'CW-KF',name:'كفر',stock:0,min:5},{code:'CW-BR',name:'برشر',stock:0,min:5},{code:'CW-AD',name:'ادبتر',stock:0,min:5},{code:'CW-ADC',name:'ادبتر سنتر',stock:0,min:5}]}
];

// ✅ تحميل النوافذ من Stock.html عبر التخزين المحلي الآمن (مزامنة حية)

function invStorageAvailable() {
  try {
    const probe = '__invStorageProbe__';
    localStorage.setItem(probe, '1');
    localStorage.removeItem(probe);
    return true;
  } catch (e) {
    return false;
  }
}

function invSafeParse(value, fallback) {
  if (typeof value !== 'string') return fallback;
  try { return JSON.parse(value); } catch (e) { return fallback; }
}

function invStorageGet(key, fallback) {
  if (window.AppStorage) return window.AppStorage.get(key, fallback);
  if (!invStorageAvailable()) return fallback;
  const raw = localStorage.getItem(key);
  return raw === null ? fallback : invSafeParse(raw, fallback);
}

function invStorageSet(key, value) {
  if (window.AppStorage) return window.AppStorage.set(key, value);
  if (!invStorageAvailable()) return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    console.warn('[InventoryStorage] فشل حفظ البيانات', e);
    return false;
  }
}

function loadWindowTypes() {
  return DEFAULT_WINDOW_TYPES.slice();
}
let INV_WINDOW_TYPES = loadWindowTypes();

let invStockData = {};
let invSectorPrices = { structure: 140, curtainwall: 160, default: 120 };
let invProfilePrices = {};
let invActiveProfiles = { sliding: 'royal', casement: 'ca10' };
let invEditTarget = null;
let invShowLowOnly = false;
let invDeleteTarget = null;

/* ── Storage + Real-time sync ── */
var _invSyncChannel = null;
(function() {
  try {
    _invSyncChannel = new BroadcastChannel('east_inv_sync');
    _invSyncChannel.onmessage = function(e) {
      if (e.data && e.data.type === 'inv_update') {
        if (e.data.stockData) invStockData = e.data.stockData;
        if (e.data.sectorPrices) Object.assign(invSectorPrices, e.data.sectorPrices);
        if (e.data.profilePrices) Object.assign(invProfilePrices, e.data.profilePrices);
        if (e.data.activeProfiles) Object.assign(invActiveProfiles, e.data.activeProfiles);
        if (typeof invRenderSections === 'function') invRenderSections();
        if (typeof invUpdateStats === 'function') invUpdateStats();
      }
    };
    window.addEventListener('storage', function(e) {
      if (e.key === 'inv_v2' && e.newValue) {
        try {
          invStockData = JSON.parse(e.newValue);
          if (typeof invRenderSections === 'function') invRenderSections();
          if (typeof invUpdateStats === 'function') invUpdateStats();
        } catch(err) {}
      }
    });
  } catch(e) {}
})();

function invSave() {
  invStorageSet('inv_v2', invStockData);
  invStorageSet('inv_sector_prices', invSectorPrices);
  invStorageSet('inv_profile_prices', invProfilePrices);
  invStorageSet('inv_active_profiles', invActiveProfiles);
  if (_invSyncChannel) {
    try {
      _invSyncChannel.postMessage({
        type: 'inv_update',
        stockData: invStockData,
        sectorPrices: invSectorPrices,
        profilePrices: invProfilePrices,
        activeProfiles: invActiveProfiles
      });
    } catch(e) {}
  }
}

function invLoad() {
  try {
    const s = invStorageGet('inv_v2', null); if (s) invStockData = s;
    const sp = invStorageGet('inv_sector_prices', null);
    if (sp && typeof sp === 'object') Object.assign(invSectorPrices, sp);
    const pp = invStorageGet('inv_profile_prices', null);
    if (pp && typeof pp === 'object') Object.assign(invProfilePrices, pp);
    const ap = invStorageGet('inv_active_profiles', null);
    if (ap && typeof ap === 'object') Object.assign(invActiveProfiles, ap);
  } catch (e) {
    console.warn('[InventoryStorage] فشل تحميل البيانات', e);
  }
  const pd = document.getElementById('invPriceDefault');
  if(pd) pd.value = invSectorPrices.default ?? 120;
  INV_WINDOW_TYPES.forEach(wt => {
    if(!invStockData[wt.id]) invStockData[wt.id] = {};
    wt.pieces.forEach(p => {
      if(!invStockData[wt.id][p.code]) invStockData[wt.id][p.code] = {stock:p.stock, min:p.min, notes:'', price:null};
    });
  });
  invRenderProfilePriceInputs();
}

function invRenderProfilePriceInputs() {
  const sc = document.getElementById('invSlidingProfilePrices');
  const cc = document.getElementById('invCasementProfilePrices');
  const inp = (label, pid, price) =>
    `<div style="display:flex;align-items:center;gap:6px;margin-bottom:4px">
       <span style="flex:1;font-size:11px;color:var(--md-on-surface-variant)">${label}</span>
       <input type="number" value="${price}" min="0"
         style="width:65px;padding:3px 6px;font-size:11px;border:1px solid var(--md-outline-variant,#dde4df);border-radius:6px;text-align:center"
         onchange="invSetProfilePrice('${pid}',this.value)">
       <span style="font-size:10px;color:var(--md-outline)">ر.س</span>
     </div>`;
  if (sc) sc.innerHTML = INV_SLIDING_PROFILES.map(p => inp(p.name, p.id, invProfilePrices[p.id] ?? p.defaultPrice)).join('');
  if (cc) cc.innerHTML = INV_CASEMENT_PROFILES.map(p => inp(p.name, p.id, invProfilePrices[p.id] ?? p.defaultPrice)).join('');
}

function invUpdateSectorPrice(sector, val) {
  invSectorPrices[sector] = Math.max(0, parseFloat(val)||0);
  invSave();
  invRenderSections(document.getElementById('invSearchInput')?.value || '');
}

function invSelectProfile(winId, profileId) {
  invActiveProfiles[winId] = profileId;
  invSave();
  invRenderSections(document.getElementById('invSearchInput')?.value || '');
}

function invSetProfilePrice(profileId, val) {
  const v = parseFloat(val);
  if (!isNaN(v) && v >= 0) {
    invProfilePrices[profileId] = v;
    invSave();
    invRenderSections(document.getElementById('invSearchInput')?.value || '');
  }
}



/* ── Status ── */
function invGetStatus(stock, min) {
  if(stock === 0) return {cls:'is-empty', label:'نفذ'};
  if(stock <= min) return {cls:'is-low', label:'منخفض'};
  return {cls:'is-ok', label:'متوفر'};
}

/* ── Render ── */
function invGetPiecePrice(winId, code) {
  const d = (invStockData[winId]||{})[code]||{};
  if(d.price !== undefined && d.price !== null && d.price !== '') return parseFloat(d.price);
  if (winId === 'sliding') {
    const pid = invActiveProfiles.sliding || 'royal';
    const prof = INV_SLIDING_PROFILES.find(p => p.id === pid);
    return invProfilePrices[pid] ?? (prof ? prof.defaultPrice : 150);
  }
  if (winId === 'casement') {
    const pid = invActiveProfiles.casement || 'ca10';
    const prof = INV_CASEMENT_PROFILES.find(p => p.id === pid);
    return invProfilePrices[pid] ?? (prof ? prof.defaultPrice : 130);
  }
  return invSectorPrices[winId] || invSectorPrices['default'];
}

function invRenderSections(query = '') {
  const container = document.getElementById('invWindowSections');
  if(!container) return;
  const q = query.trim().toLowerCase();
  let html = '';

  INV_WINDOW_TYPES.forEach(wt => {
    const sd = invStockData[wt.id]||{};
    let totalStock = 0, lowCount = 0;
    wt.pieces.forEach(p => { const d=sd[p.code]||{}; const s=d.stock??p.stock; const m=d.min??p.min; totalStock+=s; if(s<=m)lowCount++; });

    const pieces = wt.pieces.filter(p => {
      const d=sd[p.code]||{}; const s=d.stock??p.stock; const m=d.min??p.min;
      if(invShowLowOnly && s>m) return false;
      if(q) return p.code.toLowerCase().includes(q)||p.name.includes(q)||wt.name.includes(q);
      return true;
    });

    if(!pieces.length && q) return;

    // Profile selector for sliding/casement
    let invProfileBar = '';
    if (wt.id === 'sliding' || wt.id === 'casement') {
      const profiles = wt.id === 'sliding' ? INV_SLIDING_PROFILES : INV_CASEMENT_PROFILES;
      const activePid = invActiveProfiles[wt.id] || profiles[0].id;
      invProfileBar = `<div class="inv-profile-bar">
        <span class="inv-profile-label">القطاع:</span>
        ${profiles.map(p => {
          const price = invProfilePrices[p.id] ?? p.defaultPrice;
          const isActive = p.id === activePid;
          return `<button class="inv-profile-btn${isActive?' active':''}" onclick="invSelectProfile('${wt.id}','${p.id}')">
            <span>${p.name}</span>
            <input class="inv-profile-price" type="number" value="${price}" min="0"
              onclick="event.stopPropagation()"
              onchange="invSetProfilePrice('${p.id}',this.value);event.stopPropagation()"
              title="سعر عود ${p.name}">
            <span style="font-size:9px;color:var(--md-outline)">ر.س</span>
          </button>`;
        }).join('')}
      </div>`;
    }

    html += `<div class="inv-win-section" id="invSec-${wt.id}">
      <div class="inv-win-header">
        <div class="inv-win-header-left">
          <div class="inv-win-icon ${wt.iconClass}">${wt.icon}</div>
          <div><div class="inv-win-name">${wt.name}</div><div class="inv-win-desc">${wt.desc}</div></div>
        </div>
        <div class="inv-win-actions">
          ${lowCount>0?`<span class="inv-low-badge">${lowCount} منخفض</span>`:''}
          <span class="inv-sec-total" id="invBadge-${wt.id}">${totalStock} عود</span>
        </div>
      </div>
      ${invProfileBar}
      <div class="inv-table-wrap">
        <div class="inv-tbl-scroll">
          <table class="inv-tbl">
            <thead><tr><th>#</th><th>الكود</th><th>اسم القطعة</th><th>الكمية الحالية</th><th>الحد الأدنى</th><th>الحالة</th><th>ملاحظات</th><th>إجراء</th></tr></thead>
            <tbody>`;

    pieces.forEach((p,i) => {
      const d=sd[p.code]||{}; const stock=d.stock??p.stock; const min=d.min??p.min;
      const notes=d.notes||''; const st=invGetStatus(stock,min);
      const unitPrice=invGetPiecePrice(wt.id,p.code);
      const totalVal=(stock*unitPrice).toFixed(2);
      const rid=`invRow-${wt.id}-${p.code.replace(/[^a-zA-Z0-9]/g,'-')}`;
      html+=`<tr id="${rid}">
        <td>${i+1}</td>
        <td><span class="inv-piece-code">${invEsc(p.code)}</span></td>
        <td class="inv-piece-name">${invEsc(p.name)}<span class="inv-price-sub">القيمة: ${totalVal} ر.س (${unitPrice}/عود)</span></td>
        <td><div class="inv-stock-wrap">
          <button type="button" class="inv-qty-btn inv-qty-sub" data-action="adjust-stock" data-window="${wt.id}" data-code="${invEsc(p.code)}" data-delta="-1"><i class="bi bi-dash"></i></button>
          <input type="number" class="inv-stock-input" value="${stock}" min="0" data-action="set-stock" data-window="${wt.id}" data-code="${invEsc(p.code)}">
          <button type="button" class="inv-qty-btn inv-qty-add" data-action="adjust-stock" data-window="${wt.id}" data-code="${invEsc(p.code)}" data-delta="1"><i class="bi bi-plus"></i></button>
          <span class="inv-stock-unit">عود</span>
        </div></td>
        <td><input type="number" class="inv-min-input" value="${min}" min="0" data-action="set-min" data-window="${wt.id}" data-code="${invEsc(p.code)}"></td>
        <td><span class="inv-status ${st.cls}" id="invSt-${wt.id}-${p.code.replace(/[^a-zA-Z0-9]/g,'-')}">${st.label}</span></td>
        <td style="color:var(--md-outline,#6f8578);font-size:.75rem">${invEsc(notes)}</td>
        <td><div style="display:flex;gap:.25rem">
          <button type="button" class="button button--ghost btn-sm" data-action="open-edit" data-window="${wt.id}" data-code="${invEsc(p.code)}"><i class="bi bi-pencil-fill"></i></button>
          <button type="button" class="button button--ghost btn-sm" style="color:#ba1a1a" data-action="open-delete" data-window="${wt.id}" data-code="${invEsc(p.code)}"><i class="bi bi-trash3-fill"></i></button>
        </div></td>
      </tr>`;
    });

    html+=`</tbody></table></div>
        <div class="inv-sec-footer"><span>إجمالي ${wt.name}</span><strong id="invFooter-${wt.id}">${totalStock} عود</strong></div>
      </div></div>`;
  });

  container.innerHTML = html || '<p style="text-align:center;padding:2rem;color:var(--md-outline,#6f8578)">لا توجد نتائج</p>';
  invUpdateStats();
  invUpdateSummary();
}

/* ── Stats ── */
function invUpdateStats() {
  let totalRods=0,low=0,empty=0,totalCap=0;
  INV_WINDOW_TYPES.forEach(wt => {
    const sd=invStockData[wt.id]||{};
    wt.pieces.forEach(p => {
      const d=sd[p.code]||{}; const s=d.stock??p.stock; const m=d.min??p.min;
      totalRods+=s; if(s===0)empty++; else if(s<=m)low++;
      totalCap+=s*invGetPiecePrice(wt.id,p.code);
    });
  });
  invSetText('invTotalRods', totalRods);
  invSetText('invTotalCapital', totalCap.toFixed(2)+' ر.س');
  invSetText('invLowCount', low);
  invSetText('invEmptyCount', empty);

  const alert = document.getElementById('invLowAlert');
  if(alert) {
    if(low+empty>0){alert.classList.remove('hidden'); alert.style.display='flex'; invSetText('invAlertText',`يوجد ${empty} صنف نفذ و ${low} منخفض — يُنصح بإعادة الطلب`);}
    else{alert.classList.add('hidden'); alert.style.display='none';}
  }
}

function invUpdateSummary() {
  let html='';
  INV_WINDOW_TYPES.forEach(wt => {
    const sd=invStockData[wt.id]||{}; let total=0,hasAlert=false,cap=0;
    wt.pieces.forEach(p=>{ const d=sd[p.code]||{}; const s=d.stock??p.stock; const m=d.min??p.min; total+=s; if(s<=m)hasAlert=true; cap+=s*invGetPiecePrice(wt.id,p.code); });
    html+=`<div class="inv-sum-item${hasAlert?' inv-alert-row':''}">
      <span>${wt.icon} ${wt.name}</span>
      <div style="text-align:left"><strong>${total} عود</strong><span style="display:block;font-size:11px;color:#b98b14;font-weight:700">${cap.toFixed(2)} ر.س</span></div>
    </div>`;
  });
  const el=document.getElementById('invSummaryItems'); if(el) el.innerHTML=html;
}

/* ── Stock actions ── */
function invSetStock(winId, code, val) {
  const n=Math.max(0,parseInt(val)||0);
  invEnsure(winId,code); invStockData[winId][code].stock=n;
  invSave(); invUpdateRowBadge(winId,code); invUpdateStats(); invUpdateSummary(); invUpdateSecBadge(winId);
}
function invSetMin(winId, code, val) {
  const n=Math.max(0,parseInt(val)||0);
  invEnsure(winId,code); invStockData[winId][code].min=n;
  invSave(); invUpdateRowBadge(winId,code); invUpdateStats();
}
function invAdjustStock(winId, code, delta) {
  invEnsure(winId,code);
  const d=invStockData[winId][code];
  d.stock=Math.max(0,(d.stock||0)+delta);
  const row=document.getElementById(`invRow-${winId}-${code.replace(/[^a-zA-Z0-9]/g,'-')}`);
  if(row){const inp=row.querySelector('.inv-stock-input'); if(inp) inp.value=d.stock;}
  invSave(); invUpdateRowBadge(winId,code); invUpdateStats(); invUpdateSummary(); invUpdateSecBadge(winId);
}
function invEnsure(winId, code) {
  if(!invStockData[winId]) invStockData[winId]={};
  if(!invStockData[winId][code]) {
    const wt=INV_WINDOW_TYPES.find(w=>w.id===winId);
    const p=wt?wt.pieces.find(p=>p.code===code):null;
    invStockData[winId][code]={stock:p?p.stock:0, min:p?p.min:5, notes:'', price:null};
  }
}
function invUpdateRowBadge(winId, code) {
  const d=invStockData[winId][code]||{}; const st=invGetStatus(d.stock,d.min);
  const el=document.getElementById(`invSt-${winId}-${code.replace(/[^a-zA-Z0-9]/g,'-')}`);
  if(el){el.className=`inv-status ${st.cls}`;el.textContent=st.label;}
  const row=document.getElementById(`invRow-${winId}-${code.replace(/[^a-zA-Z0-9]/g,'-')}`);
  if(row){const sub=row.querySelector('.inv-price-sub'); if(sub){const up=invGetPiecePrice(winId,code); sub.textContent=`القيمة: ${(d.stock*up).toFixed(2)} ر.س (${up}/عود)`;}}
}
function invUpdateSecBadge(winId) {
  const sd=invStockData[winId]||{};
  const wt=INV_WINDOW_TYPES.find(w=>w.id===winId); if(!wt) return;
  let total=0; wt.pieces.forEach(p=>{const d=sd[p.code]||{}; total+=d.stock??p.stock;});
  const b=document.getElementById('invBadge-'+winId); if(b) b.textContent=total+' عود';
  const f=document.getElementById('invFooter-'+winId); if(f) f.textContent=total+' عود';
}

/* ── Modals ── */
function invOpenAddModal() {
  invEditTarget=null; invSetText('invModalTitle','إضافة صنف جديد');
  const wt=document.getElementById('invModalWindowType');
  if(wt){ wt.innerHTML=INV_WINDOW_TYPES.map(w=>`<option value="${w.id}">${w.name}</option>`).join(''); wt.value='sliding'; }
  ['invModalCode','invModalName','invModalStock','invModalMin','invModalNotes','invModalPrice'].forEach(id=>{const el=document.getElementById(id); if(el) el.value='';});
  const mc=document.getElementById('invModalCode'); if(mc) mc.readOnly=false;
  const ov=document.getElementById('invModalOverlay'); if(ov) ov.classList.add('open');
  setTimeout(()=>document.getElementById('invModalCode')?.focus(),150);
}
function invOpenEditModal(winId, code) {
  invEditTarget={winId,code}; invSetText('invModalTitle','تعديل صنف');
  const wt=INV_WINDOW_TYPES.find(w=>w.id===winId);
  const p=wt?wt.pieces.find(p=>p.code===code):null;
  const d=(invStockData[winId]||{})[code]||{};
  const mwt=document.getElementById('invModalWindowType'); if(mwt) mwt.value=winId;
  const mc=document.getElementById('invModalCode'); if(mc){mc.value=code; mc.readOnly=true;}
  const mn=document.getElementById('invModalName'); if(mn) mn.value=p?p.name:'';
  const ms=document.getElementById('invModalStock'); if(ms) ms.value=d.stock??(p?p.stock:0);
  const mm=document.getElementById('invModalMin'); if(mm) mm.value=d.min??(p?p.min:5);
  const mp=document.getElementById('invModalPrice'); if(mp) mp.value=d.price!==undefined&&d.price!==null?d.price:'';
  const mno=document.getElementById('invModalNotes'); if(mno) mno.value=d.notes||'';
  const ov=document.getElementById('invModalOverlay'); if(ov) ov.classList.add('open');
}
function invCloseModal() { document.getElementById('invModalOverlay')?.classList.remove('open'); invEditTarget=null; }
function invSaveModalItem() {
  const winId=document.getElementById('invModalWindowType')?.value;
  const code=(document.getElementById('invModalCode')?.value||'').trim().toUpperCase();
  const name=(document.getElementById('invModalName')?.value||'').trim();
  const stock=parseInt(document.getElementById('invModalStock')?.value)||0;
  const min=parseInt(document.getElementById('invModalMin')?.value)||0;
  const priceVal=document.getElementById('invModalPrice')?.value;
  const price=priceVal!==''?parseFloat(priceVal):null;
  const notes=(document.getElementById('invModalNotes')?.value||'').trim();
  if(!code||!name){invShowToast('الكود والاسم مطلوبان','error'); return;}
  if(!invStockData[winId]) invStockData[winId]={};
  invStockData[winId][code]={stock,min,notes,price};
  const wt=INV_WINDOW_TYPES.find(w=>w.id===winId);
  if(wt&&!wt.pieces.find(p=>p.code===code)) wt.pieces.push({code,name,stock,min});
  else if(wt){const p=wt.pieces.find(p=>p.code===code); if(p) p.name=name;}
  invSave(); invCloseModal(); invRenderSections(); invShowToast('تم الحفظ بنجاح','success');
}

/* ── Delete ── */
function invOpenDeleteModal(winId, code) {
  invDeleteTarget={winId,code};
  const wt=INV_WINDOW_TYPES.find(w=>w.id===winId);
  const p=wt?wt.pieces.find(p=>p.code===code):null;
  invSetText('invDeleteMsg',`هل أنت متأكد من حذف الصنف "${p?p.name:code}" (${code}) من قسم "${wt?wt.name:''}؟"`);
  document.getElementById('invDeleteOverlay')?.classList.add('open');
}
function invCloseDeleteModal(){ document.getElementById('invDeleteOverlay')?.classList.remove('open'); invDeleteTarget=null; }
function invConfirmDelete() {
  if(!invDeleteTarget) return;
  const {winId,code}=invDeleteTarget;
  if(invStockData[winId]) delete invStockData[winId][code];
  const wt=INV_WINDOW_TYPES.find(w=>w.id===winId);
  if(wt){const idx=wt.pieces.findIndex(p=>p.code===code); if(idx!==-1)wt.pieces.splice(idx,1);}
  invSave(); invCloseDeleteModal(); invRenderSections(); invShowToast('تم حذف الصنف','warning');
}

/* ── Window Manager ── */
function invOpenWindowManager() {
  const sel=document.getElementById('invWmSelectWindow');
  if(sel) sel.innerHTML=INV_WINDOW_TYPES.map(w=>`<option value="${w.id}">${w.name}</option>`).join('');
  invLoadWmPieces();
  document.getElementById('invWinMgrOverlay')?.classList.add('open');
}
function invCloseWindowManager(){ document.getElementById('invWinMgrOverlay')?.classList.remove('open'); }

function invSwitchWmTab(n) {
  // Correct class selectors matching the actual HTML/CSS
  document.querySelectorAll('#invWinMgrOverlay .inv-wmgr-tab').forEach((b,i) => {
    b.classList.toggle('active', i===n-1);
  });
  const pane1 = document.getElementById('invWmPane1');
  const pane2 = document.getElementById('invWmPane2');
  if (pane1) pane1.style.display = n===1 ? '' : 'none';
  if (pane2) pane2.style.display = n===2 ? '' : 'none';
  if (n===2) invLoadWmExistingPieces();
}

function invLoadWmPieces() {
  // Tab 1: New window pieces list (invWmPiecesList used for adding new window)
  const list = document.getElementById('invWmPiecesList');
  if (list && list.innerHTML.trim() === '') {
    list.innerHTML = ''; // empty placeholder row will be added via invAddWmPieceBtn
  }
}

function invLoadWmExistingPieces() {
  // Tab 2: Existing window pieces
  const sel = document.getElementById('invWmSelectWindow');
  const winId = sel ? sel.value : '';
  const wt = INV_WINDOW_TYPES.find(w => w.id === winId);
  const list = document.getElementById('invWmExistingPieces');
  if (!list || !wt) return;
  const sd = invStockData[winId] || {};
  list.innerHTML = wt.pieces.length ? wt.pieces.map(p => {
    const d = sd[p.code] || {};
    return `<div class="piece-row-modal" style="display:grid;grid-template-columns:1fr 1fr 80px 80px;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid var(--md-outline-variant,#dde4df)">
      <input class="p-code inv-form-control" value="${p.code}" placeholder="كود" style="font-size:11px">
      <input class="p-name inv-form-control" value="${p.name}" placeholder="اسم" style="font-size:11px">
      <input class="p-stock inv-form-control" type="number" value="${d.stock??p.stock}" placeholder="كمية" style="font-size:11px">
      <input class="p-min inv-form-control" type="number" value="${d.min??p.min}" placeholder="حد أدنى" style="font-size:11px">
    </div>`;
  }).join('') : '<p style="text-align:center;padding:1rem;color:var(--md-outline,#6f8578);font-size:.8125rem">لا توجد قطع — أضف قطعة أدناه</p>';
}

function invSaveWindowManager() {
  // Determine which tab is active
  const tab1 = document.getElementById('invWmPane1');
  const tab2 = document.getElementById('invWmPane2');
  const isTab2 = tab2 && tab2.style.display !== 'none';

  if (isTab2) {
    // Tab 2: save edits to existing window's pieces
    const sel = document.getElementById('invWmSelectWindow');
    const winId = sel ? sel.value : '';
    const wt = INV_WINDOW_TYPES.find(w => w.id === winId);
    const list = document.getElementById('invWmExistingPieces');
    if (!wt || !list) { invCloseWindowManager(); return; }
    const rows = list.querySelectorAll('.piece-row-modal');
    wt.pieces = [];
    if (!invStockData[winId]) invStockData[winId] = {};
    rows.forEach(row => {
      const c = row.querySelector('.p-code')?.value.trim().toUpperCase();
      const n = row.querySelector('.p-name')?.value.trim();
      const s = parseInt(row.querySelector('.p-stock')?.value)||0;
      const m = parseInt(row.querySelector('.p-min')?.value)||0;
      if (c && n) {
        wt.pieces.push({code:c, name:n, stock:s, min:m});
        if (!invStockData[winId][c]) invStockData[winId][c] = {stock:s, min:m, notes:'', price:null};
        else { invStockData[winId][c].stock=s; invStockData[winId][c].min=m; }
      }
    });
    invSave();
    invRenderSections(document.getElementById('invSearchInput')?.value||'');
    invShowToast('تم حفظ التغييرات بنجاح','success');
    invCloseWindowManager();
  } else {
    // Tab 1: create new window type
    const nameEl = document.getElementById('invWmWinName');
    const idEl   = document.getElementById('invWmWinId');
    const descEl = document.getElementById('invWmWinDesc');
    const name = nameEl?.value.trim();
    const id   = idEl?.value.trim().toLowerCase().replace(/\s+/g,'-');
    const desc = descEl?.value.trim() || '';
    if (!name || !id) { invShowToast('الاسم والمعرّف مطلوبان','error'); return; }
    if (INV_WINDOW_TYPES.find(w => w.id === id)) { invShowToast('المعرّف موجود مسبقاً، اختر معرّفاً مختلفاً','error'); return; }
    const icon = document.querySelector('#invWmIconPicker .inv-icon-opt.selected')?.dataset.icon || '🪟';
    // Collect pieces from Tab 1 list
    const list = document.getElementById('invWmPiecesList');
    const pieces = [];
    if (list) {
      list.querySelectorAll('.piece-row-modal').forEach(row => {
        const c = row.querySelector('.p-code')?.value.trim().toUpperCase();
        const n = row.querySelector('.p-name')?.value.trim();
        const s = parseInt(row.querySelector('.p-stock')?.value)||0;
        const m = parseInt(row.querySelector('.p-min')?.value)||0;
        if (c && n) pieces.push({code:c, name:n, stock:s, min:m});
      });
    }
    INV_WINDOW_TYPES.push({id, name, icon, iconClass:'wi-structure', desc, pieces});
    invStockData[id] = {};
    pieces.forEach(p => { invStockData[id][p.code] = {stock:p.stock, min:p.min, notes:'', price:null}; });
    invSave();
    invRenderSections(document.getElementById('invSearchInput')?.value||'');
    invShowToast(`تمت إضافة نافذة "${name}" بنجاح`,'success');
    invCloseWindowManager();
  }
}

/* ══ PANEL SCROLL ══ */
function invTogglePanel() {
  const panel = document.getElementById('inventoryPanel');
  if (panel) panel.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/* ══ EVENT LISTENERS ══ */
document.addEventListener('DOMContentLoaded', function() {

  /* ── Init — only run if inventory panel exists on this page ── */
  if (!document.getElementById('inventoryPanel') && !document.getElementById('invSearchInput')) return;

  invLoad();
  invRenderSections();
  invUpdateStats();

  /* — Main toolbar buttons — */
  document.getElementById('invOpenAddBtn')?.addEventListener('click', invOpenAddModal);
  document.getElementById('invOpenWindowManagerBtn')?.addEventListener('click', invOpenWindowManager);

  // Sidebar quick-action buttons
  document.getElementById('invOpenAddBtnSidebar')?.addEventListener('click', invOpenAddModal);
  document.getElementById('invExportJsonBtnSidebar')?.addEventListener('click', function() {
    const data = { stockData: invStockData, sectorPrices: invSectorPrices, profilePrices: invProfilePrices, activeProfiles: invActiveProfiles, windowTypes: INV_WINDOW_TYPES };
    const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'inventory-' + new Date().toISOString().slice(0,10) + '.json';
    a.click(); URL.revokeObjectURL(a.href);
    invShowToast('تم تصدير المخزون بنجاح','success');
  });

  document.getElementById('invExportBtn')?.addEventListener('click', function() {
    const data = { stockData: invStockData, sectorPrices: invSectorPrices, profilePrices: invProfilePrices, activeProfiles: invActiveProfiles, windowTypes: INV_WINDOW_TYPES };
    const blob = new Blob([JSON.stringify(data, null, 2)], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'inventory-' + new Date().toISOString().slice(0,10) + '.json';
    a.click(); URL.revokeObjectURL(a.href);
    invShowToast('تم تصدير المخزون بنجاح','success');
  });

  document.getElementById('invImportFileInput')?.addEventListener('change', function(e) {
    const file = e.target.files[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = function(ev) {
      try {
        const data = JSON.parse(ev.target.result);
        if (data.stockData) Object.assign(invStockData, data.stockData);
        if (data.sectorPrices) Object.assign(invSectorPrices, data.sectorPrices);
        if (data.profilePrices) Object.assign(invProfilePrices, data.profilePrices);
        if (data.activeProfiles) Object.assign(invActiveProfiles, data.activeProfiles);
        if (data.windowTypes && Array.isArray(data.windowTypes)) INV_WINDOW_TYPES.splice(0, INV_WINDOW_TYPES.length, ...data.windowTypes);
        invSave(); invRenderSections(); invUpdateStats();
        invShowToast('تم استيراد المخزون بنجاح','success');
      } catch(err) { invShowToast('خطأ في قراءة الملف','error'); }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  document.getElementById('invPrintBtn')?.addEventListener('click', function() {
    if (window.AppStorage && typeof window.AppStorage.printGlassStock === 'function' && window.GLASS_TYPES) {
      var stock = window.AppStorage.get(window.AppStorage.KEYS.GLASS_INV, {});
      window.AppStorage.printGlassStock(window.GLASS_TYPES, stock);
    } else { window.open(location.href, '_blank'); }
  });

  /* — Search & filters — */
  document.getElementById('invSearchInput')?.addEventListener('input', function() {
    invRenderSections(this.value);
  });

  document.getElementById('invLowOnlyBtn')?.addEventListener('click', function() {
    invShowLowOnly = !invShowLowOnly;
    this.classList.toggle('button--primary', invShowLowOnly);
    this.classList.toggle('button--ghost', !invShowLowOnly);
    invRenderSections(document.getElementById('invSearchInput')?.value || '');
  });

  document.getElementById('invResetAllStockBtn')?.addEventListener('click', function() {
    invShowConfirm('إعادة تعيين المخزون', 'هل أنت متأكد من إعادة تعيين جميع الكميات إلى الصفر؟', 'إعادة تعيين', true, function() {
      INV_WINDOW_TYPES.forEach(wt => {
        wt.pieces.forEach(p => {
          if (invStockData[wt.id] && invStockData[wt.id][p.code]) invStockData[wt.id][p.code].stock = 0;
        });
      });
      invSave(); invRenderSections(); invShowToast('تم إعادة تعيين المخزون', 'warning');
    });
  });

  document.getElementById('invFillDefaultsBtn')?.addEventListener('click', function() {
    INV_WINDOW_TYPES.forEach(wt => {
      if (!invStockData[wt.id]) invStockData[wt.id] = {};
      wt.pieces.forEach(p => {
        if (!invStockData[wt.id][p.code]) invStockData[wt.id][p.code] = {stock: p.min * 2 || 10, min: p.min, notes: '', price: null};
        else if ((invStockData[wt.id][p.code].stock || 0) === 0) invStockData[wt.id][p.code].stock = p.min * 2 || 10;
      });
    });
    invSave(); invRenderSections(); invShowToast('تم التعبئة التلقائية', 'success');
  });

  /* — Stock table event delegation — */
  document.getElementById('invWindowSections')?.addEventListener('change', function(e) {
    const el = e.target;
    const action = el.dataset.action;
    if (action === 'set-stock') invSetStock(el.dataset.window, el.dataset.code, el.value);
    if (action === 'set-min')   invSetMin(el.dataset.window, el.dataset.code, el.value);
  });

  document.getElementById('invWindowSections')?.addEventListener('click', function(e) {
    const btn = e.target.closest('[data-action]'); if (!btn) return;
    const { action } = btn.dataset;
    const win = btn.dataset.window;
    const code = btn.dataset.code;
    if (action === 'adjust-stock') invAdjustStock(win, code, parseInt(btn.dataset.delta));
    if (action === 'open-edit')    invOpenEditModal(win, code);
    if (action === 'open-delete')  invOpenDeleteModal(win, code);
  });

  /* — Add/Edit Modal — */
  document.getElementById('invModalCloseBtn')?.addEventListener('click', invCloseModal);
  document.getElementById('invModalCancelBtn')?.addEventListener('click', invCloseModal);
  document.getElementById('invModalSaveBtn')?.addEventListener('click', invSaveModalItem);
  document.getElementById('invModalOverlay')?.addEventListener('click', function(e) { if (e.target === this) invCloseModal(); });

  /* — Delete Dialog — */
  document.getElementById('invDeleteCancelBtn')?.addEventListener('click', invCloseDeleteModal);
  document.getElementById('invDeleteConfirmBtn')?.addEventListener('click', invConfirmDelete);
  document.getElementById('invDeleteOverlay')?.addEventListener('click', function(e) { if (e.target === this) invCloseDeleteModal(); });

  /* — Window Manager — */
  document.getElementById('invWmCloseBtn')?.addEventListener('click', invCloseWindowManager);
  document.getElementById('invWmCloseFooterBtn')?.addEventListener('click', invCloseWindowManager);
  document.getElementById('invWmSaveBtn')?.addEventListener('click', invSaveWindowManager);
  document.getElementById('invWinMgrOverlay')?.addEventListener('click', function(e) { if (e.target === this) invCloseWindowManager(); });

  document.getElementById('invWmTab1')?.addEventListener('click', function() { invSwitchWmTab(1); });
  document.getElementById('invWmTab2')?.addEventListener('click', function() { invSwitchWmTab(2); });
  document.getElementById('invWmSelectWindow')?.addEventListener('change', invLoadWmExistingPieces);

  /* — Icon picker in window manager — */
  document.getElementById('invWmIconPicker')?.addEventListener('click', function(e) {
    const opt = e.target.closest('.inv-icon-opt'); if (!opt) return;
    this.querySelectorAll('.inv-icon-opt').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
  });

  /* — Add piece row (Tab 1 — new window) — */
  document.getElementById('invAddWmPieceBtn')?.addEventListener('click', function() {
    const list = document.getElementById('invWmPiecesList'); if (!list) return;
    const row = document.createElement('div');
    row.className = 'piece-row-modal';
    row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 80px 80px auto;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid var(--md-outline-variant,#dde4df)';
    row.innerHTML = `<input class="p-code inv-form-control" placeholder="كود" style="font-size:11px">
      <input class="p-name inv-form-control" placeholder="اسم القطعة" style="font-size:11px">
      <input class="p-stock inv-form-control" type="number" value="0" style="font-size:11px">
      <input class="p-min inv-form-control" type="number" value="5" style="font-size:11px">
      <button type="button" style="background:#ffdad6;color:#ba1a1a;border:none;border-radius:6px;padding:3px 7px;cursor:pointer" onclick="this.closest('.piece-row-modal').remove()"><i class="bi bi-x"></i></button>`;
    list.appendChild(row);
    row.querySelector('.p-code')?.focus();
  });

  /* — Add piece row (Tab 2 — existing window) — */
  document.getElementById('invAddWmExistingPieceBtn')?.addEventListener('click', function() {
    const list = document.getElementById('invWmExistingPieces'); if (!list) return;
    list.querySelector('p')?.remove();
    const row = document.createElement('div');
    row.className = 'piece-row-modal';
    row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 80px 80px auto;gap:6px;align-items:center;padding:6px 0;border-bottom:1px solid var(--md-outline-variant,#dde4df)';
    row.innerHTML = `<input class="p-code inv-form-control" placeholder="كود" style="font-size:11px">
      <input class="p-name inv-form-control" placeholder="اسم القطعة" style="font-size:11px">
      <input class="p-stock inv-form-control" type="number" value="0" style="font-size:11px">
      <input class="p-min inv-form-control" type="number" value="5" style="font-size:11px">
      <button type="button" style="background:#ffdad6;color:#ba1a1a;border:none;border-radius:6px;padding:3px 7px;cursor:pointer" onclick="this.closest('.piece-row-modal').remove()"><i class="bi bi-x"></i></button>`;
    list.appendChild(row);
    row.querySelector('.p-code')?.focus();
  });

  /* — Sidebar sector price inputs (correct IDs from HTML) — */
  document.getElementById('invPriceDefault')?.addEventListener('change', function() { invUpdateSectorPrice('default', this.value); });
  document.getElementById('invPriceStructure')?.addEventListener('change', function() { invUpdateSectorPrice('structure', this.value); });
  document.getElementById('invPriceCurtainwall')?.addEventListener('change', function() { invUpdateSectorPrice('curtainwall', this.value); });

});



/* ===== block 7 (was index.html) ===== */

/* إخفاء المخزون — يتم مرة واحدة عند التحميل (بدون setInterval) */
/* Note: inventoryPanel belongs to Stock.html; this guard prevents console errors on index.html */
document.addEventListener('DOMContentLoaded', function() {
  var inv = document.getElementById('inventoryPanel');
  if (inv) { inv.style.display = 'none'; inv.style.visibility = 'hidden'; inv.style.height = '0'; inv.style.overflow = 'hidden'; }
});



/* ===== block 8 (was index.html) ===== */

/* ══ Print Invoice — طباعة مباشرة من DOM الفاتورة ══ */
(function() {
  /* حفظ window.print الأصلية قبل أي تعديل */
  window.__origPrint = window.print.bind(window);

  function printInvoice() {
    var calc = window.Calculator;
    if (!calc || !calc.getItems || !calc.getItems().length) {
      if (window.Utils && window.Utils.showNotification)
        window.Utils.showNotification('أضف بنوداً في الفاتورة أولاً', 'warning', 4000);
      else alert('أضف بنوداً في الفاتورة أولاً');
      return;
    }

    /* تأكد أن الفاتورة مملوءة بالبيانات الحديثة قبل الطباعة */
    if (window.UI && window.UI.showOfficialInvoice) {
      window.UI.showOfficialInvoice();
    }

    /* افتح نافذة طباعة منفصلة تحتوي فقط على محتوى الفاتورة */
    setTimeout(function() {
      var section = document.getElementById('officialInvoiceSection');
      var area = document.getElementById('officialInvoicePrintArea');
      if (!area || !section) { alert('لم يتم العثور على محتوى الفاتورة'); return; }

      /* تحقق أن جدول الفاتورة يحتوي على صفوف فعلية */
      var rows = area.querySelectorAll('#invTableBody tr');
      if (!rows.length) {
        if (window.Utils && window.Utils.showNotification)
          window.Utils.showNotification('الفاتورة فارغة — لم تُملأ البنود بعد، حاول مرة أخرى', 'warning', 4000);
        else alert('الفاتورة فارغة — لم تُملأ البنود بعد، حاول مرة أخرى');
        return;
      }

      /* الطباعة تبني نسختيها بنفسها (عرض سعر + تفصيلية) فلا حاجة لمطابقة عدد الصفوف هنا */

      doPrint(section, area, calc);
    }, 400);
  }

  /* تنفيذ الطباعة الفعلية في نافذة منفصلة */
  function doPrint(section, area, calc) {
      var printWin = window.open('', '_blank', 'width=900,height=700');
      if (!printWin) {
        if (window.Utils && window.Utils.showNotification)
          window.Utils.showNotification('يرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً', 'warning', 5000);
        else alert('يرجى السماح بالنوافذ المنبثقة ثم المحاولة مجدداً');
        return;
      }

      var pdoc = printWin.document;
      pdoc.open();
      pdoc.write('<!DOCTYPE html>');
      pdoc.close();

      var htmlEl = pdoc.documentElement;
      htmlEl.setAttribute('lang', 'ar');
      htmlEl.setAttribute('dir', 'rtl');

      var head = pdoc.head || pdoc.getElementsByTagName('head')[0];
      var body = pdoc.body || pdoc.getElementsByTagName('body')[0];

      pdoc.title = 'فاتورة — ابتكارات الشرق';

      var meta = pdoc.createElement('meta');
      meta.setAttribute('charset', 'UTF-8');
      head.appendChild(meta);

      /* تحميل خط Cairo داخل نافذة الطباعة فقط (الشاشة تبقى خفيفة، والطباعة بنفس الخط) */
      var fontLink = pdoc.createElement('link');
      fontLink.rel = 'stylesheet';
      fontLink.href = 'https://fonts.googleapis.com/css2?family=Cairo:wght@400;500;600;700;800;900&family=Tajawal:wght@400;500;700&display=swap';
      head.appendChild(fontLink);

      /* ربط ملف الطباعة الموحّد print.css — مصدر واحد لكل المطبوعات */
      var prLink = pdoc.createElement('link');
      prLink.rel = 'stylesheet';
      prLink.href = 'assets/css/print.css';
      head.appendChild(prLink);

      /* حراسات ظهور وضمان عدم الاقتطاع — تطغى على أي ميراث من ملفات CSS العامة */
      var stOver = pdoc.createElement('style');
      stOver.textContent = ''
        + '.hidden{display:block !important;visibility:visible !important}'
        + '.official-invoice-panel{display:block !important;visibility:visible !important;opacity:1 !important;box-shadow:none !important;border:none !important;background:#fff !important;padding:0 !important;margin:0 !important;max-height:none !important;height:auto !important;overflow:visible !important}'
        + '#officialInvoicePrintArea,.invoice-table,.invoice-table tbody,#invTableBody{overflow:visible !important;max-height:none !important;height:auto !important}'
        + '.invoice-table{display:table !important}'
        + '.invoice-table thead{display:table-header-group !important}'
        + '.invoice-table tbody{display:table-row-group !important}'
        + '.invoice-table tr{display:table-row !important;visibility:visible !important;opacity:1 !important}'
        + '.invoice-table td,.invoice-table th{display:table-cell !important;visibility:visible !important}'
        + '#printInvoiceBtn,#printWorkshopBtn2,#closeInvoiceBtn,.invoice-panel__header,.inv-edit-hint{display:none !important}';
      head.appendChild(stOver);

      /* ضمان فصل كل فاتورة في صفحة مستقلة عند الطباعة */
      var stPage = pdoc.createElement('style');
      stPage.textContent = '.print-doc{page-break-after:always;break-after:page}'
        + '.print-doc:last-child{page-break-after:auto;break-after:auto}';
      head.appendChild(stPage);

      /* يبني نسخة من قسم الفاتورة في وضعٍ معيّن (مدمج=عرض سعر / تفصيلي=القديمة) */
      function buildModeClone(mergeMode) {
        window.__quoteMergeMode = !!mergeMode;
        try { if (window.UI && window.UI.showOfficialInvoice) window.UI.showOfficialInvoice(); } catch (e) {}
        var live = document.getElementById('officialInvoiceSection');
        var cl = live.cloneNode(true);
        cl.classList.remove('hidden');
        cl.classList.add('print-doc');
        cl.style.display = 'block';
        cl.querySelectorAll('script').forEach(function(s){ s.remove(); });
        var hdr = cl.querySelector('.invoice-panel__header');
        if (hdr) hdr.remove();
        return cl;
      }

      /* صفحة 1: عرض السعر المدمج — صفحة 2: الفاتورة التفصيلية القديمة */
      var quotePage  = buildModeClone(true);
      var detailPage = buildModeClone(false);
      body.appendChild(pdoc.importNode(quotePage, true));
      body.appendChild(pdoc.importNode(detailPage, true));

      /* استعادة العرض الحيّ إلى الفاتورة التفصيلية */
      window.__quoteMergeMode = false;
      try { if (window.UI && window.UI.showOfficialInvoice) window.UI.showOfficialInvoice(); } catch (e) {}

      /* تشغيل الطباعة بعد تحميل الخطوط والأنماط */
      printWin.focus();
      setTimeout(function() {
        try { printWin.print(); } catch(e) {}
      }, 700);
  }

  /* زر الطباعة داخل الفاتورة */
  document.addEventListener('click', function(e) {
    var btn = e.target.closest('#printInvoiceBtn');
    if (!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    printInvoice();
  }, true);

  /* زر طباعة الفاتورة في لوحة الإدارة */
  document.addEventListener('click', function(e) {
    var btn = e.target.closest('#printInvoiceAdminBtn');
    if (!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    printInvoice();
  }, true);

  /* Ctrl+P */
  window.print = function() { printInvoice(); };

  /* beforeprint */
  window.addEventListener('beforeprint', function() {
    var inv = document.getElementById('officialInvoiceSection');
    if (inv) {
      inv.classList.remove('hidden');
      inv.style.display = '';
    }
    if (window.UI && window.UI.showOfficialInvoice) window.UI.showOfficialInvoice();
  });

})();



/* ===== block 9 (was index.html) ===== */

/* ═══════════════════════════════════════════════════════════════
   عرض السعر المدمج — يبني الفاتورة بنفس النظام والشكل 100% طبق الأصل،
   لكن يدمج كل نوافذ النظام الواحد (سحاب، استراكشر، ثابت…) في بندٍ واحد
   بإجمالي الأمتار والعدد والسعر للمتر — تماماً كنموذج عرض السعر الورقي.
   ═══════════════════════════════════════════════════════════════ */
(function() {
  'use strict';

  /* أسماء الأنظمة الرسمية كما تظهر في عرض السعر */
  var SYS_LABELS = {
    sliding:     'نافذة سحاب',
    casement:    'نافذة مفصلي',
    pushout:     'نافذة دفع خارجي',
    fixed:       'نافذة ثابت',
    divided:     'نافذة مقسّمة',
    door:        'باب',
    handrail:    'درابزين بلكونة',
    structure:   'واجهة استراكشر',
    curtainwall: 'واجهة كارتن وول'
  };

  window.__quoteMergeMode = false;

  function unitIdOf(it) {
    var u = it && it.unit;
    if (!u) return (it && it.systemId) || '';
    return (typeof u === 'object') ? (u.id || '') : u;
  }

  /* إزالة المقاسات من الوصف ليبقى الوصف عاماً عند الدمج */
  function stripDims(desc) {
    return String(desc || '')
      .replace(/\s*أبعاد[\s\S]*$/, '')
      .replace(/\s*\d+(?:\.\d+)?\s*[×xX*]\s*\d+(?:\.\d+)?\s*(?:سم|cm)?.*$/, '')
      .trim();
  }

  function baseDescFor(it) {
    var uid = unitIdOf(it);
    if (SYS_LABELS[uid]) return 'توريد وتركيب ' + SYS_LABELS[uid];
    var d = stripDims(it.description);
    return d || (it.description || '');
  }

  /* دمج البنود حسب النظام (مع مراعاة اختلاف السعر للمتر) */
  function mergeBySystem(items) {
    var map = new Map();
    (items || []).forEach(function(it) {
      var uid   = unitIdOf(it);
      var price = Number(it.price) || 0;
      /* المفتاح = النظام + السعر/م² (بنود نفس النظام بسعر مختلف تبقى منفصلة كما في العرض الورقي) */
      var key   = (uid || stripDims(it.description)) + '|' + price;
      var qty   = Number(it.qty) || 0;
      var area  = Number(it.totalArea || it.area) || 0;
      var total = Number(it.total) || 0;
      if (map.has(key)) {
        var g = map.get(key);
        g.qty += qty; g.totalArea += area; g.total += total;
      } else {
        map.set(key, {
          description: baseDescFor(it),
          unit: it.unit, systemId: uid,
          qty: qty, totalArea: area, total: total
        });
      }
    });
    return Array.from(map.values());
  }

  /* إعادة بناء جدول الفاتورة بصفوف مدمجة + تصحيح إجمالي الأمتار */
  function renderMergedTable() {
    if (!window.Calculator || typeof window.Calculator.getQuoteSummary !== 'function') return;
    var U = window.Utils || {};
    var fmtN = U.formatNumber   ? U.formatNumber.bind(U)   : function(v){ return (Number(v)||0).toFixed(2); };
    var fmtC = U.formatCurrency ? U.formatCurrency.bind(U) : function(v){ return (Number(v)||0).toLocaleString('ar-SA') + ' ر.س'; };
    var safe = U.sanitizeHtml   ? U.sanitizeHtml.bind(U)   : function(v){ return String(v||''); };

    var summary = window.Calculator.getQuoteSummary() || {};
    var tbody   = document.getElementById('invTableBody');
    if (!tbody) return;

    var groups = mergeBySystem(summary.items || []);
    tbody.innerHTML = '';
    var totalArea = 0;

    groups.forEach(function(g, idx) {
      var area = Number(g.totalArea) || 0;
      totalArea += area;
      var pricePerM = area > 0 ? (Number(g.total) || 0) / area : 0;
      var tr = document.createElement('tr');
      tr.className = 'invoice-row';
      tr.innerHTML =
          '<td>' + (idx + 1) + '</td>'
        + '<td>' + safe(g.description) + '</td>'
        + '<td>' + g.qty + '</td>'
        + '<td>' + fmtN(area, 2) + '</td>'
        + '<td>' + fmtC(pricePerM) + '</td>'
        + '<td><strong>' + fmtC(g.total) + '</strong></td>';
      tbody.appendChild(tr);
    });

    var m2 = document.getElementById('invTotalM2');
    if (m2) m2.textContent = fmtN(totalArea, 2) + ' م²';
    /* الإجماليات (قبل/بعد الضريبة) تبقى كما هي — الدمج لا يغيّر المجاميع */
  }

  /* اعتراض showOfficialInvoice: في وضع عرض السعر نعيد الدمج بعد كل رسم */
  function installWrap() {
    if (!window.UI || typeof window.UI.showOfficialInvoice !== 'function') return false;
    if (window.UI.showOfficialInvoice.__quoteWrapped) return true;
    var orig = window.UI.showOfficialInvoice.bind(window.UI);
    window.UI.showOfficialInvoice = function() {
      var r = orig.apply(null, arguments);
      if (window.__quoteMergeMode) {
        try { renderMergedTable(); } catch (e) {}
      }
      return r;
    };
    window.UI.showOfficialInvoice.__quoteWrapped = true;
    return true;
  }
  if (!installWrap()) {
    window.addEventListener('appReady', installWrap);
    var tries = 0;
    var iv = setInterval(function() { tries++; if (installWrap() || tries > 40) clearInterval(iv); }, 150);
  }

  function hasItems() {
    return window.Calculator && window.Calculator.getItems && window.Calculator.getItems().length > 0;
  }

  function showQuote() {
    if (!hasItems()) {
      if (window.Utils && window.Utils.showNotification)
        window.Utils.showNotification('أضف بنوداً في الفاتورة أولاً', 'warning', 4000);
      return;
    }
    window.__quoteMergeMode = true;
    if (window.UI && typeof window.UI.showOfficialInvoice === 'function') {
      window.UI.showOfficialInvoice();
    }
    var sec = document.getElementById('officialInvoiceSection');
    if (sec) {
      sec.classList.remove('hidden');
      sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    if (window.Utils && window.Utils.showNotification)
      window.Utils.showNotification('عرض سعر مدمج حسب النظام — جاهز للطباعة ✓', 'success', 3500);
  }

  /* المسارات العادية (الفاتورة التفصيلية السابقة) تُلغي وضع الدمج قبل تنفيذها —
     هكذا تبقى الفاتورة القديمة كما هي تماماً، وعرض السعر المدمج خيار مستقل. */
  document.addEventListener('click', function(e) {
    if (e.target.closest('#toggleInvoiceBtn')
     || e.target.closest('#printInvoiceAdminBtn')
     || e.target.closest('#saveInvoiceBtn')
     || e.target.closest('#closeInvoiceBtn')
     || e.target.closest('#newInvoiceBtn')) {
      window.__quoteMergeMode = false;
    }
  }, true);

  function bindBtn() {
    var b = document.getElementById('quoteOfferBtn');
    if (b && !b.__quoteBound) { b.__quoteBound = true; b.addEventListener('click', showQuote); }
  }
  document.addEventListener('DOMContentLoaded', bindBtn);
  window.addEventListener('appReady', bindBtn);
  bindBtn();

  window.QuoteView = { show: showQuote, render: renderMergedTable };
})();



/* ===== block 10 (was index.html) ===== */

    // Service Worker registration for PWA offline caching
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', function() {
        navigator.serviceWorker.register('/sw.js')
          .then(function(reg) { console.log('SW registered:', reg.scope); })
          .catch(function(err) { console.warn('SW registration failed:', err); });
      });
    }
  



/* ===== block 11 (was index.html) ===== */

  (function () {
    'use strict';

    function bindAdminButtons() {
      var storage = window.AppStorage;

      // ── تحديث إحصائيات التخزين ───────────────────────────────────────────
      function refreshStorageStats() {
        if (!storage) return;
        var info = storage.getUsageInfo();
        var el = document.getElementById('adminStorageUsed');
        if (el) el.textContent = info.usedKB + ' KB / ' + info.limitKB + ' KB (' + info.usedPct + '%)';
        var statusEl = document.getElementById('adminStorageStatus');
        if (statusEl) {
          var hasSave = storage.get(storage.KEYS.AUTO_SAVE, null);
          statusEl.textContent = hasSave ? 'محفوظة ✓' : 'غير محفوظة';
        }
        var countEl = document.getElementById('adminItemCount');
        if (countEl && window.Calculator) countEl.textContent = (window.Calculator.getItems() || []).length;
      }

      // ── ربط أزرار التصدير ────────────────────────────────────────────────
      var exportAllBtn = document.getElementById('exportAllBtn');
      if (exportAllBtn && storage) {
        exportAllBtn.addEventListener('click', function () {
          storage.exportAll();
        });
      }

      var exportProjectsBtn = document.getElementById('exportProjectsBtn');
      if (exportProjectsBtn && storage) {
        exportProjectsBtn.addEventListener('click', function () {
          storage.exportProjects();
        });
      }

      var exportProjectsCSVBtn = document.getElementById('exportProjectsCSVBtn');
      if (exportProjectsCSVBtn && storage) {
        exportProjectsCSVBtn.addEventListener('click', function () {
          storage.exportProjectsCSV();
        });
      }

      var exportGlassStockBtn = document.getElementById('exportGlassStockBtn');
      if (exportGlassStockBtn && storage) {
        exportGlassStockBtn.addEventListener('click', function () {
          storage.exportGlassStock();
        });
      }

      // ── ربط أزرار الاستيراد ──────────────────────────────────────────────
      var loadMergeFile = document.getElementById('loadMergeFile');
      var importMergeBtn = document.getElementById('importMergeBtn');
      if (importMergeBtn && loadMergeFile) {
        importMergeBtn.addEventListener('click', function () {
          loadMergeFile.value = '';
          loadMergeFile.click();
        });
        loadMergeFile.addEventListener('change', function (e) {
          var file = e.target.files[0];
          if (!file || !storage) return;
          storage.importFromFile(file, { merge: true }).then(function (result) {
            if (!result.ok) {
              (window.Utils || {}).showNotification && window.Utils.showNotification(result.message, 'danger', 5000);
            } else {
              refreshStorageStats();
              // أعد رسم قوائم المشاريع إذا كانت مفتوحة
              if (window.UI && window.UI.renderItemsTable) window.UI.renderItemsTable();
            }
          });
        });
      }

      // استيراد مع استبدال (الزر الأصلي — نُحسّن سلوكه فقط)
      var loadStateFile = document.getElementById('loadStateFile');
      if (loadStateFile && storage) {
        // استبدال المعالج القديم بمعالج AppStorage الجديد
        var oldListeners = loadStateFile.cloneNode(true);
        loadStateFile.parentNode.replaceChild(oldListeners, loadStateFile);
        var newFile = document.getElementById('loadStateFile');
        if (newFile) {
          newFile.addEventListener('change', function (e) {
            var file = e.target.files[0];
            if (!file || !storage) return;
            storage.importFromFile(file, { merge: false }).then(function (result) {
              if (!result.ok) {
                (window.Utils || {}).showNotification && window.Utils.showNotification(result.message, 'danger', 5000);
              } else {
                refreshStorageStats();
                if (window.UI && window.UI.renderItemsTable) window.UI.renderItemsTable();
                if (window.UI && window.UI.updatePreview) window.UI.updatePreview();
              }
            });
          });
        }
      }

      // ── ربط أزرار الطباعة ────────────────────────────────────────────────
      var printInvoiceAdminBtn = document.getElementById('printInvoiceAdminBtn');
      if (printInvoiceAdminBtn && storage) {
        printInvoiceAdminBtn.addEventListener('click', function () {
          var summary = window.Calculator && window.Calculator.getQuoteSummary
            ? window.Calculator.getQuoteSummary()
            : null;
          storage.printInvoice(summary);
        });
      }

      var printWorkshopBtn = document.getElementById('printWorkshopBtn');
      if (printWorkshopBtn && storage) {
        // استبدال المعالج القديم
        var newBtn = printWorkshopBtn.cloneNode(true);
        printWorkshopBtn.parentNode.replaceChild(newBtn, printWorkshopBtn);
        document.getElementById('printWorkshopBtn').addEventListener('click', function () {
          var summary = window.Calculator && window.Calculator.getQuoteSummary
            ? window.Calculator.getQuoteSummary()
            : null;
          storage.printWorkshopOrder(summary);
        });
      }

      var printWorkshopBtn2 = document.getElementById('printWorkshopBtn2');
      if (printWorkshopBtn2 && storage) {
        printWorkshopBtn2.addEventListener('click', function () {
          var summary = window.Calculator && window.Calculator.getQuoteSummary
            ? window.Calculator.getQuoteSummary()
            : null;
          storage.printWorkshopOrder(summary);
        });
      }

      var printGlassStockBtn = document.getElementById('printGlassStockBtn');
      if (printGlassStockBtn && storage) {
        printGlassStockBtn.addEventListener('click', function () {
          // الحصول على بيانات المخزون من glass-system.js
          var glassTypes = window.GLASS_TYPES || [];
          var glassStock = storage.get(storage.KEYS.GLASS_INV, {});
          if (!glassTypes.length) {
            (window.Utils || {}).showNotification &&
              window.Utils.showNotification('بيانات أنواع الزجاج غير محملة بعد', 'warning', 3000);
            return;
          }
          storage.printGlassStock(glassTypes, glassStock);
        });
      }

      // ── تحديث الإحصائيات عند فتح لوحة الإدارة ───────────────────────────
      var adminToggleBtn = document.getElementById('adminToggleBtn');
      if (adminToggleBtn) {
        adminToggleBtn.addEventListener('click', function () {
          setTimeout(refreshStorageStats, 50);
        });
      }

      // تحديث أولي
      setTimeout(refreshStorageStats, 800);
    }

    // انتظر appReady
    if (window.appReadyFired) {
      bindAdminButtons();
    } else {
      window.addEventListener('appReady', bindAdminButtons, { once: true });
    }
  }());
  



/* ===== block 12 (was index.html) ===== */

(function () {
  'use strict';

  /* ── بيانات الفئات والبنود ── */
  var DESC_CATEGORIES = window.DESC_CATEGORIES = [
    {
      id: 'sliding', icon: '🪟', label: 'سحاب (Sliding)',
      items: [
        'توريد وتركيب نافذة سحاب',
        'توريد وتركيب نافذة سحاب بزجاج شفاف 6مم',
        'توريد وتركيب نافذة سحاب بزجاج دبل جلاس 24مم',
        'توريد وتركيب نافذة سحاب بزجاج عاكس 6مم',
        'توريد وتركيب نافذة سحاب مسارين مع شبك ألومنيوم',
        'توريد وتركيب نافذة سحاب ثلاثية المسارات',
        'توريد وتركيب نافذة سحاب مع جوانات EPDM عازلة'
      ]
    },
    {
      id: 'casement', icon: '🔩', label: 'مفصلي (Casement)',
      items: [
        'توريد وتركيب نافذة مفصلي',
        'توريد وتركيب نافذة مفصلي بركلوز 18مم بزجاج 6مم شفاف',
        'توريد وتركيب نافذة مفصلي بركلوز 24مم بزجاج دبل جلاس',
        'توريد وتركيب نافذة مفصلي ضلفة واحدة مع مقبض',
        'توريد وتركيب نافذة مفصلي ضلفتين مع قفل مركزي',
        'توريد وتركيب نافذة مفصلي علوية (Top Hung)',
        'توريد وتركيب نافذة مفصلي مع شبك ألومنيوم'
      ]
    },
    {
      id: 'pushout', icon: '↗️', label: 'دفع خارجي (Push-out)',
      items: [
        'توريد وتركيب نافذة دفع خارجي',
        'توريد وتركيب نافذة دفع خارجي بركلوز 18مم',
        'توريد وتركيب نافذة دفع خارجي بزجاج سيكوريت 6مم',
        'توريد وتركيب نافذة دفع خارجي مع فردة علوية ثابتة'
      ]
    },
    {
      id: 'fixed', icon: '⬜', label: 'ثابت (Fixed)',
      items: [
        'توريد وتركيب نافذة ثابت',
        'توريد وتركيب نافذة ثابت مع قالب',
        'توريد وتركيب نافذة ثابت بزجاج سيكوريت 10مم',
        'توريد وتركيب نافذة ثابت بزجاج دبل جلاس 24مم',
        'توريد وتركيب نافذة ثابت بزجاج عاكس',
        'توريد وتركيب نافذة ثابت مع تقسيمة رأسية',
        'توريد وتركيب نافذة ثابت مع تقسيمة أفقية',
        'توريد وتركيب نافذة ثابت مع تقسيمات متقاطعة',
        'توريد وتركيب نافذة ثابت فراميلس (بدون حلق ظاهر)'
      ]
    },
    {
      id: 'divided', icon: '➗', label: 'مقسّم (Divided)',
      items: [
        'توريد وتركيب نافذة مقسّمة ثابت + سحاب',
        'توريد وتركيب نافذة مقسّمة ثابت + مفصلي',
        'توريد وتركيب نافذة مقسّمة رأسياً بمقسّم واحد',
        'توريد وتركيب نافذة مقسّمة أفقياً بمقسّم واحد',
        'توريد وتركيب نافذة مقسّمة بتقسيمات متعددة حسب الرسم'
      ]
    },
    {
      id: 'door', icon: '🚪', label: 'باب (Door)',
      items: [
        'توريد وتركيب باب ألومنيوم مفصلي ضلفة واحدة',
        'توريد وتركيب باب ألومنيوم مفصلي مزدوج ضلفتين',
        'توريد وتركيب باب ألومنيوم مفصلي بزجاج سيكوريت 10مم',
        'توريد وتركيب باب ألومنيوم مفصلي بزجاج دبل جلاس',
        'توريد وتركيب باب مروحة',
        'توريد وتركيب باب سحاب يدوي',
        'توريد وتركيب باب سحاب أوتوماتيك كامل مع موتور',
        'توريد وتركيب باب محوري (Pivot Door) بزجاج سيكوريت',
        'توريد وتركيب باب طوارئ ألومنيوم مع بار خروج'
      ]
    },
    {
      id: 'structure', icon: '🏗️', label: 'ستراكشر (Structure)',
      items: [
        'توريد وتركيب واجهة استراكشر',
        'توريد وتركيب واجهة استراكشر بزجاج سيكوريت 10مم',
        'توريد وتركيب واجهة استراكشر بزجاج دبل جلاس 24مم',
        'توريد وتركيب واجهة استراكشر بزجاج عاكس',
        'توريد وتركيب واجهة تيوب ألومنيوم بزجاج شفاف',
        'توريد وتركيب واجهة ألومنيوم كومبوست (ACP)',
        'توريد وتركيب لوحة ألومنيوم كومبوست خارجية'
      ]
    },
    {
      id: 'curtainwall', icon: '🏢', label: 'كارتن وول (Curtain Wall)',
      items: [
        'توريد وتركيب واجهة كارتن وول (Stick System)',
        'توريد وتركيب واجهة كارتن وول بزجاج دبل جلاس 24مم',
        'توريد وتركيب واجهة كارتن وول بزجاج عاكس خارجي شفاف داخلي',
        'توريد وتركيب واجهة كارتن وول بزجاج سيكوريت لاميناتيد',
        'توريد وتركيب واجهة كارتن وول Unitized System (وحدات مجمّعة)',
        'توريد وتركيب لوحات Spandrel زجاجية (أوباك) للواجهة',
        'توريد وتركيب موليون وترانسوم إضافي بالمتر الطولي'
      ]
    },
    {
      id: 'handrail', icon: '🪜', label: 'درابزين (Handrail)',
      items: [
        'توريد وتركيب درابزين بلكونة بارتفاع 100سم',
        'توريد وتركيب درابزين بلكونة بزجاج سيكوريت 10مم',
        'توريد وتركيب درابزين سلّم بزجاج سيكوريت 10مم',
        'توريد وتركيب درابزين داخلي بارتفاع 90سم',
        'توريد وتركيب درابزين ستانلس مع زجاج',
        'توريد وتركيب كوبستا ألومنيوم فوق الجدار بالمتر الطولي'
      ]
    },
    {
      id: 'shower', icon: '🛁', label: 'شاور (Shower)',
      items: [
        'توريد وتركيب شاور شفاف مفصلي بزجاج سيكوريت 8مم',
        'توريد وتركيب شاور شفاف مفصلي بزجاج سيكوريت 10مم',
        'توريد وتركيب شاور فروستد مفصلي',
        'توريد وتركيب شاور سحاب شفاف',
        'توريد وتركيب شاور نصف دائري سحاب',
        'توريد وتركيب جدار شاور ثابت بزجاج سيكوريت 10مم'
      ]
    },
    {
      id: 'skylight', icon: '☀️', label: 'اسكاي لايت / سقف (Skylight)',
      items: [
        'توريد وتركيب اسكاي لايت ثابت بزجاج دبل جلاس',
        'توريد وتركيب اسكاي لايت بزجاج لاميناتيد (للسقف الأفقي)',
        'توريد وتركيب روف لايت (AOV) قابل للفتح مع موتور',
        'توريد وتركيب سقف زجاجي ثابت على إطار ألومنيوم',
        'توريد وتركيب بيرغولا ألومنيوم'
      ]
    },
    {
      id: 'misc', icon: '🔧', label: 'أعمال متفرقة',
      items: [
        'تركيب زجاج فقط (بدون إطار) بالمتر المربع',
        'توريد وتركيب فلاشيق ألومنيوم بالمتر الطولي',
        'توريد وتركيب باندر ألومنيوم بالمتر الطولي',
        'توريد وتركيب قناة تصريف مياه ألومنيوم',
        'توريد وتركيب غطاء عمود ألومنيوم',
        'توريد وتركيب لوڤر ألومنيوم (Louver) للتهوية',
        'استبدال زجاج مكسور مع حفظ الإطار',
        'استبدال جوانات وعوازل EPDM',
        'أعمال صيانة وإصلاح نوافذ ألومنيوم'
      ]
    }
  ];

  /* ── حالة البحث والتصفية ── */
  var _activeCatId = null;

  function _esc(s) {
    return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }

  /* ── بناء HTML القائمة ── */
  function _buildPickerHTML(filter) {
    filter = (filter || '').trim().toLowerCase();
    var html = '';

    DESC_CATEGORIES.forEach(function(cat) {
      var items = filter
        ? cat.items.filter(function(it){ return it.toLowerCase().includes(filter); })
        : cat.items;
      if (!items.length) return;

      var isOpen = filter || cat.id === _activeCatId;
      html += '<div class="dsp-cat" data-cat="' + cat.id + '">';
      html += '<button type="button" class="dsp-cat-hdr' + (isOpen ? ' dsp-open' : '') + '" onclick="toggleDescCat(\'' + cat.id + '\')">';
      html += '<span class="dsp-cat-icon">' + cat.icon + '</span>';
      html += '<span class="dsp-cat-label">' + _esc(cat.label) + '</span>';
      html += '<span class="dsp-cat-count">' + items.length + '</span>';
      html += '<i class="bi bi-chevron-' + (isOpen ? 'up' : 'down') + ' dsp-chevron"></i>';
      html += '</button>';
      html += '<ul class="dsp-items' + (isOpen ? ' dsp-items--open' : '') + '">';
      items.forEach(function(item) {
        html += '<li><button type="button" class="dsp-item-btn" onclick="pickDesc(\'' + _esc(item) + '\')">';
        if (filter) {
          // highlight matched part
          var idx = item.toLowerCase().indexOf(filter);
          if (idx >= 0) {
            html += _esc(item.substring(0, idx));
            html += '<mark>' + _esc(item.substring(idx, idx + filter.length)) + '</mark>';
            html += _esc(item.substring(idx + filter.length));
          } else {
            html += _esc(item);
          }
        } else {
          html += _esc(item);
        }
        html += '</button></li>';
      });
      html += '</ul></div>';
    });

    if (!html) {
      html = '<p style="text-align:center;color:var(--md-outline,#6f8578);padding:2rem 1rem;font-size:.9rem">لا توجد نتائج للبحث «' + _esc(filter) + '»</p>';
    }
    return html;
  }

  /* ── تحديث القائمة ── */
  function _refreshPicker(filter) {
    var body = document.getElementById('descPickerBody');
    if (body) body.innerHTML = _buildPickerHTML(filter);
  }

  /* ── فتح / إغلاق ── */
  window.openDescPicker = function() {
    var overlay = document.getElementById('descPickerOverlay');
    var panel   = document.getElementById('descPickerPanel');
    var search  = document.getElementById('descPickerSearch');
    if (!overlay || !panel) return;
    _activeCatId = null;
    _refreshPicker('');
    overlay.style.display = 'block';
    panel.style.display   = 'flex';
    requestAnimationFrame(function() {
      panel.classList.add('dsp-panel--open');
    });
    if (search) { search.value = ''; search.focus(); }
  };

  window.closeDescPicker = function() {
    var overlay = document.getElementById('descPickerOverlay');
    var panel   = document.getElementById('descPickerPanel');
    if (!overlay || !panel) return;
    panel.classList.remove('dsp-panel--open');
    setTimeout(function() {
      overlay.style.display = 'none';
      panel.style.display   = 'none';
    }, 200);
  };

  /* ── اختيار بند ── */
  window.pickDesc = function(value) {
    var input = document.getElementById('itemDesc');
    if (input) {
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
      input.focus();
    }
    window.closeDescPicker();
    // إشعار صغير
    if (window.Utils && window.Utils.showNotification) {
      window.Utils.showNotification('تم اختيار: ' + value.substring(0, 30) + (value.length > 30 ? '…' : ''), 'success', 2000);
    }
  };

  /* ── فتح / إغلاق فئة ── */
  window.toggleDescCat = function(catId) {
    _activeCatId = (_activeCatId === catId) ? null : catId;
    var search = document.getElementById('descPickerSearch');
    _refreshPicker(search ? search.value : '');
  };

  /* ── بحث فوري ── */
  document.addEventListener('DOMContentLoaded', function() {
    var search = document.getElementById('descPickerSearch');
    if (!search) return;
    var _t;
    search.addEventListener('input', function() {
      clearTimeout(_t);
      _t = setTimeout(function() { _refreshPicker(search.value); }, 180);
    });
    search.addEventListener('keydown', function(e) {
      if (e.key === 'Escape') window.closeDescPicker();
    });
  });

  /* ── CSS ── */
  var style = document.createElement('style');
  style.textContent = [
    '#descPickerPanel{transform:translateY(100%);transition:transform .22s cubic-bezier(.4,0,.2,1);}',
    '#descPickerPanel.dsp-panel--open{transform:translateY(0);}',
    '@media(min-width:600px){',
      '#descPickerPanel{inset:auto;top:50%;left:50%;transform:translate(-50%,-40%) scale(.97);',
      'width:min(560px,96vw);max-height:78vh;border-radius:16px;}',
      '#descPickerPanel.dsp-panel--open{transform:translate(-50%,-50%) scale(1);}',
    '}',
    '.dsp-cat{border-bottom:1px solid var(--md-outline-variant,#e0e9e3);}',
    '.dsp-cat-hdr{width:100%;display:flex;align-items:center;gap:.5rem;padding:.65rem 1rem;',
      'background:none;border:none;cursor:pointer;font-family:inherit;font-size:.88rem;',
      'font-weight:600;color:var(--md-on-surface,#0f1f14);text-align:right;}',
    '.dsp-cat-hdr:hover{background:var(--md-surface-container,#f0f4f2);}',
    '.dsp-cat-icon{font-size:1.1rem;flex-shrink:0;}',
    '.dsp-cat-label{flex:1;}',
    '.dsp-cat-count{font-size:.75rem;background:var(--md-primary,#1b5e32);color:#fff;',
      'border-radius:99px;padding:.05rem .42rem;font-weight:700;}',
    '.dsp-chevron{font-size:.8rem;color:var(--md-outline,#6f8578);transition:transform .2s;}',
    '.dsp-cat-hdr.dsp-open .dsp-chevron{transform:rotate(0deg);}',
    '.dsp-items{list-style:none;margin:0;padding:0;max-height:0;overflow:hidden;',
      'transition:max-height .22s cubic-bezier(.4,0,.2,1);}',
    '.dsp-items--open{max-height:600px;}',
    '.dsp-items li{border-top:1px solid var(--md-outline-variant,#e0e9e3);}',
    '.dsp-item-btn{width:100%;padding:.55rem 1.25rem .55rem 1rem;background:none;border:none;',
      'cursor:pointer;font-family:inherit;font-size:.83rem;color:var(--md-on-surface-variant,#3f5246);',
      'text-align:right;line-height:1.45;transition:background .12s;}',
    '.dsp-item-btn:hover{background:rgba(27,94,50,.07);color:var(--md-primary,#1b5e32);}',
    '.dsp-item-btn mark{background:rgba(255,214,0,.45);border-radius:2px;padding:0 1px;}',
    '#descPickerSearch:focus{outline:none;border-color:var(--md-primary,#1b5e32);}',
    '#descPickerBtn:hover{background:var(--md-primary-container,#c8f0d6);border-color:var(--md-primary,#1b5e32);}'
  ].join('');
  document.head.appendChild(style);

}());



/* ===== block 13 (was index.html) ===== */

(function(){
  try {
    // Force clear clientName every time
    var raw = localStorage.getItem('quoteAutoSave_v1');
    if (raw) {
      var d = JSON.parse(raw);
      if (d && d.quoteData) d.quoteData.clientName = '';
      else if (d && typeof d.clientName !== 'undefined') d.clientName = '';
      localStorage.setItem('quoteAutoSave_v1', JSON.stringify(d));
    }
    var el = document.getElementById('clientName');
    if (el) el.value = '';
  } catch(e) {}
})();

/* ===== block: زر «تصدير PDF» = نفس ورقة طباعة الفاتورة الرسمية =====
   مُصدّر jsPDF المدمج لا يدعم تشكيل العربية فيخرج النص مكسوراً. نعترض الزر
   ونستدعي نفس آلية طباعة الفاتورة (window.print → printInvoice) لإخراج نفس
   الورقة تماماً دون أي تعديل، حيث يحفظها المستخدم كـ PDF من حوار الطباعة.
*/
(function () {
  'use strict';
  document.addEventListener('click', function (e) {
    var btn = (e.target && e.target.closest) ? e.target.closest('#exportPdfBtn') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    try { window.print(); } catch (err) {}
  }, true);
})();

