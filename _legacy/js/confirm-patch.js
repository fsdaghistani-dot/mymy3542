/**
 * Patch: Replace native confirm()/prompt() with SmartValidation modals
 * يُنفَّذ قبل bundle.min.js لاعتراض استدعاءات confirm() و prompt()
 */
(function () {
  'use strict';

  // ─── Modal Helper ────────────────────────────────────────────────────────────
  function injectPatchCSS() {
    if (document.getElementById('_patch-modal-css')) return;
    var s = document.createElement('style');
    s.id = '_patch-modal-css';
    s.textContent =
      '._patch-ov{position:fixed;inset:0;background:rgba(0,0,0,.48);z-index:99999;display:flex;' +
      'align-items:center;justify-content:center;padding:1rem;animation:_pmFI .15s ease}' +
      '@keyframes _pmFI{from{opacity:0}to{opacity:1}}' +
      '._patch-dlg{background:var(--md-surface-container-lowest,#fff);border-radius:16px;' +
      'padding:1.5rem;width:100%;max-width:400px;box-shadow:0 8px 32px rgba(0,0,0,.2);' +
      'animation:_pmSU .18s ease;font-family:inherit}' +
      '@keyframes _pmSU{from{transform:translateY(10px);opacity:0}to{transform:translateY(0);opacity:1}}' +
      '._patch-dlg h3{margin:0 0 .6rem;font-size:1rem;font-weight:700;color:var(--md-on-surface,#0f1f14)}' +
      '._patch-dlg p{margin:0 0 1.1rem;font-size:.875rem;color:var(--md-on-surface-variant,#3f5246);line-height:1.55}' +
      '._patch-dlg input{width:100%;padding:.55rem .75rem;border:1.5px solid var(--md-outline-variant,#bfcfc4);' +
      'border-radius:8px;font-size:.9rem;margin-bottom:1rem;font-family:inherit;' +
      'background:var(--md-surface,#f7faf8);color:var(--md-on-surface,#0f1f14);transition:border-color .2s;box-sizing:border-box}' +
      '._patch-dlg input:focus{outline:none;border-color:var(--md-primary,#1b5e32)}' +
      '._patch-acts{display:flex;gap:.5rem;justify-content:flex-end}' +
      '._patch-btn{padding:.5rem 1.1rem;border-radius:8px;font-size:.875rem;font-weight:600;cursor:pointer;' +
      'border:none;font-family:inherit;transition:filter .15s}' +
      '._patch-btn:hover{filter:brightness(.92)}' +
      '._patch-cancel{background:var(--md-surface-container-high,#dfe8e2);color:var(--md-on-surface,#0f1f14)}' +
      '._patch-ok{background:var(--md-primary,#1b5e32);color:#fff}' +
      '._patch-danger{background:var(--md-error,#ba1a1a);color:#fff}';
    document.head.appendChild(s);
  }

  function _escHtml(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  // ─── Custom confirm() ────────────────────────────────────────────────────────
  // Returns Promise<boolean>
  function _confirmModal(message) {
    injectPatchCSS();
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = '_patch-ov';
      ov.innerHTML =
        '<div class="_patch-dlg" role="dialog" aria-modal="true">' +
        '<h3><i class="bi bi-exclamation-circle" style="color:#b98b14;margin-left:6px"></i> تأكيد</h3>' +
        '<p>' + _escHtml(message) + '</p>' +
        '<div class="_patch-acts">' +
        '<button class="_patch-btn _patch-cancel">إلغاء</button>' +
        '<button class="_patch-btn _patch-danger">تأكيد</button>' +
        '</div></div>';
      document.body.appendChild(ov);
      // إزالة المستمع دائماً عند الإغلاق — سواء بالكيبورد أو بالنقر
      function onKey(e) {
        if (e.key === 'Escape') { cleanup(); close(false); }
        if (e.key === 'Enter')  { cleanup(); close(true); }
      }
      function cleanup() { document.removeEventListener('keydown', onKey); }
      var close = function (val) { cleanup(); ov.remove(); resolve(val); };
      ov.querySelector('._patch-cancel').onclick = function () { close(false); };
      ov.querySelector('._patch-danger').onclick = function () { close(true); };
      ov.onclick = function (e) { if (e.target === ov) close(false); };
      document.addEventListener('keydown', onKey);
    });
  }

  // ─── Custom prompt() ─────────────────────────────────────────────────────────
  // Returns Promise<string|null>
  function _promptModal(message, defaultValue) {
    injectPatchCSS();
    return new Promise(function (resolve) {
      var ov = document.createElement('div');
      ov.className = '_patch-ov';
      ov.innerHTML =
        '<div class="_patch-dlg" role="dialog" aria-modal="true">' +
        '<h3><i class="bi bi-pencil" style="color:#1b5e32;margin-left:6px"></i> إدخال</h3>' +
        '<p>' + _escHtml(message) + '</p>' +
        '<input type="text" value="' + _escHtml(defaultValue || '') + '" maxlength="80" autocomplete="off">' +
        '<div class="_patch-acts">' +
        '<button class="_patch-btn _patch-cancel">إلغاء</button>' +
        '<button class="_patch-btn _patch-ok">حفظ</button>' +
        '</div></div>';
      document.body.appendChild(ov);
      var inp = ov.querySelector('input');
      inp.focus(); inp.select();
      var close = function (val) { ov.remove(); resolve(val); };
      ov.querySelector('._patch-cancel').onclick = function () { close(null); };
      ov.querySelector('._patch-ok').onclick = function () { close(inp.value.trim() || null); };
      ov.onclick = function (e) { if (e.target === ov) close(null); };
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Enter')  { e.preventDefault(); close(inp.value.trim() || null); }
        if (e.key === 'Escape') close(null);
      });
    });
  }

  // ─── Synchronous shim ────────────────────────────────────────────────────────
  // The bundle.min.js uses confirm() synchronously, so we store pending result
  // and return the last known value. We show the async modal and re-trigger the action
  // using a smarter approach: wrap the calling buttons instead.

  // Store originals
  var _origConfirm = window.confirm;
  var _origPrompt  = window.prompt;

  // Override with async versions that also immediately return true
  // (the real fix is done at button level below)
  window._asyncConfirm = _confirmModal;
  window._asyncPrompt  = _promptModal;

  // ─── Button-level fix (runs after DOMContentLoaded) ─────────────────────────
  // We intercept clicks on specific buttons and replace the default handler
  // with async versions using event capturing.

  function _patchButtons() {
    // ── زر حذف البند (removeItem) ──
    var itemsBody = document.getElementById('itemsBody');
    if (itemsBody && !itemsBody._confirmPatched) {
      itemsBody._confirmPatched = true;
      itemsBody.addEventListener('click', function (e) {
        var btn = e.target.closest('.remove-item-btn');
        if (!btn) return;
        e.stopImmediatePropagation();
        var id = btn.dataset.id;
        if (!id) return;
        _confirmModal('هل تريد حذف هذا البند؟').then(function (ok) {
          if (!ok) return;
          if (window.Calculator) window.Calculator.removeItem(id);
          if (window.UI) { window.UI.renderItemsTable(); window.UI.updatePreview(); }
          if (window.Utils) window.Utils.showNotification('تم حذف البند', 'success');
        });
      }, true); // capture phase - runs before bundle handler
    }

    // ── زر مسح البيانات (clearStorage) ──
    var clearStorageBtn = document.getElementById('clearStorageBtn');
    if (clearStorageBtn && !clearStorageBtn._confirmPatched) {
      clearStorageBtn._confirmPatched = true;
      clearStorageBtn.addEventListener('click', function (e) {
        e.stopImmediatePropagation();
        _confirmModal('هل تريد مسح جميع البيانات المحفوظة؟').then(function (ok) {
          if (!ok) return;
          if (window.Calculator) window.Calculator.clearItems();
          if (window.Utils) {
            window.Utils.Storage.remove('quote-data');
            window.Utils.showNotification('تم مسح البيانات', 'success');
          }
          if (window.UI) { window.UI.renderItemsTable(); window.UI.updatePreview(); }
        });
      }, true);
    }

    // ── زر إعادة تعيين الإعدادات (resetDefaults) ──
    var resetDefaultsBtn = document.getElementById('resetDefaultsBtn');
    if (resetDefaultsBtn && !resetDefaultsBtn._confirmPatched) {
      resetDefaultsBtn._confirmPatched = true;
      resetDefaultsBtn.addEventListener('click', function (e) {
        e.stopImmediatePropagation();
        _confirmModal('هل تريد إعادة تعيين جميع الإعدادات؟').then(function (ok) {
          if (!ok) return;
          if (window.Calculator) window.Calculator.clearItems();
          var today = new Date().toISOString().split('T')[0];
          if (window.Calculator) window.Calculator.setQuoteData({clientName:'',offerNum:'',repPhone:'',offerDate:today});
          ['clientName','offerNum','repPhone','ibanInput'].forEach(function(id){
            var el = document.getElementById(id); if (el) el.value = '';
          });
          var offerDate = document.getElementById('offerDate');
          if (offerDate) offerDate.value = today;
          if (window.UI) { window.UI.renderItemsTable(); window.UI.updatePreview(); }
          if (window.Utils) window.Utils.showNotification('تم إعادة تعيين الإعدادات', 'success');
        });
      }, true);
    }

    // ── زر مسح جميع البنود (clearAll) ──
    var clearAllBtn = document.getElementById('clearAllBtn');
    if (clearAllBtn && !clearAllBtn._confirmPatched) {
      clearAllBtn._confirmPatched = true;
      clearAllBtn.addEventListener('click', function (e) {
        e.stopImmediatePropagation();
        _confirmModal('هل تريد مسح جميع البنود من القائمة؟').then(function (ok) {
          if (!ok) return;
          if (window.Calculator) window.Calculator.clearItems();
          if (window.UI) { window.UI.renderItemsTable(); window.UI.updatePreview(); }
          if (window.Utils) window.Utils.showNotification('تم مسح جميع البنود', 'success');
        });
      }, true);
    }

    // ── قائمة العروض المحفوظة — تحميل وحذف ──
    var historyList = document.getElementById('quotesHistoryList');
    if (historyList && !historyList._confirmPatched) {
      historyList._confirmPatched = true;
      historyList.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-action]');
        if (!btn) return;
        var action = btn.dataset.action;
        var idx = Number(btn.dataset.index);

        if (action === 'load') {
          e.stopImmediatePropagation();
          var history = (window.Utils && window.Utils.Storage.get('quotes-history')) || [];
          var entry = history[idx];
          if (!entry) return;
          _confirmModal('سيتم استبدال البيانات الحالية بالعرض المحفوظ. متابعة؟').then(function (ok) {
            if (!ok) return;
            if (window.Calculator) {
              window.Calculator.clearItems();
              window.Calculator.importFromJSON(entry.json);
              var qd = window.Calculator.getQuoteData();
              ['clientName','offerNum','repPhone','ibanInput'].forEach(function(fid){
                var el = document.getElementById(fid);
                var key = fid === 'ibanInput' ? 'iban' : fid;
                if (el) el.value = qd[key] || '';
              });
              var offerDate = document.getElementById('offerDate');
              if (offerDate) offerDate.value = qd.offerDate || new Date().toISOString().split('T')[0];
            }
            if (window.UI) { window.UI.renderItemsTable(); window.UI.updatePreview(); }
            if (window.Utils) window.Utils.showNotification('تم تحميل العرض بنجاح', 'success');
          });
        }

        if (action === 'delete') {
          e.stopImmediatePropagation();
          var history2 = (window.Utils && window.Utils.Storage.get('quotes-history')) || [];
          if (!history2[idx]) return;
          _confirmModal('هل تريد حذف هذا العرض؟').then(function (ok) {
            if (!ok) return;
            history2.splice(idx, 1);
            if (window.Utils) {
              window.Utils.Storage.set('quotes-history', history2);
              window.Utils.showNotification('تم حذف العرض', 'success');
            }
            // Re-render
            var list = document.getElementById('quotesHistoryList');
            if (list && window.Utils) {
              var updated = window.Utils.Storage.get('quotes-history') || [];
              list.innerHTML = updated.length
                ? updated.map(function(p,i){
                    return '<div class="quote-card" data-index="'+i+'">' +
                      '<div class="quote-card__info"><div class="quote-card__title">' +
                      (window.Utils.sanitizeHtml ? window.Utils.sanitizeHtml(p.name) : p.name) + '</div>' +
                      '<div class="quote-card__meta">' + (window.Utils.formatDate ? window.Utils.formatDate(p.savedAt) : p.savedAt) + '</div></div>' +
                      '<div class="quote-card__actions">' +
                      '<button type="button" class="button button--secondary load-quote-btn" data-action="load" data-index="'+i+'">تحميل</button>' +
                      '<button type="button" class="button button--danger delete-quote-btn" data-action="delete" data-index="'+i+'">حذف</button>' +
                      '</div></div>';
                  }).join('')
                : '<p class="text-muted">لا توجد عروض محفوظة</p>';
            }
          });
        }
      }, true);
    }

    // ── زر حفظ العرض القديم (saveQuote / prompt) ──
    var saveQuoteBtn = document.getElementById('saveQuoteBtn');
    if (saveQuoteBtn && !saveQuoteBtn._promptPatched) {
      saveQuoteBtn._promptPatched = true;
      saveQuoteBtn.addEventListener('click', function (e) {
        e.stopImmediatePropagation();
        if (!window.Calculator) return;
        var summary = window.Calculator.getQuoteSummary();
        if (!summary.items.length) {
          if (window.Utils) window.Utils.showNotification('لا يوجد بنود لحفظها', 'warning');
          return;
        }
        var defaultName = summary.quoteData.clientName || '';
        _promptModal('أدخل اسم العرض (مثال: عميل أحمد):', defaultName).then(function (name) {
          if (name === null) return;
          name = name.trim() || ('عرض ' + new Date().toLocaleDateString('ar-SA'));
          var entry = { name: name, savedAt: new Date().toISOString(), json: window.Calculator.exportToJSON() };
          var history = (window.Utils && window.Utils.Storage.get('quotes-history')) || [];
          history.unshift(entry);
          if (history.length > 20) history.pop();
          if (window.Utils) {
            window.Utils.Storage.set('quotes-history', history);
            window.Utils.showNotification('تم حفظ العرض بنجاح', 'success');
          }
        });
      }, true);
    }
  }

  // ─── Remove setInterval polling for inventoryPanel ───────────────────────────
  // The setInterval(fn, 300) is a CPU waste - replace with a one-time hide
  function _fixInventoryHide() {
    var inv = document.getElementById('inventoryPanel');
    if (inv) {
      inv.style.display = 'none';
      inv.style.visibility = 'hidden';
      inv.style.height = '0';
      inv.style.overflow = 'hidden';
    }
  }

  // Override setInterval to intercept the inventory polling
  var _origSetInterval = window.setInterval;
  window.setInterval = function (fn, delay) {
    // Block the 300ms inventory-hiding poll
    if (typeof fn === 'function') {
      var fnStr = fn.toString();
      if (fnStr.indexOf('inventoryPanel') !== -1 && delay === 300) {
        return 0; // Return fake timer ID, don't start the interval
      }
    }
    return _origSetInterval.apply(this, arguments);
  };

  // ─── Init ────────────────────────────────────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _patchButtons);
    document.addEventListener('DOMContentLoaded', _fixInventoryHide);
  } else {
    _patchButtons();
    _fixInventoryHide();
  }

  window.addEventListener('appReady', _patchButtons);

})();
