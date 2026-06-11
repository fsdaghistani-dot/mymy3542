/**
 * Cut Enhancements — separates cut logic fixes from bundle.min.js
 * improves showCutDetails, renderItemsTable, and bar cost columns
 */
(function () {
  'use strict';

  function resolveUnit(unit) {
    if (!window.Manufacturing || !Array.isArray(window.Manufacturing.UNITS) || !window.Manufacturing.UNITS.length) return null;
    if (unit && typeof unit === 'object' && unit.id) {
      return window.Manufacturing.UNITS.find(function (u) { return u.id === unit.id; }) || window.Manufacturing.UNITS[0];
    }
    if (typeof unit === 'string') {
      return window.Manufacturing.UNITS.find(function (u) { return u.id === unit; }) || window.Manufacturing.UNITS[0];
    }
    return window.Manufacturing.UNITS[0];
  }

  function parseNumber(value, fallback = 0) {
    const result = Number(value);
    return Number.isFinite(result) ? result : fallback;
  }

  function toFixedNumber(value, digits = 2) {
    return Number(parseNumber(value).toFixed(digits));
  }

  function sanitizeHtml(value) {
    return String(value || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function formatNumber(value, digits = 2) {
    return window.Utils?.formatNumber ? window.Utils.formatNumber(value, digits) : toFixedNumber(value, digits).toFixed(digits);
  }

  function formatCurrency(value) {
    return window.Utils?.formatCurrency ? window.Utils.formatCurrency(value) : toFixedNumber(value, 2).toLocaleString('ar-SA') + ' ر.س';
  }

  function getCutData(item) {
    if (!item || !window.Manufacturing) return null;
    try {
      const unit = resolveUnit(item.unit);
      if (!unit) return null;

      const width = parseNumber(item.width);
      const height = parseNumber(item.height);
      const qty = Math.max(0, parseNumber(item.qty));
      if (width <= 0 || height <= 0 || qty <= 0) return null;

      const lineData = { ...item, unit: unit, divDir: item.divDir || 'V', divs: item.divs || 1 };
      const lines = window.Manufacturing.buildLines(lineData) || [];
      if (!lines.length) return null;

      const bars = parseNumber(window.Manufacturing.calcBarsCounter(lines));
      const pieces = lines.reduce(function (s, l) { return s + parseNumber(l.qty); }, 0);
      const cost = bars * Math.max(0, parseNumber(item.barPrice));
      return { bars: bars, pieces: pieces, cost: cost, hasBarPrice: parseNumber(item.barPrice) > 0 };
    } catch (e) {
      return null;
    }
  }

  function buildCutCard(item, cd) {
    let linesHtml = '';
    try {
      const unit = resolveUnit(item.unit) || { name: '' };
      const lines = window.Manufacturing.buildLines({ ...item, unit: unit, divDir: item.divDir || 'V', divs: item.divs || 1 }) || [];
      lines.forEach(function (l) {
        const lenCm = window.Manufacturing.fromMM(l.lenMm, 'cm');
        linesHtml += '<tr>'
          + '<td class="code">' + sanitizeHtml(l.code) + '</td>'
          + '<td>' + sanitizeHtml(l.name) + '</td>'
          + '<td class="num">' + formatNumber(lenCm, 2) + ' سم</td>'
          + '<td class="num"><strong>' + parseNumber(l.qty) + '</strong></td>'
          + '<td class="num">' + formatNumber(lenCm * parseNumber(l.qty), 2) + ' سم</td>'
          + '</tr>';
      });
    } catch (e) {
      linesHtml = '<tr><td colspan="5">خطأ في بيانات القص</td></tr>';
    }

    const unit = resolveUnit(item.unit) || { name: '' };
    const unitName = unit.name;

    return '<article class="cut-card">'
      + '<header class="cut-card__header">'
      + '<span class="cut-card__badge">' + sanitizeHtml(unitName) + '</span>'
      + '<strong>' + sanitizeHtml(item.description || '') + '</strong>'
      + '<div class="cut-card__meta">'
      + sanitizeHtml(item.width || '?') + ' × ' + sanitizeHtml(item.height || '?') + ' سم &nbsp;|&nbsp; الكمية: ' + parseNumber(item.qty)
      + ' &nbsp;|&nbsp; الأعواد: <strong>' + cd.bars + '</strong>'
      + ' &nbsp;|&nbsp; القطع: <strong>' + cd.pieces + '</strong>'
      + '</div></header>'
      + '<table class="cut-table"><thead><tr>'
      + '<th>الكود</th><th>الاسم</th><th>الطول</th><th>العدد</th><th>إجمالي الطول</th>'
      + '</tr></thead><tbody>' + linesHtml + '</tbody></table>'
      + '<footer class="cut-card__footer">'
      + 'إجمالي القطع: <strong>' + cd.pieces + '</strong>'
      + ' &nbsp;|&nbsp; الأعواد المطلوبة: <strong>' + cd.bars + ' عود</strong>'
      + ' &nbsp;|&nbsp; تكلفة الأعواد: <strong>' + formatCurrency(cd.cost) + '</strong>'
      + '</footer></article>';
  }

  function patchRenderItemsTable() {
    const origFn = window.UI && window.UI.renderItemsTable;
    if (!origFn || origFn._cutPatched) return;
    window.UI.renderItemsTable = function () {
      try {
        origFn.apply(this, arguments);
      } catch (e) {
        console.warn('[CUT] renderItemsTable original failed', e);
      }
      try {
        appendCutColumns();
      } catch (e) {
        console.warn('[CUT] appendCutColumns failed', e);
      }
    };
    window.UI.renderItemsTable._cutPatched = true;
  }

  function appendCutColumns() {
    const items = window.Calculator ? window.Calculator.getItems() : [];
    const tbody = document.getElementById('itemsBody');
    if (!tbody) return;
    const rows = tbody.querySelectorAll('tr');
    rows.forEach(function (row, idx) {
      if (row.querySelectorAll('td.cut-col').length === 3) return;
      Array.from(row.querySelectorAll('td.cut-col')).forEach(function (td) { td.remove(); });
      const tds = row.querySelectorAll('td');
      if (!tds.length) return;
      const insertBeforeTd = tds[tds.length - 1];
      const item = items[idx];
      const cut = item ? getCutData(item) : null;
      const insertCell = function (el) {
        if (insertBeforeTd) { row.insertBefore(el, insertBeforeTd); } else { row.appendChild(el); }
      };
      function mkTd(html, bg, border) {
        const td = document.createElement('td');
        td.className = 'cut-col';
        td.style.cssText = 'text-align:center;font-size:.82rem;background:' + bg + ';' + (border || '');
        td.innerHTML = html;
        return td;
      }
      if (cut) {
        const barHtml = '<strong style="color:var(--md-primary)">' + cut.bars + '</strong>'
          + '<small style="display:block;font-size:.65rem;color:var(--txt-m)">عود</small>';
        const pieceHtml = '<strong style="color:var(--md-primary)">' + cut.pieces + '</strong>'
          + '<small style="display:block;font-size:.65rem;color:var(--txt-m)">قطعة</small>';
        const costHtml = cut.hasBarPrice
          ? '<strong style="color:var(--md-secondary)">' + formatCurrency(cut.cost) + '</strong>'
          : '<span style="color:var(--md-error);font-size:.75rem;font-weight:700">أدخل سعر العود</span>';
        insertCell(mkTd(barHtml, 'rgba(27,94,50,0.06)', 'border-right:1px solid rgba(27,94,50,0.15)'));
        insertCell(mkTd(pieceHtml, 'rgba(27,94,50,0.04)', ''));
        insertCell(mkTd(costHtml, 'rgba(122,92,15,0.06)', 'border-left:1px solid rgba(122,92,15,0.15)'));
      } else {
        const badge = item && item.mode !== 'workshop'
          ? '<span style="font-size:.7rem;background:rgba(111,133,120,.1);color:var(--txt-m);padding:2px 8px;border-radius:99px">تسعير مباشر</span>'
          : '<span style="color:var(--txt-m)">—</span>';
        insertCell(mkTd(badge, 'rgba(27,94,50,0.03)', 'border-right:1px solid rgba(27,94,50,0.1)'));
        insertCell(mkTd(badge, 'rgba(27,94,50,0.03)', ''));
        insertCell(mkTd(badge, 'rgba(122,92,15,0.03)', 'border-left:1px solid rgba(122,92,15,0.1)'));
      }
    });
  }

  /* ── debounce state لمنع الحلقة اللانهائية ── */
  var _cutObserverTimer = null;
  var _cutObserverBusy  = false;

  function observeItemRows() {
    const tbody = document.getElementById('itemsBody');
    if (!tbody || tbody._cutObserver) return;
    tbody._cutObserver = new MutationObserver(function (mutations) {
      // تجاهل التغييرات الصادرة من هذا الـ observer نفسه (cut-col و glass-col)
      const externalChange = mutations.some(function (m) {
        return Array.from(m.addedNodes).some(function (n) {
          return !(n.classList && (n.classList.contains('cut-col') || n.classList.contains('glass-col')));
        }) || Array.from(m.removedNodes).some(function (n) {
          return !(n.classList && (n.classList.contains('cut-col') || n.classList.contains('glass-col')));
        });
      });
      if (!externalChange) return;
      if (_cutObserverBusy) return;
      if (_cutObserverTimer) clearTimeout(_cutObserverTimer);
      _cutObserverTimer = setTimeout(function () {
        _cutObserverTimer = null;
        _cutObserverBusy = true;
        try { appendCutColumns(); } catch (e) { console.warn('[CUT] MutationObserver failed', e); }
        _cutObserverBusy = false;
      }, 100);
    });
    tbody._cutObserver.observe(tbody, { childList: true, subtree: false });
  }

  function buildCutCardsHtml(items) {
    if (!items || !items.length) {
      return '<p class="cut-empty-msg">لا توجد بنود مصنع — جميع البنود بوضع التسعير المباشر</p>';
    }
    return items.map(function (item) {
      const cd = getCutData(item);
      return cd ? buildCutCard(item, cd) : '';
    }).join('');
  }

  function getCutTotals(items) {
    return (items || []).reduce(function (summary, item) {
      const cd = getCutData(item);
      if (!cd) return summary;
      summary.totalBars += cd.bars;
      summary.totalPieces += cd.pieces;
      summary.totalCost += cd.cost;
      return summary;
    }, { totalBars: 0, totalPieces: 0, totalCost: 0 });
  }

  function renderCutSection(items) {
    const section = document.getElementById('cut-section');
    const cutResultsEl = document.getElementById('cutResults');
    const barsCountEl = document.getElementById('barsCountText');
    const totalPiecesEl = document.getElementById('totalPiecesText');
    const rawCostEl = document.getElementById('rawCostText');

    if (!section || !cutResultsEl || !barsCountEl || !totalPiecesEl || !rawCostEl) return;

    const cutTotals = getCutTotals(items);
    barsCountEl.textContent = cutTotals.totalBars;
    totalPiecesEl.textContent = cutTotals.totalPieces;
    rawCostEl.textContent = (window.Utils ? window.Utils.formatCurrency(cutTotals.totalCost) : cutTotals.totalCost) + ' ر.س';
    cutResultsEl.innerHTML = buildCutCardsHtml(items);
    section.classList.remove('hidden');
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function patchShowCutDetails() {
    if (!window.ProjectsManager) return;
    window.ProjectsManager.showCutDetails = function () {
      const items = window.Calculator ? (window.Calculator.getItems() || []) : [];
      if (!items.length) {
        window.Utils && window.Utils.showNotification('لا توجد بنود في الجدول. أضف بنوداً أولاً.', 'warning');
        return;
      }
      if (window.UI && window.UI.renderItemsTable) window.UI.renderItemsTable();
      const cutItems = items.filter(getCutData);
      renderCutSection(cutItems);
    };
  }

  function patchCutDetailsBtn() {
    const btn = document.getElementById('cutDetailsBtn');
    if (!btn || btn._cutFixed) return;
    btn._cutFixed = true;
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      if (window.UI && window.UI.renderItemsTable) window.UI.renderItemsTable();
      const items = window.Calculator ? (window.Calculator.getItems() || []) : [];
      if (!items.length) {
        window.Utils && window.Utils.showNotification('لا توجد بنود في الجدول بعد', 'warning');
        return;
      }
      const cutItems = items.filter(getCutData);
      renderCutSection(cutItems);
    });
  }

  function wirePrintBtn() {
    const btn = document.getElementById('printCutDetailsBtn');
    if (!btn || btn._wired) return;
    btn._wired = true;
    btn.addEventListener('click', function () {
      const items = window.Calculator ? window.Calculator.getItems() : [];
      const cutItems = items.filter(getCutData);
      if (!items.length) {
        window.Utils && window.Utils.showNotification('لا توجد بنود للطباعة', 'warning');
        return;
      }
      let totalBars = 0, totalPieces = 0, totalBarCost = 0;
      let cutCardsHtml = buildCutCardsHtml(cutItems);
      cutItems.forEach(function (item) {
        const cd = getCutData(item);
        if (!cd) return;
        totalBars += cd.bars;
        totalPieces += cd.pieces;
        totalBarCost += cd.cost;
      });
      const qd = window.Calculator.getQuoteData();
      const ci = window.Calculator.getCompanyInfo();
      const fmt = window.Utils ? window.Utils.formatCurrency : function (n) { return n + ' ر.س'; };
      const fmtD = window.Utils ? window.Utils.formatDate : function (s) { return s; };
      const san = window.Utils ? window.Utils.sanitizeHtml : function (s) { return s; };
      const html = '<!DOCTYPE html>\n<html lang="ar" dir="rtl">\n<head>\n<meta charset="UTF-8">\n'
        + '<title>كشف تفاصيل القص — ' + san(qd.clientName || '') + '</title>\n'
        + '<link href="https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700;800;900&family=Tajawal:wght@400;500;700&display=swap" rel="stylesheet">\n'
        + '<link rel="stylesheet" href="assets/css/print.css">\n'
        + '</head><body>\n'
        + '<header class="pr-header">'
        + '<div>'
        + '<img src="assets/logo-full.png" alt="ابتكارات الشرق" style="height:48px;width:auto;display:block;margin-bottom:6px;">'
        + '<div class="pr-brand-en">' + san(ci.nameEn) + '</div>'
        + '<div class="pr-brand-meta">س.ت ' + ci.commercialReg + ' · الرقم الضريبي ' + ci.vatNumber + '</div>'
        + '</div>'
        + '<div class="pr-doc">'
        + '<div class="pr-doc-title">كشف تفاصيل القص</div>'
        + '<div class="pr-doc-sub">تقرير الأعواد والقطع لكل بند</div>'
        + '</div>'
        + '<div class="pr-meta">'
        + '<div><strong>التاريخ:</strong> ' + fmtD(qd.offerDate) + '</div>'
        + '<div><strong>رقم العرض:</strong> ' + san(qd.offerNum || '—') + '</div>'
        + '</div>'
        + '</header>\n'
        + '<div class="pr-client-bar">'
        + '<span>العميل: <strong>' + san(qd.clientName || '—') + '</strong></span>'
        + '<span>هاتف: <strong>' + san(qd.repPhone || ci.phone) + '</strong></span>'
        + '<span>إجمالي البنود: <strong>' + items.length + '</strong></span>'
        + '<span>بنود القص: <strong>' + cutItems.length + '</strong></span>'
        + '</div>\n'
        + '<section class="pr-stats">'
        + '<div class="pr-stat"><div class="v">' + cutItems.length + '</div><div class="l">بنود القص</div></div>'
        + '<div class="pr-stat"><div class="v">' + totalBars + '</div><div class="l">أعواد القص</div></div>'
        + '<div class="pr-stat pr-stat--gold"><div class="v">' + totalPieces + '</div><div class="l">إجمالي القطع</div></div>'
        + '<div class="pr-stat pr-stat--gold"><div class="v" style="font-size:15px">' + fmt(totalBarCost) + '</div><div class="l">تكلفة الأعواد</div></div>'
        + '</section>\n'
        + (cutItems.length > 0
          ? '<h2 style="font-size:15px;font-weight:800;color:#1b5e32;margin:18px 0 10px;padding-right:10px;border-right:4px solid #1b5e32">تفاصيل القص لكل بند مصنع</h2>' + cutCardsHtml
          : '<p style="text-align:center;color:#6f8578;padding:24px">لا توجد بنود مصنع — جميع البنود بوضع التسعير المباشر</p>')
        + '<div class="pr-totals-wrap"><div class="pr-totals">'
        + (totalBarCost > 0 ? '<div class="pr-trow"><span>تكلفة الأعواد</span><span><strong>' + fmt(totalBarCost) + '</strong></span></div>' : '')
        + '<div class="pr-trow"><span>المجموع قبل الضريبة</span><span><strong>' + fmt(window.Calculator.getQuoteSummary().subtotal) + '</strong></span></div>'
        + '<div class="pr-trow"><span>ضريبة القيمة المضافة 15%</span><span><strong>' + fmt(window.Calculator.getQuoteSummary().tax) + '</strong></span></div>'
        + '<div class="pr-trow pr-trow--grand"><span>الإجمالي الكلي</span><span><strong>' + fmt(window.Calculator.getQuoteSummary().grandTotal) + '</strong></span></div>'
        + '</div></div>\n'
        + '<footer class="pr-footer">' + san(ci.name) + ' · ' + san(ci.nameEn) + ' · هاتف: ' + ci.phone + '</footer>'
        + '</body></html>';
      const win = window.open('', '_blank');
      if (win) {
        win.document.write(html);
        win.document.close();
        setTimeout(function () { win.print(); }, 600);
      } else {
        window.Utils && window.Utils.showNotification('الرجاء السماح بفتح نوافذ منبثقة لطباعة التقرير', 'warning');
      }
    });
  }

  function injectCutCSS() {
    if (document.getElementById('cut-enhancements-css')) return;
    const style = document.createElement('style');
    style.id = 'cut-enhancements-css';
    style.textContent = [
      '#mainItemsTable th:nth-child(6),#mainItemsTable th:nth-child(7),#mainItemsTable th:nth-child(8){font-weight:700;font-size:.8rem}',
      '#mainItemsTable td:nth-child(6){border-right:1px solid rgba(27,94,50,.12)}',
      '#mainItemsTable td:nth-child(8){border-left:1px solid rgba(122,92,15,.12)}',
      '#printCutDetailsBtn{background:linear-gradient(135deg,#1b5e32,#2d7a4f)!important;font-weight:700}',
      '#printCutDetailsBtn:hover{filter:brightness(1.1)}'
    ].join('');
    document.head.appendChild(style);
  }
  function init() {
    if (window._cutEnhancementsInitialized) return;
    window._cutEnhancementsInitialized = true;
    patchRenderItemsTable();
    patchShowCutDetails();
    patchCutDetailsBtn();
    wirePrintBtn();
    observeItemRows();
    injectCutCSS();
    const items = window.Calculator ? window.Calculator.getItems() : [];
    if (items.length && window.UI && window.UI.renderItemsTable) {
      window.UI.renderItemsTable();
    }
  }

  function runOnAppReady(callback) {
    window.addEventListener('appReady', callback);
    if (window.appReadyFired) callback();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      runOnAppReady(init);
    });
  } else {
    runOnAppReady(init);
  }
})();
