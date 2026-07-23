/**
 * =============================================================
 *  api.js — طبقة الاتصال بواجهة Google Analytics Data API (GA4)
 * =============================================================
 * هذا الملف مسؤول عن:
 *  - تسجيل الدخول عبر OAuth 2.0 (Google Identity Services)
 *  - إرسال جميع نداءات "runReport" لواجهة GA4 Data API
 *  - جميع البيانات المعروضة في اللوحة تأتي حصريًا من هذا الملف
 *    ولا يوجد أي بيانات وهمية (Mock Data) في المشروع.
 * =============================================================
 */

const AnalyticsAPI = (() => {
  let tokenClient = null;
  let accessToken = null;
  let gapiInitialized = false;

  /**
   * تحميل مكتبتَي gapi (لاكتشاف الواجهة) و Google Identity Services (لتسجيل الدخول)
   * @returns {Promise<void>}
   */
  function loadGoogleLibraries() {
    return new Promise((resolve, reject) => {
      const gapiScript = document.createElement("script");
      gapiScript.src = "https://apis.google.com/js/api.js";
      gapiScript.onload = () => {
        gapi.load("client", async () => {
          try {
            await gapi.client.init({
              apiKey: CONFIG.API_KEY,
              discoveryDocs: [CONFIG.DISCOVERY_DOC],
            });
            gapiInitialized = true;

            const gisScript = document.createElement("script");
            gisScript.src = "https://accounts.google.com/gsi/client";
            gisScript.onload = () => resolve();
            gisScript.onerror = () => reject(new Error("تعذّر تحميل مكتبة تسجيل الدخول من Google"));
            document.head.appendChild(gisScript);
          } catch (err) {
            reject(err);
          }
        });
      };
      gapiScript.onerror = () => reject(new Error("تعذّر تحميل مكتبة Google API"));
      document.head.appendChild(gapiScript);
    });
  }

  /**
   * تهيئة عميل تسجيل الدخول (Token Client) وطلب صلاحية القراءة فقط
   * @returns {Promise<void>}
   */
  function initTokenClient() {
    return new Promise((resolve, reject) => {
      try {
        tokenClient = google.accounts.oauth2.initTokenClient({
          client_id: CONFIG.CLIENT_ID,
          scope: CONFIG.SCOPES,
          callback: (response) => {
            if (response.error) {
              reject(response);
              return;
            }
            accessToken = response.access_token;
            gapi.client.setToken({ access_token: accessToken });
            resolve(response);
          },
        });
      } catch (err) {
        reject(err);
      }
    });
  }

  /**
   * بدء عملية تسجيل الدخول الكاملة (تحميل المكتبات + طلب التوكن)
   * @returns {Promise<void>}
   */
  async function signIn() {
    if (!gapiInitialized) {
      await loadGoogleLibraries();
    }
    if (!tokenClient) {
      await initTokenClient();
    }
    return new Promise((resolve, reject) => {
      tokenClient.callback = (response) => {
        if (response.error) {
          reject(response);
          return;
        }
        accessToken = response.access_token;
        gapi.client.setToken({ access_token: accessToken });
        resolve(response);
      };
      tokenClient.requestAccessToken({ prompt: accessToken ? "" : "consent" });
    });
  }

  /**
   * تسجيل الخروج وإلغاء صلاحية التوكن الحالي
   */
  function signOut() {
    if (accessToken) {
      google.accounts.oauth2.revoke(accessToken, () => {});
    }
    accessToken = null;
    gapi.client.setToken(null);
    Utils.clearCache();
  }

  /**
   * التحقق مما إذا كان المستخدم مسجّل الدخول حاليًا
   * @returns {boolean}
   */
  function isSignedIn() {
    return Boolean(accessToken);
  }

  /**
   * دالة عامة لتنفيذ تقرير (Report) من GA4 Data API مع دعم التخزين المؤقت
   * @param {Object} requestBody - جسم الطلب وفق مواصفة GA4 runReport
   * @param {boolean} [useCache=true]
   * @returns {Promise<Object>} استجابة GA4 الخام
   */
  async function runReport(requestBody, useCache = true) {
    const cacheKey = "report:" + JSON.stringify(requestBody);
    if (useCache) {
      const cached = Utils.getCache(cacheKey);
      if (cached) return cached;
    }

    if (!accessToken) {
      throw new Error("يجب تسجيل الدخول أولاً للوصول إلى بيانات Google Analytics");
    }

    const url = `${CONFIG.API_BASE_URL}/properties/${CONFIG.GA4_PROPERTY_ID}:runReport`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(requestBody),
    });

    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody?.error?.message || `فشل الطلب برمز الحالة ${response.status}`);
    }

    const data = await response.json();
    if (useCache) {
      Utils.setCache(cacheKey, data, CONFIG.APP.CACHE_DURATION_MINUTES);
    }
    return data;
  }

  /**
   * دالة عامة لتنفيذ تقرير الوقت الحقيقي (Realtime) — تُستخدم لعرض "زوار الآن"
   * @param {Object} requestBody
   * @returns {Promise<Object>}
   */
  async function runRealtimeReport(requestBody) {
    if (!accessToken) {
      throw new Error("يجب تسجيل الدخول أولاً للوصول إلى بيانات Google Analytics");
    }
    const url = `${CONFIG.API_BASE_URL}/properties/${CONFIG.GA4_PROPERTY_ID}:runRealtimeReport`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(requestBody),
    });
    if (!response.ok) {
      const errorBody = await response.json().catch(() => ({}));
      throw new Error(errorBody?.error?.message || `فشل الطلب برمز الحالة ${response.status}`);
    }
    return response.json();
  }

  /**
   * تحويل استجابة GA4 الخام (rows/dimensionHeaders/metricHeaders) إلى مصفوفة
   * كائنات JavaScript سهلة الاستخدام في بقية التطبيق
   * @param {Object} ga4Response
   * @returns {Array<Object>}
   */
  function parseGA4Response(ga4Response) {
    if (!ga4Response || !ga4Response.rows) return [];
    const dimensionHeaders = (ga4Response.dimensionHeaders || []).map((h) => h.name);
    const metricHeaders = (ga4Response.metricHeaders || []).map((h) => h.name);

    return ga4Response.rows.map((row) => {
      const record = {};
      (row.dimensionValues || []).forEach((dv, idx) => {
        record[dimensionHeaders[idx]] = dv.value;
      });
      (row.metricValues || []).forEach((mv, idx) => {
        record[metricHeaders[idx]] = Number(mv.value);
      });
      return record;
    });
  }

  /**
   * استخراج القيمة الإجمالية (totals) من استجابة GA4 لمقياس معيّن
   * @param {Object} ga4Response
   * @param {string} metricName
   * @returns {number}
   */
  function extractTotal(ga4Response, metricName) {
    if (!ga4Response || !ga4Response.totals || ga4Response.totals.length === 0) return 0;
    const metricHeaders = (ga4Response.metricHeaders || []).map((h) => h.name);
    const idx = metricHeaders.indexOf(metricName);
    if (idx === -1) return 0;
    return Number(ga4Response.totals[0].metricValues[idx]?.value || 0);
  }

  return {
    signIn,
    signOut,
    isSignedIn,
    runReport,
    runRealtimeReport,
    parseGA4Response,
    extractTotal,
  };
})();
