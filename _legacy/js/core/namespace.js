/**
 * Global Namespace Organization
 * Centralizes all global objects under window.APP
 * Provides backward compatibility with existing code
 */

(function() {
  'use strict';

  // Create main APP namespace
  window.APP = window.APP || {
    _modules: {},
    _version: '1.0.0',
    _initialized: false,

    /**
     * Register a module with the app
     * @param {string} name - Module name
     * @param {object} module - Module object
     */
    register: function(name, module) {
      if (this._modules[name]) {
        console.warn(`Module "${name}" is already registered`);
        return;
      }
      this._modules[name] = module;
      
      // Backward compatibility - attach to window.APP
      this[name] = module;
      
      console.info(`✓ Module registered: ${name}`);
    },

    /**
     * Get a registered module
     * @param {string} name - Module name
     * @returns {object|null} Module or null if not found
     */
    get: function(name) {
      if (!this._modules[name]) {
        console.warn(`Module "${name}" not found`);
        return null;
      }
      return this._modules[name];
    },

    /**
     * Check if module exists
     * @param {string} name - Module name
     * @returns {boolean}
     */
    has: function(name) {
      return !!this._modules[name];
    },

    /**
     * List all registered modules
     * @returns {string[]} Array of module names
     */
    list: function() {
      return Object.keys(this._modules);
    },

    /**
     * Initialize the application
     */
    init: function() {
      if (this._initialized) {
        console.warn('APP already initialized');
        return;
      }

      console.info('🚀 Initializing APP...');
      console.info(`📦 Modules loaded: ${this.list().join(', ')}`);
      
      this._initialized = true;
      console.info('✅ APP initialized successfully');
    }
  };

  // Keep backward compatibility references
  // These will be properly initialized when modules load
  window.APP.Calculator = null;
  window.APP.Manufacturing = null;
  window.APP.UI = null;
  window.APP.Utils = null;
  window.APP.AppStorage = null;
  window.APP.ProjectsManager = null;
  window.APP.GlassSystem = null;
  window.APP.CutEnhancements = null;
  window.APP.UXEnhancements = null;

  // Export for ES6 modules (if needed in future)
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = window.APP;
  }

})();

// ─── Global runOnAppReady ────────────────────────────────────────────────────
// يُشغّل الـ callback عند إطلاق 'appReady'، أو فوراً إن كان قد أُطلق مسبقاً.
// متاح لجميع الملفات لأنه يُحمَّل أولاً.
window.runOnAppReady = function(callback) {
  if (typeof callback !== 'function') return;
  window.addEventListener('appReady', callback);
  if (window.appReadyFired) {
    try { callback(); } catch(e) { console.error('runOnAppReady error:', e); }
  }
};
