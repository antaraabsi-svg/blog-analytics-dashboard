/**
 * =============================================================
 *  ملف الإعدادات الرئيسي - Blog Analytics Dashboard
 * =============================================================
 * هذا الملف يحتوي على جميع مفاتيح ومعرّفات الاتصال بـ
 * Google Analytics Data API (GA4).
 *
 * ⚠️ هام جدًا:
 * لا تقم برفع هذا الملف علنًا إذا كان يحتوي على مفاتيح حساسة
 * في مشروع إنتاجي حقيقي. للاستخدام على GitHub Pages (استضافة
 * ثابتة بدون خادم)، الاعتماد يكون على "تسجيل الدخول عبر
 * OAuth 2.0" من طرف المستخدم نفسه (Client-Side)، وهو ما
 * يجعل الحساب آمنًا لأن التوكن يُنشأ محليًا في متصفح المستخدم
 * ولا يُخزَّن على أي خادم.
 *
 * لشرح تفصيلي كامل لكيفية الحصول على كل قيمة من القيم أدناه،
 * راجع ملف README.md في جذر المشروع (قسم "إعداد Google Analytics").
 * =============================================================
 */

const CONFIG = {
  /**
   * GA4_PROPERTY_ID
   * -----------------------------------------------------------
   * معرّف خاصية Google Analytics 4 (Property ID) الخاصة بمدونتك.
   * تجده في: Google Analytics > Admin (الإدارة) > Property Settings
   * شكل القيمة رقم فقط، مثال: "123456789"
   * ضعه هنا بدون كلمة "properties/" (سيتم إضافتها تلقائيًا بالكود).
   */
  GA4_PROPERTY_ID: "REPLACE_WITH_YOUR_GA4_PROPERTY_ID",

  /**
   * API_KEY
   * -----------------------------------------------------------
   * مفتاح API عام من Google Cloud Console (APIs & Services > Credentials).
   * يُستخدم لتحميل مكتبة gapi ولبعض نداءات الاكتشاف (Discovery).
   * ملاحظة: هذا المفتاح وحده لا يكفي لقراءة بيانات Analytics
   * الخاصة، فهو يُستخدم مع OAuth Client ID معًا.
   */
  API_KEY: "REPLACE_WITH_YOUR_GOOGLE_API_KEY",

  /**
   * CLIENT_ID
   * -----------------------------------------------------------
   * معرّف عميل OAuth 2.0 (نوع "Web Application") من Google Cloud
   * Console. يُستخدم لتسجيل دخول المالك والحصول على إذن قراءة
   * بيانات Google Analytics فقط (Scope للقراءة فقط - Read Only).
   */
  CLIENT_ID: "REPLACE_WITH_YOUR_OAUTH_CLIENT_ID.apps.googleusercontent.com",

  /**
   * نطاقات الصلاحيات المطلوبة من Google (للقراءة فقط - آمنة)
   */
  SCOPES: "https://www.googleapis.com/auth/analytics.readonly",

  /**
   * رابط الـ Discovery Document الخاص بواجهة Google Analytics Data API
   */
  DISCOVERY_DOC: "https://analyticsdata.googleapis.com/$discovery/rest?version=v1beta",

  /**
   * الرابط الأساسي لواجهة GA4 Data API (REST)
   */
  API_BASE_URL: "https://analyticsdata.googleapis.com/v1beta",

  /**
   * إعدادات عامة للتطبيق
   */
  APP: {
    NAME: "لوحة تحكم إحصائيات المدونة",
    DEFAULT_LANGUAGE: "ar",
    DEFAULT_THEME: "light", // light | dark
    DEFAULT_ACCENT_COLOR: "#C9A227",
    DEFAULT_DATE_RANGE: "30d", // آخر 30 يوما
    AUTO_REFRESH_INTERVAL_MINUTES: 5,
    DEFAULT_PAGE_SIZE: 10,
    CACHE_DURATION_MINUTES: 5,
  },
};

// تجميد الكائن لمنع أي تعديل عرضي أثناء التشغيل (حماية إضافية)
Object.freeze(CONFIG.APP);
Object.freeze(CONFIG);
