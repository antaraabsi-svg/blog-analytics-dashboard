/**
 * =============================================================
 *  charts.js — إنشاء وتحديث جميع الرسوم البيانية باستخدام Chart.js
 * =============================================================
 */

const Charts = (() => {
  // تخزين مرجعي لكل رسم بياني حتى يمكن تحديثه أو إتلافه لاحقًا
  const chartInstances = {};

  /**
   * إرجاع ألوان الهوية البصرية للرسوم البيانية بناءً على وضع العرض الحالي
   * @returns {Object}
   */
  function getPalette() {
    const isDark = document.documentElement.classList.contains("dark-mode");
    return {
      gold: "#C9A227",
      teal: "#2DD4BF",
      rose: "#E85D75",
      indigo: "#6366F1",
      amber: "#F59E0B",
      grid: isDark ? "rgba(232,234,240,0.08)" : "rgba(15,23,42,0.08)",
      text: isDark ? "#B7BDD0" : "#5B6172",
      palette: ["#C9A227", "#2DD4BF", "#6366F1", "#E85D75", "#F59E0B", "#34D399", "#818CF8", "#F472B6"],
    };
  }

  /**
   * إتلاف رسم بياني سابق قبل إعادة رسمه لتفادي تراكم الذاكرة
   * @param {string} canvasId
   */
  function destroyIfExists(canvasId) {
    if (chartInstances[canvasId]) {
      chartInstances[canvasId].destroy();
      delete chartInstances[canvasId];
    }
  }

  /**
   * إعدادات مشتركة لكل الرسوم لضمان اتساق الهوية البصرية
   */
  function baseOptions(extra = {}) {
    const p = getPalette();
    return Object.assign(
      {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { mode: "index", intersect: false },
        plugins: {
          legend: {
            labels: { color: p.text, font: { family: "IBM Plex Sans Arabic", size: 12 }, usePointStyle: true },
            rtl: true,
          },
          tooltip: {
            rtl: true,
            titleFont: { family: "IBM Plex Sans Arabic" },
            bodyFont: { family: "IBM Plex Sans Arabic" },
            backgroundColor: "#1A2036",
            padding: 10,
            cornerRadius: 8,
          },
        },
        scales: {
          x: { ticks: { color: p.text, font: { family: "IBM Plex Sans Arabic" } }, grid: { color: p.grid } },
          y: { ticks: { color: p.text, font: { family: "IBM Plex Sans Arabic" } }, grid: { color: p.grid }, beginAtZero: true },
        },
      },
      extra
    );
  }

  /**
   * رسم بياني خطي عام (يُستخدم لليومي/الأسبوعي/الشهري/المستخدمين الجدد)
   * @param {string} canvasId
   * @param {Array<string>} labels
   * @param {Array<{label:string, data:Array<number>, color:string}>} datasets
   */
  function renderLineChart(canvasId, labels, datasets) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    destroyIfExists(canvasId);
    const p = getPalette();

    chartInstances[canvasId] = new Chart(ctx, {
      type: "line",
      data: {
        labels,
        datasets: datasets.map((ds, i) => ({
          label: ds.label,
          data: ds.data,
          borderColor: ds.color || p.palette[i % p.palette.length],
          backgroundColor: hexToRgba(ds.color || p.palette[i % p.palette.length], 0.12),
          fill: true,
          tension: 0.35,
          pointRadius: 2,
          pointHoverRadius: 5,
          borderWidth: 2.5,
        })),
      },
      options: baseOptions(),
    });
  }

  /**
   * رسم بياني أعمدة (يُستخدم للصفحات الأكثر مشاهدة والمدن)
   */
  function renderBarChart(canvasId, labels, dataValues, colorKey = "teal", horizontal = true) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    destroyIfExists(canvasId);
    const p = getPalette();

    chartInstances[canvasId] = new Chart(ctx, {
      type: "bar",
      data: {
        labels,
        datasets: [
          {
            label: "عدد الزوار",
            data: dataValues,
            backgroundColor: hexToRgba(p[colorKey] || p.teal, 0.75),
            borderRadius: 6,
            barThickness: 16,
          },
        ],
      },
      options: baseOptions({
        indexAxis: horizontal ? "y" : "x",
        plugins: { legend: { display: false } },
      }),
    });
  }

  /**
   * رسم بياني دائري (Doughnut) — يُستخدم لمصادر الزيارات والأجهزة والمتصفحات
   */
  function renderDoughnutChart(canvasId, labels, dataValues) {
    const ctx = document.getElementById(canvasId);
    if (!ctx) return;
    destroyIfExists(canvasId);
    const p = getPalette();

    chartInstances[canvasId] = new Chart(ctx, {
      type: "doughnut",
      data: {
        labels,
        datasets: [
          {
            data: dataValues,
            backgroundColor: p.palette,
            borderColor: "transparent",
            hoverOffset: 8,
          },
        ],
      },
      options: baseOptions({
        cutout: "68%",
        scales: {},
      }),
    });
  }

  /**
   * تحويل لون Hex إلى صيغة rgba مع درجة شفافية محددة
   * @param {string} hex
   * @param {number} alpha
   * @returns {string}
   */
  function hexToRgba(hex, alpha = 1) {
    const clean = hex.replace("#", "");
    const bigint = parseInt(clean, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  /**
   * إعادة رسم جميع الرسوم البيانية الحالية (تُستخدم عند تبديل الوضع الليلي)
   */
  function refreshAllForTheme() {
    Object.keys(chartInstances).forEach((id) => {
      const chart = chartInstances[id];
      const p = getPalette();
      if (chart.options.scales?.x) chart.options.scales.x.ticks.color = p.text;
      if (chart.options.scales?.y) chart.options.scales.y.ticks.color = p.text;
      if (chart.options.plugins?.legend?.labels) chart.options.plugins.legend.labels.color = p.text;
      chart.update();
    });
  }

  return {
    renderLineChart,
    renderBarChart,
    renderDoughnutChart,
    refreshAllForTheme,
    destroyIfExists,
  };
})();
