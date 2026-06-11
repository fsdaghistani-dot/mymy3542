/* ============================================================================
   helpers.js — دوال مشتركة للوصف والنماذج
   ============================================================================ */
(function () {
  'use strict';

  const SYS_DESC = {
    sliding: 'نافذة سحاب', casement: 'نافذة مفصلي', pushout: 'نافذة دفع خارجي',
    fixed: 'نافذة ثابت', divided: 'نافذة مقسّمة', door: 'باب مفصلي',
    handrail: 'درابزين بلكونة', structure: 'واجهة استراكشر', curtainwall: 'واجهة كارتن وول',
  };

  const PRICE_SUGGEST = {
    sliding: 320, casement: 360, pushout: 380, fixed: 290, divided: 410,
    door: 430, handrail: 280, structure: 850, curtainwall: 950,
  };

  function colorsText(colorOut, colorIn) {
    if (colorOut && colorIn) return colorOut === colorIn ? 'لون ' + colorOut : 'لون خارجي ' + colorOut + ' وداخلي ' + colorIn;
    if (colorOut) return 'لون خارجي ' + colorOut;
    if (colorIn) return 'لون داخلي ' + colorIn;
    return '';
  }

  function buildWorkshopDescription(opts) {
    const sys = SYS_DESC[opts.sysId] || 'نظام ألومنيوم';
    const glassLabel = (opts.glassEnabled ? 'زجاج مزدوج عازل' : 'زجاج سنجل قياسي')
      + (opts.glassType ? ' (' + opts.glassType + ')' : '');
    const w = Number(opts.width) || 0;
    const h = Number(opts.height) || 0;
    const dims = w > 0 && h > 0 ? 'أبعاد ' + w + '×' + h + ' سم' : '';
    const divs = Number(opts.divs) || 1;
    const dir = opts.divDir === 'H' ? 'أفقي' : 'عمودي';
    const dv = divs > 1 ? 'مع ' + divs + ' تقسيمات ' + dir : '';
    const clr = colorsText(opts.colorOut, opts.colorIn);
    return ('توريد وتركيب ' + sys + ' ' + glassLabel + ' ' + dims + ' ' + dv + (clr ? ' ' + clr : ''))
      .replace(/\s+/g, ' ').trim() + '، جودة تصنيع عالية ومقاومة للتسرب.';
  }

  window.AppHelpers = { SYS_DESC, PRICE_SUGGEST, colorsText, buildWorkshopDescription };
})();
