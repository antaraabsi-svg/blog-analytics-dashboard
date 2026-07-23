/**
 * =============================================================
 *  utils.js — دوال مساعدة عامة تُستخدم في جميع أنحاء التطبيق
 * =============================================================
 */

const Utils = (() => {
  /**
   * تنقية أي نص قادم من مصدر خارجي لمنع هجمات XSS
   * تحوّل الرموز الخطرة إلى كيانات HTML آمنة قبل إدراجها في الصفحة
   * @param {string} value - النص المراد تنقيته
   * @returns {string} نص آمن للعرض داخل HTML
   */
  function escapeHTML(value) {
    if (value === null || value === undefined) return "";
    const div = document.createElement("div");
    div.textContent = String(value);
    return div.innerHTML;
  }

  /**
   * إدراج نص كنص عادي فقط (وليس HTML) داخل عنصر — الطريقة الأكثر أمانًا
   * @param {HTMLElement} element - العنصر الهدف
   * @param {string} text - النص
   */
  function setSafeText(element, text) {
    if (!element) return;
    element.textContent = text === null || text === undefined ? "" : String(text);
  }

  /**
   * تنسيق الأرقام الكبيرة بإضافة فواصل الآلاف مع دعم الأرقام العربية
   * @param {number} num - الرقم
   * @returns {string}
   */
  function formatNumber(num) {
    const value = Number(num) || 0;
    return new Intl.NumberFormat("ar-EG").format(value);
  }

  /**
   * تنسيق الأرقام المختصرة (مثال: 12500 -> 12.5 ألف)
   * @param {number} num
   * @returns {string}
   */
  function formatCompactNumber(num) {
    const value = Number(num) || 0;
    if (value >= 1000000) return (value / 1000000).toFixed(1).replace(/\.0$/, "") + " مليون";
    if (value >= 1000) return (value / 1000).toFixed(1).replace(/\.0$/, "") + " ألف";
    return formatNumber(value);
  }

  /**
   * تحويل النسبة المئوية إلى نص منسق
   * @param {number} value
   * @param {number} total
   * @returns {string}
   */
  function formatPercent(value, total) {
    if (!total || total === 0) return "0.0%";
    return ((Number(value) / Number(total)) * 100).toFixed(1) + "%";
  }

  /**
   * تحويل الثواني إلى صيغة (دقائق:ثواني) مقروءة
   * @param {number} totalSeconds
   * @returns {string}
   */
  function formatDuration(totalSeconds) {
    const seconds = Math.max(0, Math.round(Number(totalSeconds) || 0));
    const minutes = Math.floor(seconds / 60);
    const remaining = seconds % 60;
    return `${minutes} د ${remaining.toString().padStart(2, "0")} ث`;
  }

  /**
   * تحويل تاريخ بصيغة YYYYMMDD (كما تُرجعه GA4) إلى تاريخ ميلادي مقروء بالعربية
   * @param {string} yyyymmdd
   * @returns {string}
   */
  function formatGA4Date(yyyymmdd) {
    if (!yyyymmdd || yyyymmdd.length !== 8) return yyyymmdd;
    const year = yyyymmdd.substring(0, 4);
    const month = yyyymmdd.substring(4, 6);
    const day = yyyymmdd.substring(6, 8);
    const date = new Date(`${year}-${month}-${day}T00:00:00`);
    return new Intl.DateTimeFormat("ar-EG", { year: "numeric", month: "long", day: "numeric" }).format(date);
  }

  /**
   * تحويل كائن Date إلى صيغة YYYY-MM-DD المطلوبة من GA4 API
   * @param {Date} date
   * @returns {string}
   */
  function toISODate(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  /**
   * حساب تاريخ البداية والنهاية بناءً على مفتاح الفلتر الزمني
   * @param {string} rangeKey - مثال: '24h','7d','30d','90d','6m','1y','custom'
   * @param {Date} [customStart]
   * @param {Date} [customEnd]
   * @returns {{startDate:string, endDate:string}}
   */
  function resolveDateRange(rangeKey, customStart, customEnd) {
    const today = new Date();
    const end = toISODate(today);
    let start = new Date(today);

    switch (rangeKey) {
      case "24h":
        start.setDate(start.getDate() - 1);
        break;
      case "7d":
        start.setDate(start.getDate() - 7);
        break;
      case "30d":
        start.setDate(start.getDate() - 30);
        break;
      case "90d":
        start.setDate(start.getDate() - 90);
        break;
      case "6m":
        start.setMonth(start.getMonth() - 6);
        break;
      case "1y":
        start.setFullYear(start.getFullYear() - 1);
        break;
      case "custom":
        return {
          startDate: customStart ? toISODate(customStart) : end,
          endDate: customEnd ? toISODate(customEnd) : end,
        };
      default:
        start.setDate(start.getDate() - 30);
    }
    return { startDate: toISODate(start), endDate: end };
  }

  /**
   * دالة تأخير التنفيذ (Debounce) — تُستخدم في مربعات البحث لتقليل عدد النداءات
   * @param {Function} fn
   * @param {number} delay
   * @returns {Function}
   */
  function debounce(fn, delay = 300) {
    let timerId;
    return function (...args) {
      clearTimeout(timerId);
      timerId = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  /**
   * تخزين مؤقت بسيط للبيانات داخل الذاكرة (Cache) لتحسين الأداء
   * وتقليل عدد الطلبات المرسلة إلى Google Analytics
   */
  const cacheStore = new Map();

  function setCache(key, value, durationMinutes) {
    const expiresAt = Date.now() + durationMinutes * 60 * 1000;
    cacheStore.set(key, { value, expiresAt });
  }

  function getCache(key) {
    const entry = cacheStore.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      cacheStore.delete(key);
      return null;
    }
    return entry.value;
  }

  function clearCache() {
    cacheStore.clear();
  }

  /**
   * تحويل رمز الدولة (ISO) إلى علم مصوّر بشكل إيموجي 🏳️
   * @param {string} countryCode - كود الدولة المكوّن من حرفين (مثال: SA)
   * @returns {string}
   */
  function countryCodeToFlagEmoji(countryCode) {
    if (!countryCode || countryCode.length !== 2 || countryCode === "ZZ") return "🏳️";
    const codePoints = countryCode
      .toUpperCase()
      .split("")
      .map((char) => 127397 + char.charCodeAt(0));
    return String.fromCodePoint(...codePoints);
  }

  /**
   * تصدير مصفوفة بيانات (Array of Objects) إلى ملف CSV وتنزيله
   * @param {Array<Object>} rows
   * @param {string} filename
   */
  function exportToCSV(rows, filename = "بيانات.csv") {
    if (!rows || rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    const csvLines = [headers.join(",")];
    rows.forEach((row) => {
      const line = headers.map((h) => `"${String(row[h] ?? "").replace(/"/g, '""')}"`).join(",");
      csvLines.push(line);
    });
    // إضافة BOM لدعم عرض الحروف العربية بشكل صحيح في Excel
    const csvContent = "\uFEFF" + csvLines.join("\r\n");
    downloadBlob(csvContent, filename, "text/csv;charset=utf-8;");
  }

  /**
   * تصدير مصفوفة بيانات إلى ملف Excel بصيغة HTML Table (متوافق مع Excel)
   * @param {Array<Object>} rows
   * @param {string} filename
   */
  function exportToExcel(rows, filename = "بيانات.xls") {
    if (!rows || rows.length === 0) return;
    const headers = Object.keys(rows[0]);
    let table = '<table dir="rtl"><thead><tr>';
    headers.forEach((h) => (table += `<th>${escapeHTML(h)}</th>`));
    table += "</tr></thead><tbody>";
    rows.forEach((row) => {
      table += "<tr>";
      headers.forEach((h) => (table += `<td>${escapeHTML(row[h])}</td>`));
      table += "</tr>";
    });
    table += "</tbody></table>";
    const content =
      '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">' +
      `<head><meta charset="UTF-8"></head><body>${table}</body></html>`;
    downloadBlob(content, filename, "application/vnd.ms-excel;charset=utf-8;");
  }

  /**
   * دالة عامة لإنشاء ملف وتنزيله في المتصفح
   */
  function downloadBlob(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  /**
   * تصدير عنصر معيّن من الصفحة كصورة PNG باستخدام Canvas (بدون مكتبات خارجية ثقيلة)
   * يعتمد على واجهة html2canvas إن كانت متوفرة، وإلا يعرض تنبيهًا
   * @param {HTMLElement} element
   * @param {string} filename
   */
  async function exportElementToPNG(element, filename = "لقطة.png") {
    if (typeof html2canvas === "undefined") {
      NotificationService.show("تعذّر تحميل مكوّن تصدير الصور، تحقق من الاتصال بالإنترنت.", "error");
      return;
    }
    const canvas = await html2canvas(element, { backgroundColor: null, scale: 2 });
    canvas.toBlob((blob) => {
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = filename;
      link.click();
      URL.revokeObjectURL(url);
    });
  }

  /**
   * طباعة قسم محدد من الصفحة فقط
   * @param {HTMLElement} element
   */
  function printElement(element) {
    if (!element) return;
    const printWindow = window.open("", "_blank");
    printWindow.document.write(`
      <html dir="rtl" lang="ar">
        <head>
          <meta charset="UTF-8" />
          <title>طباعة التقرير</title>
          <link rel="stylesheet" href="css/style.css" />
        </head>
        <body>${element.outerHTML}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    setTimeout(() => printWindow.print(), 400);
  }

  /**
   * تصدير عنصر إلى PDF عبر نافذة الطباعة (Print to PDF) — لا يتطلب مكتبات خارجية
   * @param {HTMLElement} element
   */
  function exportElementToPDF(element) {
    printElement(element);
  }

  return {
    escapeHTML,
    setSafeText,
    formatNumber,
    formatCompactNumber,
    formatPercent,
    formatDuration,
    formatGA4Date,
    toISODate,
    resolveDateRange,
    debounce,
    setCache,
    getCache,
    clearCache,
    countryCodeToFlagEmoji,
    exportToCSV,
    exportToExcel,
    exportElementToPNG,
    exportElementToPDF,
    printElement,
  };
})();
