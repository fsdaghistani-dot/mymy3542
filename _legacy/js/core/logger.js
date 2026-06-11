/**
 * Centralized Logger
 * Provides consistent error handling and logging throughout the app
 */

(function() {
  'use strict';

  const Logger = {
    // Log levels
    LEVELS: {
      DEBUG: 0,
      INFO: 1,
      WARN: 2,
      ERROR: 3,
      CRITICAL: 4
    },

    // الكشف التلقائي عن البيئة: DEBUG في التطوير، WARN في الإنتاج
    currentLevel: (
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1'
    ) ? 0 : 2, // 0=DEBUG في التطوير | 2=WARN في الإنتاج

    /**
     * Set the logging level
     * @param {number} level - Log level
     */
    setLevel: function(level) {
      this.currentLevel = level;
      console.info(`Logger level set to: ${Object.keys(this.LEVELS).find(k => this.LEVELS[k] === level)}`);
    },

    /**
     * Debug level logging
     */
    debug: function(message, data = null) {
      if (this.currentLevel <= this.LEVELS.DEBUG) {
        console.log(`🔵 [DEBUG] ${message}`, data ?? '');
      }
    },

    /**
     * Info level logging
     */
    info: function(message, data = null) {
      if (this.currentLevel <= this.LEVELS.INFO) {
        console.info(`🟢 [INFO] ${message}`, data ?? '');
      }
    },

    /**
     * Warning level logging
     */
    warn: function(message, data = null) {
      if (this.currentLevel <= this.LEVELS.WARN) {
        console.warn(`🟡 [WARN] ${message}`, data ?? '');
      }
    },

    /**
     * Error level logging
     */
    error: function(message, error = null) {
      if (this.currentLevel <= this.LEVELS.ERROR) {
        console.error(`🔴 [ERROR] ${message}`, error || '');
        this.trackError(message, error);
      }
    },

    /**
     * Critical level logging
     */
    critical: function(message, error = null) {
      if (this.currentLevel <= this.LEVELS.CRITICAL) {
        console.error(`🔥 [CRITICAL] ${message}`, error || '');
        this.trackError(message, error);
        // In production, could send to error tracking service
      }
    },

    /**
     * Log performance metrics
     */
    performance: function(label, duration) {
      console.info(`⏱️ [PERFORMANCE] ${label}: ${duration}ms`);
    },

    /**
     * Log user actions (for analytics)
     */
    action: function(action, data = null) {
      console.log(`👤 [ACTION] ${action}`, data || '');
    },

    /**
     * Track errors for debugging
     */
    trackError: function(message, error) {
      // Store error info locally for debugging
      try {
        const errorLog = {
          timestamp: new Date().toISOString(),
          message: message,
          error: error ? error.toString() : null,
          stack: error ? error.stack : null,
          url: window.location.href,
          userAgent: navigator.userAgent
        };

        // Save to localStorage (limited entries)
        const key = 'app_error_log';
        let logs = [];
        try {
          const stored = localStorage.getItem(key);
          if (stored) {
            logs = JSON.parse(stored);
          }
        } catch (e) {
          // Ignore localStorage errors
        }

        logs.push(errorLog);
        
        // Keep only last 10 errors
        if (logs.length > 10) {
          logs = logs.slice(-10);
        }

        try {
          localStorage.setItem(key, JSON.stringify(logs));
        } catch (e) {
          // Ignore localStorage errors
        }
      } catch (e) {
        // Fail silently
      }
    },

    /**
     * Get stored error logs
     */
    getErrorLogs: function() {
      try {
        const logs = localStorage.getItem('app_error_log');
        return logs ? JSON.parse(logs) : [];
      } catch (e) {
        return [];
      }
    },

    /**
     * Clear error logs
     */
    clearErrorLogs: function() {
      try {
        localStorage.removeItem('app_error_log');
        this.info('Error logs cleared');
      } catch (e) {
        // Ignore
      }
    },

    /**
     * Export logs for debugging
     */
    exportLogs: function() {
      return {
        timestamp: new Date().toISOString(),
        errors: this.getErrorLogs(),
        userAgent: navigator.userAgent,
        url: window.location.href
      };
    }
  };

  // Register with APP namespace
  if (window.APP && typeof window.APP.register === 'function') {
    window.APP.register('Logger', Logger);
  } else {
    window.Logger = Logger;
  }

  // Global error handler
  window.addEventListener('error', function(event) {
    Logger.error(`Global error caught: ${event.message}`, event.error);
  });

  // Unhandled promise rejection handler
  window.addEventListener('unhandledrejection', function(event) {
    Logger.error(`Unhandled promise rejection: ${event.reason}`, event.reason);
  });

  console.info('✓ Logger loaded and ready');

})();
