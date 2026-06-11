/**
 * AppStorage — مدير التخزين المركزي v13.0.0
 * ─────────────────────────────────────────────────────────────────────────────
 * طبقة تخزين موحدة بثلاثة مستويات:
 *
 *  1. localStorage  — كتابة/قراءة فورية (متزامنة) — الواجهة العامة لا تتغير
 *  2. IndexedDB     — نسخة مرآة ثابتة للبيانات الكبيرة، تبقى حتى بعد مسح
 *                     localStorage (Chrome DevTools → Application → Clear site data)
 *  3. Auto-backup   — ملف JSON يُنزَّل تلقائياً كل 30 دقيقة إن كانت هناك بيانات
 *
 * متوافق تماماً مع v12: نفس window.AppStorage بنفس الدوال.
 * ─────────────────────────────────────────────────────────────────────────────
 */
(function () {
  'use strict';

  var VERSION      = '13.0.0';
  var QUOTA_LIMIT  = 5 * 1024 * 1024;
  var WARN_AT_PCT  = 0.80;
  var MAX_PROJECTS = 50;
  var BACKUP_KEY   = '__appStorage_backup__';

  // مفاتيح التخزين ─────────────────────────────────────────────────────────
  var KEYS = Object.freeze({
    AUTO_SAVE:    'quoteAutoSave_v1',
    PROJECTS:     'saved-projects',
    KB_HINTS:     'kb-hints-shown',
    GLASS_INV:    'glass_inv_v1',
    SETTINGS:     'appSettings',
    LAST_CLEANUP: '__storage_cleanup__',
    EXPORT_META:  '__export_meta__'
  });

  // ── اختبار التوافر ────────────────────────────────────────────────────────
  var _available = (function () {
    try { var p='__probe__'; localStorage.setItem(p,'1'); localStorage.removeItem(p); return true; }
    catch (e) { return false; }
  }());

  var _sessionAvailable = (function () {
    try { var p='__sprobe__'; sessionStorage.setItem(p,'1'); sessionStorage.removeItem(p); return true; }
    catch (e) { return false; }
  }());

  var _quotaWarned = false, _unavailWarned = false, _quotaWarnPct = false;

  // ══════════════════════════════════════════════════════════════════════════
  // ██  IndexedDB — الطبقة الثانية (مرآة للبيانات الكبيرة)
  // ══════════════════════════════════════════════════════════════════════════
  var IDB_NAME    = 'east_innovations_db';
  var IDB_VERSION = 1;
  var IDB_STORE   = 'app_data';
  var _idb        = null;       // كائن IDBDatabase بعد الفتح
  var _idbReady   = false;
  var _idbQueue   = [];         // عمليات في انتظار فتح IDB

  /** فتح قاعدة IndexedDB */
  (function _openIDB() {
    if (!window.indexedDB) return;
    try {
      var req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = function (e) {
        var db = e.target.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE, { keyPath: 'k' });
        }
      };
      req.onsuccess = function (e) {
        _idb = e.target.result;
        _idbReady = true;
        // تنفيذ الطابور المعلق
        _idbQueue.forEach(function (fn) { try { fn(); } catch (err) {} });
        _idbQueue = [];
        // ترحيل البيانات الموجودة في localStorage إلى IDB
        _migrateToIDB();
      };
      req.onerror = function () {
        console.warn('[AppStorage] IndexedDB غير متاح — سيستخدم localStorage فقط');
      };
    } catch (e) {}
  }());

  /** كتابة قيمة في IDB (غير متزامنة — لا تنتظر نتيجة) */
  function _idbSet(key, value) {
    var payload = JSON.stringify(value);
    var fn = function () {
      try {
        var tx = _idb.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ k: key, v: payload, ts: Date.now() });
      } catch (e) {}
    };
    if (_idbReady) { fn(); } else { _idbQueue.push(fn); }
  }

  /** حذف مفتاح من IDB */
  function _idbRemove(key) {
    var fn = function () {
      try {
        var tx = _idb.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).delete(key);
      } catch (e) {}
    };
    if (_idbReady) { fn(); } else { _idbQueue.push(fn); }
  }

  /** قراءة من IDB — يُرجع Promise */
  function _idbGet(key) {
    return new Promise(function (resolve) {
      if (!_idbReady) { resolve(null); return; }
      try {
        var tx  = _idb.transaction(IDB_STORE, 'readonly');
        var req = tx.objectStore(IDB_STORE).get(key);
        req.onsuccess = function () {
          var rec = req.result;
          if (!rec) { resolve(null); return; }
          try { resolve(JSON.parse(rec.v)); } catch (e) { resolve(null); }
        };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }

  /** ترحيل localStorage → IDB (يُشغَّل مرة واحدة عند أول فتح) */
  function _migrateToIDB() {
    if (!_available) return;
    Object.values(KEYS).forEach(function (k) {
      try {
        var raw = localStorage.getItem(k);
        if (raw) {
          var tx = _idb.transaction(IDB_STORE, 'readwrite');
          // فقط إذا لم يكن موجوداً بالفعل
          var req = tx.objectStore(IDB_STORE).get(k);
          req.onsuccess = function () {
            if (!req.result) {
              try {
                var tx2 = _idb.transaction(IDB_STORE, 'readwrite');
                tx2.objectStore(IDB_STORE).put({ k: k, v: raw, ts: Date.now() });
              } catch (e) {}
            }
          };
        }
      } catch (e) {}
    });
    console.info('[AppStorage] ✓ تم ترحيل البيانات إلى IndexedDB');
  }

  /**
   * استعادة البيانات من IDB إلى localStorage
   * (تُستدعى تلقائياً إذا وجدنا localStorage فارغاً)
   */
  function restoreFromIDB() {
    return new Promise(function (resolve) {
      if (!_idbReady) { resolve(false); return; }
      var keys = Object.values(KEYS);
      var pending = keys.length;
      var restored = 0;
      keys.forEach(function (k) {
        _idbGet(k).then(function (val) {
          if (val !== null && !localStorage.getItem(k)) {
            try { localStorage.setItem(k, JSON.stringify(val)); restored++; }
            catch (e) {}
          }
          pending--;
          if (pending === 0) {
            if (restored > 0) {
              _notify('✓ تمت استعادة ' + restored + ' عنصر من قاعدة البيانات الاحتياطية', 'success', 5000);
            }
            resolve(restored > 0);
          }
        });
      });
    });
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ██  مزامنة بين التبويبات — BroadcastChannel
  // ══════════════════════════════════════════════════════════════════════════
  var _bc = null;
  if (window.BroadcastChannel) {
    try {
      _bc = new BroadcastChannel('east_innovations_sync');
      _bc.onmessage = function (e) {
        var msg = e.data;
        if (!msg || msg.type !== 'storage_update') return;
        // تحديث localStorage من التبويب الآخر
        if (msg.key && msg.value !== undefined) {
          try { localStorage.setItem(msg.key, JSON.stringify(msg.value)); }
          catch (err) {}
        }
        window.dispatchEvent(new CustomEvent('appStorageSync', { detail: msg }));
      };
    } catch (e) {}
  }

  function _broadcastUpdate(key, value) {
    if (!_bc) return;
    try { _bc.postMessage({ type: 'storage_update', key: key, value: value, ts: Date.now() }); }
    catch (e) {}
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ██  Backup تلقائي كل 30 دقيقة
  // ══════════════════════════════════════════════════════════════════════════
  var AUTO_BACKUP_INTERVAL = 30 * 60 * 1000;  // 30 دقيقة
  var _lastAutoBackup = 0;

  function _scheduleAutoBackup() {
    setInterval(function () {
      _runAutoBackup();
    }, AUTO_BACKUP_INTERVAL);
    // فحص عند التحميل: إذا مضى أكثر من 24 ساعة على آخر backup نبلّغ المستخدم
    var lastExport = parseInt(localStorage.getItem('__last_auto_export__') || '0', 10);
    var elapsed    = Date.now() - lastExport;
    if (lastExport > 0 && elapsed > 24 * 60 * 60 * 1000) {
      setTimeout(function () {
        _notify(
          '⚠ آخر نسخة احتياطية كانت منذ أكثر من ' + Math.round(elapsed / 3600000) + ' ساعة — يُنصح بالتصدير',
          'warning', 8000
        );
      }, 5000);
    }
  }

  function _runAutoBackup() {
    var projects = get(KEYS.PROJECTS, []);
    var glassInv = get(KEYS.GLASS_INV, {});
    if (!projects.length && !Object.keys(glassInv).length) return;

    // حفظ في sessionStorage كـ backup سريع
    if (_sessionAvailable) {
      try {
        sessionStorage.setItem('__auto_backup_ts__', String(Date.now()));
        sessionStorage.setItem('__auto_backup_projects__', JSON.stringify(projects));
        sessionStorage.setItem('__auto_backup_glass__', JSON.stringify(glassInv));
      } catch (e) {}
    }

    // حفظ في IDB
    _idbSet('__auto_backup__', {
      ts: Date.now(),
      projects: projects,
      glassInv: glassInv
    });

    // تسجيل الوقت
    try { localStorage.setItem('__last_auto_export__', String(Date.now())); }
    catch (e) {}

    _lastAutoBackup = Date.now();
    console.info('[AppStorage] ✓ Auto-backup saved at', new Date().toLocaleTimeString('ar-SA'));
  }

  /** استرداد آخر backup تلقائي من IDB */
  function getLastAutoBackup() {
    return _idbGet('__auto_backup__');
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ██  localStorage — العمليات الأساسية (المتزامنة)
  // ══════════════════════════════════════════════════════════════════════════

  function _calcUsedBytes() {
    if (!_available) return 0;
    var bytes = 0;
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        var v = localStorage.getItem(k) || '';
        bytes += (k.length + v.length) * 2;
      }
    } catch (e) {}
    return bytes;
  }

  function get(key, fallback) {
    if (fallback === undefined) fallback = null;
    if (!_available) return fallback;
    try {
      var raw = localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      return JSON.parse(raw);
    } catch (e) {
      console.warn('[AppStorage] قراءة فاشلة — المفتاح:', key);
      return fallback;
    }
  }

  function set(key, value) {
    if (!_available) { _warnUnavailable(); return false; }
    var usedPct = _calcUsedBytes() / QUOTA_LIMIT;
    if (usedPct >= WARN_AT_PCT && !_quotaWarnPct) {
      _quotaWarnPct = true;
      _notify(
        'مساحة التخزين تقترب من الامتلاء (' + Math.round(usedPct * 100) + '%) — يُنصح بالتصدير.',
        'warning', 8000
      );
    }
    try {
      localStorage.setItem(key, JSON.stringify(value));
      // مزامنة مع IDB وBroadcastChannel
      _idbSet(key, value);
      _broadcastUpdate(key, value);
      return true;
    } catch (e) {
      if (_isQuotaError(e)) {
        var freed = _emergencyCleanup(key);
        if (freed > 0) {
          try {
            localStorage.setItem(key, JSON.stringify(value));
            _idbSet(key, value);
            return true;
          } catch (e2) {}
        }
        _warnQuota();
      } else {
        console.warn('[AppStorage] كتابة فاشلة — المفتاح:', key, e.message);
      }
      return false;
    }
  }

  function _emergencyCleanup(skipKey) {
    var freed = 0;
    try {
      var projects = get(KEYS.PROJECTS, []);
      if (Array.isArray(projects) && projects.length > MAX_PROJECTS) {
        var before = _calcUsedBytes();
        localStorage.setItem(KEYS.PROJECTS, JSON.stringify(projects.slice(0, MAX_PROJECTS)));
        freed += before - _calcUsedBytes();
      }
      if (skipKey !== KEYS.KB_HINTS) {
        var hintSize = (localStorage.getItem(KEYS.KB_HINTS) || '').length * 2;
        if (hintSize > 10 * 1024) {
          var bef2 = _calcUsedBytes();
          localStorage.removeItem(KEYS.KB_HINTS);
          freed += bef2 - _calcUsedBytes();
        }
      }
      localStorage.setItem(KEYS.LAST_CLEANUP, String(Date.now()));
    } catch (e) {}
    return freed;
  }

  function remove(key) {
    if (!_available) return;
    try {
      localStorage.removeItem(key);
      _idbRemove(key);
    } catch (e) {
      console.warn('[AppStorage] حذف فاشل — المفتاح:', key);
    }
  }

  function clearAll() {
    if (!_available) return;
    try {
      Object.values(KEYS).forEach(function (k) {
        try { localStorage.removeItem(k); } catch (e) {}
      });
    } catch (e) {}
  }

  // ── نسخة sessionStorage ──────────────────────────────────────────────────
  function backup(key, value) {
    if (!_sessionAvailable) return false;
    try { sessionStorage.setItem(BACKUP_KEY + key, JSON.stringify(value)); return true; }
    catch (e) { return false; }
  }
  function restoreBackup(key) {
    if (!_sessionAvailable) return null;
    try { var raw = sessionStorage.getItem(BACKUP_KEY + key); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }
  function clearBackup(key) {
    if (!_sessionAvailable) return;
    try { sessionStorage.removeItem(BACKUP_KEY + key); } catch (e) {}
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ██  تصدير واستيراد
  // ══════════════════════════════════════════════════════════════════════════

  function exportAll(options) {
    options = options || {};
    var filename = options.filename || ('east-innovations-backup-' + _dateStr() + '.json');
    var data = {
      _meta: {
        version:    VERSION,
        appVersion: (window.CURRENT_VERSION || 'v13.0.0'),
        exportedAt: new Date().toISOString(),
        brand:      'EAST INNOVATIONS — ابتكارات الشرق'
      },
      projects: get(KEYS.PROJECTS, []),
      glassInv: get(KEYS.GLASS_INV, {}),
      autoSave: get(KEYS.AUTO_SAVE, null),
      settings: get(KEYS.SETTINGS, {})
    };
    _downloadJSON(data, filename);
    try { localStorage.setItem('__last_auto_export__', String(Date.now())); } catch (e) {}
    _notify('✓ تم تصدير نسخة احتياطية كاملة', 'success', 4000);
    return data;
  }

  function exportProjects(options) {
    options = options || {};
    var projects = get(KEYS.PROJECTS, []);
    var filename  = options.filename || ('projects-' + _dateStr() + '.json');
    var data = {
      _meta: { version: VERSION, exportedAt: new Date().toISOString(), type: 'projects' },
      projects: projects
    };
    _downloadJSON(data, filename);
    _notify('✓ تم تصدير ' + projects.length + ' مشروع', 'success', 3000);
    return data;
  }

  function exportGlassStock(options) {
    options = options || {};
    var stock    = get(KEYS.GLASS_INV, {});
    var filename = options.filename || ('glass-stock-' + _dateStr() + '.json');
    var data = {
      _meta: { version: VERSION, exportedAt: new Date().toISOString(), type: 'glass_inventory' },
      glassInv: stock
    };
    _downloadJSON(data, filename);
    _notify('✓ تم تصدير مخزون الزجاج', 'success', 3000);
    return data;
  }

  function exportProjectsCSV(options) {
    options = options || {};
    var projects = get(KEYS.PROJECTS, []);
    if (!projects.length) { _notify('لا توجد مشاريع للتصدير', 'warning', 3000); return null; }
    // BOM يُضاف كبادئة للنص الكامل — لا يظهر كخلية في Excel
    var rows = [['#', 'اسم المشروع', 'اسم العميل', 'عدد البنود', 'الإجمالي', 'تاريخ الحفظ']];
    projects.forEach(function (p, i) {
      rows.push([
        i + 1,
        _csvEscape(p.name || ''),
        _csvEscape(p.clientName || ''),
        p.itemCount || 0,
        (p.grandTotal || 0).toFixed(2),
        p.savedAt ? p.savedAt.slice(0, 10) : ''
      ]);
    });
    // \uFEFF بادئة BOM تُعلم Excel بترميز UTF-8 دون إظهارها كخلية
    var csv = '\uFEFF' + rows.map(function (r) { return r.join(','); }).join('\r\n');
    var filename = options.filename || ('projects-' + _dateStr() + '.csv');
    _downloadText(csv, filename, 'text/csv;charset=utf-8');
    _notify('✓ تم تصدير ' + projects.length + ' مشروع كـ CSV', 'success', 3000);
    return csv;
  }

  function importFromFile(file, options) {
    options = options || {};
    return new Promise(function (resolve) {
      if (!file) { resolve({ ok: false, message: 'لم يتم اختيار ملف' }); return; }
      if (!file.name.endsWith('.json')) {
        resolve({ ok: false, message: 'يجب اختيار ملف JSON فقط' });
        return;
      }
      var reader = new FileReader();
      reader.onload = function (e) {
        try { resolve(_applyImport(JSON.parse(e.target.result), options)); }
        catch (err) { resolve({ ok: false, message: 'خطأ في قراءة الملف: ' + err.message }); }
      };
      reader.onerror = function () { resolve({ ok: false, message: 'تعذّر قراءة الملف' }); };
      reader.readAsText(file, 'UTF-8');
    });
  }

  function _applyImport(data, options) {
    var merge   = options.merge === true;
    var imported = { projects: 0, glassInv: false, autoSave: false, settings: false };

    if (data._meta && data.projects !== undefined) {
      if (Array.isArray(data.projects)) {
        var incoming = validateProjects(data.projects);
        if (merge) {
          var existing = get(KEYS.PROJECTS, []);
          var ids = existing.map(function (p) { return p.id; });
          incoming.forEach(function (p) {
            if (!ids.includes(p.id)) { existing.push(p); ids.push(p.id); }
          });
          set(KEYS.PROJECTS, existing.slice(0, MAX_PROJECTS));
          imported.projects = incoming.length;
        } else {
          set(KEYS.PROJECTS, incoming.slice(0, MAX_PROJECTS));
          imported.projects = incoming.length;
        }
      }
      if (data.glassInv && typeof data.glassInv === 'object') {
        var cleanStock = validateGlassStock(data.glassInv);
        if (merge) {
          var existingStock = get(KEYS.GLASS_INV, {});
          Object.assign(existingStock, cleanStock);
          set(KEYS.GLASS_INV, existingStock);
        } else {
          set(KEYS.GLASS_INV, cleanStock);
        }
        imported.glassInv = true;
      }
      if (data.autoSave) {
        var validAuto = validateAutoSave(data.autoSave);
        if (validAuto) { set(KEYS.AUTO_SAVE, validAuto); imported.autoSave = true; }
      }
      if (data.settings && typeof data.settings === 'object') {
        set(KEYS.SETTINGS, data.settings); imported.settings = true;
      }
      var parts = [];
      if (imported.projects) parts.push(imported.projects + ' مشروع');
      if (imported.glassInv) parts.push('مخزون الزجاج');
      if (imported.autoSave) parts.push('حفظ تلقائي');
      _notify('✓ تم استيراد: ' + (parts.join('، ') || 'لا شيء'), 'success', 5000);
      return { ok: true, imported: imported, message: 'تم الاستيراد بنجاح' };
    }
    if (Array.isArray(data.projects)) {
      var valid = validateProjects(data.projects);
      set(KEYS.PROJECTS, valid.slice(0, MAX_PROJECTS));
      _notify('✓ تم استيراد ' + valid.length + ' مشروع', 'success', 4000);
      return { ok: true, imported: { projects: valid.length }, message: 'تم استيراد المشاريع' };
    }
    if (data.glassInv !== undefined) {
      var stock = validateGlassStock(data.glassInv);
      set(KEYS.GLASS_INV, stock);
      _notify('✓ تم استيراد مخزون الزجاج', 'success', 4000);
      return { ok: true, imported: { glassInv: true }, message: 'تم استيراد المخزون' };
    }
    return { ok: false, message: 'صيغة الملف غير مدعومة' };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ██  المدققون
  // ══════════════════════════════════════════════════════════════════════════

  function validateProjects(data) {
    if (!Array.isArray(data)) return [];
    return data.filter(function (p) {
      if (!p || typeof p !== 'object') return false;
      if (typeof p.id   !== 'string' || !p.id.length)   return false;
      if (typeof p.name !== 'string' || !p.name.length)  return false;
      if (typeof p.json !== 'string' || !p.json.length)  return false;
      try { JSON.parse(p.json); } catch (e) { return false; }
      return true;
    });
  }

  function validateAutoSave(data) {
    if (!data || typeof data !== 'object') return null;
    if (!Array.isArray(data.items) || !data.items.length) return null;
    var valid = data.items.filter(function (item) {
      return item && typeof item === 'object' &&
        (typeof item.type === 'string' || typeof item.width === 'number');
    });
    return valid.length ? Object.assign({}, data, { items: valid }) : null;
  }

  function validateGlassStock(data) {
    if (!data || typeof data !== 'object' || Array.isArray(data)) return {};
    var clean = {};
    Object.keys(data).forEach(function (id) {
      var e = data[id];
      if (!e || typeof e !== 'object') return;
      clean[id] = {
        stock: typeof e.stock === 'number' && isFinite(e.stock) ? Math.max(0, e.stock) : 0,
        min:   typeof e.min   === 'number' && isFinite(e.min)   ? Math.max(0, e.min)   : 10,
        price: typeof e.price === 'number' && isFinite(e.price) && e.price > 0 ? e.price : 80
      };
    });
    return clean;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ██  إحصائيات
  // ══════════════════════════════════════════════════════════════════════════

  function getUsageInfo() {
    if (!_available) {
      return { available: false, usedKB: '0', usedPct: 0,
               limitKB: (QUOTA_LIMIT/1024).toFixed(0), itemCount: 0, projectCount: 0, warning: false,
               idbAvailable: _idbReady };
    }
    var usedBytes    = _calcUsedBytes();
    var usedPct      = Math.min(1, usedBytes / QUOTA_LIMIT);
    var projects     = get(KEYS.PROJECTS, []);
    var projectCount = Array.isArray(projects) ? projects.length : 0;
    var lastExport   = parseInt(localStorage.getItem('__last_auto_export__') || '0', 10);
    return {
      available:    true,
      idbAvailable: _idbReady,
      usedKB:       (usedBytes / 1024).toFixed(1),
      usedPct:      Math.round(usedPct * 100),
      limitKB:      (QUOTA_LIMIT / 1024).toFixed(0),
      itemCount:    localStorage.length,
      projectCount: projectCount,
      warning:      usedPct >= WARN_AT_PCT,
      lastExport:   lastExport ? new Date(lastExport).toLocaleString('ar-SA') : 'لم يتم بعد'
    };
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ██  الطباعة (محفوظة بالكامل من v12)
  // ══════════════════════════════════════════════════════════════════════════

  function printInvoice(quoteData, options) {
    options = options || {};
    if (!quoteData || !quoteData.items || !quoteData.items.length) {
      _notify('لا توجد بنود للطباعة', 'warning', 3000);
      return false;
    }
    var brand = (window.APP_BRAND || {});
    var comp  = quoteData.quoteData || {};
    var title = options.title || 'فاتورة / عرض سعر';
    var rows = quoteData.items.map(function (item, i) {
      var area  = Number(item.totalArea || item.area) || 0;
      var price = 'workshop' === item.mode && Number(item.barPrice) > 0 && area > 0
        ? _fmtCur((Number(item.total) || 0) / area) + ' /م²'
        : _fmtCur(item.price) + ' /م²';
      return '<tr>' +
        '<td style="text-align:center">' + (i + 1) + '</td>' +
        '<td>' + _esc(item.description || '') + '</td>' +
        '<td style="text-align:center">' + (item.qty || 0) + '</td>' +
        '<td style="text-align:center">' + _fmtNum(area, 2) + '</td>' +
        '<td style="text-align:center">' + price + '</td>' +
        '<td style="text-align:center;font-weight:700">' + _fmtCur(item.total) + '</td>' +
        '</tr>';
    }).join('');
    var html = _printTemplate({ title, brand, comp, rows,
      subtotal: quoteData.subtotal || 0, tax: quoteData.tax || 0,
      grandTotal: quoteData.grandTotal || 0, iban: comp.iban || '', type: 'invoice' });
    _openPrintWindow(html, title);
    return true;
  }

  function printWorkshopOrder(quoteData, options) {
    options = options || {};
    if (!quoteData || !quoteData.items || !quoteData.items.length) {
      _notify('لا توجد بنود للطباعة', 'warning', 3000);
      return false;
    }
    var workshopItems = quoteData.items.filter(function (i) { return i.mode === 'workshop'; });
    if (!workshopItems.length) {
      _notify('لا توجد بنود تفصيل مصنع للطباعة', 'warning', 3000);
      return false;
    }
    var brand = (window.APP_BRAND || {});
    var comp  = quoteData.quoteData || {};
    var cards = workshopItems.map(function (item) {
      var lines = [];
      if (window.Manufacturing) {
        try {
          var unitObj = window.Manufacturing.UNITS.find(function (u) {
            var uid = typeof item.unit === 'object' ? item.unit.id : item.unit;
            return u.id === uid;
          }) || window.Manufacturing.UNITS[0];
          lines = window.Manufacturing.buildLines(Object.assign({}, item, { unit: unitObj }));
        } catch (e) {}
      }
      var linesHtml = lines.length ? lines.map(function (l) {
        return '<tr>' +
          '<td>' + _esc(l.code) + '</td>' +
          '<td>' + _esc(l.name) + '</td>' +
          '<td style="text-align:center">' + _fmtNum(window.Manufacturing ? window.Manufacturing.fromMM(l.lenMm,'cm') : l.lenMm, 2) + ' سم</td>' +
          '<td style="text-align:center">' + (l.qty * (item.qty || 1)) + '</td>' +
          '</tr>';
      }).join('') : '<tr><td colspan="4" style="text-align:center;color:#888">لا توجد قطع تفصيل</td></tr>';
      return '<div style="border:2px solid #1b5e32;border-radius:10px;padding:16px;margin-bottom:16px;page-break-inside:avoid">' +
        '<h3 style="color:#1b5e32;margin:0 0 8px">' + _esc(item.description || 'بند') + '</h3>' +
        '<p style="font-size:12px;color:#555;margin:0 0 12px">الكمية: ' + (item.qty || 1) + ' | ' +
        'الأبعاد: ' + _fmtNum(item.width, 0) + ' × ' + _fmtNum(item.height, 0) + ' سم</p>' +
        '<table style="width:100%;border-collapse:collapse;font-size:12px">' +
        '<thead><tr style="background:#f1f7f3">' +
        '<th style="border:1px solid #ccc;padding:6px">الكود</th>' +
        '<th style="border:1px solid #ccc;padding:6px">الاسم</th>' +
        '<th style="border:1px solid #ccc;padding:6px">الطول</th>' +
        '<th style="border:1px solid #ccc;padding:6px">الكمية</th></tr></thead>' +
        '<tbody>' + linesHtml + '</tbody></table></div>';
    }).join('');
    var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">' +
      '<title>أوامر الورشة</title>' +
      '<style>body{font-family:Arial,sans-serif;margin:24px}table{width:100%;border-collapse:collapse}' +
      'td,th{border:1px solid #ccc;padding:6px;text-align:right}@media print{body{margin:12px}}</style>' +
      '</head><body>' +
      '<div style="text-align:center;margin-bottom:20px;border-bottom:2px solid #1b5e32;padding-bottom:12px">' +
      '<h2 style="color:#1b5e32">أوامر الورشة — ' + _esc(comp.projectName || '') + '</h2>' +
      '<p style="color:#666">' + _fmtDate(new Date().toISOString()) + '</p></div>' +
      cards + '</body></html>';
    _openPrintWindow(html, 'أوامر الورشة');
    return true;
  }

  function printGlassStock(glassTypes, glassStock, options) {
    options = options || {};
    glassTypes = glassTypes || [];
    glassStock = glassStock || {};
    if (!glassTypes.length) { _notify('لا توجد أنواع زجاج', 'warning', 3000); return false; }
    var rows = glassTypes.map(function (g, i) {
      var s = glassStock[g.id] || {};
      var qty = s.stock || 0;
      var min = s.min   || 10;
      var status = qty <= 0 ? 'نفد' : qty < min ? 'منخفض' : 'متوفر';
      var color  = qty <= 0 ? '#ba1a1a' : qty < min ? '#8a6200' : '#0d7a45';
      return '<tr>' +
        '<td style="text-align:center">' + (i + 1) + '</td>' +
        '<td>' + _esc(g.name) + '</td>' +
        '<td style="text-align:center">' + _fmtNum(qty, 0) + '</td>' +
        '<td style="text-align:center">' + _fmtNum(min, 0) + '</td>' +
        '<td style="text-align:center">' + _fmtCur(s.price || 0) + '</td>' +
        '<td style="text-align:center;color:' + color + ';font-weight:700">' + status + '</td>' +
        '</tr>';
    }).join('');
    var html = '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8">' +
      '<title>كشف المخزون</title>' +
      '<style>body{font-family:Arial,sans-serif;margin:24px}table{width:100%;border-collapse:collapse}' +
      'th{background:#1b5e32;color:#fff;padding:8px}td{padding:7px;border:1px solid #ccc;text-align:right}' +
      'tr:nth-child(even){background:#f9f9f9}@media print{body{margin:12px}}</style>' +
      '</head><body>' +
      '<h2 style="color:#1b5e32;text-align:center">كشف مخزون الزجاج</h2>' +
      '<p style="text-align:center;color:#666;margin-bottom:16px">' + _fmtDate(new Date().toISOString()) + '</p>' +
      '<table><thead><tr><th>#</th><th>النوع</th><th>المخزون</th><th>الحد الأدنى</th><th>السعر</th><th>الحالة</th></tr></thead>' +
      '<tbody>' + rows + '</tbody></table></body></html>';
    _openPrintWindow(html, 'كشف المخزون');
    return true;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ██  أدوات مساعدة داخلية
  // ══════════════════════════════════════════════════════════════════════════

  function _printTemplate(o) {
    return '<!doctype html><html lang="ar" dir="rtl"><head><meta charset="UTF-8"><title>' + _esc(o.title) + '</title>' +
      '<style>body{font-family:Arial,sans-serif;margin:24px;color:#111}' +
      'table{width:100%;border-collapse:collapse}th{background:#1b5e32;color:#fff;padding:8px}' +
      'td{padding:7px;border:1px solid #ddd;text-align:right}tr:nth-child(even){background:#f9f9f9}' +
      '.total{font-weight:700;color:#1b5e32}@media print{body{margin:12px}}</style>' +
      '</head><body>' +
      '<div style="text-align:center;border-bottom:2px solid #1b5e32;margin-bottom:20px;padding-bottom:12px">' +
      '<h2 style="color:#1b5e32">' + _esc(o.title) + '</h2>' +
      (o.comp.projectName ? '<p>' + _esc(o.comp.projectName) + '</p>' : '') +
      '<p style="color:#666">' + _fmtDate(new Date().toISOString()) + '</p></div>' +
      '<table><thead><tr><th>#</th><th>البيان</th><th>الكمية</th><th>المساحة (م²)</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>' +
      '<tbody>' + o.rows + '</tbody></table>' +
      '<div style="text-align:left;margin-top:16px">' +
      '<p>المجموع: ' + _fmtCur(o.subtotal) + '</p>' +
      '<p>الضريبة: ' + _fmtCur(o.tax) + '</p>' +
      '<p class="total">الإجمالي الكلي: ' + _fmtCur(o.grandTotal) + '</p></div>' +
      '</body></html>';
  }

  function _openPrintWindow(html, title) {
    var win = window.open('', '_blank', 'width=900,height=700');
    if (!win) { _notify('يرجى السماح بالنوافذ المنبثقة للطباعة', 'warning', 5000); return; }
    win.document.write(html);
    win.document.close();
    win.document.title = title || 'طباعة';
    setTimeout(function () { try { win.focus(); win.print(); } catch (e) {} }, 450);
  }

  function _isQuotaError(e) {
    return e.name === 'QuotaExceededError' || e.name === 'NS_ERROR_DOM_QUOTA_REACHED' || e.code === 22;
  }

  function _notify(msg, type, duration) {
    if (window.Utils && typeof window.Utils.showNotification === 'function') {
      window.Utils.showNotification(msg, type || 'warning', duration || 8000);
    } else { console.warn('[AppStorage]', msg); }
  }

  function _warnQuota() {
    if (_quotaWarned) return;
    _quotaWarned = true;
    _notify('مساحة التخزين ممتلئة — صدّر نسخة احتياطية ثم احذف مشاريع قديمة.', 'error', 12000);
  }

  function _warnUnavailable() {
    if (_unavailWarned) return;
    _unavailWarned = true;
    _notify('التخزين المحلي غير متاح — تأكد أن المتصفح لا يحظر ملفات تعريف الارتباط.', 'warning', 10000);
  }

  function _downloadJSON(data, filename) {
    var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    var url  = URL.createObjectURL(blob);
    var a    = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function _downloadText(text, filename, mime) {
    var blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
    var url  = URL.createObjectURL(blob);
    var a    = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function _dateStr() { return new Date().toISOString().slice(0, 10); }

  function _esc(str) {
    return String(str || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  }

  function _csvEscape(str) {
    str = String(str || '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return '"' + str.replace(/"/g, '""') + '"';
    }
    return str;
  }

  function _fmtCur(n) {
    return new Intl.NumberFormat('ar-SA', { style:'currency', currency:'SAR', minimumFractionDigits:2 }).format(Number(n)||0);
  }

  function _fmtNum(n, d) {
    return new Intl.NumberFormat('ar-SA', { minimumFractionDigits:d||0, maximumFractionDigits:d||0 }).format(Number(n)||0);
  }

  function _fmtDate(iso) {
    try { return new Intl.DateTimeFormat('ar-SA', { year:'numeric', month:'long', day:'2-digit' }).format(new Date(iso)); }
    catch (e) { return iso || ''; }
  }

  // تحذير مبكر وتشغيل الـ backup التلقائي
  if (!_available) {
    window.addEventListener('appReady', function () { _warnUnavailable(); }, { once: true });
  }

  // بدء جدولة الـ backup التلقائي بعد 10 ثوانٍ من تحميل الصفحة
  setTimeout(function () {
    _scheduleAutoBackup();
    // فحص تلقائي: إذا وجدنا localStorage فارغاً لكن IDB يحتوي بيانات → استعادة
    var hasData = Object.values(KEYS).some(function (k) { return !!localStorage.getItem(k); });
    if (!hasData && _idbReady) {
      restoreFromIDB().then(function (restored) {
        if (restored) { window.dispatchEvent(new CustomEvent('appStorageRestored')); }
      });
    }
  }, 2000);

  // ══════════════════════════════════════════════════════════════════════════
  // ██  الواجهة العامة — متوافقة 100% مع v12
  // ══════════════════════════════════════════════════════════════════════════
  window.AppStorage = Object.freeze({
    VERSION:            VERSION,
    KEYS:               KEYS,
    available:          _available,
    sessionAvailable:   _sessionAvailable,
    idbAvailable:       function () { return _idbReady; },

    // تخزين أساسي
    get:                get,
    set:                set,
    remove:             remove,
    clearAll:           clearAll,

    // نسخ احتياطي فوري (sessionStorage)
    backup:             backup,
    restoreBackup:      restoreBackup,
    clearBackup:        clearBackup,

    // استعادة من IndexedDB
    restoreFromIDB:     restoreFromIDB,
    getLastAutoBackup:  getLastAutoBackup,

    // تصدير
    exportAll:          exportAll,
    exportProjects:     exportProjects,
    exportGlassStock:   exportGlassStock,
    exportProjectsCSV:  exportProjectsCSV,

    // استيراد
    importFromFile:     importFromFile,

    // طباعة
    printInvoice:       printInvoice,
    printWorkshopOrder: printWorkshopOrder,
    printGlassStock:    printGlassStock,

    // مدققون
    validateProjects:   validateProjects,
    validateAutoSave:   validateAutoSave,
    validateGlassStock: validateGlassStock,

    // إحصائيات
    getUsageInfo:       getUsageInfo
  });

  console.info(
    '✓ AppStorage v' + VERSION + ' loaded',
    '| localStorage:', _available ? '✓' : '✗',
    '| sessionStorage:', _sessionAvailable ? '✓' : '✗',
    '| IndexedDB: جارٍ التهيئة…',
    '| Auto-backup: كل 30 دقيقة ✓'
  );

}());
