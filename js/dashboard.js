/**
 * =============================================================
 *  dashboard.js — الطبقة المسؤولة عن جلب بيانات GA4 وتحويلها
 *  إلى معلومات جاهزة للعرض في بطاقات اللوحة والجداول والرسوم
 * =============================================================
 */

const Dashboard = (() => {
  // الحالة الحالية للفلاتر (الفترة الزمنية المختارة)
  let currentState = {
    rangeKey: CONFIG.APP.DEFAULT_DATE_RANGE,
    startDate: null,
    endDate: null,
    search: {
      country: "",
      city: "",
      browser: "",
      device: "",
      source: "",
      date: "",
    },
  };

  /**
   * ضبط الفترة الزمنية الحالية للوحة التحكم
   * @param {string} rangeKey
   * @param {Date} [customStart]
   * @param {Date} [customEnd]
   */
  function setDateRange(rangeKey, customStart, customEnd) {
    const { startDate, endDate } = Utils.resolveDateRange(rangeKey, customStart, customEnd);
    currentState.rangeKey = rangeKey;
    currentState.startDate = startDate;
    currentState.endDate = endDate;
  }

  /**
   * جلب المؤشرات الرئيسية (بطاقات الملخص العلوية) دفعة واحدة
   * @returns {Promise<Object>} كائن يحتوي على جميع القيم المطلوبة للبطاقات
   */
  async function fetchSummaryCards() {
    const todayRange = Utils.resolveDateRange("24h");
    const weekRange = Utils.resolveDateRange("7d");
    const monthRange = Utils.resolveDateRange("30d");
    const yearRange = Utils.resolveDateRange("1y");

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = Utils.toISODate(yesterday);

    const metrics = [
      { name: "activeUsers" },
      { name: "screenPageViews" },
      { name: "sessions" },
      { name: "newUsers" },
      { name: "averageSessionDuration" },
      { name: "bounceRate" },
    ];

    const [totalReport, todayReport, yesterdayReport, weekReport, monthReport, yearReport] = await Promise.all([
      AnalyticsAPI.runReport({
        dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
        metrics,
      }),
      AnalyticsAPI.runReport({ dateRanges: [{ startDate: todayRange.startDate, endDate: todayRange.endDate }], metrics }),
      AnalyticsAPI.runReport({ dateRanges: [{ startDate: yesterdayStr, endDate: yesterdayStr }], metrics }),
      AnalyticsAPI.runReport({ dateRanges: [{ startDate: weekRange.startDate, endDate: weekRange.endDate }], metrics }),
      AnalyticsAPI.runReport({ dateRanges: [{ startDate: monthRange.startDate, endDate: monthRange.endDate }], metrics }),
      AnalyticsAPI.runReport({ dateRanges: [{ startDate: yearRange.startDate, endDate: yearRange.endDate }], metrics }),
    ]);

    const totalUsers = AnalyticsAPI.extractTotal(totalReport, "activeUsers");
    const newUsers = AnalyticsAPI.extractTotal(totalReport, "newUsers");

    return {
      totalVisitors: totalUsers,
      todayVisitors: AnalyticsAPI.extractTotal(todayReport, "activeUsers"),
      yesterdayVisitors: AnalyticsAPI.extractTotal(yesterdayReport, "activeUsers"),
      weekVisitors: AnalyticsAPI.extractTotal(weekReport, "activeUsers"),
      monthVisitors: AnalyticsAPI.extractTotal(monthReport, "activeUsers"),
      yearVisitors: AnalyticsAPI.extractTotal(yearReport, "activeUsers"),
      pageViews: AnalyticsAPI.extractTotal(totalReport, "screenPageViews"),
      sessions: AnalyticsAPI.extractTotal(totalReport, "sessions"),
      newUsers: newUsers,
      returningUsers: Math.max(totalUsers - newUsers, 0),
      avgSessionDuration: AnalyticsAPI.extractTotal(totalReport, "averageSessionDuration"),
      bounceRate: AnalyticsAPI.extractTotal(totalReport, "bounceRate"),
    };
  }

  /**
   * جلب بيانات الزيارات حسب الدولة (لعرضها على الخريطة التفاعلية)
   * @returns {Promise<Array<Object>>}
   */
  async function fetchCountryData() {
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
      dimensions: [{ name: "country" }, { name: "countryId" }],
      metrics: [
        { name: "activeUsers" },
        { name: "screenPageViews" },
        { name: "averageSessionDuration" },
      ],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 250,
    });
    const rows = AnalyticsAPI.parseGA4Response(report);
    const totalUsers = rows.reduce((sum, r) => sum + (r.activeUsers || 0), 0);
    return rows.map((r) => ({
      countryName: r.country,
      countryCode: r.countryId,
      visitors: r.activeUsers || 0,
      pageViews: r.screenPageViews || 0,
      avgSessionDuration: r.averageSessionDuration || 0,
      percentage: Utils.formatPercent(r.activeUsers, totalUsers),
    }));
  }

  /**
   * جلب بيانات أكثر المدن زيارة
   * @param {number} limit
   * @returns {Promise<Array<Object>>}
   */
  async function fetchCityData(limit = 10) {
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
      dimensions: [{ name: "city" }, { name: "country" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit,
    });
    const rows = AnalyticsAPI.parseGA4Response(report);
    const totalUsers = rows.reduce((sum, r) => sum + (r.activeUsers || 0), 0);
    return rows.map((r) => ({
      city: r.city,
      country: r.country,
      visitors: r.activeUsers || 0,
      percentage: Utils.formatPercent(r.activeUsers, totalUsers),
    }));
  }

  /**
   * جلب بيانات مصادر الزيارات (القنوات: مباشر، بحث، تواصل اجتماعي...)
   * @returns {Promise<Array<Object>>}
   */
  async function fetchTrafficSources() {
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
      dimensions: [{ name: "sessionSourceMedium" }, { name: "sessionDefaultChannelGroup" }],
      metrics: [{ name: "sessions" }],
      orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
      limit: 50,
    });
    const rows = AnalyticsAPI.parseGA4Response(report);
    const totalSessions = rows.reduce((sum, r) => sum + (r.sessions || 0), 0);

    // تصنيف المصادر إلى فئات معروفة (منصات التواصل، البحث، المباشر...)
    const categorized = {};
    rows.forEach((r) => {
      const label = classifySourceLabel(r.sessionSourceMedium, r.sessionDefaultChannelGroup);
      categorized[label] = (categorized[label] || 0) + r.sessions;
    });

    return Object.entries(categorized)
      .map(([source, sessions]) => ({
        source,
        sessions,
        percentage: Utils.formatPercent(sessions, totalSessions),
      }))
      .sort((a, b) => b.sessions - a.sessions);
  }

  /**
   * تصنيف مصدر/وسيط الجلسة القادم من GA4 إلى اسم عربي مفهوم
   * @param {string} sourceMedium
   * @param {string} channelGroup
   * @returns {string}
   */
  function classifySourceLabel(sourceMedium = "", channelGroup = "") {
    const value = sourceMedium.toLowerCase();
    if (value.includes("google") && channelGroup.toLowerCase().includes("organic")) return "بحث Google";
    if (value.includes("facebook") || value.includes("fb")) return "Facebook";
    if (value.includes("youtube")) return "YouTube";
    if (value.includes("instagram")) return "Instagram";
    if (value.includes("t.co") || value.includes("twitter") || value.includes("x.com")) return "X";
    if (value.includes("whatsapp") || value.includes("wa.me")) return "WhatsApp";
    if (value.includes("telegram") || value.includes("t.me")) return "Telegram";
    if (value.includes("mail") || value.includes("email") || value.includes("newsletter")) return "البريد الإلكتروني";
    if (value.includes("(direct)") || value === "(direct) / (none)") return "زيارة مباشرة";
    if (channelGroup.toLowerCase().includes("organic search")) return "بحث عضوي";
    if (channelGroup.toLowerCase().includes("referral")) return "إحالة (Referral)";
    return channelGroup || "مصادر أخرى";
  }

  /**
   * جلب بيانات الأجهزة المستخدمة (Desktop, Mobile, Tablet...)
   * @returns {Promise<Array<Object>>}
   */
  async function fetchDeviceData() {
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
      dimensions: [{ name: "deviceCategory" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
    });
    const rows = AnalyticsAPI.parseGA4Response(report);
    const total = rows.reduce((sum, r) => sum + (r.activeUsers || 0), 0);
    const deviceLabels = { desktop: "حاسوب مكتبي", mobile: "جوال", tablet: "لوحي", smart_tv: "شاشة ذكية" };
    return rows.map((r) => ({
      device: deviceLabels[r.deviceCategory] || r.deviceCategory,
      visitors: r.activeUsers || 0,
      percentage: Utils.formatPercent(r.activeUsers, total),
    }));
  }

  /**
   * جلب بيانات المتصفحات
   * @returns {Promise<Array<Object>>}
   */
  async function fetchBrowserData() {
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
      dimensions: [{ name: "browser" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 15,
    });
    const rows = AnalyticsAPI.parseGA4Response(report);
    const total = rows.reduce((sum, r) => sum + (r.activeUsers || 0), 0);
    return rows.map((r) => ({
      browser: r.browser,
      visitors: r.activeUsers || 0,
      percentage: Utils.formatPercent(r.activeUsers, total),
    }));
  }

  /**
   * جلب بيانات أنظمة التشغيل
   * @returns {Promise<Array<Object>>}
   */
  async function fetchOSData() {
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
      dimensions: [{ name: "operatingSystem" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
      limit: 15,
    });
    const rows = AnalyticsAPI.parseGA4Response(report);
    const total = rows.reduce((sum, r) => sum + (r.activeUsers || 0), 0);
    return rows.map((r) => ({
      os: r.operatingSystem,
      visitors: r.activeUsers || 0,
      percentage: Utils.formatPercent(r.activeUsers, total),
    }));
  }

  /**
   * جلب السلسلة الزمنية اليومية (لرسم بياني يومي/أسبوعي/شهري حسب الفترة المختارة)
   * @returns {Promise<Array<Object>>}
   */
  async function fetchTimeSeries() {
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
      dimensions: [{ name: "date" }],
      metrics: [{ name: "activeUsers" }, { name: "newUsers" }, { name: "screenPageViews" }],
      orderBys: [{ dimension: { dimensionName: "date" } }],
    });
    const rows = AnalyticsAPI.parseGA4Response(report);
    return rows.map((r) => ({
      date: r.date,
      dateLabel: Utils.formatGA4Date(r.date),
      visitors: r.activeUsers || 0,
      newUsers: r.newUsers || 0,
      pageViews: r.screenPageViews || 0,
    }));
  }

  /**
   * جلب السلسلة الزمنية السنوية (مجمّعة شهريًا) لرسم "المستخدمون عبر السنة"
   * @returns {Promise<Array<Object>>}
   */
  async function fetchYearlySeries() {
    const range = Utils.resolveDateRange("1y");
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: range.startDate, endDate: range.endDate }],
      dimensions: [{ name: "yearMonth" }],
      metrics: [{ name: "activeUsers" }],
      orderBys: [{ dimension: { dimensionName: "yearMonth" } }],
    });
    return AnalyticsAPI.parseGA4Response(report).map((r) => ({
      month: r.yearMonth,
      visitors: r.activeUsers || 0,
    }));
  }

  /**
   * جلب أكثر الصفحات مشاهدة
   * @param {number} limit
   * @returns {Promise<Array<Object>>}
   */
  async function fetchTopPages(limit = 10) {
    const report = await AnalyticsAPI.runReport({
      dateRanges: [{ startDate: currentState.startDate, endDate: currentState.endDate }],
      dimensions: [{ name: "pagePathPlusQueryString" }, { name: "pageTitle" }],
      metrics: [{ name: "screenPageViews" }],
      orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
      limit,
    });
    return AnalyticsAPI.parseGA4Response(report).map((r) => ({
      path: r.pagePathPlusQueryString,
      title: r.pageTitle,
      pageViews: r.screenPageViews || 0,
    }));
  }

  /**
   * البحث/الفلترة التفصيلية عبر عدة أبعاد (دولة، مدينة، متصفح، جهاز، مصدر، تاريخ)
   * @param {Object} filters
   * @returns {Promise<Array<Object>>}
   */
  async function searchVisitors(filters) {
    const dimensionFilters = [];
    const dimensionsRequested = [
      { name: "date" },
      { name: "country" },
      { name: "city" },
      { name: "browser" },
      { name: "deviceCategory" },
      { name: "sessionSourceMedium" },
    ];

    const andGroup = { andGroup: { expressions: [] } };
    if (filters.country) {
      andGroup.andGroup.expressions.push({
        filter: { fieldName: "country", stringFilter: { matchType: "CONTAINS", value: filters.country, caseSensitive: false } },
      });
    }
    if (filters.city) {
      andGroup.andGroup.expressions.push({
        filter: { fieldName: "city", stringFilter: { matchType: "CONTAINS", value: filters.city, caseSensitive: false } },
      });
    }
    if (filters.browser) {
      andGroup.andGroup.expressions.push({
        filter: { fieldName: "browser", stringFilter: { matchType: "CONTAINS", value: filters.browser, caseSensitive: false } },
      });
    }
    if (filters.device) {
      andGroup.andGroup.expressions.push({
        filter: { fieldName: "deviceCategory", stringFilter: { matchType: "EXACT", value: filters.device, caseSensitive: false } },
      });
    }
    if (filters.source) {
      andGroup.andGroup.expressions.push({
        filter: { fieldName: "sessionSourceMedium", stringFilter: { matchType: "CONTAINS", value: filters.source, caseSensitive: false } },
      });
    }

    const requestBody = {
      dateRanges: [
        {
          startDate: filters.date || currentState.startDate,
          endDate: filters.date || currentState.endDate,
        },
      ],
      dimensions: dimensionsRequested,
      metrics: [{ name: "activeUsers" }, { name: "sessions" }],
      limit: 100,
    };

    if (andGroup.andGroup.expressions.length > 0) {
      requestBody.dimensionFilter = andGroup;
    }

    const report = await AnalyticsAPI.runReport(requestBody, false);
    return AnalyticsAPI.parseGA4Response(report);
  }

  return {
    state: currentState,
    setDateRange,
    fetchSummaryCards,
    fetchCountryData,
    fetchCityData,
    fetchTrafficSources,
    fetchDeviceData,
    fetchBrowserData,
    fetchOSData,
    fetchTimeSeries,
    fetchYearlySeries,
    fetchTopPages,
    searchVisitors,
  };
})();
