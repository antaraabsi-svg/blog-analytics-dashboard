# لوحة تحكم إحصائيات المدونة (Blog Analytics Dashboard)

لوحة تحكم عربية بالكامل (RTL)، تعرض إحصائيات مدونة **Blogger** مباشرة من **Google Analytics 4**، بتصميم زجاجي (Glassmorphism) هادئ يدعم الوضع الليلي، وتعمل بالكامل من طرف المتصفح (Client-Side) دون أي خادم — جاهزة للاستضافة على **GitHub Pages**.

> ⚠️ لا يحتوي المشروع على أي بيانات وهمية. جميع الأرقام المعروضة تُقرأ حيًّا من حساب Google Analytics 4 الخاص بك بعد تسجيل الدخول.

---

## المحتويات

1. [هيكل المشروع](#هيكل-المشروع)
2. [الخطوة 1: إنشاء خاصية Google Analytics 4](#الخطوة-1-إنشاء-خاصية-google-analytics-4)
3. [الخطوة 2: الحصول على Property ID](#الخطوة-2-الحصول-على-property-id)
4. [الخطوة 3: تفعيل Google Analytics Data API](#الخطوة-3-تفعيل-google-analytics-data-api)
5. [الخطوة 4: إنشاء API Key](#الخطوة-4-إنشاء-api-key)
6. [الخطوة 5: إنشاء OAuth Client ID](#الخطوة-5-إنشاء-oauth-client-id)
7. [الخطوة 6: تعبئة ملف config.js](#الخطوة-6-تعبئة-ملف-configjs)
8. [الخطوة 7: رفع المشروع إلى GitHub](#الخطوة-7-رفع-المشروع-إلى-github)
9. [الخطوة 8: تفعيل GitHub Pages](#الخطوة-8-تفعيل-github-pages)
10. [الخطوة 9: ربط المشروع بمدونة Blogger](#الخطوة-9-ربط-المشروع-بمدونة-blogger)
11. [كيفية تحديث البيانات](#كيفية-تحديث-البيانات)
12. [الأسئلة الشائعة واستكشاف الأخطاء](#الأسئلة-الشائعة-واستكشاف-الأخطاء)
13. [ملاحظات حول الأمان](#ملاحظات-حول-الأمان)

---

## هيكل المشروع

```
blog-analytics-dashboard/
├── index.html                 # الصفحة الرئيسية
├── css/
│   ├── style.css               # التنسيق الرئيسي (الألوان، البطاقات، الزجاجية)
│   ├── dark.css                 # الوضع الليلي
│   └── responsive.css           # التجاوب مع الشاشات (هاتف/لوحي/حاسوب/4K)
├── js/
│   ├── config.js                 # مفاتيح ومعرّفات Google Analytics (عدّلها أنت)
│   ├── utils.js                  # دوال مساعدة عامة (تنسيق، تصدير، أمان XSS)
│   ├── api.js                    # الاتصال بـ Google Analytics Data API + تسجيل الدخول
│   ├── dashboard.js              # منطق جلب وتحويل بيانات GA4
│   ├── charts.js                 # الرسوم البيانية (Chart.js)
│   ├── map.js                    # الخريطة العالمية التفاعلية (jsVectorMap)
│   └── main.js                   # ربط الواجهة بالأحداث وتنسيق العرض
├── assets/
│   ├── images/                   # صور إضافية (اختياري)
│   ├── icons/                    # أيقونات إضافية (اختياري)
│   └── fonts/                    # خطوط محلية إن أردت عدم الاعتماد على Google Fonts
└── README.md
```

---

## الخطوة 1: إنشاء خاصية Google Analytics 4

1. ادخل إلى [analytics.google.com](https://analytics.google.com).
2. من الأسفل يسارًا، اضغط **الإدارة (Admin)**.
3. في عمود "الحساب" اختر حسابك، أو أنشئ حسابًا جديدًا إن لم يكن لديك واحد.
4. في عمود "الخاصية"، اضغط **إنشاء خاصية (Create Property)**.
5. أدخل اسم الخاصية (مثلًا: اسم مدونتك)، المنطقة الزمنية، والعملة، ثم أكمل الخطوات.
6. عند إعداد "بث بيانات الويب" (Web Data Stream)، أدخل رابط مدونتك على Blogger (مثال: `https://yourblog.blogspot.com`).
7. بعد إنشاء البث، ستحصل على **معرّف القياس (Measurement ID)** الذي يبدأ بـ `G-`؛ هذا يُستخدم لتركيب كود التتبّع داخل المدونة (انظر [الخطوة 9](#الخطوة-9-ربط-المشروع-بمدونة-blogger)).

---

## الخطوة 2: الحصول على Property ID

هذا مختلف عن معرّف القياس (`G-XXXXXXX`) المذكور أعلاه — لوحة التحكم هذه تحتاج **Property ID** الرقمي:

1. من صفحة **الإدارة (Admin)** في Google Analytics.
2. تحت عمود "الخاصية"، اضغط **إعدادات الخاصية (Property Settings)**.
3. ستجد في الأعلى **معرّف الخاصية (Property ID)** وهو رقم فقط، مثال: `123456789`.
4. انسخ هذا الرقم، سنضعه لاحقًا في `js/config.js` ضمن `GA4_PROPERTY_ID`.

---

## الخطوة 3: تفعيل Google Analytics Data API

1. ادخل إلى [console.cloud.google.com](https://console.cloud.google.com).
2. أنشئ مشروعًا جديدًا (أو استخدم مشروعًا موجودًا) من القائمة العلوية.
3. من القائمة الجانبية اذهب إلى **APIs & Services > Library**.
4. ابحث عن **Google Analytics Data API**.
5. اضغط **Enable (تفعيل)**.

---

## الخطوة 4: إنشاء API Key

1. من نفس المشروع في Google Cloud Console، اذهب إلى **APIs & Services > Credentials**.
2. اضغط **Create Credentials > API Key**.
3. سيظهر لك مفتاح API، انسخه.
4. يُستحسن الضغط على **Restrict Key** وتقييد المفتاح بحيث:
   - يعمل فقط مع **Google Analytics Data API**.
   - (اختياري لكن موصى به) تقييد "HTTP referrers" على نطاق GitHub Pages الخاص بك، مثل: `https://username.github.io/*`.
5. ضع هذه القيمة لاحقًا في `js/config.js` ضمن `API_KEY`.

---

## الخطوة 5: إنشاء OAuth Client ID

نظرًا لأن Google Analytics Data API يتطلب صلاحية قراءة على حسابك، لا يكفي مفتاح API وحده — نحتاج **OAuth 2.0 Client ID** ليتمكن المالك من تسجيل الدخول بأمان من المتصفح مباشرة (بدون خادم وسيط، وبدون تخزين كلمة المرور في أي مكان):

1. في **APIs & Services > Credentials**، اضغط **Create Credentials > OAuth client ID**.
2. إن طُلب منك إعداد "شاشة موافقة OAuth" (OAuth Consent Screen) أولًا:
   - اختر نوع المستخدم **External** (أو **Internal** إن كنت تستخدم Google Workspace).
   - أدخل اسم التطبيق (مثال: لوحة تحكم إحصائيات المدونة)، بريدك الإلكتروني للدعم، ثم احفظ.
   - في قسم Scopes، لست بحاجة لإضافة أي شيء يدويًا الآن.
   - في قسم "Test users" (أثناء وضع الاختبار)، أضف بريدك الإلكتروني الذي تسجّل الدخول به.
3. عد إلى **Create Credentials > OAuth client ID**، واختر نوع التطبيق **Web application**.
4. أدخل اسمًا (مثال: Blog Analytics Dashboard).
5. تحت **Authorized JavaScript origins**، أضف رابط استضافتك على GitHub Pages بالضبط، مثال:
   ```
   https://username.github.io
   ```
   وأضف أيضًا `http://localhost:5500` (أو أي منفذ تستخدمه محليًا) إن رغبت باختبار المشروع على جهازك أولًا.
6. اضغط **Create**، وانسخ **Client ID** الناتج (ينتهي بـ `.apps.googleusercontent.com`).
7. ضع هذه القيمة لاحقًا في `js/config.js` ضمن `CLIENT_ID`.
8. أخيرًا، تأكد أن البريد الإلكتروني الذي ستسجّل به الدخول لديه صلاحية **قراءة** على الأقل (Viewer) في خاصية Google Analytics التي أنشأتها في الخطوة 1 (من Admin > Property Access Management).

---

## الخطوة 6: تعبئة ملف config.js

افتح الملف `js/config.js` وعدّل القيم التالية فقط:

```js
const CONFIG = {
  GA4_PROPERTY_ID: "123456789",                                  // من الخطوة 2
  API_KEY: "AIzaSyXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",             // من الخطوة 4
  CLIENT_ID: "1234567890-xxxxxxxxxxxx.apps.googleusercontent.com", // من الخطوة 5
  // باقي القيم يمكن تركها كما هي
};
```

احفظ الملف. هذا كل التعديل المطلوب لتشغيل اللوحة بالكامل.

---

## الخطوة 7: رفع المشروع إلى GitHub

إن لم يكن لديك حساب GitHub، أنشئ واحدًا من [github.com](https://github.com).

### عبر واجهة GitHub مباشرة (الأسهل)
1. اضغط **New repository**.
2. اختر اسمًا للمستودع، مثلًا `blog-analytics-dashboard`.
3. اجعله **Public** (مطلوب لتفعيل GitHub Pages مجانًا في الحسابات الشخصية العادية).
4. بعد الإنشاء، اضغط **Add file > Upload files**، واسحب جميع ملفات ومجلدات المشروع، ثم اضغط **Commit changes**.

### عبر سطر الأوامر (Git)
```bash
cd blog-analytics-dashboard
git init
git add .
git commit -m "إطلاق أول نسخة من لوحة تحكم إحصائيات المدونة"
git branch -M main
git remote add origin https://github.com/USERNAME/blog-analytics-dashboard.git
git push -u origin main
```
استبدل `USERNAME` باسم المستخدم الخاص بك على GitHub.

---

## الخطوة 8: تفعيل GitHub Pages

1. داخل مستودعك على GitHub، اذهب إلى **Settings > Pages**.
2. تحت **Build and deployment > Source**، اختر **Deploy from a branch**.
3. اختر الفرع **main** والمجلد **/ (root)**.
4. اضغط **Save**.
5. انتظر دقيقة أو دقيقتين، ثم ستظهر لك رسالة برابط الموقع، بالشكل:
   ```
   https://username.github.io/blog-analytics-dashboard/
   ```
6. **مهم جدًا:** عد إلى [الخطوة 5](#الخطوة-5-إنشاء-oauth-client-id) في Google Cloud Console، وتأكد أن هذا الرابط بالضبط (بدون الجزء الأخير من المسار، أي `https://username.github.io` فقط) مضاف ضمن **Authorized JavaScript origins**.

---

## الخطوة 9: ربط المشروع بمدونة Blogger

هذه اللوحة تعرض إحصائيات مدونتك، لكنها لا "تُثبَّت" داخل Blogger — بل تعمل كموقع منفصل يقرأ بيانات Google Analytics الخاصة بنفس المدونة. للربط الصحيح، تأكد من:

1. أن مدونتك على Blogger مرتبطة فعليًا بخاصية GA4 التي أنشأتها:
   - من لوحة تحكم Blogger، اذهب إلى **الإعدادات > تحليلات الحالة (Statistics/Analytics)**.
   - إن كان Blogger يدعم في واجهتك خانة "معرف Google Analytics"، ألصق فيها **معرّف القياس** (`G-XXXXXXX`) الذي حصلت عليه في الخطوة 1.
   - إن لم تجد هذه الخانة، أضف كود Google Analytics يدويًا: من **السمة (Theme) > تعديل HTML**، وألصق كود GA4 (Global Site Tag) قبل إغلاق وسم `</head>` مباشرة. يمكنك نسخ هذا الكود من Google Analytics عبر **Admin > Data Streams > اختر البث > عرض تعليمات العلامة (View tag instructions)**.
2. بعد الربط، امنح المدونة بضعة أيام لتجميع بيانات كافية قبل أن تعكس اللوحة أرقامًا ذات معنى.
3. لا حاجة لأي مفتاح API خاص بـ Blogger نفسه — اللوحة تعتمد فقط على Google Analytics.

---

## كيفية تحديث البيانات

- **تحديث تلقائي:** اللوحة تُحدّث بياناتها كل 5 دقائق افتراضيًا (يمكن تعديل هذه القيمة من `CONFIG.APP.AUTO_REFRESH_INTERVAL_MINUTES` في `config.js`، أو تعطيلها من قائمة الإعدادات داخل اللوحة).
- **تحديث يدوي:** اضغط أيقونة التحديث (⟳) في الشريط العلوي في أي وقت.
- **التخزين المؤقت (Cache):** لتقليل عدد الطلبات المرسلة إلى Google، تُخزَّن نتائج كل استعلام لمدة 5 دقائق افتراضيًا (`CONFIG.APP.CACHE_DURATION_MINUTES`). الضغط على "تحديث الآن" يفرغ هذا التخزين المؤقت فورًا.
- **بيانات الوقت الفعلي:** إحصائيات Google Analytics التاريخية (خارج تقرير Realtime) قد تستغرق من بضع ساعات حتى 24 ساعة لتنعكس بدقة كاملة، وهذا سلوك طبيعي من Google وليس خللًا في اللوحة.

---

## الأسئلة الشائعة واستكشاف الأخطاء

**ظهرت رسالة "تعذّر تسجيل الدخول" عند الضغط على الزر:**
- تأكد أنك عدّلت `GA4_PROPERTY_ID` و`API_KEY` و`CLIENT_ID` في `config.js` بالقيم الصحيحة (وليست القيم الافتراضية `REPLACE_WITH...`).
- تأكد أن رابط GitHub Pages الخاص بك مضاف ضمن **Authorized JavaScript origins** في إعدادات OAuth Client، وأن الرابط مطابق تمامًا (بدون شرطة مائلة زائدة).
- إن كان تطبيق OAuth ما زال في **وضع الاختبار (Testing)**، تأكد أن بريدك الإلكتروني مضاف ضمن **Test users**.

**البطاقات تعرض "—" ولا تتحدث أبدًا:**
- تحقق من أنك منحت حساب Google الذي سجّلت به الدخول صلاحية **Viewer** على الأقل على خاصية Analytics (من Admin > Property Access Management).
- تحقق من صحة `GA4_PROPERTY_ID` (رقم فقط بدون كلمة "properties/").
- افتح أدوات المطوّر في المتصفح (F12) وراجع تبويب Console لرؤية رسالة الخطأ الدقيقة القادمة من Google.

**الخريطة لا تظهر:**
- تأكد من اتصال الإنترنت، لأن مكتبة الخريطة (jsVectorMap) تُحمَّل من شبكة CDN خارجية.
- تحقق أن مانع الإعلانات (Ad-blocker) لا يحجب نطاقات `cdn.jsdelivr.net`.

---

## ملاحظات حول الأمان

- هذا المشروع **موقع ثابت بالكامل (Static Site)** بدون أي خادم خلفي (Backend)، وهو النمط الملائم لـ GitHub Pages.
- الاعتماد على **OAuth 2.0** (وليس تخزين كلمة مرور أو مفتاح خاص دائم) يعني أن كل مستخدم يسجّل دخوله بحسابه الخاص، ويُصرَّح له فقط بصلاحية **قراءة** بيانات Analytics.
- توكن الدخول (Access Token) يُخزَّن في ذاكرة المتصفح خلال الجلسة الحالية فقط، ولا يُكتب على القرص ولا يُرسل لأي خادم طرف ثالث.
- جميع بيانات الإدخال المعروضة من مصادر خارجية (أسماء دول، صفحات، مصادر زيارات) تمر عبر دوال تنقية (`Utils.escapeHTML` و`Utils.setSafeText`) لمنع هجمات حقن النصوص (XSS) قبل عرضها.
- لا تشارك مفتاح `API_KEY` أو `CLIENT_ID` مع أي طرف لا تثق به، وقيّد `API_KEY` دائمًا بأضيق نطاق ممكن من إعدادات Google Cloud Console.

---

صُنعت هذه اللوحة لتكون نقطة انطلاق احترافية وقابلة للتخصيص الكامل — عدّل الألوان، أضف مقاييس جديدة، أو وسّع الرسوم البيانية بما يخدم احتياجات مدونتك.
