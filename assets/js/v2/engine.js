/* ============================================================================
   engine.js — محرك الحسابات (تصنيع + تسعير)
   إعادة كتابة نظيفة لمنطق bundle.min.js مع الحفاظ على نفس النتائج تماماً
   ============================================================================ */
(function () {
  'use strict';

  /* ── أدوات عامة ─────────────────────────────────────────────────────────── */
  const Utils = {
    el: (id) => document.getElementById(id),
    $: (sel, root) => (root || document).querySelector(sel),
    $$: (sel, root) => [...(root || document).querySelectorAll(sel)],
    generateId: () => 'id_' + Math.random().toString(36).slice(2, 11),

    parseNumber(v) {
      if (typeof v === 'number') return v;
      const s = String(v || '0')
        .replace(/[٠-٩]/g, (d) => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
        .replace(/[۰-۹]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d))
        .replace(/٫/g, '.')          /* الفاصلة العشرية العربية */
        .replace(/[^\d.-]/g, '');
      return parseFloat(s) || 0;
    },

    formatCurrency(v) {
      const n = Number(v) || 0;
      return new Intl.NumberFormat('ar-SA', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n) + ' ر.س';
    },

    formatNumber(v, d = 2) {
      return new Intl.NumberFormat('ar-SA', { minimumFractionDigits: d, maximumFractionDigits: d }).format(Number(v) || 0);
    },

    formatDate(v) {
      const dt = new Date(v);
      if (Number.isNaN(dt.getTime())) return '—';
      return new Intl.DateTimeFormat('ar-SA-u-ca-gregory', { year: 'numeric', month: 'short', day: '2-digit' }).format(dt);
    },

    esc(s) {
      return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    },

    debounce(fn, ms) {
      let t;
      return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
    },

    /* تنبيهات Toast */
    notify(msg, type = 'success', dur = 3500) {
      let wrap = document.querySelector('.toast-container');
      if (!wrap) {
        wrap = document.createElement('div');
        wrap.className = 'toast-container';
        document.body.appendChild(wrap);
      }
      const icons = { success: 'bi-check-circle-fill', error: 'bi-x-circle-fill', danger: 'bi-x-circle-fill', warning: 'bi-exclamation-triangle-fill', info: 'bi-info-circle-fill' };
      const t = document.createElement('div');
      t.className = 'toast toast--' + type;
      t.innerHTML = '<i class="bi ' + (icons[type] || icons.info) + '"></i><span></span><button aria-label="إغلاق">&times;</button>';
      t.querySelector('span').textContent = msg;
      t.querySelector('button').onclick = () => t.remove();
      wrap.appendChild(t);
      setTimeout(() => { t.classList.add('toast--out'); setTimeout(() => t.remove(), 350); }, dur);
    },

    showNotification(msg, type, dur) { Utils.notify(msg, type, dur); },

    /* نافذة تأكيد حديثة */
    confirm({ title = 'تأكيد', message = '', confirmText = 'تأكيد', cancelText = 'إلغاء', danger = false } = {}) {
      return new Promise((resolve) => {
        const ov = document.createElement('div');
        ov.className = 'modal-overlay';
        ov.innerHTML =
          '<div class="modal-dialog" role="dialog" aria-modal="true">' +
          '<h3></h3><p></p>' +
          '<div class="modal-actions">' +
          '<button class="btn btn--ghost" data-x="0"></button>' +
          '<button class="btn ' + (danger ? 'btn--danger' : 'btn--primary') + '" data-x="1"></button>' +
          '</div></div>';
        ov.querySelector('h3').textContent = title;
        ov.querySelector('p').textContent = message;
        ov.querySelector('[data-x="0"]').textContent = cancelText;
        ov.querySelector('[data-x="1"]').textContent = confirmText;
        const onKey = (e) => { if (e.key === 'Escape') done(false); };
        const done = (v) => { document.removeEventListener('keydown', onKey); ov.remove(); resolve(v); };
        ov.addEventListener('click', (e) => {
          if (e.target === ov) done(false);
          const b = e.target.closest('[data-x]');
          if (b) done(b.dataset.x === '1');
        });
        document.addEventListener('keydown', onKey);
        document.body.appendChild(ov);
        ov.querySelector('[data-x="1"]').focus();
      });
    },

    /* نافذة إدخال نص */
    prompt({ title = '', message = '', defaultValue = '', placeholder = '', confirmText = 'حفظ' } = {}) {
      return new Promise((resolve) => {
        const ov = document.createElement('div');
        ov.className = 'modal-overlay';
        ov.innerHTML =
          '<div class="modal-dialog" role="dialog" aria-modal="true">' +
          '<h3></h3><p></p><input class="form-control" type="text">' +
          '<div class="modal-actions">' +
          '<button class="btn btn--ghost" data-x="0">إلغاء</button>' +
          '<button class="btn btn--primary" data-x="1"></button>' +
          '</div></div>';
        ov.querySelector('h3').textContent = title;
        ov.querySelector('p').textContent = message;
        const inp = ov.querySelector('input');
        inp.value = defaultValue; inp.placeholder = placeholder;
        ov.querySelector('[data-x="1"]').textContent = confirmText;
        const onKey = (e) => { if (e.key === 'Escape') done(null); };
        const done = (v) => { document.removeEventListener('keydown', onKey); ov.remove(); resolve(v); };
        ov.addEventListener('click', (e) => {
          if (e.target === ov) done(null);
          const b = e.target.closest('[data-x]');
          if (b) done(b.dataset.x === '1' ? inp.value.trim() : null);
        });
        document.addEventListener('keydown', onKey);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(inp.value.trim()); });
        document.body.appendChild(ov);
        inp.focus(); inp.select();
      });
    },

    /* نافذة إدخال رقم سري (حقل مخفي) */
    promptPassword({ title = 'الرقم السري', message = '', placeholder = '', confirmText = 'تأكيد' } = {}) {
      return new Promise((resolve) => {
        const ov = document.createElement('div');
        ov.className = 'modal-overlay';
        ov.innerHTML =
          '<div class="modal-dialog" role="dialog" aria-modal="true">' +
          '<h3></h3><p></p><input class="form-control" type="password" autocomplete="off">' +
          '<div class="modal-actions">' +
          '<button class="btn btn--ghost" data-x="0">إلغاء</button>' +
          '<button class="btn btn--danger" data-x="1"></button>' +
          '</div></div>';
        ov.querySelector('h3').textContent = title;
        ov.querySelector('p').textContent = message;
        const inp = ov.querySelector('input');
        inp.placeholder = placeholder;
        ov.querySelector('[data-x="1"]').textContent = confirmText;
        const onKey = (e) => { if (e.key === 'Escape') done(null); };
        const done = (v) => { document.removeEventListener('keydown', onKey); ov.remove(); resolve(v); };
        ov.addEventListener('click', (e) => {
          if (e.target === ov) done(null);
          const b = e.target.closest('[data-x]');
          if (b) done(b.dataset.x === '1' ? inp.value : null);
        });
        document.addEventListener('keydown', onKey);
        inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(inp.value); });
        document.body.appendChild(ov);
        inp.focus();
      });
    },
  };

  /* ── محرك التصنيع ───────────────────────────────────────────────────────── */
  const Manufacturing = (() => {
    const CONFIG = {
      kerfMm: 3,                 // سماكة شفرة القص
      barLengthsMm: [6000],      // طول العود القياسي
      endTrimPerBarMm: 0,
      minUsableRemnantMm: 180,   // أقل فضلة قابلة لإعادة الاستخدام
      FRAME_W: 60, FRAME_H: 60,  // مقاس الحلق مم
      SASH_OVERLAP: 8,           // تعشيق الضلفة مم
    };

    /* الأنظمة التسعة — نفس المعرفات والخصومات في النسخة الأصلية */
    const UNITS = [
      { id: 'sliding',     name: 'سحاب',        icon: 'bi-arrows-expand-vertical', leaves: 2, dedH: 0,  dedV: 0,  needLeaves: false, needDivs: false, needBead: false },
      { id: 'casement',    name: 'مفصلي',       icon: 'bi-door-open',              leaves: 1, dedH: 60, dedV: 60, needLeaves: true,  needDivs: false, needBead: true  },
      { id: 'pushout',     name: 'دفع خارجي',   icon: 'bi-box-arrow-up-right',     leaves: 1, dedH: 50, dedV: 50, needLeaves: true,  needDivs: false, needBead: true  },
      { id: 'fixed',       name: 'ثابت',        icon: 'bi-square',                 leaves: 0, dedH: 0,  dedV: 0,  needLeaves: false, needDivs: false, needBead: false },
      { id: 'divided',     name: 'مقسّم',       icon: 'bi-grid-3x3',               leaves: 0, dedH: 0,  dedV: 0,  needLeaves: false, needDivs: true,  needBead: false },
      { id: 'door',        name: 'باب',         icon: 'bi-door-closed',            leaves: 1, dedH: 30, dedV: 40, needLeaves: true,  needDivs: false, needBead: false },
      { id: 'handrail',    name: 'درابزين',     icon: 'bi-distribute-vertical',    leaves: 0, dedH: 0,  dedV: 0,  needLeaves: false, needDivs: false, needBead: false },
      { id: 'structure',   name: 'ستراكشر',     icon: 'bi-building',               leaves: 0, dedH: 0,  dedV: 0,  needLeaves: false, needDivs: true,  needBead: false },
      { id: 'curtainwall', name: 'كارتن وول',   icon: 'bi-buildings',              leaves: 0, dedH: 0,  dedV: 0,  needLeaves: false, needDivs: true,  needBead: false },
    ];

    const cmToMm = (v) => Math.max(0, Math.round(10 * Number(v)));

    function findUnit(u) {
      if (u && typeof u === 'object') return UNITS.find((x) => x.id === u.id) || UNITS[0];
      return UNITS.find((x) => x.id === u) || UNITS[0];
    }

    /* أبعاد الضلفة — نفس معادلة النسخة الأصلية */
    function getSashDims(wMm, hMm, leaves, unit) {
      const n = Math.max(1, leaves);
      const FW = CONFIG.FRAME_W, FH = CONFIG.FRAME_H, OV = CONFIG.SASH_OVERLAP;
      const midPosts = unit.id === 'door' && n >= 2 ? (n - 1) * FW : 0;
      const sashW = Math.max(0, Math.round((wMm - 2 * FW - midPosts + 2 * OV) / n - 2 * unit.dedH));
      const vOv = unit.id === 'sliding' ? OV : 0;
      const sashH = Math.max(0, Math.round(hMm - 2 * FH + 2 * vOv - 2 * unit.dedV));
      return { sashW, sashH };
    }

    /* مولدات قطع القص لكل نظام — نفس الأكواد والأسماء والكميات */
    const STRATEGIES = {
      handrail(w, h, qty, frameQty, add) {
        add('HR-V', 'عمود رأسي', h, Math.max(2, Math.ceil(w / 1000) + 1) * qty);
        add('HR-HT', 'سكة أفقية علوية', w, qty);
        add('HR-HB', 'سكة أفقية سفلية', w, qty);
      },
      fixed(w, h, qty, frameQty, add) {
        add('FR-H', 'حلق أفقي', w, frameQty);
        add('FR-V', 'حلق عمودي', h, frameQty);
      },
      divided(w, h, qty, frameQty, add, ctx) {
        add('FR-H', 'حلق أفقي', w, frameQty);
        add('FR-V', 'حلق عمودي', h, frameQty);
        const divs = Math.max(1, ctx.divs || 1);
        if (ctx.divDir === 'V') {
          add('ML-V', 'مقسّم رأسي', Math.max(0, h - 2 * CONFIG.FRAME_H), divs * qty);
          add('ML-CH', 'رأس مقسّم أفقي', w, divs * qty);
        } else {
          add('ML-H', 'مقسّم أفقي', Math.max(0, w - 2 * CONFIG.FRAME_W), divs * qty);
          add('ML-CV', 'رأس مقسّم رأسي', h, divs * qty);
        }
      },
      sliding(w, h, qty, frameQty, add, ctx, leaves) {
        add('FR-H', 'حلق أفقي', w, frameQty);
        add('FR-V', 'حلق عمودي', h, frameQty);
        const { sashW, sashH } = getSashDims(w, h, leaves, ctx.unit);
        add('SH-W', 'عرض ضلفة سحاب', sashW, leaves * qty);
        add('SH-H', 'ارتفاع ضلفة سحاب', sashH, leaves * qty);
        add('SH-SHK', 'شنكل سحاب', sashH, leaves * qty);
        add('KB-S', 'كعب سحاب', h, frameQty);
      },
      casement(w, h, qty, frameQty, add, ctx, leaves) {
        add('FR-H', 'حلق أفقي', w, frameQty);
        add('FR-V', 'حلق عمودي', h, frameQty);
        if (leaves <= 0) return;
        const { sashW, sashH } = getSashDims(w, h, leaves, ctx.unit);
        const q = 2 * leaves * qty;
        const p = ctx.unit.id === 'pushout' ? 'PO' : 'CA';
        add(p + '-DH', 'درفة أفقي', sashW, q);
        add(p + '-DV', 'درفة رأسي', sashH, q);
        if (ctx.unit.needBead) {
          add(p + '-H', 'كلوس أفقي', sashW, q);
          add(p + '-V', 'كلوس رأسي', sashH, q);
        }
      },
      door(w, h, qty, frameQty, add, ctx, leaves) {
        add('FR-H', 'عتبة علوية/سفلية', w, frameQty);
        add('FR-V', 'قائم عمودي', h, frameQty);
        if (leaves >= 2) {
          add('MS-V', 'قائم وسطي', h, (leaves - 1) * qty);
          add('MS-H', 'عتبة وسطى', w, (leaves - 1) * qty);
        }
        const { sashW, sashH } = getSashDims(w, h, leaves, ctx.unit);
        add('DR-SV', 'شنكل رأسي', sashH, 2 * leaves * qty);
        add('DR-KH', 'كعب أفقي', sashW, leaves * qty);
        add('DR-KB', 'كعب سفلي', w, leaves * qty);
      },
      structure(w, h, qty, frameQty, add) {
        add('ST-JD', 'جداري', 400, frameQty);
        add('ST-TR', 'ترامزين', 100, frameQty);
        add('ST-HA', 'حلق استركشر', 400, frameQty);
        add('ST-DA', 'ضلفه استركشر', 400, frameQty);
        add('ST-HA2', 'حلق ادبتر', 400, frameQty);
        add('ST-DA2', 'ضلفه ادبتر', 400, frameQty);
      },
      curtainwall(w, h, qty, frameQty, add) {
        add('CW-TR', 'ترامزين', 400, frameQty);
        add('CW-KF', 'كفر', 400, frameQty);
        add('CW-BR', 'برشر', 400, frameQty);
        add('CW-AD', 'ادبتر', 400, frameQty);
        add('CW-ADC', 'ادبتر سنتر', 400, frameQty);
      },
    };
    STRATEGIES.pushout = STRATEGIES.casement;

    /* بناء قائمة قطع القص لبند */
    function buildLines(item) {
      const wMm = cmToMm(item.width || item.widthCm || 0);
      const hMm = cmToMm(item.height || item.heightCm || 0);
      const unit = findUnit(item.unit);
      const leaves = item.leaves || unit.leaves || 1;
      const qty = Number(item.qty) || 1;
      const frameQty = 2 * qty;
      const lines = [];
      const add = (code, name, lenMm, q) => {
        if (lenMm > 0 && q > 0) lines.push({ code, name, lenMm: Math.round(lenMm), qty: Math.round(q) });
      };
      const fn = STRATEGIES[unit.id];
      if (fn) fn(wMm, hMm, qty, frameQty, add, { ...item, unit }, leaves);
      return lines;
    }

    /* ── تصنيف القطاعات (البروفايلات) ──────────────────────────────────────
       كل كود قص ينتمي لقطاع ألمنيوم مختلف فعلياً: عود الضلفة لا يُقص منه
       حلق والعكس — لذا يُحسب عدد الأعواد لكل قطاع على حدة وبسعر مستقل. */
    const CODE_GROUP = {
      'FR-H': 'frame', 'FR-V': 'frame',
      'ML-V': 'mullion', 'ML-CH': 'mullion', 'ML-H': 'mullion', 'ML-CV': 'mullion',
      'MS-V': 'mullion', 'MS-H': 'mullion',
      'SH-W': 'sash', 'SH-H': 'sash',
      'SH-SHK': 'shankal',
      'CA-DH': 'sash', 'CA-DV': 'sash', 'PO-DH': 'sash', 'PO-DV': 'sash',
      'DR-SV': 'sash',
      'CA-H': 'bead', 'CA-V': 'bead', 'PO-H': 'bead', 'PO-V': 'bead',
      'KB-S': 'kaab', 'DR-KH': 'kaab', 'DR-KB': 'kaab',
      'HR-V': 'hr_post', 'HR-HT': 'hr_rail', 'HR-HB': 'hr_rail',
      'ST-JD': 'st_jd', 'ST-TR': 'st_tr', 'ST-HA': 'st_frame', 'ST-DA': 'st_sash', 'ST-HA2': 'st_frame2', 'ST-DA2': 'st_sash2',
      'CW-TR': 'cw_tr', 'CW-KF': 'cw_kf', 'CW-BR': 'cw_br', 'CW-AD': 'cw_ad', 'CW-ADC': 'cw_adc',
    };

    const GROUP_NAMES = {
      frame: 'حلق', sash: 'ضلفة', shankal: 'شنكل', bead: 'كلوس', kaab: 'كعب', mullion: 'مقسّم/قائم',
      hr_post: 'عمود درابزين', hr_rail: 'سكة درابزين',
      st_jd: 'جداري', st_tr: 'ترامزين', st_frame: 'حلق استركشر', st_sash: 'ضلفة استركشر',
      st_frame2: 'حلق ادبتر', st_sash2: 'ضلفة ادبتر',
      cw_tr: 'ترامزين', cw_kf: 'كفر', cw_br: 'برشر', cw_ad: 'ادبتر', cw_adc: 'ادبتر سنتر',
      other: 'أخرى',
    };

    /* ترتيب عرض ثابت للقطاعات الشائعة */
    const GROUP_ORDER = ['frame', 'mullion', 'sash', 'shankal', 'bead', 'kaab', 'hr_post', 'hr_rail',
      'st_jd', 'st_tr', 'st_frame', 'st_sash', 'st_frame2', 'st_sash2',
      'cw_tr', 'cw_kf', 'cw_br', 'cw_ad', 'cw_adc', 'other'];

    const groupKeyOf = (code) => CODE_GROUP[code] || 'other';

    /* حساب الأعواد لكل قطاع على حدة — التعشيق لا يجمع قطاعين مختلفين */
    function calcBarsByGroup(lines) {
      if (!lines || !lines.length) return [];
      const map = Object.create(null);
      lines.forEach((l) => {
        const k = groupKeyOf(l.code);
        (map[k] = map[k] || []).push(l);
      });
      return Object.keys(map)
        .sort((a, b) => {
          const ia = GROUP_ORDER.indexOf(a), ib = GROUP_ORDER.indexOf(b);
          return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
        })
        .map((k) => ({
          key: k,
          name: GROUP_NAMES[k] || k,
          bars: calcBarsCounter(map[k]),
          pieces: map[k].reduce((s, l) => s + l.qty, 0),
          lines: map[k],
        }));
    }

    /* إجمالي الأعواد الصحيح = مجموع أعواد كل قطاع (لا تعشيق بين قطاعين) */
    function barsTotal(lines) {
      return calcBarsByGroup(lines).reduce((s, g) => s + g.bars, 0);
    }

    /* عدّاد الأعواد — نفس خوارزمية النسخة الأصلية (first-fit تنازلي) */
    function calcBarsCounter(lines) {
      if (!lines || !lines.length) return 0;
      const BAR = CONFIG.barLengthsMm[0];
      const byLen = Object.create(null);
      let oversized = 0;
      for (const l of lines) {
        const need = l.lenMm + CONFIG.kerfMm;
        if (need > BAR) oversized += l.qty;
        else byLen[need] = (byLen[need] || 0) + l.qty;
      }
      const lens = Object.keys(byLen).map(Number).sort((a, b) => b - a);
      const bars = [];
      for (const len of lens) {
        let q = byLen[len];
        while (q > 0) {
          const fit = bars.find((b) => b.remaining >= len);
          if (fit) { fit.remaining -= len; q--; }
          else { bars.push({ remaining: BAR - len }); q--; }
        }
      }
      return bars.length + oversized;
    }

    /* تعشيق تفصيلي Best-Fit — أطوال بالسم، النتيجة بالسم */
    function packRodsDetailed(lengthsCm, opts = {}) {
      const cfg = { ...CONFIG, ...opts };
      const kerf = Math.max(0, Math.round(cfg.kerfMm || 0));
      const trim = Math.max(0, Math.round(cfg.endTrimPerBarMm || 0));
      let barLens = (cfg.barLengthsMm || [6000]).map((x) => Math.round(Number(x))).filter((x) => Number.isFinite(x) && x > 0);
      if (!barLens.length) barLens = [6000];
      barLens.sort((a, b) => b - a);

      const pieces = lengthsCm.map((x) => Math.round(10 * Number(x))).filter((x) => x > 0).sort((a, b) => b - a);

      const rods = [];
      for (const p of pieces) {
        let best = -1, bestRem = Infinity;
        for (let i = 0; i < rods.length; i++) {
          const r = rods[i];
          const k = r.parts.length ? kerf : 0;
          if (r.rem >= p + k) {
            const after = r.rem - p - k;
            if (after < bestRem) { bestRem = after; best = i; }
          }
        }
        if (best >= 0) {
          const r = rods[best];
          if (r.parts.length) r.rem -= kerf;
          r.parts.push(p); r.rem -= p;
        } else {
          const bl = [...new Set(barLens)].sort((a, b) => a - b).find((b) => b >= p + trim);
          if (!bl) throw new Error('لا يمكن قص قطعة بطول ' + (p / 10) + ' سم');
          rods.push({ parts: [p], rem: bl - trim - p, barLen: bl });
        }
      }

      const totalStock = rods.reduce((s, r) => s + r.barLen, 0);
      const piecesLinear = rods.reduce((s, r) => s + r.parts.reduce((a, b) => a + b, 0), 0);
      const kerfLoss = rods.reduce((s, r) => s + Math.max(0, (r.parts.length - 1) * kerf), 0);
      const waste = Math.max(0, totalStock - piecesLinear);
      const netWaste = Math.max(0, waste - kerfLoss);
      const remnants = rods.map((r) => ({ remMm: r.rem, usable: r.rem >= cfg.minUsableRemnantMm, barLenMm: r.barLen }));

      return {
        rods: rods.map((r) => ({
          parts: r.parts.map((p) => Math.round((p / 10) * 100) / 100),
          rem: Math.round((r.rem / 10) * 100) / 100,
          barLen: Math.round((r.barLen / 10) * 100) / 100,
        })),
        wastePct: Math.round((totalStock > 0 ? (netWaste / totalStock) * 100 : 0) * 100) / 100,
        remnants, kerfMm: kerf,
        totalStockMm: totalStock, piecesLinearMm: piecesLinear, kerfLossMm: kerfLoss, wasteMm: waste,
      };
    }

    function summarize(pack) {
      if (!pack) return null;
      const waste = Math.max(0, pack.wasteMm != null ? pack.wasteMm : 0);
      const kerfLoss = Math.max(0, Number(pack.kerfLossMm) || 0);
      const rods = pack.rods || [];
      return {
        rods: rods.length,
        pieces: rods.reduce((s, r) => s + (r.parts?.length || 0), 0),
        stockMm: pack.totalStockMm,
        wasteMm: waste,
        kerfLossMm: kerfLoss,
        wastePct: pack.totalStockMm > 0 ? ((waste - kerfLoss) / pack.totalStockMm) * 100 : 0,
        usableRemnants: (pack.remnants || []).filter((r) => r.usable).length,
      };
    }

    return { CONFIG, UNITS, findUnit, getSashDims, buildLines, calcBarsCounter, calcBarsByGroup, barsTotal, groupKeyOf, GROUP_NAMES, packRodsDetailed, summarize };
  })();

  /* ── الحاسبة (التسعير) ──────────────────────────────────────────────────── */
  const Calculator = (() => {
    const VAT_RATE = 0.15;
    let items = [];
    let quoteData = { clientName: '', offerNum: '', repPhone: '', offerDate: new Date().toISOString().split('T')[0], iban: '' };
    let minAreaEnabled = false;

    function itemTotal(it) {
      const area = Number(it.area) || 0;
      const qty = Number(it.qty) || 0;
      const price = Number(it.price) || 0;
      const barPrice = Number(it.barPrice) || 0;
      const effArea = minAreaEnabled && area < 1 ? 1 : area;
      if (it.mode === 'workshop' && barPrice > 0) {
        /* عدد الأعواد الصحيح = مجموع أعواد كل قطاع — لا يُقص حلق وضلفة من نفس العود */
        const lines = Manufacturing.buildLines(it);
        return Manufacturing.barsTotal(lines) * barPrice;
      }
      return effArea * qty * price;
    }

    const subtotal = () => items.reduce((s, it) => s + (it.total || 0), 0);
    const tax = (st = null) => Math.round((st !== null ? st : subtotal()) * VAT_RATE * 100) / 100;
    const grandTotal = (st = null) => { const s = st !== null ? st : subtotal(); return s + tax(s); };

    function getQuoteSummary() {
      const st = subtotal(), tx = tax(st), gt = grandTotal(st);
      const area = items.reduce((s, it) => s + (Number(it.totalArea || (Number(it.area) || 0) * (Number(it.qty) || 0)) || 0), 0);
      return {
        quoteData: { ...quoteData },
        items: [...items],
        subtotal: Math.round(st * 100) / 100,
        tax: Math.round(tx * 100) / 100,
        grandTotal: Math.round(gt * 100) / 100,
        itemCount: items.length,
        totalArea: Math.round(area * 100) / 100,
        timestamp: new Date().toISOString(),
      };
    }

    return {
      VAT_RATE,
      addItem(data) { const it = { id: Utils.generateId(), ...data, total: itemTotal(data) }; items.push(it); return it; },
      removeItem(id) { items = items.filter((it) => it.id !== id); },
      updateItem(id, patch) { const it = items.find((x) => x.id === id); if (it) { Object.assign(it, patch); it.total = itemTotal(it); } return it; },
      getItem(id) { return items.find((x) => x.id === id); },
      getItems: () => [...items],
      clearItems() { items = []; },
      calculateItemTotal: itemTotal,
      calculateSubtotal: subtotal,
      calculateTax: tax,
      calculateGrandTotal: grandTotal,
      setQuoteData(p) { quoteData = { ...quoteData, ...p }; },
      getQuoteData: () => ({ ...quoteData }),
      getQuoteSummary,
      exportToJSON: () => JSON.stringify(getQuoteSummary(), null, 2),
      importFromJSON(json) {
        try {
          const d = typeof json === 'string' ? JSON.parse(json) : json;
          if (d.quoteData) quoteData = { ...quoteData, ...d.quoteData };
          items = [];
          if (Array.isArray(d.items)) {
            d.items.forEach((it) => {
              const unit = Manufacturing.findUnit(it.unit);
              items.push({ ...it, unit });
            });
          }
          return true;
        } catch (e) { return false; }
      },
      setMinAreaEnabled(v) { minAreaEnabled = !!v; },
      isMinAreaEnabled: () => minAreaEnabled,
      recalculateAll() { items.forEach((it) => { it.total = itemTotal(it); }); },
      validateItemData(d) {
        const errors = [];
        if (!d.description || !d.description.trim()) errors.push('الوصف مطلوب');
        const area = Number(d.area); if (isNaN(area) || area <= 0) errors.push('المساحة يجب أن تكون أكبر من 0');
        const qty = Number(d.qty); if (isNaN(qty) || qty <= 0) errors.push('الكمية يجب أن تكون أكبر من 0');
        const price = Number(d.price);
        if ((isNaN(price) || price <= 0) && (d.mode !== 'workshop' || Number(d.barPrice) <= 0)) errors.push('السعر يجب أن يكون أكبر من 0');
        if (d.mode === 'workshop') {
          if (!(Number(d.width) > 0)) errors.push('العرض يجب أن يكون أكبر من 0');
          if (!(Number(d.height) > 0)) errors.push('الارتفاع يجب أن يكون أكبر من 0');
        }
        return { isValid: errors.length === 0, errors };
      },
    };
  })();

  window.Utils = Utils;
  window.Manufacturing = Manufacturing;
  window.Calculator = Calculator;
})();
