/**
 * =============================================================
 *  main.js — نقطة انطلاق التطبيق: تهيئة الواجهة، ربط الأحداث،
 *  وتنسيق عملية عرض البيانات القادمة من dashboard.js في DOM
 * =============================================================
 */

/**
 * خدمة تنبيهات بسيطة (Toast) لعرض رسائل النجاح/الخطأ للمستخدم
 */
const NotificationService = (() => {
  function show(message, type = "info", duration = 4000) {
    const container = document.getElementById("toast-container");
    if (!container) return;

    const toast = document.createElement("div");
    toast.className = `toast toast--${type}`;
    toast.setAttribute("role", "status");
    Utils.setSafeText(toast, message);
    container.appendChild(toast);

    requestAnimationFrame(() => toast.classList.add("toast--visible"));

    setTimeout(() => {
      toast.classList.remove("toast--visible");
      setTimeout(() => toast.remove(), 300);
    }, duration);
  }
  return { show };
})();

const App = (() => {
  let autoRefreshTimer = null;
  let currentPage = { countries: 1, cities: 1 };

  /**
   * نقطة الدخول الرئيسية — تُستدعى بعد تحميل الصفحة بالكامل
   */
  function init() {
    applySavedSettings();
    bindStaticEvents();
    Utils.setSafeText(document.getElementById("app-name-label"), CONFIG.APP.NAME);

    const signInBtn = document.getElementById("btn-sign-in");
    if (signInBtn) signInBtn.addEventListener("click", handleSignIn);
  }

  /**
   * معالجة الضغط على زر "تسجيل الدخول عبر Google"
   */
  async function handleSignIn() {
    const btn = document.getElementById("btn-sign-in");
    setButtonLoading(btn, true, "جارٍ تسجيل الدخول...");
    try {
      await AnalyticsAPI.signIn();
      document.getElementById("login-screen").classList.add("hidden");
      document.getElementById("app-shell").classList.remove("hidden");
      NotificationService.show("تم تسجيل الدخول بنجاح، جارٍ تحميل البيانات...", "success");
      await loadAllDashboardData();
      startAutoRefresh();
    } catch (err) {
      console.error(err);
      NotificationService.show("تعذّر تسجيل الدخول: تحقق من إعدادات config.js", "error");
    } finally {
      setButtonLoading(btn, false, "تسجيل الدخول عبر Google");
    }
  }

  /**
   * تفعيل/تعطيل حالة التحميل على زر معيّن
   */
  function setButtonLoading(btn, isLoading, label) {
    if (!btn) return;
    btn.disabled = isLoading;
    Utils.setSafeText(btn, label);
  }

  /**
   * ربط الأحداث الثابتة في الصفحة (الفلاتر، الوضع الليلي، القائمة الجانبية، التصدير...)
   */
  function bindStaticEvents() {
    // فتح/إغلاق القائمة الجانبية على الجوال
    document.getElementById("btn-toggle-sidebar")?.addEventListener("click", () => {
      document.getElementById("sidebar").classList.toggle("sidebar--open");
    });

    // تبديل الوضع الليلي
    document.getElementById("btn-toggle-theme")?.addEventListener("click", toggleDarkMode);

    // فتح لوحة الإعدادات
    document.getElementById("btn-open-settings")?.addEventListener("click", () => {
      document.getElementById("settings-panel").classList.add("settings-panel--open");
    });
    document.getElementById("btn-close-settings")?.addEventListener("click", () => {
      document.getElementById("settings-panel").classList.remove("settings-panel--open");
    });

    // أزرار الفلاتر الزمنية السريعة
    document.querySelectorAll("[data-range]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        document.querySelectorAll("[data-range]").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        const range = btn.getAttribute("data-range");
        if (range === "custom") {
          document.getElementById("custom-range-fields").classList.remove("hidden");
          return;
        }
        document.getElementById("custom-range-fields").classList.add("hidden");
        Dashboard.setDateRange(range);
        await loadAllDashboardData();
      });
    });

    // تطبيق مدة مخصصة
    document.getElementById("btn-apply-custom-range")?.addEventListener("click", async () => {
      const start = document.getElementById("custom-start-date").value;
      const end = document.getElementById("custom-end-date").value;
      if (!start || !end) {
        NotificationService.show("الرجاء تحديد تاريخي البداية والنهاية", "error");
        return;
      }
      Dashboard.setDateRange("custom", new Date(start), new Date(end));
      await loadAllDashboardData();
    });

    // نموذج البحث المتقدم
    document.getElementById("search-form")?.addEventListener("submit", async (e) => {
      e.preventDefault();
      await handleAdvancedSearch();
    });

    // بحث فوري أثناء الكتابة في الحقل السريع
    const quickSearch = document.getElementById("quick-search-input");
    if (quickSearch) {
      quickSearch.addEventListener(
        "input",
        Utils.debounce((e) => filterVisibleTables(e.target.value), 300)
      );
    }

    // أزرار التصدير
    document.getElementById("btn-export-csv")?.addEventListener("click", () => exportCurrentTable("csv"));
    document.getElementById("btn-export-excel")?.addEventListener("click", () => exportCurrentTable("excel"));
    document.getElementById("btn-export-pdf")?.addEventListener("click", () => Utils.exportElementToPDF(document.getElementById("main-content")));
    document.getElementById("btn-export-print")?.addEventListener("click", () => Utils.printElement(document.getElementById("main-content")));
    document.getElementById("btn-export-png")?.addEventListener("click", () => Utils.exportElementToPNG(document.getElementById("main-content"), "لوحة-الإحصائيات.png"));

    // أزرار تكبير/تصغير الخريطة
    document.getElementById("btn-map-zoom-in")?.addEventListener("click", () => WorldMap.zoomIn());
    document.getElementById("btn-map-zoom-out")?.addEventListener("click", () => WorldMap.zoomOut());
    document.getElementById("btn-map-reset")?.addEventListener("click", () => WorldMap.resetZoom());

    // إعدادات اللون الرئيسي
    document.getElementById("accent-color-picker")?.addEventListener("input", (e) => {
      applyAccentColor(e.target.value);
      localStorage.setItem("bad_accent_color", e.target.value);
    });

    // إعداد التحديث التلقائي
    document.getElementById("auto-refresh-toggle")?.addEventListener("change", (e) => {
      localStorage.setItem("bad_auto_refresh", e.target.checked ? "1" : "0");
      if (e.target.checked) startAutoRefresh();
      else stopAutoRefresh();
    });

    // عدد النتائج في الصفحة
    document.getElementById("page-size-select")?.addEventListener("change", async (e) => {
      localStorage.setItem("bad_page_size", e.target.value);
      await loadAllDashboardData();
    });

    // إغلاق نافذة تفاصيل الدولة المنبثقة
    document.getElementById("btn-close-country-modal")?.addEventListener("click", () => {
      document.getElementById("country-modal").classList.remove("modal--open");
    });

    // تسجيل الخروج
    document.getElementById("btn-sign-out")?.addEventListener("click", () => {
      AnalyticsAPI.signOut();
      stopAutoRefresh();
      document.getElementById("app-shell").classList.add("hidden");
      document.getElementById("login-screen").classList.remove("hidden");
      NotificationService.show("تم تسجيل الخروج بنجاح", "info");
    });

    // زر التحديث اليدوي
    document.getElementById("btn-refresh-now")?.addEventListener("click", async () => {
      Utils.clearCache();
      await loadAllDashboardData();
      NotificationService.show("تم تحديث البيانات", "success");
    });
  }

  /**
   * تحميل جميع بيانات اللوحة دفعة واحدة وعرضها (Lazy + Parallel Loading)
   */
  async function loadAllDashboardData() {
    if (!Dashboard.state.startDate) {
      Dashboard.setDateRange(CONFIG.APP.DEFAULT_DATE_RANGE);
    }
    toggleGlobalLoader(true);

    try {
      // تحميل بطاقات الملخص أولاً لأنها أهم عنصر يراه المستخدم (Priority Loading)
      const summary = await Dashboard.fetchSummaryCards();
      renderSummaryCards(summary);

      // بقية العناصر تُحمَّل بالتوازي بعد ذلك (Code Splitting المنطقي حسب الأولوية)
      const [countries, cities, sources, devices, browsers, os, timeSeries, yearly, topPages] = await Promise.all([
        Dashboard.fetchCountryData(),
        Dashboard.fetchCityData(getPageSize()),
        Dashboard.fetchTrafficSources(),
        Dashboard.fetchDeviceData(),
        Dashboard.fetchBrowserData(),
        Dashboard.fetchOSData(),
        Dashboard.fetchTimeSeries(),
        Dashboard.fetchYearlySeries(),
        Dashboard.fetchTopPages(getPageSize()),
      ]);

      renderCountryMapAndTable(countries);
      renderCityData(cities);
      renderTrafficSources(sources);
      renderDeviceData(devices);
      renderBrowserData(browsers);
      renderOSData(os);
      renderTimeSeriesCharts(timeSeries);
      renderYearlyChart(yearly);
      renderTopPages(topPages);
    } catch (err) {
      console.error(err);
      NotificationService.show(err.message || "حدث خطأ أثناء تحميل البيانات من Google Analytics", "error");
    } finally {
      toggleGlobalLoader(false);
    }
  }

  function getPageSize() {
    return Number(localStorage.getItem("bad_page_size") || CONFIG.APP.DEFAULT_PAGE_SIZE);
  }

  function toggleGlobalLoader(show) {
    document.getElementById("global-loader")?.classList.toggle("hidden", !show);
  }

  /**
   * عرض بطاقات الملخص العلوية
   */
  function renderSummaryCards(data) {
    const map = {
      "stat-total-visitors": data.totalVisitors,
      "stat-today-visitors": data.todayVisitors,
      "stat-yesterday-visitors": data.yesterdayVisitors,
      "stat-week-visitors": data.weekVisitors,
      "stat-month-visitors": data.monthVisitors,
      "stat-year-visitors": data.yearVisitors,
      "stat-page-views": data.pageViews,
      "stat-sessions": data.sessions,
      "stat-new-users": data.newUsers,
      "stat-returning-users": data.returningUsers,
    };
    Object.entries(map).forEach(([id, value]) => {
      const el = document.getElementById(id);
      if (el) Utils.setSafeText(el, Utils.formatCompactNumber(value));
    });

    Utils.setSafeText(document.getElementById("stat-avg-duration"), Utils.formatDuration(data.avgSessionDuration));
    Utils.setSafeText(document.getElementById("stat-bounce-rate"), data.bounceRate.toFixed(1) + "%");
  }

  /**
   * عرض الخريطة العالمية وجدول الدول
   */
  function renderCountryMapAndTable(countries) {
    if (!WorldMap.initialized) {
      WorldMap.initMap("world-map-container", showCountryDetails);
      WorldMap.initialized = true;
    }
    WorldMap.updateMapData(countries);

    const tbody = document.getElementById("countries-table-body");
    if (!tbody) return;
    tbody.innerHTML = "";
    countries.slice(0, getPageSize()).forEach((c) => {
      const tr = document.createElement("tr");
      tr.style.cursor = "pointer";
      tr.addEventListener("click", () => showCountryDetails(c));

      const flagTd = document.createElement("td");
      flagTd.textContent = Utils.countryCodeToFlagEmoji(c.countryCode);
      const nameTd = document.createElement("td");
      nameTd.textContent = c.countryName;
      const visitorsTd = document.createElement("td");
      visitorsTd.textContent = Utils.formatNumber(c.visitors);
      const percentTd = document.createElement("td");
      percentTd.textContent = c.percentage;

      tr.append(flagTd, nameTd, visitorsTd, percentTd);
      tbody.appendChild(tr);
    });

    renderBarChartSafe("chart-top-countries", countries.slice(0, 8).map((c) => c.countryName), countries.slice(0, 8).map((c) => c.visitors), "gold");
  }

  /**
   * عرض نافذة تفاصيل دولة محددة عند الضغط عليها في الخريطة أو الجدول
   */
  function showCountryDetails(country) {
    Utils.setSafeText(document.getElementById("modal-country-flag"), Utils.countryCodeToFlagEmoji(country.countryCode));
    Utils.setSafeText(document.getElementById("modal-country-name"), country.countryName);
    Utils.setSafeText(document.getElementById("modal-country-visitors"), Utils.formatNumber(country.visitors));
    Utils.setSafeText(document.getElementById("modal-country-percentage"), country.percentage);
    Utils.setSafeText(document.getElementById("modal-country-pageviews"), Utils.formatNumber(country.pageViews));
    Utils.setSafeText(document.getElementById("modal-country-duration"), Utils.formatDuration(country.avgSessionDuration));
    Utils.setSafeText(document.getElementById("modal-country-last-visit"), "خلال الفترة المحددة حاليًا");
    document.getElementById("country-modal").classList.add("modal--open");
  }

  /**
   * عرض بيانات المدن الأكثر زيارة
   */
  function renderCityData(cities) {
    const tbody = document.getElementById("cities-table-body");
    if (tbody) {
      tbody.innerHTML = "";
      cities.forEach((c) => {
        const tr = document.createElement("tr");
        const cityTd = document.createElement("td");
        cityTd.textContent = c.city || "غير معروف";
        const countryTd = document.createElement("td");
        countryTd.textContent = c.country;
        const visitorsTd = document.createElement("td");
        visitorsTd.textContent = Utils.formatNumber(c.visitors);
        const percentTd = document.createElement("td");
        percentTd.textContent = c.percentage;
        tr.append(cityTd, countryTd, visitorsTd, percentTd);
        tbody.appendChild(tr);
      });
    }
    renderBarChartSafe("chart-top-cities", cities.map((c) => c.city), cities.map((c) => c.visitors), "teal");
  }

  /**
   * عرض مصادر الزيارات
   */
  function renderTrafficSources(sources) {
    const list = document.getElementById("traffic-sources-list");
    if (list) {
      list.innerHTML = "";
      sources.forEach((s) => {
        const li = document.createElement("li");
        li.className = "source-item";
        const nameSpan = document.createElement("span");
        nameSpan.textContent = s.source;
        const percentSpan = document.createElement("span");
        percentSpan.className = "source-item__percent";
        percentSpan.textContent = s.percentage;
        li.append(nameSpan, percentSpan);
        list.appendChild(li);
      });
    }
    Charts.renderDoughnutChart("chart-traffic-sources", sources.map((s) => s.source), sources.map((s) => s.sessions));
  }

  /**
   * عرض بيانات الأجهزة
   */
  function renderDeviceData(devices) {
    Charts.renderDoughnutChart("chart-devices", devices.map((d) => d.device), devices.map((d) => d.visitors));
    renderPercentList("devices-list", devices, "device");
  }

  /**
   * عرض بيانات المتصفحات
   */
  function renderBrowserData(browsers) {
    renderBarChartSafe("chart-browsers", browsers.map((b) => b.browser), browsers.map((b) => b.visitors), "indigo");
    renderPercentList("browsers-list", browsers, "browser");
  }

  /**
   * عرض بيانات أنظمة التشغيل
   */
  function renderOSData(osList) {
    Charts.renderDoughnutChart("chart-os", osList.map((o) => o.os), osList.map((o) => o.visitors));
    renderPercentList("os-list", osList, "os");
  }

  /**
   * دالة عامة لعرض قائمة (عنصر - نسبة) لأي مجموعة بيانات
   */
  function renderPercentList(containerId, items, labelKey) {
    const container = document.getElementById(containerId);
    if (!container) return;
    container.innerHTML = "";
    items.forEach((item) => {
      const row = document.createElement("div");
      row.className = "percent-row";
      const label = document.createElement("span");
      label.textContent = item[labelKey] || "غير معروف";
      const bar = document.createElement("div");
      bar.className = "percent-row__bar";
      const fill = document.createElement("div");
      fill.className = "percent-row__fill";
      fill.style.width = item.percentage;
      bar.appendChild(fill);
      const percent = document.createElement("span");
      percent.className = "percent-row__value";
      percent.textContent = item.percentage;
      row.append(label, bar, percent);
      container.appendChild(row);
    });
  }

  /**
   * عرض الرسوم البيانية الزمنية (يومي/أسبوعي/شهري بحسب الفترة، والمستخدمون الجدد، والصفحات)
   */
  function renderTimeSeriesCharts(series) {
    const labels = series.map((s) => s.dateLabel);
    Charts.renderLineChart("chart-visitors-timeline", labels, [
      { label: "الزوار", data: series.map((s) => s.visitors), color: "#C9A227" },
      { label: "مستخدمون جدد", data: series.map((s) => s.newUsers), color: "#2DD4BF" },
    ]);
    Charts.renderLineChart("chart-pageviews-timeline", labels, [
      { label: "مشاهدات الصفحة", data: series.map((s) => s.pageViews), color: "#6366F1" },
    ]);
  }

  /**
   * عرض الرسم البياني السنوي (مجمّع شهريًا)
   */
  function renderYearlyChart(yearly) {
    Charts.renderLineChart(
      "chart-yearly",
      yearly.map((y) => y.month),
      [{ label: "الزوار شهريًا", data: yearly.map((y) => y.visitors), color: "#F59E0B" }]
    );
  }

  /**
   * عرض أكثر الصفحات مشاهدة
   */
  function renderTopPages(pages) {
    const tbody = document.getElementById("top-pages-table-body");
    if (tbody) {
      tbody.innerHTML = "";
      pages.forEach((p) => {
        const tr = document.createElement("tr");
        const titleTd = document.createElement("td");
        titleTd.textContent = p.title || p.path;
        const viewsTd = document.createElement("td");
        viewsTd.textContent = Utils.formatNumber(p.pageViews);
        tr.append(titleTd, viewsTd);
        tbody.appendChild(tr);
      });
    }
    renderBarChartSafe("chart-top-pages", pages.map((p) => p.title || p.path), pages.map((p) => p.pageViews), "rose");
  }

  function renderBarChartSafe(canvasId, labels, data, colorKey) {
    if (document.getElementById(canvasId)) {
      Charts.renderBarChart(canvasId, labels, data, colorKey);
    }
  }

  /**
   * معالجة نموذج البحث المتقدم متعدد المعايير
   */
  async function handleAdvancedSearch() {
    const filters = {
      country: document.getElementById("search-country")?.value.trim(),
      city: document.getElementById("search-city")?.value.trim(),
      browser: document.getElementById("search-browser")?.value.trim(),
      device: document.getElementById("search-device")?.value,
      source: document.getElementById("search-source")?.value.trim(),
      date: document.getElementById("search-date")?.value,
    };

    toggleGlobalLoader(true);
    try {
      const results = await Dashboard.searchVisitors(filters);
      const tbody = document.getElementById("search-results-table-body");
      if (!tbody) return;
      tbody.innerHTML = "";
      if (results.length === 0) {
        const tr = document.createElement("tr");
        const td = document.createElement("td");
        td.colSpan = 7;
        td.textContent = "لا توجد نتائج مطابقة لمعايير البحث";
        td.style.textAlign = "center";
        tr.appendChild(td);
        tbody.appendChild(tr);
      }
      results.forEach((r) => {
        const tr = document.createElement("tr");
        [r.date ? Utils.formatGA4Date(r.date) : "-", r.country, r.city, r.browser, r.deviceCategory, r.sessionSourceMedium, Utils.formatNumber(r.activeUsers)].forEach(
          (val) => {
            const td = document.createElement("td");
            td.textContent = val ?? "-";
            tr.appendChild(td);
          }
        );
        tbody.appendChild(tr);
      });
      document.getElementById("search-results-section")?.classList.remove("hidden");
      document.getElementById("search-results-section")?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      console.error(err);
      NotificationService.show("تعذّر إتمام عملية البحث حاليًا", "error");
    } finally {
      toggleGlobalLoader(false);
    }
  }

  /**
   * فلترة سريعة (على مستوى الواجهة) للجداول الظاهرة حسب نص البحث السريع
   */
  function filterVisibleTables(query) {
    const normalized = query.trim().toLowerCase();
    document.querySelectorAll("table[data-searchable] tbody tr").forEach((row) => {
      const text = row.textContent.toLowerCase();
      row.style.display = !normalized || text.includes(normalized) ? "" : "none";
    });
  }

  /**
   * تصدير الجدول الظاهر حاليًا إلى CSV أو Excel
   */
  function exportCurrentTable(format) {
    const activeTable = document.querySelector("table[data-searchable]:not(.hidden)") || document.querySelector("table[data-searchable]");
    if (!activeTable) {
      NotificationService.show("لا يوجد جدول بيانات لتصديره حاليًا", "error");
      return;
    }
    const headers = Array.from(activeTable.querySelectorAll("thead th")).map((th) => th.textContent.trim());
    const rows = Array.from(activeTable.querySelectorAll("tbody tr")).map((tr) => {
      const cells = Array.from(tr.querySelectorAll("td")).map((td) => td.textContent.trim());
      const obj = {};
      headers.forEach((h, i) => (obj[h] = cells[i]));
      return obj;
    });

    if (format === "csv") Utils.exportToCSV(rows, "بيانات-المدونة.csv");
    else Utils.exportToExcel(rows, "بيانات-المدونة.xls");
  }

  /**
   * تبديل الوضع الليلي/النهاري وحفظ التفضيل محليًا
   */
  function toggleDarkMode() {
    const isDark = document.documentElement.classList.toggle("dark-mode");
    localStorage.setItem("bad_theme", isDark ? "dark" : "light");
    Charts.refreshAllForTheme();
  }

  /**
   * تطبيق اللون الرئيسي المختار على متغيرات CSS
   */
  function applyAccentColor(hexColor) {
    document.documentElement.style.setProperty("--color-accent", hexColor);
  }

  /**
   * تطبيق الإعدادات المحفوظة سابقًا (الوضع الليلي، اللون، حجم الصفحة...)
   */
  function applySavedSettings() {
    const savedTheme = localStorage.getItem("bad_theme") || CONFIG.APP.DEFAULT_THEME;
    if (savedTheme === "dark") document.documentElement.classList.add("dark-mode");

    const savedAccent = localStorage.getItem("bad_accent_color") || CONFIG.APP.DEFAULT_ACCENT_COLOR;
    applyAccentColor(savedAccent);
    const accentInput = document.getElementById("accent-color-picker");
    if (accentInput) accentInput.value = savedAccent;

    const pageSizeSelect = document.getElementById("page-size-select");
    if (pageSizeSelect) pageSizeSelect.value = localStorage.getItem("bad_page_size") || CONFIG.APP.DEFAULT_PAGE_SIZE;

    const autoRefreshToggle = document.getElementById("auto-refresh-toggle");
    const autoRefreshSaved = localStorage.getItem("bad_auto_refresh");
    if (autoRefreshToggle) autoRefreshToggle.checked = autoRefreshSaved === null ? true : autoRefreshSaved === "1";
  }

  /**
   * بدء التحديث التلقائي الدوري للبيانات
   */
  function startAutoRefresh() {
    stopAutoRefresh();
    const enabled = document.getElementById("auto-refresh-toggle")?.checked ?? true;
    if (!enabled) return;
    autoRefreshTimer = setInterval(() => {
      loadAllDashboardData();
    }, CONFIG.APP.AUTO_REFRESH_INTERVAL_MINUTES * 60 * 1000);
  }

  function stopAutoRefresh() {
    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    autoRefreshTimer = null;
  }

  return { init };
})();

document.addEventListener("DOMContentLoaded", App.init);
