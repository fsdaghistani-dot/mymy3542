/**
 * Utility Functions for Formatting
 * Handles number, currency, and date formatting
 */

(function() {
  'use strict';

  const Formatters = {
    /**
     * Format number with specified decimal places
     * @param {number} num - Number to format
     * @param {number} decimals - Decimal places (default: 2)
     * @returns {string} Formatted number
     */
    formatNumber: function(num, decimals = 2) {
      if (typeof num !== 'number' || isNaN(num)) {
        return '0';
      }
      return num.toFixed(decimals);
    },

    /**
     * Format currency (Saudi Riyal)
     * @param {number} amount - Amount to format
     * @returns {string} Formatted currency
     */
    formatCurrency: function(amount) {
      if (typeof amount !== 'number' || isNaN(amount)) {
        return '0 ر.س';
      }
      return this.formatNumber(amount, 2) + ' ر.س';
    },

    /**
     * Format area measurement
     * @param {number} area - Area in cm²
     * @returns {string} Formatted area
     */
    formatArea: function(area) {
      if (typeof area !== 'number' || isNaN(area)) {
        return '0 سم²';
      }
      
      if (area < 10000) {
        return this.formatNumber(area, 2) + ' سم²';
      } else if (area < 1000000) {
        return this.formatNumber(area / 10000, 2) + ' م²';
      } else {
        return this.formatNumber(area / 1000000, 2) + ' كم²';
      }
    },

    /**
     * Format dimension (length/width)
     * @param {number} mm - Dimension in millimeters
     * @returns {string} Formatted dimension
     */
    formatDimension: function(mm) {
      if (typeof mm !== 'number' || isNaN(mm)) {
        return '0 سم';
      }
      return this.formatNumber(mm / 10, 2) + ' سم';
    },

    /**
     * Format weight
     * @param {number} kg - Weight in kilograms
     * @returns {string} Formatted weight
     */
    formatWeight: function(kg) {
      if (typeof kg !== 'number' || isNaN(kg)) {
        return '0 كجم';
      }
      
      if (kg < 1000) {
        return this.formatNumber(kg, 2) + ' كجم';
      } else {
        return this.formatNumber(kg / 1000, 2) + ' طن';
      }
    },

    /**
     * Format percentage
     * @param {number} value - Value as decimal (e.g., 0.15 for 15%)
     * @returns {string} Formatted percentage
     */
    formatPercentage: function(value) {
      if (typeof value !== 'number' || isNaN(value)) {
        return '0%';
      }
      return this.formatNumber(value * 100, 1) + '%';
    },

    /**
     * Format date
     * @param {Date|string} date - Date to format
     * @returns {string} Formatted date (DD/MM/YYYY)
     */
    formatDate: function(date) {
      if (!date) {
        return '';
      }
      
      if (typeof date === 'string') {
        date = new Date(date);
      }
      
      if (isNaN(date.getTime())) {
        return '';
      }

      const day = String(date.getDate()).padStart(2, '0');
      const month = String(date.getMonth() + 1).padStart(2, '0');
      const year = date.getFullYear();
      
      return `${day}/${month}/${year}`;
    },

    /**
     * Format time
     * @param {Date|string} date - Date/time to format
     * @returns {string} Formatted time (HH:MM:SS)
     */
    formatTime: function(date) {
      if (!date) {
        return '';
      }
      
      if (typeof date === 'string') {
        date = new Date(date);
      }
      
      if (isNaN(date.getTime())) {
        return '';
      }

      const hours = String(date.getHours()).padStart(2, '0');
      const minutes = String(date.getMinutes()).padStart(2, '0');
      const seconds = String(date.getSeconds()).padStart(2, '0');
      
      return `${hours}:${minutes}:${seconds}`;
    },

    /**
     * Format date and time
     * @param {Date|string} date - Date to format
     * @returns {string} Formatted date and time
     */
    formatDateTime: function(date) {
      return this.formatDate(date) + ' ' + this.formatTime(date);
    },

    /**
     * Format phone number
     * @param {string} phone - Phone number
     * @returns {string} Formatted phone number
     */
    formatPhone: function(phone) {
      if (!phone) return '';
      
      phone = phone.replace(/\D/g, '');
      
      if (phone.length === 9) {
        return '0' + phone;
      } else if (phone.length === 10) {
        return phone.substring(0, 3) + ' ' + phone.substring(3);
      }
      
      return phone;
    }
  };

  // Register with APP namespace
  if (window.APP && typeof window.APP.register === 'function') {
    window.APP.register('Formatters', Formatters);
  } else {
    window.Formatters = Formatters;
  }

  console.info('✓ Formatters loaded');

})();
