/* ============================================================================
   store.js — طبقة التخزين
   نفس مفاتيح النسخة السابقة بالضبط — البيانات المحفوظة سابقاً تعمل كما هي
   إضافة جديدة: حالة المشروع (status) ودفعاته (payments) داخل سجل المشروع
   ============================================================================ */
(function () {
  'use strict';

  const KEYS = Object.freeze({
    AUTO_SAVE: 'quoteAutoSave_v1',
    PROJECTS:  'saved-projects',
    GLASS_INV: 'glass_inv_v1',
    SETTINGS:  'appSettings',
  });

  const VERSION = '12.2.0';
  const MAX_PROJECTS = 100;

  /* ── قراءة/كتابة آمنة ───────────────────────────────────────────────────── */
  function get(key, fallback = null) {
    try {
      const raw = localStorage.getItem(key);
      if (raw == null) return fallback;
      return JSON.parse(raw);
    } catch (e) { return fallback; }
  }

  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      /* إشعار المزامنة السحابية (إن كانت مفعّلة) — لا تأثير إن لم تكن */
      try { window.AppSync && window.AppSync.schedule(); } catch (x) {}
      return true;
    } catch (e) {
      window.Utils?.notify('التخزين ممتلئ أو غير متاح — لم يتم الحفظ', 'danger');
      return false;
    }
  }

  function remove(key) { try { localStorage.removeItem(key); return true; } catch (e) { return false; } }

  function usageKB() {
    let total = 0;
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); total += (k.length + (localStorage.getItem(k) || '').length) * 2; } } catch (e) {}
    return Math.round(total / 1024);
  }

  /* ── المشاريع ───────────────────────────────────────────────────────────── */
  /* سجل المشروع: { id, name, savedAt, itemCount, grandTotal, clientName, json,
                    status: 'active'|'completed'|'paid',  payments: [{id, amount, date, label}] } */

  const PROJECT_STATUSES = [
    { id: 'active',    name: 'قيد التنفيذ', color: 'info'    },
    { id: 'completed', name: 'مكتمل',       color: 'warning' },
    { id: 'paid',      name: 'مسدد',        color: 'success' },
  ];

  function normalizeProject(p) {
    return {
      status: 'active',
      payments: [],
      ...p,
      payments: Array.isArray(p.payments) ? p.payments : [],
    };
  }

  function getProjects() {
    const raw = get(KEYS.PROJECTS, []);
    return (Array.isArray(raw) ? raw : []).map(normalizeProject);
  }

  function setProjects(list) { return set(KEYS.PROJECTS, list.slice(0, MAX_PROJECTS)); }

  function paidAmount(p) { return (p.payments || []).reduce((s, x) => s + (Number(x.amount) || 0), 0); }

  function addPayment(projectId, payment) {
    const list = getProjects();
    const p = list.find((x) => x.id === projectId);
    if (!p) return false;
    p.payments = p.payments || [];
    p.payments.push({ id: 'pay_' + Date.now().toString(36), date: new Date().toISOString(), ...payment });
    if (paidAmount(p) >= (p.grandTotal || 0) - 0.01 && p.grandTotal > 0) p.status = 'paid';
    return setProjects(list) && p;
  }

  function removePayment(projectId, paymentId) {
    const list = getProjects();
    const p = list.find((x) => x.id === projectId);
    if (!p) return false;
    p.payments = (p.payments || []).filter((x) => x.id !== paymentId);
    if (p.status === 'paid' && paidAmount(p) < (p.grandTotal || 0) - 0.01) p.status = 'completed';
    return setProjects(list);
  }

  function setProjectStatus(projectId, status) {
    const list = getProjects();
    const p = list.find((x) => x.id === projectId);
    if (!p) return false;
    p.status = status;
    return setProjects(list);
  }

  /* ── مخزون الزجاج ───────────────────────────────────────────────────────── */
  const GLASS_TYPES = [
    { id: 'clear6',     name: 'شفاف 6 مم',      thickness: 6,  defaultPrice: 80  },
    { id: 'sekurit10',  name: 'سيكوريت 10 مم',   thickness: 10, defaultPrice: 160 },
    { id: 'double24',   name: 'دبل جلاس 24 مم',  thickness: 24, defaultPrice: 320 },
    { id: 'reflective', name: 'عاكس',            thickness: 6,  defaultPrice: 140 },
    { id: 'frosted',    name: 'فروستد',           thickness: 6,  defaultPrice: 100 },
    { id: 'bronze',     name: 'برونز',            thickness: 6,  defaultPrice: 110 },
  ];

  function getGlassStock() {
    const raw = get(KEYS.GLASS_INV, {}) || {};
    const out = {};
    GLASS_TYPES.forEach((g) => {
      const r = raw[g.id] || {};
      out[g.id] = {
        stock: Number.isFinite(Number(r.stock)) ? Number(r.stock) : 0,
        min:   Number.isFinite(Number(r.min))   ? Number(r.min)   : 10,
        price: Number.isFinite(Number(r.price)) ? Number(r.price) : g.defaultPrice,
      };
    });
    return out;
  }

  function setGlassStock(stockMap) { return set(KEYS.GLASS_INV, stockMap); }

  /* ── الإعدادات ──────────────────────────────────────────────────────────── */
  function getSettings() { return get(KEYS.SETTINGS, {}) || {}; }
  function patchSettings(patch) { return set(KEYS.SETTINGS, { ...getSettings(), ...patch }); }

  /* ── التصدير والاستيراد — متوافق مع صيغ النسخة السابقة ─────────────────── */
  function _download(data, filename) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
  }

  const _dateStr = () => new Date().toISOString().split('T')[0];

  function exportAll() {
    const data = {
      _meta: { version: VERSION, appVersion: 'v12.2.0', exportedAt: new Date().toISOString(), brand: 'EAST INNOVATIONS — ابتكارات الشرق' },
      projects: get(KEYS.PROJECTS, []),
      glassInv: get(KEYS.GLASS_INV, {}),
      autoSave: get(KEYS.AUTO_SAVE, null),
      settings: get(KEYS.SETTINGS, {}),
    };
    _download(data, 'east-innovations-backup-' + _dateStr() + '.json');
    window.Utils?.notify('تم تصدير نسخة احتياطية كاملة', 'success');
  }

  function exportProjects() {
    _download({ _meta: { version: VERSION, exportedAt: new Date().toISOString(), type: 'projects' }, projects: get(KEYS.PROJECTS, []) }, 'projects-' + _dateStr() + '.json');
    window.Utils?.notify('تم تصدير المشاريع', 'success');
  }

  function exportGlass() {
    _download({ _meta: { version: VERSION, exportedAt: new Date().toISOString(), type: 'glass_inventory' }, glassInv: get(KEYS.GLASS_INV, {}) }, 'glass-stock-' + _dateStr() + '.json');
    window.Utils?.notify('تم تصدير مخزون الزجاج', 'success');
  }

  function exportProjectsCSV() {
    const rows = [['الاسم', 'العميل', 'التاريخ', 'عدد البنود', 'الإجمالي', 'المسدد', 'الحالة']];
    getProjects().forEach((p) => {
      rows.push([p.name, p.clientName || '', (p.savedAt || '').split('T')[0], p.itemCount || 0, p.grandTotal || 0, paidAmount(p), (PROJECT_STATUSES.find((s) => s.id === p.status) || {}).name || '']);
    });
    const csv = '﻿' + rows.map((r) => r.map((c) => '"' + String(c).replace(/"/g, '""') + '"').join(',')).join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'projects-' + _dateStr() + '.csv';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 4000);
    window.Utils?.notify('تم تصدير CSV', 'success');
  }

  /* استيراد — يكتشف نوع الملف تلقائياً (نسخة كاملة / مشاريع / مخزون / عرض واحد) */
  function importData(parsed, { merge = false } = {}) {
    if (!parsed || typeof parsed !== 'object') return { ok: false, msg: 'ملف غير صالح' };
    let actions = [];

    const applyProjects = (incoming) => {
      if (!Array.isArray(incoming)) return;
      if (merge) {
        const cur = getProjects();
        const byId = new Map(cur.map((p) => [p.id, p]));
        incoming.forEach((p) => { if (p && p.id) byId.set(p.id, normalizeProject(p)); });
        setProjects([...byId.values()].sort((a, b) => (b.savedAt || '').localeCompare(a.savedAt || '')));
      } else {
        setProjects(incoming.map(normalizeProject));
      }
      actions.push(incoming.length + ' مشروع');
    };

    const applyGlass = (g) => {
      if (!g || typeof g !== 'object') return;
      if (merge) setGlassStock({ ...get(KEYS.GLASS_INV, {}), ...g });
      else setGlassStock(g);
      actions.push('مخزون الزجاج');
    };

    if (parsed.projects || parsed.glassInv || parsed.autoSave || (parsed._meta && parsed._meta.brand)) {
      applyProjects(parsed.projects);
      applyGlass(parsed.glassInv);
      if (parsed.autoSave && !merge) { set(KEYS.AUTO_SAVE, parsed.autoSave); actions.push('العرض المحفوظ تلقائياً'); }
      if (parsed.settings && !merge) { set(KEYS.SETTINGS, parsed.settings); actions.push('الإعدادات'); }
    } else if (Array.isArray(parsed)) {
      applyProjects(parsed);
    } else if (parsed.items && parsed.quoteData) {
      set(KEYS.AUTO_SAVE, parsed);
      actions.push('عرض سعر واحد');
    } else {
      return { ok: false, msg: 'صيغة الملف غير معروفة' };
    }
    return { ok: true, msg: 'تم الاستيراد: ' + (actions.join('، ') || 'لا تغييرات') };
  }

  window.AppStore = {
    KEYS, VERSION, MAX_PROJECTS,
    get, set, remove, usageKB,
    PROJECT_STATUSES, getProjects, setProjects, normalizeProject,
    paidAmount, addPayment, removePayment, setProjectStatus,
    GLASS_TYPES, getGlassStock, setGlassStock,
    getSettings, patchSettings,
    exportAll, exportProjects, exportGlass, exportProjectsCSV, importData,
  };
})();
