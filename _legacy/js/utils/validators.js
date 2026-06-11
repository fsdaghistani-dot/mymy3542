/**
 * Validation Utilities
 * Handles form validation and data sanitization
 */

(function() {
  'use strict';

  const Validators = {
    /**
     * Validate phone number (Saudi format)
     * @param {string} phone - Phone number
     * @returns {boolean}
     */
    isValidPhone: function(phone) {
      if (!phone || typeof phone !== 'string') {
        return false;
      }
      
      // Remove spaces and dashes only (keep leading digits intact)
      const cleaned = phone.replace(/[\s\-]/g, '');
      
      // Saudi mobile: 05XXXXXXXX (10 digits) or +9665XXXXXXXX (12 chars)
      return /^05[0-9]{8}$/.test(cleaned) || /^\+9665[0-9]{8}$/.test(cleaned);
    },

    /**
     * Validate IBAN (Saudi IBAN)
     * @param {string} iban - IBAN to validate
     * @returns {boolean}
     */
    isValidIBAN: function(iban) {
      if (!iban || typeof iban !== 'string') {
        return false;
      }
      
      // Saudi IBAN format: SA + 22 digits = 24 chars total
      const ibanPattern = /^SA[0-9]{22}$/;
      return ibanPattern.test(iban.replace(/\s/g, ''));
    },

    /**
     * Validate email
     * @param {string} email - Email to validate
     * @returns {boolean}
     */
    isValidEmail: function(email) {
      if (!email || typeof email !== 'string') {
        return false;
      }
      
      const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      return emailPattern.test(email);
    },

    /**
     * Validate number is positive
     * @param {number} num - Number to validate
     * @returns {boolean}
     */
    isPositiveNumber: function(num) {
      const n = parseFloat(num);
      return !isNaN(n) && n > 0;
    },

    /**
     * Validate number is in range
     * @param {number} num - Number to validate
     * @param {number} min - Minimum value
     * @param {number} max - Maximum value
     * @returns {boolean}
     */
    isInRange: function(num, min, max) {
      const n = parseFloat(num);
      return !isNaN(n) && n >= min && n <= max;
    },

    /**
     * Validate item dimensions
     * @param {number} width - Width in mm
     * @param {number} height - Height in mm
     * @returns {boolean}
     */
    isValidDimension: function(width, height) {
      const w = parseFloat(width);
      const h = parseFloat(height);
      
      return !isNaN(w) && !isNaN(h) &&
             w >= 100 && w <= 5000 &&
             h >= 100 && h <= 3000;
    },

    /**
     * Validate field not empty
     * @param {any} value - Value to validate
     * @returns {boolean}
     */
    isNotEmpty: function(value) {
      if (value === null || value === undefined) {
        return false;
      }
      
      if (typeof value === 'string') {
        return value.trim().length > 0;
      }
      
      if (Array.isArray(value)) {
        return value.length > 0;
      }
      
      return true;
    },

    /**
     * Sanitize string input — حماية كاملة من XSS
     * يُشفِّر جميع الحروف الخطرة بدلاً من حذفها فقط
     * @param {string} input - String to sanitize
     * @returns {string} HTML-encoded safe string
     */
    sanitizeString: function(input) {
      if (typeof input !== 'string') {
        return '';
      }

      return input
        .replace(/&/g,  '&amp;')   // يجب أن يكون أولاً
        .replace(/</g,  '&lt;')
        .replace(/>/g,  '&gt;')
        .replace(/"/g,  '&quot;')
        .replace(/'/g,  '&#x27;')
        .replace(/\//g, '&#x2F;')  // يمنع إغلاق العلامات
        .trim();
    },

    /**
     * Sanitize string for use in HTML attributes
     * @param {string} input
     * @returns {string}
     */
    sanitizeAttr: function(input) {
      if (typeof input !== 'string') return '';
      return input
        .replace(/&/g,  '&amp;')
        .replace(/</g,  '&lt;')
        .replace(/>/g,  '&gt;')
        .replace(/"/g,  '&quot;')
        .replace(/'/g,  '&#x27;')
        .trim();
    },

    /**
     * Sanitize for safe text content (textContent only — no HTML)
     * الأسلم: استخدم textContent بدلاً من innerHTML دائماً
     * @param {string} input
     * @returns {string}
     */
    sanitizeText: function(input) {
      if (typeof input !== 'string') return '';
      return input.trim();
    },

    /**
     * Sanitize number input
     * @param {any} input - Input to sanitize
     * @param {number} decimals - Decimal places allowed
     * @returns {number} Sanitized number
     */
    sanitizeNumber: function(input, decimals = 2) {
      let num = parseFloat(input);
      
      if (isNaN(num)) {
        return 0;
      }
      
      return parseFloat(num.toFixed(decimals));
    },

    /**
     * Validate entire form object
     * @param {object} data - Form data
     * @param {object} rules - Validation rules
     * @returns {object} Validation errors
     */
    validateForm: function(data, rules) {
      const errors = {};
      
      for (const field in rules) {
        const rule = rules[field];
        const value = data[field];
        
        if (rule.required && !this.isNotEmpty(value)) {
          errors[field] = 'هذا الحقل مطلوب';
          continue;
        }
        
        if (value && rule.type === 'email' && !this.isValidEmail(value)) {
          errors[field] = 'بريد إلكتروني غير صحيح';
        }
        
        if (value && rule.type === 'phone' && !this.isValidPhone(value)) {
          errors[field] = 'رقم هاتف غير صحيح';
        }
        
        if (value && rule.type === 'iban' && !this.isValidIBAN(value)) {
          errors[field] = 'IBAN غير صحيح';
        }
        
        if (value && rule.minLength && value.length < rule.minLength) {
          errors[field] = `يجب أن يكون الحد الأدنى ${rule.minLength} أحرف`;
        }
        
        if (value && rule.maxLength && value.length > rule.maxLength) {
          errors[field] = `يجب ألا يتجاوز ${rule.maxLength} أحرف`;
        }
        
        if (value && rule.pattern && !rule.pattern.test(value)) {
          errors[field] = 'الصيغة غير صحيحة';
        }
      }
      
      return errors;
    }
  };

  // Register with APP namespace
  if (window.APP && typeof window.APP.register === 'function') {
    window.APP.register('Validators', Validators);
  } else {
    window.Validators = Validators;
  }

  console.info('✓ Validators loaded');

})();
