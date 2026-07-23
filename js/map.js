/**
 * =============================================================
 *  map.js — الخريطة العالمية التفاعلية لعرض توزيع الزوار جغرافيًا
 *  تعتمد على مكتبة jsVectorMap مفتوحة المصدر (تُحمَّل من CDN)
 * =============================================================
 */

const WorldMap = (() => {
  let mapInstance = null;
  let countryDataMap = {}; // تخزين بيانات كل دولة بمفتاح كود ISO للوصول السريع

  /**
   * تهيئة الخريطة العالمية داخل الحاوية المحددة
   * @param {string} containerId - معرّف عنصر HTML الحاوي للخريطة
   * @param {Function} onCountryClick - دالة تُستدعى عند الضغط على أي دولة
   */
  function initMap(containerId, onCountryClick) {
    if (typeof jsVectorMap === "undefined") {
      console.error("مكتبة jsVectorMap غير محمّلة بعد.");
      return;
    }

    mapInstance = new jsVectorMap({
      selector: `#${containerId}`,
      map: "world",
      backgroundColor: "transparent",
      zoomButtons: true,
      zoomOnScroll: true,
      showTooltip: true,
      regionStyle: {
        initial: { fill: "#2A3352", stroke: "#0A0E17", strokeWidth: 0.6 },
        hover: { fill: "#C9A227", cursor: "pointer" },
        selected: { fill: "#C9A227" },
      },
      series: {
        regions: [
          {
            attribute: "fill",
            scale: ["#33395B", "#C9A227"],
            values: {},
            normalizeFunction: "polynomial",
          },
        ],
      },
      onRegionTooltipShow: (event, tooltip, code) => {
        const info = countryDataMap[code];
        if (info) {
          tooltip.text(`${info.countryName} — ${Utils.formatNumber(info.visitors)} زائر`, true);
        }
      },
      onRegionClick: (event, code) => {
        const info = countryDataMap[code];
        if (info && typeof onCountryClick === "function") {
          onCountryClick(info);
        }
      },
    });
  }

  /**
   * تحديث ألوان وبيانات الخريطة بناءً على قائمة بيانات الدول القادمة من GA4
   * @param {Array<Object>} countries - كل عنصر يحتوي على countryCode, countryName, visitors...
   */
  function updateMapData(countries) {
    countryDataMap = {};
    const values = {};

    countries.forEach((c) => {
      if (!c.countryCode) return;
      const code = c.countryCode.toUpperCase();
      countryDataMap[code] = c;
      values[code] = c.visitors;
    });

    if (mapInstance) {
      mapInstance.series.regions[0].setValues(values);
    }
  }

  /**
   * تكبير الخريطة
   */
  function zoomIn() {
    if (mapInstance) mapInstance.setScale(mapInstance.scale * 1.4, undefined, undefined, true);
  }

  /**
   * تصغير الخريطة
   */
  function zoomOut() {
    if (mapInstance) mapInstance.setScale(mapInstance.scale / 1.4, undefined, undefined, true);
  }

  /**
   * إعادة تعيين مستوى التكبير الافتراضي
   */
  function resetZoom() {
    if (mapInstance) mapInstance.reset();
  }

  return {
    initMap,
    updateMapData,
    zoomIn,
    zoomOut,
    resetZoom,
  };
})();
