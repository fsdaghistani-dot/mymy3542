/**
 * loader.js — محمّل ذكي للوحدات الثقيلة v1.0.0
 * ─────────────────────────────────────────────────────────────────────────────
 * يُحمَّل بدل تحميل bundle.min.js + glass-system.js + ux-enhancements.js
 * كلها دفعة واحدة.
 *
 * الاستراتيجية:
 *  - المرحلة 1 (فورية):   storage-manager, namespace, logger, formatters, validators
 *  - المرحلة 2 (defer):   app-config, unit-normalization, confirm-patch
 *  - المرحلة 3 (تكاسلي):  glass-system, cut-enhancements, ux-enhancements
 *                           تُحمَّل فقط عند الحاجة (أول تفاعل أو رؤية القسم)
 *  - المرحلة 4 (آخر):     bundle.min.js, projects-manager
 * ─────────────────────────────────────────────────────────────────────────────
 */
(function () {
  'use strict';

  var _loaded  = {};   // سجل الملفات المحمَّلة
  var _pending = {};   // وعود في انتظار التحميل

  /** تحميل سكريبت بشكل آمن (مرة واحدة فقط) */
  function loadScript(src, options) {
    options = options || {};
    if (_loaded[src]) return _pending[src] || Promise.resolve();

    if (_pending[src]) return _pending[src];

    _pending[src] = new Promise(function (resolve, reject) {
      var el = document.createElement('script');
      el.src   = src;
      el.defer = options.defer !== false;
      if (options.async) el.async = true;
      el.onload  = function () { _loaded[src] = true; resolve(); };
      el.onerror = function () {
        console.error('[Loader] فشل تحميل:', src);
        reject(new Error('Script load failed: ' + src));
      };
      (document.head || document.body).appendChild(el);
    });

    return _pending[src];
  }

  /** تحميل مجموعة بالترتيب */
  function loadSequential(srcs, options) {
    return srcs.reduce(function (chain, src) {
      return chain.then(function () { return loadScript(src, options); });
    }, Promise.resolve());
  }

  /** تحميل مجموعة بالتوازي */
  function loadParallel(srcs, options) {
    return Promise.all(srcs.map(function (src) { return loadScript(src, options); }));
  }

  // ── كشف المسار الأساسي ────────────────────────────────────────────────────
  var BASE = (function () {
    var scripts = document.querySelectorAll('script[src*="loader.js"]');
    if (scripts.length) {
      return scripts[0].src.replace(/loader\.js.*$/, '');
    }
    return 'assets/js/';
  }());

  // ── قائمة الوحدات الثقيلة (lazy) ─────────────────────────────────────────
  var HEAVY_MODULES = [
    BASE + 'glass-system.js',
    BASE + 'cut-enhancements.js',
    BASE + 'ux-enhancements.js'
  ];

  var _heavyLoaded = false;

  function loadHeavyModules() {
    if (_heavyLoaded) return Promise.resolve();
    _heavyLoaded = true;
    return loadParallel(HEAVY_MODULES).then(function () {
      window.dispatchEvent(new CustomEvent('heavyModulesReady'));
      console.info('[Loader] ✓ Heavy modules loaded');
    });
  }

  // ── تحميل الوحدات الثقيلة عند أول تفاعل أو بعد 3 ثوانٍ ─────────────────
  function _scheduleHeavy() {
    // الطريقة 1: أول تفاعل مستخدم
    var events = ['mousedown', 'touchstart', 'keydown', 'scroll'];
    function onFirstInteraction() {
      events.forEach(function (ev) { document.removeEventListener(ev, onFirstInteraction, true); });
      loadHeavyModules();
    }
    events.forEach(function (ev) { document.addEventListener(ev, onFirstInteraction, true); });

    // الطريقة 2: IntersectionObserver على أقسام الصفحة
    if (window.IntersectionObserver) {
      var heavySections = document.querySelectorAll('[data-lazy-module]');
      if (heavySections.length) {
        var obs = new IntersectionObserver(function (entries) {
          if (entries.some(function (e) { return e.isIntersecting; })) {
            obs.disconnect();
            loadHeavyModules();
          }
        }, { rootMargin: '200px' });
        heavySections.forEach(function (el) { obs.observe(el); });
      }
    }

    // الطريقة 3: بعد 3 ثوانٍ على أي حال
    setTimeout(loadHeavyModules, 3000);
  }

  // ── الواجهة العامة ─────────────────────────────────────────────────────────
  window.AppLoader = {
    load:            loadScript,
    loadSequential:  loadSequential,
    loadParallel:    loadParallel,
    loadHeavyModules: loadHeavyModules,
    isLoaded:        function (src) { return !!_loaded[src]; }
  };

  // ── تشغيل الجدولة بعد تحميل DOM ──────────────────────────────────────────
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', _scheduleHeavy);
  } else {
    _scheduleHeavy();
  }

  console.info('[Loader] ✓ Smart loader initialized — lazy loading enabled');
}());
