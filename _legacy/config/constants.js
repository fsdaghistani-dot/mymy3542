/**
 * Application Constants
 * Centralized configuration and magic numbers
 */

(function() {
  'use strict';

  const CONSTANTS = {
    // Application metadata
    APP_NAME: 'حاسبة الألومنيوم والنوافذ',
    APP_VERSION: '11.1.0',
    APP_LANG: 'ar',
    APP_DIR: 'rtl',

    // Storage keys — مصدر الحقيقة الوحيد هو AppStorage.KEYS في storage-manager.js
    // هذه القيم محدّثة لتتطابق معه وتمنع تعارض البيانات
    STORAGE: {
      AUTO_SAVE_KEY: 'quoteAutoSave_v1',   // يجب أن يطابق AppStorage.KEYS.AUTO_SAVE
      PROJECTS_KEY: 'saved-projects',       // يجب أن يطابق AppStorage.KEYS.PROJECTS
      INVENTORY_KEY: 'inventory',
      SETTINGS_KEY: 'appSettings',
      QUOTE_DRAFT_KEY: 'quoteDraft',
      LAST_USED_KEY: 'lastUsed'
    },

    // UI constants
    UI: {
      MODAL_ANIMATION_DURATION: 300,
      TOAST_DURATION: 3000,
      DEBOUNCE_DELAY: 500,
      TABLE_PAGE_SIZE: 10,
      MAX_ITEMS_PER_QUOTE: 100
    },

    // Calculations
    CALCULATIONS: {
      TAX_RATE: 0.15,
      MIN_PROFIT_MARGIN: 0.10,
      DEFAULT_DISCOUNT: 0,
      ROUNDING_DECIMAL: 2
    },

    // Units
    UNITS: {
      MM: 'mm',
      CM: 'cm',
      M: 'm',
      KG: 'kg',
      PIECE: 'حبة',
      SQUARE_METER: 'م²'
    },

    // Error messages
    ERRORS: {
      INVALID_INPUT: 'الإدخال غير صحيح',
      EMPTY_FIELD: 'الحقل مطلوب',
      INVALID_PHONE: 'رقم الهاتف غير صحيح',
      INVALID_IBAN: 'IBAN غير صحيح',
      STORAGE_FULL: 'المتجر ممتلئ',
      NETWORK_ERROR: 'خطأ في الاتصال',
      UNKNOWN_ERROR: 'حدث خطأ غير متوقع'
    },

    // Success messages
    SUCCESS: {
      SAVED: 'تم الحفظ بنجاح',
      DELETED: 'تم الحذف بنجاح',
      UPDATED: 'تم التحديث بنجاح',
      CREATED: 'تم الإنشاء بنجاح'
    },

    // Validation rules
    VALIDATION: {
      PHONE_PATTERN: /^[0-9+\-\s()]*$/,
      IBAN_PATTERN: /^SA[0-9]{22}$/,
      EMAIL_PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
      MIN_ITEM_WIDTH: 100,
      MAX_ITEM_WIDTH: 5000,
      MIN_ITEM_HEIGHT: 100,
      MAX_ITEM_HEIGHT: 3000
    },

    // Time constants
    TIME: {
      SECOND: 1000,
      MINUTE: 60 * 1000,
      HOUR: 60 * 60 * 1000,
      DAY: 24 * 60 * 60 * 1000
    },

    // Keyboard codes
    KEYS: {
      ENTER: 13,
      ESCAPE: 27,
      TAB: 9,
      CTRL_S: { ctrl: true, key: 'S' },
      CTRL_P: { ctrl: true, key: 'P' },
      CTRL_N: { ctrl: true, key: 'N' }
    }
  };

  // Freeze constants to prevent modification
  Object.freeze(CONSTANTS);
  Object.freeze(CONSTANTS.STORAGE);
  Object.freeze(CONSTANTS.UI);
  Object.freeze(CONSTANTS.CALCULATIONS);
  Object.freeze(CONSTANTS.UNITS);
  Object.freeze(CONSTANTS.ERRORS);
  Object.freeze(CONSTANTS.SUCCESS);
  Object.freeze(CONSTANTS.VALIDATION);
  Object.freeze(CONSTANTS.TIME);
  Object.freeze(CONSTANTS.KEYS);

  // Register with APP namespace
  if (window.APP && typeof window.APP.register === 'function') {
    window.APP.register('CONSTANTS', CONSTANTS);
  } else {
    // Fallback if APP not loaded yet
    window.CONSTANTS = CONSTANTS;
  }

  console.info('✓ Constants loaded');

})();
