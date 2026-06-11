/**
 * إدارة المشاريع المحفوظة — النسخة المطورة
 * الميزات الجديدة:
 *  - بحث وفلترة المشاريع
 *  - ترتيب حسب التاريخ / الاسم / المبلغ
 *  - تصدير/استيراد المشاريع كملف JSON
 *  - معاينة سريعة للمشروع قبل الاستعادة
 *  - تكرار (نسخ) مشروع
 *  - عداد المشاريع في زر الفتح
 */
(function () {
  'use strict';

  const STORAGE_KEY = (window.AppStorage && window.AppStorage.KEYS && window.AppStorage.KEYS.PROJECTS) || 'saved-projects';
  const DRAFT_KEY   = (window.AppStorage && window.AppStorage.KEYS && window.AppStorage.KEYS.DRAFT) || 'autosave-draft';
  const MAX_PROJECTS = 100;

  // ─── حالة الفلترة والترتيب ────────────────────────────────────────────────
  let _searchQuery  = '';
  let _sortBy       = 'date'; // 'date' | 'name' | 'total'
  let _sortDir      = 'desc'; // 'asc' | 'desc'

  // ─── Modal System ─────────────────────────────────────────────────────────
  function injectModalStyles() {
    if (document.getElementById('pm-modal-css')) return;
    const s = document.createElement('style');
    s.id = 'pm-modal-css';
    s.textContent = `
      .pm-overlay{position:fixed;inset:0;background:rgba(0,0,0,.45);z-index:9999;display:flex;align-items:center;justify-content:center;padding:1rem;animation:pmFadeIn .15s ease}
      @keyframes pmFadeIn{from{opacity:0}to{opacity:1}}
      .pm-dialog{background:var(--md-surface-container-lowest,#fff);border-radius:16px;padding:1.5rem;width:100%;max-width:420px;box-shadow:0 8px 32px rgba(0,0,0,.18);animation:pmSlideUp .2s ease}
      @keyframes pmSlideUp{from{transform:translateY(12px);opacity:0}to{transform:translateY(0);opacity:1}}
      .pm-dialog h3{font-size:1rem;font-weight:700;margin-bottom:.5rem;color:var(--md-on-surface,#0f1f14)}
      .pm-dialog p{font-size:.875rem;color:var(--md-on-surface-variant,#3f5246);margin-bottom:1rem;line-height:1.5}
      .pm-dialog input.pm-input{width:100%;padding:.6rem .75rem;border:1.5px solid var(--md-outline-variant,#bfcfc4);border-radius:8px;font-size:.9rem;background:var(--md-surface,#f7faf8);color:var(--md-on-surface,#0f1f14);margin-bottom:1rem;font-family:inherit;transition:border-color .2s;box-sizing:border-box}
      .pm-dialog input.pm-input:focus{outline:none;border-color:var(--md-primary,#1b5e32)}
      .pm-dialog input.pm-input.is-error{border-color:var(--md-error,#ba1a1a)}
      .pm-error-msg{font-size:.78rem;color:var(--md-error,#ba1a1a);margin-top:-0.75rem;margin-bottom:.75rem;display:none}
      .pm-error-msg.visible{display:block}
      .pm-actions{display:flex;gap:.5rem;justify-content:flex-end;margin-top:.25rem}
      .pm-btn{padding:.5rem 1.1rem;border-radius:8px;font-size:.875rem;font-weight:600;cursor:pointer;border:none;font-family:inherit;transition:filter .15s}
      .pm-btn:hover{filter:brightness(.92)}
      .pm-btn--cancel{background:var(--md-surface-container-high,#dfe8e2);color:var(--md-on-surface,#0f1f14)}
      .pm-btn--confirm{background:var(--md-primary,#1b5e32);color:#fff}
      .pm-btn--danger{background:var(--md-error,#ba1a1a);color:#fff}

      /* preview modal */
      .pm-preview-grid{display:grid;grid-template-columns:1fr 1fr;gap:.5rem .75rem;margin-bottom:1rem;background:var(--md-surface-container,#edf2ee);border-radius:10px;padding:.75rem}
      .pm-preview-grid dt{font-size:.75rem;color:var(--md-outline);font-weight:500}
      .pm-preview-grid dd{font-size:.85rem;color:var(--md-on-surface);font-weight:600;margin:0}

      /* toolbar */
      .pm-toolbar{display:flex;gap:.5rem;flex-wrap:wrap;align-items:center;margin-bottom:.75rem}
      .pm-search{flex:1;min-width:140px;padding:.45rem .7rem;border:1.5px solid var(--md-outline-variant);border-radius:8px;font-size:.85rem;background:var(--md-surface);color:var(--md-on-surface);font-family:inherit;transition:border-color .2s}
      .pm-search:focus{outline:none;border-color:var(--md-primary)}
      .pm-select{padding:.45rem .6rem;border:1.5px solid var(--md-outline-variant);border-radius:8px;font-size:.8rem;background:var(--md-surface);color:var(--md-on-surface);font-family:inherit;cursor:pointer}
      .pm-select:focus{outline:none}
      .pm-toolbar-btn{padding:.4rem .7rem;border-radius:8px;font-size:.78rem;font-weight:600;cursor:pointer;border:1.5px solid var(--md-outline-variant);background:var(--md-surface-container);color:var(--md-on-surface);font-family:inherit;transition:filter .15s;white-space:nowrap}
      .pm-toolbar-btn:hover{filter:brightness(.92)}
      .pm-toolbar-btn--primary{background:var(--md-primary);color:#fff;border-color:var(--md-primary)}

      /* card extras */
      .project-card__preview{font-size:.75rem;color:var(--md-outline);margin:.25rem 0 .5rem;font-style:italic;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:300px}
      .project-card__badge{display:inline-flex;align-items:center;gap:.25rem;background:var(--md-secondary-container,#d6e8da);color:var(--md-on-secondary-container,#1b3a26);border-radius:6px;padding:.15rem .45rem;font-size:.7rem;font-weight:700;margin-right:.35rem}
      .pm-empty{text-align:center;padding:2rem 1rem;color:var(--md-outline)}
      .pm-empty i{font-size:2rem;display:block;margin-bottom:.5rem;opacity:.4}
      .pm-count-badge{display:inline-flex;align-items:center;justify-content:center;background:var(--md-primary);color:#fff;border-radius:50%;width:1.1rem;height:1.1rem;font-size:.65rem;font-weight:700;margin-right:.25rem;vertical-align:middle}
    `;
    document.head.appendChild(s);
  }

  function showPromptModal({ title, message, defaultValue = '', placeholder = '' }) {
    const sanitize = window.Utils?.sanitizeHtml || escapeHtml;
    return new Promise((resolve) => {
      injectModalStyles();
      const overlay = document.createElement('div');
      overlay.className = 'pm-overlay';
      overlay.innerHTML = `
        <div class="pm-dialog" role="dialog" aria-modal="true" aria-labelledby="pm-title">
          <h3 id="pm-title">${sanitize(title)}</h3>
          ${message ? `<p>${sanitize(message)}</p>` : ''}
          <input class="pm-input" type="text" value="${sanitize(defaultValue)}" placeholder="${sanitize(placeholder)}" maxlength="80" autocomplete="off">
          <div class="pm-error-msg" id="pm-err">الاسم لا يمكن أن يكون فارغاً</div>
          <div class="pm-actions">
            <button class="pm-btn pm-btn--cancel">إلغاء</button>
            <button class="pm-btn pm-btn--confirm">حفظ</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      const input = overlay.querySelector('.pm-input');
      const errEl = overlay.querySelector('#pm-err');
      const closeOverlay = (result) => {
        if (!overlay.parentNode) return;
        overlay.remove();
        input.removeEventListener('keydown', onKeyDown);
        resolve(result);
      };
      const confirmFn = () => {
        const val = input.value.trim();
        if (!val) { input.classList.add('is-error'); errEl.classList.add('visible'); input.focus(); return; }
        closeOverlay(val);
      };
      const onKeyDown = (e) => {
        if (e.key === 'Enter') { e.preventDefault(); confirmFn(); return; }
        if (e.key === 'Escape') { e.preventDefault(); closeOverlay(null); }
        input.classList.remove('is-error'); errEl.classList.remove('visible');
      };
      input.focus(); input.select();
      overlay.querySelector('.pm-btn--cancel').addEventListener('click', () => closeOverlay(null));
      overlay.querySelector('.pm-btn--confirm').addEventListener('click', confirmFn);
      input.addEventListener('keydown', onKeyDown);
      overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(null); });
    });
  }

  function showConfirmModal({ title, message, confirmText = 'تأكيد', danger = false }) {
    const sanitize = window.Utils?.sanitizeHtml || escapeHtml;
    return new Promise((resolve) => {
      injectModalStyles();
      const overlay = document.createElement('div');
      overlay.className = 'pm-overlay';
      overlay.innerHTML = `
        <div class="pm-dialog" role="dialog" aria-modal="true" aria-labelledby="pm-conf-title">
          <h3 id="pm-conf-title">${sanitize(title)}</h3>
          ${message ? `<p>${sanitize(message)}</p>` : ''}
          <div class="pm-actions">
            <button class="pm-btn pm-btn--cancel">إلغاء</button>
            <button class="pm-btn ${danger ? 'pm-btn--danger' : 'pm-btn--confirm'}">${sanitize(confirmText)}</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      const closeOverlay = (result) => {
        if (!overlay.parentNode) return;
        overlay.remove();
        document.removeEventListener('keydown', onKeyDown);
        resolve(result);
      };
      const onKeyDown = (e) => { if (e.key === 'Escape') { e.preventDefault(); closeOverlay(false); } };
      overlay.querySelector('.pm-btn--cancel').addEventListener('click', () => closeOverlay(false));
      overlay.querySelector(`.pm-btn--${danger ? 'danger' : 'confirm'}`).addEventListener('click', () => closeOverlay(true));
      overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(false); });
      document.addEventListener('keydown', onKeyDown);
      overlay.querySelector(`.pm-btn--${danger ? 'danger' : 'confirm'}`).focus();
    });
  }

  /** معاينة سريعة للمشروع قبل الاستعادة */
  function showPreviewModal(project) {
    const sanitize = window.Utils?.sanitizeHtml || escapeHtml;
    return new Promise((resolve) => {
      injectModalStyles();
      let parsedData = {};
      try { parsedData = JSON.parse(project.json); } catch (e) {}
      const items = parsedData.items || [];
      const sampleItems = items.slice(0, 3).map(it =>
        `<li style="font-size:.8rem;color:var(--md-on-surface-variant)">${escapeHtml(it.type || it.description || 'بند')}</li>`
      ).join('');

      const overlay = document.createElement('div');
      overlay.className = 'pm-overlay';
      overlay.innerHTML = `
        <div class="pm-dialog" role="dialog" aria-modal="true" aria-labelledby="pm-prev-title" style="max-width:460px">
          <h3 id="pm-prev-title">📋 معاينة: ${sanitize(project.name)}</h3>
          <dl class="pm-preview-grid">
            <dt>العميل</dt><dd>${sanitize(project.clientName || '—')}</dd>
            <dt>عدد البنود</dt><dd>${project.itemCount || items.length || 0} بند</dd>
            <dt>الإجمالي</dt><dd>${formatMoney(project.grandTotal)}</dd>
            <dt>تاريخ الحفظ</dt><dd>${formatDate(project.savedAt)}</dd>
          </dl>
          ${sampleItems ? `<p style="font-size:.8rem;font-weight:600;margin-bottom:.35rem;color:var(--md-on-surface)">عينة من البنود:</p><ul style="padding-right:1.2rem;margin:0 0 1rem">${sampleItems}${items.length > 3 ? `<li style="font-size:.8rem;color:var(--md-outline)">... و${items.length - 3} بند آخر</li>` : ''}</ul>` : ''}
          <div class="pm-actions">
            <button class="pm-btn pm-btn--cancel">إغلاق</button>
            <button class="pm-btn pm-btn--confirm" data-action="restore">استعادة المشروع</button>
          </div>
        </div>`;
      document.body.appendChild(overlay);
      const closeOverlay = (result) => { if (!overlay.parentNode) return; overlay.remove(); resolve(result); };
      overlay.querySelector('.pm-btn--cancel').addEventListener('click', () => closeOverlay(false));
      overlay.querySelector('[data-action="restore"]').addEventListener('click', () => closeOverlay(true));
      overlay.addEventListener('click', (e) => { if (e.target === overlay) closeOverlay(false); });
    });
  }

  // ─── Storage Helpers ──────────────────────────────────────────────────────
  function getProjects() {
    const storage = window.AppStorage || window.Utils?.Storage;
    if (!storage) return [];
    const raw = storage.get(STORAGE_KEY, []);
    return window.AppStorage ? window.AppStorage.validateProjects(raw) : (Array.isArray(raw) ? raw : []);
  }

  function setProjects(list) {
    const storage = window.AppStorage || window.Utils?.Storage;
    if (!storage) return false;
    return storage.set(STORAGE_KEY, list);
  }

  function exportSnapshot() {
    if (!window.Calculator?.exportToJSON) return null;
    return window.Calculator.exportToJSON();
  }

  function applySnapshot(json) {
    if (!window.Calculator?.importFromJSON) return false;
    const ok = window.Calculator.importFromJSON(json);
    if (!ok) return false;
    const data = window.Calculator.getQuoteData() || {};
    const fields = {
      clientName: data.clientName || '',
      offerNum: data.offerNum || '',
      repPhone: data.repPhone || '',
      offerDate: data.offerDate || new Date().toISOString().split('T')[0],
      ibanInput: data.iban || ''
    };
    /* تعيين الحقول + إطلاق أحداث input/change ليتزامن كامل النظام (استعادة أدق) */
    Object.entries(fields).forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) {
        el.value = val;
        try {
          el.dispatchEvent(new Event('input',  { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (e) {}
      }
    });
    if (window.UI?.renderItemsTable) window.UI.renderItemsTable();
    if (window.UI?.updatePreview)   window.UI.updatePreview();
    /* إن كانت الفاتورة/عرض السعر مفتوحاً على الشاشة، حدّثه فوراً بالبيانات المستعادة */
    const invSec = document.getElementById('officialInvoiceSection');
    if (invSec && !invSec.classList.contains('hidden') && window.UI?.showOfficialInvoice) {
      try { window.UI.showOfficialInvoice(); } catch (e) {}
    }
    window.dispatchEvent(new CustomEvent('projectRestored'));
    return true;
  }

  // ─── الحفظ التلقائي (مسودة العمل الحالي) ───────────────────────────────────
  function getDraft() {
    const s = window.AppStorage || window.Utils?.Storage;
    if (!s) return null;
    try { return s.get(DRAFT_KEY, null); } catch (e) { return null; }
  }
  function setDraft(v) {
    const s = window.AppStorage || window.Utils?.Storage;
    if (!s) return;
    try { s.set(DRAFT_KEY, v); } catch (e) {}
  }
  function clearDraft() { setDraft(null); }

  let _draftTimer = null;
  function saveDraftThrottled() {
    if (_draftTimer) return;
    _draftTimer = setTimeout(() => {
      _draftTimer = null;
      try {
        const items = window.Calculator?.getItems?.() || [];
        if (!items.length) return;               // لا نحفظ مسودة فارغة
        const json = exportSnapshot();
        if (!json) return;
        const summary = window.Calculator?.getQuoteSummary?.() || {};
        setDraft({
          json,
          savedAt: new Date().toISOString(),
          itemCount: summary.itemCount || items.length,
          grandTotal: summary.grandTotal || 0,
          clientName: summary.quoteData?.clientName || ''
        });
      } catch (e) {}
    }, 1500);
  }

  /* عند فتح التطبيق: إن وُجدت مسودة غير محفوظة ولا يوجد عمل حالي، اعرض استرجاعها */
  function offerDraftRecovery() {
    const draft = getDraft();
    if (!draft || !draft.json || !draft.itemCount) return;
    const curItems = window.Calculator?.getItems?.() || [];
    if (curItems.length > 0) return;            // يوجد عمل حالي — لا نطغى عليه
    showConfirmModal({
      title: 'استرجاع آخر عمل غير محفوظ',
      message: `وُجد عمل محفوظ تلقائياً (${draft.itemCount} بند · ${formatMoney(draft.grandTotal)}${draft.clientName ? ' · ' + draft.clientName : ''}) بتاريخ ${formatDate(draft.savedAt)}. هل تريد استرجاعه؟`,
      confirmText: 'استرجاع',
      danger: false
    }).then((ok) => {
      if (ok) {
        if (applySnapshot(draft.json)) {
          window.Utils?.showNotification?.('تم استرجاع آخر عمل غير محفوظ ✓', 'success');
          updateProjectsCount();
        } else {
          window.Utils?.showNotification?.('تعذّر الاسترجاع', 'danger');
        }
      } else {
        clearDraft();
      }
    });
  }

  // ─── فلترة وترتيب ─────────────────────────────────────────────────────────
  function getFilteredSorted() {
    let list = getProjects();
    if (_searchQuery) {
      const q = _searchQuery.toLowerCase();
      list = list.filter(p =>
        (p.name || '').toLowerCase().includes(q) ||
        (p.clientName || '').toLowerCase().includes(q)
      );
    }
    list = list.slice().sort((a, b) => {
      let va, vb;
      if (_sortBy === 'name') { va = (a.name || '').toLowerCase(); vb = (b.name || '').toLowerCase(); }
      else if (_sortBy === 'total') { va = a.grandTotal || 0; vb = b.grandTotal || 0; }
      else { va = a.savedAt || ''; vb = b.savedAt || ''; }
      if (va < vb) return _sortDir === 'asc' ? -1 : 1;
      if (va > vb) return _sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return list;
  }

  // ─── CRUD ─────────────────────────────────────────────────────────────────
  async function saveProject() {
    const summary = window.Calculator?.getQuoteSummary?.();
    if (!summary?.items?.length) {
      window.Utils?.showNotification?.('لا توجد بنود لحفظها كمشروع', 'warning');
      return;
    }
    const client = document.getElementById('clientName')?.value?.trim() || '';
    const defaultName = client || `مشروع ${new Date().toLocaleDateString('ar-SA')}`;

    const name = await showPromptModal({
      title: 'حفظ المشروع',
      message: 'أدخل اسماً للمشروع لاستعادته لاحقاً',
      defaultValue: defaultName,
      placeholder: 'اسم المشروع...'
    });
    if (!name) return;

    const json = exportSnapshot();
    if (!json) { window.Utils?.showNotification?.('تعذر حفظ المشروع', 'danger'); return; }

    const list = getProjects();
    const existing = list.findIndex((p) => p.name === name);

    if (existing >= 0) {
      const ok = await showConfirmModal({
        title: 'استبدال المشروع',
        message: `يوجد مشروع بنفس الاسم «${name}». هل تريد استبداله؟`,
        confirmText: 'استبدال',
        danger: true
      });
      if (!ok) return;
    }

    const entry = {
      id: existing >= 0 ? list[existing].id : (window.Utils?.generateId?.() || `p_${Date.now()}`),
      name,
      savedAt: new Date().toISOString(),
      itemCount: summary.itemCount,
      grandTotal: summary.grandTotal,
      clientName: summary.quoteData?.clientName || '',
      json
    };

    let dropped = false;
    if (existing >= 0) list[existing] = entry;
    else {
      list.unshift(entry);
      if (list.length > MAX_PROJECTS) { list.pop(); dropped = true; }
    }

    const saved = setProjects(list);
    if (!saved) {
      window.Utils?.showNotification?.('فشل حفظ المشروع — التخزين غير متاح أو ممتلئ', 'danger');
      return;
    }
    clearDraft();                                /* تم الحفظ رسمياً — لا حاجة لمسودة */
    renderProjectsList();
    updateProjectsCount();
    window.Utils?.showNotification?.(`تم حفظ المشروع «${name}»`, 'success');
    if (dropped) {
      window.Utils?.showNotification?.(`بلغت الحد الأقصى (${MAX_PROJECTS} مشروع) — حُذف أقدم مشروع لإفساح المجال`, 'warning', 5000);
    }
  }

  async function loadProject(id) {
    const list = getProjects();
    const project = list.find(p => p.id === id);
    if (!project) return;
    const hasCurrent = (window.Calculator?.getItems?.() || []).length > 0;
    if (hasCurrent) {
      const ok = await showConfirmModal({
        title: 'استعادة مشروع',
        message: 'سيتم استبدال البيانات الحالية ببيانات المشروع. هل تريد المتابعة؟',
        confirmText: 'استعادة',
        danger: false
      });
      if (!ok) return;
    }
    if (applySnapshot(project.json)) {
      clearDraft();                              /* العمل الحالي صار مطابقاً لمشروع محفوظ */
      window.Utils?.showNotification?.(`تم استعادة المشروع «${project.name}»`, 'success');
      const panel = document.getElementById('projectsPanel');
      if (panel) panel.classList.add('hidden');
    } else {
      window.Utils?.showNotification?.('فشل استعادة المشروع', 'danger');
    }
  }

  async function previewProject(id) {
    const list = getProjects();
    const project = list.find(p => p.id === id);
    if (!project) return;
    const restore = await showPreviewModal(project);
    if (restore) await loadProject(id);
  }

  async function duplicateProject(id) {
    const list = getProjects();
    const project = list.find(p => p.id === id);
    if (!project) return;
    const newName = await showPromptModal({
      title: 'نسخ المشروع',
      message: 'أدخل اسم النسخة الجديدة',
      defaultValue: `${project.name} — نسخة`,
      placeholder: 'اسم المشروع...'
    });
    if (!newName) return;
    const newEntry = {
      ...project,
      id: window.Utils?.generateId?.() || `p_${Date.now()}`,
      name: newName,
      savedAt: new Date().toISOString()
    };
    const fresh = getProjects();
    fresh.unshift(newEntry);
    if (fresh.length > MAX_PROJECTS) fresh.pop();
    setProjects(fresh);
    renderProjectsList();
    updateProjectsCount();
    window.Utils?.showNotification?.(`تم إنشاء نسخة «${newName}»`, 'success');
  }

  async function deleteProject(id) {
    const list = getProjects();
    const project = list.find(p => p.id === id);
    if (!project) return;
    const ok = await showConfirmModal({
      title: 'حذف المشروع',
      message: `هل تريد حذف المشروع «${project.name}» نهائياً؟`,
      confirmText: 'حذف',
      danger: true
    });
    if (!ok) return;
    const updated = list.filter(p => p.id !== id);
    setProjects(updated);
    renderProjectsList();
    updateProjectsCount();
    window.Utils?.showNotification?.('تم حذف المشروع', 'info');
  }

  async function clearCurrentWork() {
    const ok = await showConfirmModal({
      title: 'مسح العمل الحالي',
      message: 'سيتم مسح جميع البنود وبيانات العميل الحالية. المشاريع المحفوظة تبقى في القائمة.',
      confirmText: 'مسح',
      danger: true
    });
    if (!ok) return;
    window.Calculator?.clearItems?.();
    window.Calculator?.setQuoteData?.({
      clientName: '', offerNum: '', repPhone: '',
      offerDate: new Date().toISOString().split('T')[0], iban: ''
    });
    ['clientName', 'offerNum', 'repPhone', 'ibanInput'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });
    const offerDate = document.getElementById('offerDate');
    if (offerDate) offerDate.value = new Date().toISOString().split('T')[0];
    clearDraft();                                /* مسح المسودة أيضاً حتى لا تُعرض للاسترجاع */
    if (window.UI?.renderItemsTable) window.UI.renderItemsTable();
    if (window.UI?.updatePreview) window.UI.updatePreview();
    window.Utils?.showNotification?.('تم مسح العمل الحالي', 'success');
  }

  // ─── تصدير / استيراد ──────────────────────────────────────────────────────
  function exportProjectsToFile() {
    const list = getProjects();
    if (!list.length) { window.Utils?.showNotification?.('لا توجد مشاريع للتصدير', 'warning'); return; }
    const blob = new Blob([JSON.stringify({ version: 2, exportedAt: new Date().toISOString(), projects: list }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `مشاريع_${new Date().toLocaleDateString('ar-SA').replace(/\//g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
    window.Utils?.showNotification?.(`تم تصدير ${list.length} مشروع`, 'success');
  }

  function importProjectsFromFile() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.addEventListener('change', async (e) => {
      const file = e.target.files[0];
      if (!file) return;
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        const incoming = Array.isArray(data) ? data : (data.projects || []);
        if (!incoming.length) { window.Utils?.showNotification?.('الملف لا يحتوي على مشاريع صالحة', 'danger'); return; }
        const ok = await showConfirmModal({
          title: 'استيراد المشاريع',
          message: `سيتم إضافة ${incoming.length} مشروع إلى قائمتك الحالية. هل تريد المتابعة؟`,
          confirmText: 'استيراد',
          danger: false
        });
        if (!ok) return;
        const existing = getProjects();
        const existingIds = new Set(existing.map(p => p.id));
        const toAdd = incoming.filter(p => p && p.id && p.name && p.json && !existingIds.has(p.id));
        const merged = [...toAdd, ...existing].slice(0, MAX_PROJECTS);
        setProjects(merged);
        renderProjectsList();
        updateProjectsCount();
        window.Utils?.showNotification?.(`تم استيراد ${toAdd.length} مشروع جديد`, 'success');
      } catch (err) {
        window.Utils?.showNotification?.('فشل قراءة الملف — تأكد أنه بصيغة JSON صحيحة', 'danger');
      }
    });
    input.click();
  }

  // ─── Render ────────────────────────────────────────────────────────────────
  function renderToolbar(container) {
    const existing = document.getElementById('pm-toolbar');
    if (existing) return; // لا تعيد الرسم
    const toolbar = document.createElement('div');
    toolbar.id = 'pm-toolbar';
    toolbar.className = 'pm-toolbar';
    toolbar.innerHTML = `
      <input type="search" class="pm-search" id="pmSearch" placeholder="🔍 ابحث باسم المشروع أو العميل..." value="${escapeHtml(_searchQuery)}" autocomplete="off">
      <select class="pm-select" id="pmSortBy" title="ترتيب حسب">
        <option value="date"  ${_sortBy==='date'  ? 'selected':''}>التاريخ</option>
        <option value="name"  ${_sortBy==='name'  ? 'selected':''}>الاسم</option>
        <option value="total" ${_sortBy==='total' ? 'selected':''}>المبلغ</option>
      </select>
      <select class="pm-select" id="pmSortDir" title="اتجاه الترتيب">
        <option value="desc" ${_sortDir==='desc' ? 'selected':''}>↓ تنازلي</option>
        <option value="asc"  ${_sortDir==='asc'  ? 'selected':''}>↑ تصاعدي</option>
      </select>
      <button type="button" class="pm-toolbar-btn" id="pmExportBtn" title="تصدير المشاريع كملف">
        <i class="bi bi-box-arrow-up" aria-hidden="true"></i> تصدير
      </button>
      <button type="button" class="pm-toolbar-btn" id="pmImportBtn" title="استيراد مشاريع من ملف">
        <i class="bi bi-box-arrow-in-down" aria-hidden="true"></i> استيراد
      </button>
    `;
    container.parentNode.insertBefore(toolbar, container);

    toolbar.querySelector('#pmSearch').addEventListener('input', (e) => {
      _searchQuery = e.target.value.trim();
      renderProjectsListContent();
    });
    toolbar.querySelector('#pmSortBy').addEventListener('change', (e) => {
      _sortBy = e.target.value;
      renderProjectsListContent();
    });
    toolbar.querySelector('#pmSortDir').addEventListener('change', (e) => {
      _sortDir = e.target.value;
      renderProjectsListContent();
    });
    toolbar.querySelector('#pmExportBtn').addEventListener('click', exportProjectsToFile);
    toolbar.querySelector('#pmImportBtn').addEventListener('click', importProjectsFromFile);
  }

  function renderProjectsListContent() {
    const container = document.getElementById('projectsList');
    if (!container) return;
    const list = getFilteredSorted();
    if (!list.length) {
      const allCount = getProjects().length;
      container.innerHTML = allCount
        ? `<div class="pm-empty"><i class="bi bi-search"></i>لا توجد نتائج للبحث عن «${escapeHtml(_searchQuery)}»</div>`
        : `<div class="pm-empty"><i class="bi bi-folder2-open"></i>لا توجد مشاريع محفوظة.<br><small>احفظ العمل الحالي بزر «حفظ كمشروع»</small></div>`;
      return;
    }
    container.innerHTML = list.map((p) => `
      <div class="quote-card project-card" data-id="${escapeHtml(p.id)}">
        <div class="quote-card__info" style="flex:1;min-width:0">
          <div class="quote-card__title">
            ${escapeHtml(p.name)}
          </div>
          <div class="quote-card__meta">
            ${p.clientName ? `<span class="project-card__badge"><i class="bi bi-person-fill" aria-hidden="true"></i>${escapeHtml(p.clientName)}</span>` : ''}
            <span>${p.itemCount || 0} بند</span> ·
            <span>${formatMoney(p.grandTotal)}</span> ·
            <span>${formatDate(p.savedAt)}</span>
          </div>
        </div>
        <div class="quote-card__actions" style="flex-wrap:wrap">
          <button type="button" class="button button--ghost btn-sm project-preview-btn" data-id="${escapeHtml(p.id)}" title="معاينة سريعة">
            <i class="bi bi-eye" aria-hidden="true"></i>
          </button>
          <button type="button" class="button button--ghost btn-sm project-dup-btn" data-id="${escapeHtml(p.id)}" title="نسخ المشروع">
            <i class="bi bi-copy" aria-hidden="true"></i>
          </button>
          <button type="button" class="button button--primary btn-sm project-load-btn" data-id="${escapeHtml(p.id)}">استعادة</button>
          <button type="button" class="button button--danger btn-sm project-delete-btn" data-id="${escapeHtml(p.id)}">حذف</button>
        </div>
      </div>`).join('');
  }

  function renderProjectsList() {
    injectModalStyles();
    const container = document.getElementById('projectsList');
    if (!container) return;
    renderToolbar(container);
    renderProjectsListContent();
  }

  /** تحديث عداد المشاريع في زر الفتح */
  function updateProjectsCount() {
    const count = getProjects().length;
    const btn = document.getElementById('toggleProjectsBtn');
    if (!btn) return;
    let badge = btn.querySelector('.pm-count-badge');
    if (count > 0) {
      if (!badge) {
        badge = document.createElement('span');
        badge.className = 'pm-count-badge';
        btn.querySelector('span')?.after(badge);
      }
      badge.textContent = count;
    } else if (badge) {
      badge.remove();
    }
  }

  function showCutDetails() {
    const items = window.Calculator?.getItems?.() || [];
    if (!items.length) {
      window.Utils?.showNotification?.('لا توجد بنود لعرض تفاصيل القص. أضف بنوداً أولاً.', 'warning');
      return;
    }
    if (window.UI?.renderItemsTable) window.UI.renderItemsTable();
    const section = document.getElementById('cut-section');
    if (section) { section.classList.remove('hidden'); section.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }

  function toggleProjectsPanel() {
    const panel = document.getElementById('projectsPanel');
    if (!panel) return;
    const hidden = panel.classList.toggle('hidden');
    if (!hidden) { renderProjectsList(); panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────
  function escapeHtml(str) { return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;'); }
  function formatMoney(n) { return window.Utils?.formatCurrency ? window.Utils.formatCurrency(n || 0) : (Number(n) || 0).toLocaleString('ar-SA') + ' ر.س'; }
  function formatDate(iso) { return window.Utils?.formatDate ? window.Utils.formatDate(iso) : (iso ? new Date(iso).toLocaleDateString('ar-SA') : '—'); }

  // ─── Event Binding ─────────────────────────────────────────────────────────
  function bindEvents() {
    document.getElementById('saveProjectBtn')?.addEventListener('click', saveProject);
    document.getElementById('saveProjectBtnPanel')?.addEventListener('click', saveProject);
    document.getElementById('toggleProjectsBtn')?.addEventListener('click', toggleProjectsPanel);
    document.getElementById('clearWorkBtn')?.addEventListener('click', clearCurrentWork);
    document.getElementById('cutDetailsBtn')?.addEventListener('click', showCutDetails);

    document.getElementById('projectsList')?.addEventListener('click', (e) => {
      const loadBtn  = e.target.closest('.project-load-btn');
      const delBtn   = e.target.closest('.project-delete-btn');
      const prevBtn  = e.target.closest('.project-preview-btn');
      const dupBtn   = e.target.closest('.project-dup-btn');
      if (loadBtn)  loadProject(loadBtn.dataset.id);
      if (delBtn)   deleteProject(delBtn.dataset.id);
      if (prevBtn)  previewProject(prevBtn.dataset.id);
      if (dupBtn)   duplicateProject(dupBtn.dataset.id);
    });
  }

  // throttle: لا تُعيد رسم القائمة أكثر من مرة كل 2 ثانية
  let _renderThrottleTimer = null;
  function renderProjectsListThrottled() {
    if (_renderThrottleTimer) return;
    _renderThrottleTimer = setTimeout(() => {
      _renderThrottleTimer = null;
      renderProjectsListContent();
    }, 2000);
  }

  function init() {
    bindEvents();
    updateProjectsCount();

    function patchUpdatePreview() {
      const origUpdate = window.UI?.updatePreview;
      if (origUpdate && !origUpdate.__pmPatched) {
        window.UI.updatePreview = function () {
          renderProjectsListThrottled();
          saveDraftThrottled();                  /* حفظ تلقائي للعمل الحالي */
          origUpdate.apply(this, arguments);
        };
        window.UI.updatePreview.__pmPatched = true;
      }
    }

    if (window.UI?.updatePreview) patchUpdatePreview();
    else window.addEventListener('appReady', patchUpdatePreview);

    /* عرض استرجاع آخر عمل غير محفوظ (بعد جاهزية المحرك) */
    setTimeout(() => { try { offerDraftRecovery(); } catch (e) {} }, 900);
  }

  runOnAppReady(init);

})();
