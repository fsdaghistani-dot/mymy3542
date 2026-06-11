/**
 * Unit Normalization Fix v2
 * FIX: استبدال setTimeout العشوائي بـ event-driven approach
 * يصلح مشكلة الوحدة في الفاتورة والقص
 */
(function () {
  'use strict';

  function resolveUnit(unit) {
    if (!window.Manufacturing) return null;
    var units = window.Manufacturing.UNITS;
    if (!unit) return units[0];
    if (typeof unit === 'object' && unit.id) {
      return units.find(function (u) { return u.id === unit.id; }) || units[0];
    }
    if (typeof unit === 'string') {
      return units.find(function (u) { return u.id === unit; }) || units[0];
    }
    return units[0];
  }

  function normalizeAllItems() {
    if (!window.Calculator || !window.Manufacturing) return;
    try {
      var items = window.Calculator.getItems();
      items.forEach(function (item) {
        var resolved = resolveUnit(item.unit);
        var updates = {};
        if (resolved && (!item.unit || typeof item.unit !== 'object' || item.unit.id !== resolved.id)) {
          updates.unit = resolved;
        }
        if (item.divDir === undefined || item.divDir === null) updates.divDir = 'V';
        if (item.divs === undefined || item.divs === null) updates.divs = 1;
        if (Object.keys(updates).length > 0) {
          window.Calculator.updateItem(item.id, updates);
        }
      });
    } catch (e) { /* تجاهل الأخطاء */ }
  }

  function patchCalculatorAddItem() {
    if (!window.Calculator || window.Calculator._unitFixed) return;
    var origAdd = window.Calculator.addItem;
    window.Calculator.addItem = function (data) {
      if (data && window.Manufacturing) {
        data = Object.assign({}, data);
        data.unit = resolveUnit(data.unit);
        if (!data.divDir) data.divDir = 'V';
        if (!data.divs) data.divs = 1;
      }
      return origAdd.call(this, data);
    };
    window.Calculator._unitFixed = true;
  }

  function patchCalculatorUpdateItem() {
    if (!window.Calculator || window.Calculator._updateFixed) return;
    var origUpdate = window.Calculator.updateItem;
    window.Calculator.updateItem = function (id, data) {
      if (data && data.unit !== undefined && window.Manufacturing) {
        data = Object.assign({}, data);
        data.unit = resolveUnit(data.unit);
      }
      return origUpdate.call(this, id, data);
    };
    window.Calculator._updateFixed = true;
  }

  function applyFixes() {
    if (window._unitNormApplied) return;
    if (!window.Calculator || !window.Manufacturing) return;
    window._unitNormApplied = true;
    patchCalculatorAddItem();
    patchCalculatorUpdateItem();
    normalizeAllItems();
    if (window.UI && window.UI.renderItemsTable) {
      window.UI.renderItemsTable();
      if (window.UI.updatePreview) window.UI.updatePreview();
    }
  }

  // runOnAppReady معرّفة عالمياً في namespace.js — لا حاجة لإعادة تعريفها هنا
  runOnAppReady(applyFixes);

})();
