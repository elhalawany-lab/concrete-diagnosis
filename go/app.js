/* تشخيص مشاكل الخرسانة — نسخة ٠٫٢
   مساحة عمل مستقلة تمامًا عن MixOra: مفيش أي ملف أو مفتاح مشترك.
   كل رقم على الشاشة ليه مصدر: معادلة منشورة، أو حد من كود/ASTM بالبند، أو قراءة مقاسة، أو «تقدير».
   الأرقام اللي المستخدم بيدخلها من مواصفته/تصميمه بتتعلم UNVERIFIED. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var n = function (v) {
    var x = parseFloat(String(v == null ? '' : v)
      .replace(/[\u0660-\u0669]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(',', '.'));
    return isFinite(x) ? x : null;
  };
  var f = function (x, d) {
    if (x == null || !isFinite(x)) return '-';
    return Number(x).toFixed(d == null ? 1 : d);
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  var APP_VER = 'v0.9.5';
  var S = { lang: (localStorage.getItem('cdx-lang') || 'ar'), path: (location.hash || '#heat').slice(1), vals: {} };
  try { S.vals = JSON.parse(localStorage.getItem('cdx-vals') || '{}') || {}; } catch (e) { S.vals = {}; }
  if (S.lang !== 'en') S.lang = 'ar';
  var L = function (ar, en) { return S.lang === 'en' ? en : ar; };
  var pill = function (t, c) { return '<span class="pill ' + c + '">' + esc(t) + '</span>'; };

  /* ---------- المصادر ---------- */
  var SRC = {
    w22: L('المعادلة الموزونة ٠٫٢٢ للركام والأسمنت — ACI 305R ملحق أ', 'Weighted equation, 0.22 for aggregate and cement - ACI 305R Appendix A'),
    menzel: L('معادلة منزل لمعدل التبخر — ACI 305R قسم ٤٫٢', 'Menzel evaporation equation - ACI 305R Section 4.2'),
    hot: L('ACI 305R-20: ٣٫١ المشاكل المتوقعة، ٣٫٣ الاحتياطات، ملحق ب التبريد', 'ACI 305R-20: 3.1 potential problems, 3.3 practices, Appendix B cooling'),
    c143: L('ASTM C143/C143M — أنواع الهبوط (حقيقي / قص / انهيار)', 'ASTM C143/C143M - slump types (true, shear, collapse)'),
    c232: L('ASTM C232/C232M — اختبار النزف', 'ASTM C232/C232M - bleeding test'),
    aci211: L('ACI 211.1 فصل ٦ — تعديل نسب الخلطة بعد التجربة', 'ACI 211.1 Chapter 6 - adjustment of trial proportions'),
    ascc17: L('ASCC Position Statement #17 — الهبوط الحر للخرسانة', 'ASCC Position Statement #17 - free fall of concrete'),
    c94slump: L('ASTM C94 §7.1.1 و§7.1.2 — تفاوتات الهبوط', 'ASTM C94 7.1.1 and 7.1.2 - slump tolerances'),
    c94water: L('ASTM C94 §12.7 — إضافة المية في الموقع', 'ASTM C94 12.7 - water addition at the job site'),
    aci318wcm: L('ACI 318-19 جدول 19.3.2.1 — أقصى نسبة م/أ حسب فئة التعرض (ملخص NRMCA CIP 44)', 'ACI 318-19 Table 19.3.2.1 - max w/cm by exposure class (NRMCA CIP 44 summary)'),
    c403: L('ASTM C403/C403M — زمن الشك بمقاومة الاختراق', 'ASTM C403/C403M - time of setting by penetration resistance'),
    c39: L('ASTM C39/C39M — مقاومة الضغط للعينات الأسطوانية', 'ASTM C39/C39M - compressive strength of cylindrical specimens'),
    aci318acc: L('ACI 318-19 §26.12.3.1 — قبول نتائج المقاومة', 'ACI 318-19 26.12.3.1 - acceptance of strength test results'),
    ecp: L('ECP 203 — القيمة يدخلها المستخدم وتتعلم UNVERIFIED (الكود مش محمّل)', 'ECP 203 - user-entered value, marked UNVERIFIED (code not loaded)')
  };

  /* ---------- حدود مقتبسة من مصادر ---------- */
  // ACI 318-19 جدول 19.3.2.1 (من ملخص NRMCA CIP 44)
  var WCM = [
    { id: 'none', label: L('F0 · S0 · W0 · C0 · C1 · W1 — مفيش حد م/أ', 'F0 S0 W0 C0 C1 W1 - no w/cm limit'), max: null, minFc: 2500, psi: true },
    { id: 'f1', label: L('F1 — تعرض محدود للتجمد والذوبان', 'F1 - limited freezing and thawing'), max: 0.55, minFc: 3500, psi: true },
    { id: 's1w2', label: L('S1 · W2 — كبريتات متوسطة / ملامس للمية', 'S1 W2 - moderate sulfate / water contact'), max: 0.50, minFc: 4000, psi: true },
    { id: 's2', label: L('S2 · S3 (اختيار ١) · F2 · F3 بدون تسليح', 'S2 S3 option 1 F2 F3 plain'), max: 0.45, minFc: 4500, psi: true },
    { id: 'c2', label: L('C2 · F3 مسلح · S3 (اختيار ٢)', 'C2 F3 reinforced S3 option 2'), max: 0.40, minFc: 5000, psi: true }
  ];

  // ASTM C94 §7.1.2 تفاوتات الهبوط (سم)
  function slumpTol(spec) {
    if (spec == null) return null;
    if (spec <= 5) return 1.5;        // ≤2 in [50 mm] → ±1/2 in [15 mm]
    if (spec <= 10) return 2.5;       // >2–4 in [50–100 mm] → ±1 in [25 mm]
    return 4.0;                       // >4 in [100 mm] → ±1½ in [40 mm]
  }

  /* ---------- المسارات ---------- */
  var PATHS = [];

  /* ===== ١) الحرارة ===== */
  PATHS.push({
    id: 'heat',
    essentials: ['ta', 'rh', 'tAgg', 'tCem', 'tWat', 'mCem', 'mWat', 'mSand', 'mGrav'],
    tab: L('الحرارة', 'Heat'),
    title: L('مسار الحرارة وفقد الهبوط', 'Heat and slump-loss path'),
    intro: L('حرارة الخلط والتبخر مقابل حد 35 °م و1.0 كجم/م²/س.', 'Mix temperature and evaporation against 35 °C and 1.0 kg/m²/h.'),
    groups: [
      { t: L('الجو في الموقع', 'Site weather'), f: ['ta', 'rh', 'wind', 'haul'] },
      { t: L('حرارة المكوّنات والرطوبة', 'Component temperatures and moisture'), f: ['tAgg', 'tCem', 'tWat', 'moist', 'ice', 'tMeas'] },
      { t: L('كميات الخلطة لكل م³', 'Mix quantities per m³'), f: ['mCem', 'mWat', 'mSand', 'mGrav'] },
      { t: L('الهبوط في الموقع', 'Slump on site'), f: ['slumpIn', 'slumpOut'] }
    ],
    fields: {
      ta: { l: L('حرارة الجو °م', 'Air temp °C'), d: '38' },
      rh: { l: L('الرطوبة النسبية ٪', 'Relative humidity %'), d: '25' },
      wind: { l: L('سرعة الرياح كم/س', 'Wind speed km/h'), d: '20' },
      haul: { l: L('زمن النقل (دقيقة)', 'Haul time (min)'), d: '45' },
      tAgg: { l: L('حرارة الركام °م', 'Aggregate temp °C'), d: '42' },
      tCem: { l: L('حرارة الأسمنت °م', 'Cement temp °C'), d: '55' },
      tWat: { l: L('حرارة المية °م', 'Water temp °C'), d: '30' },
      moist: { l: L('رطوبة الركام ٪', 'Aggregate moisture %'), d: '2' },
      ice: { l: L('تلج كجم/م³', 'Ice kg/m³'), d: '0' },
      tMeas: { l: L('حرارة الخرسانة المقاسة °م', 'Measured concrete temp °C'), d: '', hint: L('اختياري', 'optional') },
      mCem: { l: L('أسمنت كجم', 'Cement kg'), d: '400' },
      mWat: { l: L('مية لتر', 'Water L'), d: '175' },
      mSand: { l: L('رمل كجم', 'Sand kg'), d: '700' },
      mGrav: { l: L('ركام كجم', 'Gravel kg'), d: '1100' },
      slumpIn: { l: L('الهبوط عند المحطة سم', 'Slump at plant cm'), d: '12' },
      slumpOut: { l: L('الهبوط عند الاستلام سم', 'Slump at delivery cm'), d: '6' }
    },
    compute: function (v) {
      var ma = (v.mSand || 0) + (v.mGrav || 0), mc = v.mCem || 0, mw = v.mWat || 0, mice = v.ice || 0;
      var mwa = ma * (v.moist || 0) / 100;
      var free = Math.max(0, mw - mwa);
      var den = 0.22 * (ma + mc) + mw + mice;
      var calcT = den > 0 ? (0.22 * ((v.tAgg || 0) * ma + (v.tCem || 0) * mc) + (v.tWat || 0) * free + (v.tAgg || 0) * mwa - 80 * mice) / den : null;
      var tc = v.tMeas != null ? v.tMeas : calcT;
      var tcSrc = v.tMeas != null ? L('مقاس', 'measured') : L('محسوب = تقدير', 'calculated = estimate');
      var ev = null, neg = false;
      if (tc != null && v.ta != null && v.rh != null) {
        ev = 5e-6 * (Math.pow(tc + 18, 2.5) - (v.rh / 100) * Math.pow(v.ta + 18, 2.5)) * ((v.wind || 0) + 4);
        neg = ev < 0; ev = Math.max(0, ev);
      }
      var tempHigh = tc != null && tc >= 35, evapHigh = ev != null && ev > 1.0;
      var out = { pills: [], kpis: [], diags: [], rows: [], notes: [] };

      var tTxt = tc == null ? '' : L('حرارة الخرسانة ', 'Concrete temp ') + f(tc, 1) + L(' °م', ' °C');
      var eTxt = ev == null ? '' : L('التبخر ', 'Evaporation ') + f(ev, 2) + L(' كجم/م²/س', ' kg/m²/h');
      if (tempHigh && evapHigh) out.verdict = { cls: 'hot', title: tTxt + L(' فوق 35 بـ ', ' above 35 by ') + f(tc - 35, 1) + L(' · ', ' · ') + eTxt + L(' فوق 1.0 بـ ', ' above 1.0 by ') + f(ev - 1, 2) };
      else if (tempHigh) out.verdict = { cls: 'hot', title: tTxt + L(' فوق 35 بـ ', ' above 35 by ') + f(tc - 35, 1) };
      else if (evapHigh) out.verdict = { cls: 'warn', title: eTxt + L(' فوق 1.0 بـ ', ' above 1.0 by ') + f(ev - 1, 2) };
      else out.verdict = { cls: 'ok', title: tTxt + (tc != null ? L(' تحت 35 بـ ', ' below 35 by ') + f(35 - tc, 1) : '') + (ev != null ? L(' · ', ' · ') + eTxt + L(' تحت 1.0', ' below 1.0') : '') };

      out.pills.push(tc != null ? { t: L('حرارة الخرسانة ', 'Concrete temp ') + f(tc, 1) + L(' °م — ', ' °C - ') + (tempHigh ? L('فوق 35', 'above 35') : L('تحت 35', 'below 35')), c: tempHigh ? 'red' : 'green' } : { t: L('حرارة الخرسانة: كمّل كميات الخلطة', 'Concrete temp: complete the mix quantities'), c: 'grey' });
      out.pills.push(ev != null ? { t: L('التبخر ', 'Evaporation ') + f(ev, 2) + L(' كجم/م²/س — ', ' kg/m²/h - ') + (evapHigh ? L('فوق 1.0', 'above 1.0') : L('تحت 1.0', 'below 1.0')), c: evapHigh ? 'red' : 'green' } : { t: L('التبخر: محتاج حرارة ورطوبة ورياح', 'Evaporation: needs temperature, humidity and wind'), c: 'grey' });
      out.pills.push({ t: tcSrc, c: v.tMeas != null ? 'green' : 'amber' });

      out.kpis.push({ big: tc == null ? '-' : f(tc, 1) + L(' °م', ' °C'), label: v.tMeas != null ? L('حرارة الخرسانة المقاسة', 'Measured concrete temp') : L('حرارة الخرسانة — محسوبة (تقدير)', 'Concrete temp - calculated (estimate)'), tone: v.tMeas != null ? 'accent' : 'grey' });
      out.kpis.push({ big: ev == null ? '-' : f(ev, 2), label: L('معدل التبخر كجم/م²/ساعة', 'Evaporation kg/m²/h'), tone: evapHigh ? 'accent' : 'grey' });
      var loss = (v.slumpIn != null && v.slumpOut != null) ? Math.max(0, v.slumpIn - v.slumpOut) : null;
      out.kpis.push({ big: loss == null ? '-' : f(loss, 1) + L(' سم', ' cm'), label: L('فقد الهبوط المقاس', 'Measured slump loss'), tone: loss == null ? 'grey' : 'accent' });

      if (tempHigh) out.diags.push({
        sev: 1,
        title: L('حرارة الخرسانة فوق حد 35 °م', 'Concrete temperature above the 35 °C limit'),
        why: L('حرارة الخرسانة المستخدمة ', 'Concrete temperature used ') + f(tc, 1) + L(' °م (', ' °C (') + tcSrc + L(') ≥ 35 °م.', ') ≥ 35 °C.'),
        problems: [
          L('فقد هبوط أسرع وميل لزيادة المية في الموقع', 'Faster slump loss and a tendency to add water on site'),
          L('شك أسرع: صعوبة في التشغيل والتشطيب وخطر وصلات باردة', 'Faster set: harder placing and finishing, risk of cold joints'),
          L('ميل أكبر للشقوق اللدنة والحرارية', 'Greater tendency for plastic and thermal cracking'),
          L('مقاومة أقل لو اتزادت مية لتعويض الهبوط', 'Lower strength if water is added to restore slump')
        ],
        check: L('قيس حرارة الخرسانة بالترمومتر عند الاستلام وقبل الصب — الرقم اللي يحكم هو المقاس مش المحسوب.', 'Measure concrete temperature with a thermometer at delivery and before placing - the measured value governs, not the calculated one.'),
        fix: [
          L('تلج أو مية مبردة (ACI 305R ملحق ب)', 'Ice or chilled water (ACI 305R Appendix B)'),
          L('تبريد الركام ورشّه قبل الخلط', 'Cool and wet the aggregate before mixing'),
          L('مؤخر شك Type G (ASTM C494 Type G) بالجرعة اللي توصي بيها الشركة المصنعة', 'Type G retarding admixture (ASTM C494 Type G) at the manufacturer dose'),
          L('تقصير النقل وتغطية البراميل', 'Shorten the haul and cover the drums'),
          L('الصب في وقت أبرد من اليوم', 'Place during the cooler part of the day')
        ],
        ref: SRC.hot
      });
      if (evapHigh) out.diags.push({
        sev: 1,
        title: L('معدل تبخر عالي — خطر شقوق لدنة', 'High evaporation - plastic shrinkage risk'),
        why: L('معدل التبخر المحسوب ', 'Calculated evaporation ') + f(ev, 2) + L(' كجم/م²/ساعة > 1.0', ' kg/m²/h > 1.0'),
        problems: [L('شقوق لدنة قبل الشك', 'Plastic shrinkage cracks before setting'), L('سطح أضعف في الطبقة العليا', 'Weaker top layer')],
        check: L('راقب السطح بعد التشطيب مباشرة؛ علامة الخطر شبكة شقوق سطحية غير منتظمة.', 'Watch the surface right after finishing; an irregular surface crack network is the warning sign.'),
        fix: [L('رش مية ضبابي أو تغطية السطح فورًا', 'Fog spray or cover the surface immediately'), L('معالج تبخير على السطح', 'Evaporation retarder on the surface'), L('صد الشمس والرياح', 'Shade and windbreak'), L('تقليل الزمن بين الخلط والتشطيب', 'Cut the time between mixing and finishing')],
        ref: SRC.menzel
      });
      if (loss != null && loss > 0) out.diags.push({
        sev: 0, measured: true,
        title: L('فقد هبوط مقاس: ', 'Measured slump loss: ') + f(loss, 1) + L(' سم', ' cm'),
        why: L('الهبوط نزل من ', 'Slump fell from ') + f(v.slumpIn, 1) + L(' سم عند المحطة إلى ', ' cm at plant to ') + f(v.slumpOut, 1) + L(' سم عند الاستلام', ' cm at delivery'),
        problems: [L('لو اتعوّض بمية في الموقع، نسبة م/أ بتزيد والمقاومة بتقل', 'If made up with water on site, w/cm rises and strength drops')],
        check: L('اتأكد إن محدش زوّد مية بعد الاستلام، ولو زادت سجّل الكمية.', 'Confirm no water was added after delivery; record any amount added.'),
        fix: [L('مؤخر شك Type G (ASTM C494)', 'Type G retarder (ASTM C494)'), L('تقصير النقل', 'Shorten the haul'), L('تبريد الخلطة', 'Cool the mix')],
        ref: SRC.c94water
      });

      if (den > 0) {
        out.rows.push({ n: L('حرارة الخلط المحسوبة', 'Calculated mix temperature'), v: f(calcT, 1) + L(' °م', ' °C'), s: SRC.w22, tag: 'est' });
        out.rows.push({ n: L('مياه الركام', 'Aggregate water'), v: f(mwa, 1) + L(' كجم', ' kg'), s: SRC.w22, tag: 'est' });
        out.rows.push({ n: L('مياه مضافة', 'Water added'), v: f(free, 1) + L(' لتر', ' L'), s: SRC.w22, tag: 'est' });
      }
      out.rows.push({ n: L('حرارة الخرسانة المستخدمة', 'Concrete temperature used'), v: tc == null ? '-' : f(tc, 1) + L(' °م', ' °C'), s: v.tMeas != null ? L('قراءة ترمومتر', 'thermometer reading') : SRC.w22, tag: v.tMeas != null ? 'meas' : 'est' });
      out.rows.push({ n: L('معدل التبخر', 'Evaporation rate'), v: ev == null ? '-' : f(ev, 2) + L(' كجم/م²/ساعة', ' kg/m²/h'), s: SRC.menzel, tag: 'calc' });
      if (neg) out.notes.push({ ar: 1, t: L('التبخر المحسوب سالب (جو رطب وحرارة سطح قريبة من حرارة الجو) — بيتحسب صفر.', 'Calculated evaporation is negative (humid air, surface near air temperature) - taken as zero.') });
      out.rows.push({ n: L('فقد الهبوط', 'Slump loss'), v: loss == null ? '-' : f(loss, 1) + L(' سم', ' cm'), s: loss == null ? L('محتاج قراءتين', 'needs two readings') : L('قراءتين هبوط في الموقع', 'two slump readings on site'), tag: loss == null ? 'none' : 'meas' });
      return out;
    },
    refs: [SRC.w22, SRC.menzel, SRC.hot, SRC.c94water]
  });

  /* ===== ٢) الانفصال الحبيبي ===== */
  PATHS.push({
    id: 'segregation',
    essentials: ['sSand', 'sGrav', 'sCem', 'sWat'],
    tab: L('الانفصال', 'Segregation'),
    title: L('مسار الانفصال الحبيبي', 'Segregation path'),
    intro: L('نوع الهبوط (C143) والنزف (C232) ونسبة الرمل مقابل تصميمك.', 'Slump type (C143), bleeding (C232) and sand ratio against your design.'),
    groups: [
      { t: L('الهبوط ونوعه (مقاس)', 'Slump and its type (measured)'), f: ['sSlump', 'sType'] },
      { t: L('نسب الخلطة لكل م³', 'Mix proportions per m³'), f: ['sCem', 'sSand', 'sGrav', 'sWat', 'sAdm'] },
      { t: L('نسبة الرمل في تصميمك', 'Sand ratio in your design'), f: ['sSandDesign'] },
      { t: L('الملاحظة في الموقع', 'Site observation'), f: ['sBleed', 'sDrop', 'sHaul'] }
    ],
    fields: {
      sSlump: { l: L('الهبوط المقاس سم', 'Measured slump cm'), d: '14' },
      sType: { l: L('نوع الهبوط', 'Slump type'), type: 'sel', d: 'shear', opts: [{ v: 'true', l: L('حقيقي — ينزل متساوي', 'True - settles evenly') }, { v: 'shear', l: L('قص — ينزل من ناحية', 'Shear - one side slides') }, { v: 'collapse', l: L('انهيار كامل', 'Collapse') }] },
      sCem: { l: L('أسمنت كجم', 'Cement kg'), d: '400' },
      sSand: { l: L('رمل كجم', 'Sand kg'), d: '660' },
      sGrav: { l: L('ركام كجم', 'Gravel kg'), d: '1140' },
      sWat: { l: L('مية لتر', 'Water L'), d: '175' },
      sAdm: { l: L('إضافات لتر', 'Admixture L'), d: '9.5' },
      sSandDesign: { l: L('نسبة الرمل للركام الكلي ٪', 'Sand / total aggregate %'), d: '40', hint: L('من تصميمك — UNVERIFIED', 'from your design - UNVERIFIED') },
      sBleed: { l: L('مية نازفة على السطح', 'Bleed water on surface'), type: 'sel', d: 'layer', opts: [{ v: 'none', l: L('مفيش', 'None') }, { v: 'film', l: L('طبقة رقيقة', 'Thin film') }, { v: 'layer', l: L('طبقة واضحة', 'Visible layer') }] },
      sDrop: { l: L('ارتفاع الصب الحر (متر)', 'Free-fall height (m)'), d: '1.5' },
      sHaul: { l: L('زمن النقل (دقيقة)', 'Haul time (min)'), d: '45' }
    },
    compute: function (v) {
      var out = { pills: [], kpis: [], diags: [], rows: [], notes: [] };
      var agg = (v.sSand || 0) + (v.sGrav || 0);
      var ratio = agg > 0 ? (v.sSand / agg) * 100 : null;
      var wc = (v.sCem > 0) ? (v.sWat / v.sCem) : null;
      var shear = v.sType === 'shear' || v.sType === 'collapse';
      var bleedLayer = v.sBleed === 'layer';
      var ratioGap = (ratio != null && v.sSandDesign != null) ? ratio - v.sSandDesign : null;

      var sParts = [];
      if (ratio != null && v.sSandDesign != null) sParts.push(L('نسبة الرمل ', 'Sand ratio ') + f(ratio, 1) + L('٪ مقابل تصميمك ', '% vs design ') + f(v.sSandDesign, 1) + L(' (', ' (') + (ratioGap >= 0 ? '+' : '') + f(ratioGap, 1) + ')');
      if (shear) sParts.push(L('الهبوط نوعه ', 'slump type ') + (v.sType === 'collapse' ? L('انهيار', 'collapse') : L('قص', 'shear')));
      if (bleedLayer) sParts.push(L('نزف: طبقة مية واضحة', 'bleeding: visible water layer'));
      out.verdict = { cls: (shear || bleedLayer || (ratioGap != null && ratioGap < -1)) ? ((v.sType === 'collapse' || bleedLayer) ? 'hot' : 'warn') : 'ok',
        title: sParts.length ? sParts.join(' · ') : L('مفيش مؤشر انفصال بالأرقام دي', 'no segregation indicator with these values') };

      out.pills.push({ t: L('نوع الهبوط: ', 'Slump type: ') + (v.sType === 'true' ? L('حقيقي', 'true') : v.sType === 'shear' ? L('قص', 'shear') : L('انهيار', 'collapse')), c: shear ? 'red' : 'green' });
      out.pills.push(ratio == null ? { t: L('نسبة الرمل: كمّل الكميات', 'Sand ratio: complete the quantities'), c: 'grey' }
        : { t: L('نسبة الرمل ', 'Sand ratio ') + f(ratio, 1) + L('٪', '%') + (ratioGap != null ? L(' (فرق عن تصميمك ', ' (vs your design ') + (ratioGap >= 0 ? '+' : '') + f(ratioGap, 1) + ')' : ''), c: (ratioGap != null && ratioGap < -1) ? 'amber' : 'green' });
      out.pills.push({ t: L('النزف: ', 'Bleeding: ') + (v.sBleed === 'none' ? L('مفيش', 'none') : v.sBleed === 'film' ? L('طبقة رقيقة', 'thin film') : L('طبقة واضحة', 'visible layer')), c: bleedLayer ? 'red' : (v.sBleed === 'film' ? 'amber' : 'green') });

      out.kpis.push({ big: ratio == null ? '-' : f(ratio, 1) + L('٪', '%'), label: L('نسبة الرمل للركام', 'Sand / aggregate'), tone: 'accent' });
      out.kpis.push({ big: wc == null ? '-' : f(wc, 2), label: L('نسبة م/أ', 'w/c'), tone: 'accent' });
      out.kpis.push({ big: ratioGap == null ? '-' : (ratioGap >= 0 ? '+' : '') + f(ratioGap, 1), label: L('فرق نسبة الرمل عن تصميمك', 'Sand ratio vs design'), tone: 'grey' });

      if (v.sType === 'collapse' || v.sType === 'shear') out.diags.push({
        sev: v.sType === 'collapse' ? 1 : 2,
        title: L('هبوط ', 'Slump ') + (v.sType === 'collapse' ? L('انهيار كامل — الخلطة مش متماسكة', 'collapse - mix lacks cohesion') : L('قص — ميل للانفصال', 'shear - segregation tendency')),
        why: L('ASTM C143 بيعرّف أنواع الهبوط: الحقيقي ينزل متساوي، والقص بينزلق من ناحية، والانهيار بيسقط كله. القص والانهيار مؤشرات على ضعف التماسك.', 'ASTM C143 defines true slump (settles evenly), shear (one side slides) and collapse (falls away). Shear and collapse indicate poor cohesion.'),
        problems: [L('ركام بينفصل عن المونة في الخلاطة أو المضخة', 'Aggregate separating from mortar in the truck or pump'), L('جيوب ركام (rock pockets) في الأركان', 'Rock pockets at corners'), L('سطح غير متساوي ومقاومة متغيرة', 'Uneven surface and variable strength')],
        check: L('اعمل اختبار هبوط تاني على نص الحمولة (C143)، وقارن أول وتاني عينة. وشوف الحمولة وهي بتفرغ: في ركام بيتجمع لوحده؟', 'Run a second slump test at mid-load (C143) and compare; watch discharge for aggregate collecting on its own.'),
        fix: [L('زوّد نسبة الرمل أو قلل الركام الخشن شوية في تصميم الخلطة (ACI 211.1 فصل ٦)', 'Raise the sand content or reduce coarse aggregate in the mix design (ACI 211.1 Chapter 6)'), L('راجع جرعة الملدن ومحتوى العجينة', 'Review the water reducer dose and paste content'), L('فرّغ على مراحل وبعمود/مضخة مش من ارتفاع', 'Discharge in stages, with a chute or pump, not from a height')],
        ref: SRC.c143 + ' · ' + SRC.aci211
      });

      if (bleedLayer) out.diags.push({
        sev: 2,
        title: L('نزف واضح على السطح', 'Visible bleeding'),
        why: L('طبقة مية واضحة على السطح بعد الصب مؤشر على نزف زيادة — مية حرة أكتر من اللي العجينة تشيلها.', 'A visible water layer after placing indicates excess bleeding: more free water than the paste can hold.'),
        problems: [L('نسبة م/أ فعلية أعلى في الطبقة العليا', 'Higher effective w/c in the top layer'), L('سطح ضعيف وغبار', 'Weak, dusty surface'), L('تأخر التشطيب', 'Delayed finishing')],
        check: L('قيس معدل النزف بـ ASTM C232 لو محتاج رقم، أو قيس عمق المية على السطح بعد ٣٠ دقيقة.', 'Measure bleeding rate by ASTM C232 if you need a number, or measure the water depth after 30 minutes.'),
        fix: [L('قلل مية الخلط أو زوّد محتوى الأسمنت/العجينة', 'Reduce mixing water or raise the paste content'), L('راجع نسبة الرمل وإضافة الهواء المحبوس', 'Review sand ratio and air entrainment'), L('أجّل التشطيب لحد ما النزف يخلص', 'Delay finishing until bleeding stops')],
        ref: SRC.c232
      });

      if (ratioGap != null && ratioGap < -1) out.diags.push({
        sev: 2,
        title: L('نسبة الرمل أقل من تصميمك بـ ', 'Sand ratio below your design by ') + f(Math.abs(ratioGap), 1) + L(' نقطة', ' points'),
        why: L('النسبة اللي طالعة من الكميات ', 'Ratio from the entered quantities ') + f(ratio, 1) + L('٪ مقابل تصميمك ', '% vs your design ') + f(v.sSandDesign, 1) + L('٪.', '%.'),
        problems: [L('خلطة خشنة — ميل للانفصال والنزف', 'Harsh mix - segregation and bleeding tendency')],
        check: L('راجع وزن الرمل في تذكرة الخلط، وقارنه بالتصميم. لو الرمل ناقص فعلًا ده سبب كافي.', 'Check the sand weight on the batch ticket against the design.'),
        fix: [L('صحّح وزن الرمل للتصميم', 'Correct the sand weight to the design'), L('لو التصميم نفسه رمل قليل، عدّله (ACI 211.1 فصل ٦)', 'If the design itself is sand-poor, adjust it (ACI 211.1 Chapter 6)')],
        ref: SRC.aci211
      });

      if (v.sDrop != null) out.notes.push({ t: L('ارتفاع الصب الحر المسجل ', 'Free-fall height entered: ') + f(v.sDrop, 1) + L(' م. ASCC PS#17 مش بيحدد حد ارتفاع ثابت؛ بيقول الهبوط الحر مقبول لو الخلطة متماسكة، والخطر بيزيد مع خلطة غير متماسكة أو صب في شبكة تسليح كثيفة.', ' m. ASCC PS#17 sets no fixed height limit: free fall is acceptable with a cohesive mix; risk rises with a poorly cohesive mix or congested reinforcement.') });

      out.rows.push({ n: L('نسبة الرمل للركام الكلي', 'Sand / total aggregate'), v: ratio == null ? '-' : f(ratio, 1) + L('٪', '%'), s: L('محسوبة من الكميات', 'calculated from quantities'), tag: 'calc' });
      out.rows.push({ n: L('نسبة الرمل في تصميمك', 'Sand ratio in your design'), v: v.sSandDesign == null ? '-' : f(v.sSandDesign, 1) + L('٪', '%'), s: L('مدخلة من تصميمك — UNVERIFIED', 'entered from your design - UNVERIFIED'), tag: 'unv' });
      out.rows.push({ n: L('نسبة م/أ', 'w/c'), v: wc == null ? '-' : f(wc, 2), s: L('محسوبة', 'calculated'), tag: 'calc' });
      out.rows.push({ n: L('الهبوط ونوعه', 'Slump and type'), v: (v.sSlump == null ? '-' : f(v.sSlump, 1) + L(' سم', ' cm')) + ' · ' + (v.sType === 'true' ? L('حقيقي', 'true') : v.sType === 'shear' ? L('قص', 'shear') : L('انهيار', 'collapse')), s: SRC.c143, tag: 'meas' });
      out.rows.push({ n: L('النزف', 'Bleeding'), v: v.sBleed === 'none' ? L('مفيش', 'none') : v.sBleed === 'film' ? L('طبقة رقيقة', 'thin film') : L('طبقة واضحة', 'visible layer'), s: L('ملاحظة بصرية — الرقم من ASTM C232', 'visual observation - quantify with ASTM C232'), tag: 'obs' });
      return out;
    },
    refs: [SRC.c143, SRC.c232, SRC.aci211, SRC.ascc17]
  });

  /* ===== ٣) زيادة المياه أو الإضافات ===== */
  PATHS.push({
    id: 'water',
    essentials: ['wCem', 'wWat', 'wSlumpSpec'],
    tab: L('المياه والإضافات', 'Water & admixtures'),
    title: L('مسار زيادة المياه أو الإضافات', 'Excess water or admixture path'),
    intro: L('م/أ وتفاوت الهبوط وإضافة المية مقابل ACI 318 وASTM C94.', 'w/cm, slump tolerance and water addition against ACI 318 and ASTM C94.'),
    groups: [
      { t: L('فئة التعرض في مشروعك', 'Exposure class of your project'), f: ['wClass'] },
      { t: L('الكميات', 'Quantities'), f: ['wCem', 'wWat', 'wAdd'] },
      { t: L('الهبوط', 'Slump'), f: ['wSlumpSpec', 'wSlumpDel'] },
      { t: L('الإضافة', 'Admixture'), f: ['wDose', 'wDoseMax'] },
      { t: L('الزمن في الموقع', 'Time on site'), f: ['wTime', 'wAgreed', 'wAddTimes'] }
    ],
    fields: {
      wClass: { l: L('فئة التعرض', 'Exposure class'), type: 'sel', d: 's1w2', opts: WCM.map(function (c) { return { v: c.id, l: c.label }; }) },
      wCem: { l: L('أسمنت كجم/م³', 'Cement kg/m³'), d: '400' },
      wWat: { l: L('مية التصميم لتر', 'Design water L'), d: '185' },
      wAdd: { l: L('مية مضافة في الموقع لتر', 'Water added on site L'), d: '20' },
      wSlumpSpec: { l: L('الهبوط المطلوب سم', 'Specified slump cm'), d: '12' },
      wSlumpDel: { l: L('الهبوط عند الاستلام سم', 'Slump at delivery cm'), d: '16' },
      wDose: { l: L('جرعة الإضافة لتر/م³', 'Admixture dose L/m³'), d: '9.5' },
      wDoseMax: { l: L('أقصى جرعة من الشركة المصنعة لتر/م³', 'Manufacturer max dose L/m³'), d: '10', hint: L('من نشرة المنتج — UNVERIFIED', 'from the product data sheet - UNVERIFIED') },
      wTime: { l: L('الزمن من الخلط (دقيقة)', 'Time since batching (min)'), d: '75' },
      wAgreed: { l: L('مدة التفريغ المتفق عليها للمشروع (دقيقة)', 'Project-agreed discharge time (min)'), d: '', hint: L('من التذكرة — فاضية = مفيش حكم، ملاحظة بس', 'from the ticket - empty means a note only, no verdict') },
      wAddTimes: { l: L('عدد مرات إضافة المية', 'Number of water additions'), type: 'sel', d: '1', opts: [{ v: '0', l: L('مفيش', 'none') }, { v: '1', l: L('مرة واحدة', 'once') }, { v: '2', l: L('أكتر من مرة', 'more than once') }] }
    },
    compute: function (v) {
      var out = { pills: [], kpis: [], diags: [], rows: [], notes: [] };
      var cls = WCM.filter(function (c) { return c.id === v.wClass; })[0] || WCM[0];
      var wcD = (v.wCem > 0) ? v.wWat / v.wCem : null;
      var wcS = (v.wCem > 0) ? (v.wWat + (v.wAdd || 0)) / v.wCem : null;
      var tol = slumpTol(v.wSlumpSpec);
      var slumpDiff = (v.wSlumpDel != null && v.wSlumpSpec != null) ? v.wSlumpDel - v.wSlumpSpec : null;
      var slumpOut = (tol != null && slumpDiff != null) ? Math.abs(slumpDiff) > tol : null;
      var wcmOut = (cls.max != null && wcS != null) ? wcS > cls.max : null;
      var doseOver = (v.wDoseMax != null && v.wDose != null) ? v.wDose > v.wDoseMax : null;
      var addLate = (v.wAdd || 0) > 0 && v.wTime != null && v.wTime > 15;
      var addMulti = v.wAddTimes === '2';
      // C94 2026: مفيش مدة تفريغ افتراضية — المدة المتفق عليها للمشروع هي اللي تتحكم، وفاضية = ملاحظة بس.
      var agreed = (v.wAgreed != null && v.wAgreed > 0) ? v.wAgreed : null;
      var lateBatch = agreed != null && v.wTime != null && v.wTime > agreed;

      var bad = wcmOut || slumpOut || doseOver || addLate || addMulti || lateBatch;
      var wParts = [];
      if (wcS != null && cls.max != null) wParts.push(L('م/أ ', 'w/cm ') + f(wcS, 2) + (wcmOut ? L(' فوق ', ' above ') + f(cls.max, 2) + L(' بـ ', ' by ') + f(wcS - cls.max, 2) : L(' تحت ', ' below ') + f(cls.max, 2)));
      if (slumpDiff != null && tol != null) wParts.push(L('الهبوط ', 'slump ') + f(v.wSlumpDel, 1) + L(' مقابل ', ' vs ') + f(v.wSlumpSpec, 1) + L(' بتفاوت ±', ' tolerance ±') + f(tol, 1) + (slumpOut ? L(' — خارج', ' - out') : L(' — داخل', ' - within')));
      if (addLate || addMulti) wParts.push(L('مية مضافة ', 'water added ') + f(v.wAdd, 1) + L(' لتر بعد ', ' L at ') + f(v.wTime, 0) + L(' دقيقة', ' min'));
      if (lateBatch) wParts.push(L('الزمن من الخلط ', 'time since batching ') + f(v.wTime, 0) + L(' فوق المتفق ', ' above the agreed ') + f(agreed, 0) + L(' دقيقة', ' min'));
      out.verdict = { cls: bad ? ((wcmOut || addMulti) ? 'hot' : 'warn') : 'ok', title: wParts.length ? wParts.join(' · ') : L('مفيش بند خارج الحد بالأرقام دي', 'no item outside a limit with these values') };

      out.pills.push(wcS == null ? { t: L('م/أ: كمّل الكميات', 'w/cm: complete the quantities'), c: 'grey' }
        : { t: L('م/أ بعد الإضافة ', 'w/cm after addition ') + f(wcS, 2) + (cls.max != null ? L(' — الحد ', ' - limit ') + f(cls.max, 2) : L(' — مفيش حد للفئة دي', ' - no limit for this class')), c: cls.max == null ? 'grey' : (wcmOut ? 'red' : 'green') });
      out.pills.push(tol == null ? { t: L('الهبوط: محتاج القيمة المطلوبة', 'Slump: needs the specified value'), c: 'grey' }
        : { t: L('فرق الهبوط ', 'Slump difference ') + (slumpDiff >= 0 ? '+' : '') + f(slumpDiff, 1) + L(' سم — التفاوت ±', ' cm - tolerance ±') + f(tol, 1), c: slumpOut ? 'red' : 'green' });
      out.pills.push(doseOver == null ? { t: L('الجرعة: محتاج جرعة الشركة', 'Dose: needs the manufacturer dose'), c: 'grey' }
        : { t: L('الجرعة ', 'Dose ') + f(v.wDose, 1) + L(' / أقصى ', ' / max ') + f(v.wDoseMax, 1), c: doseOver ? 'red' : 'green' });

      out.kpis.push({ big: wcS == null ? '-' : f(wcS, 2), label: L('نسبة م/أ بعد الإضافة', 'w/cm after addition'), tone: wcmOut ? 'accent' : 'grey' });
      out.kpis.push({ big: cls.max == null ? L('مفيش حد', 'no limit') : f(cls.max, 2), label: L('حد ACI 318 للفئة', 'ACI 318 limit for the class'), tone: 'grey' });
      out.kpis.push({ big: slumpDiff == null ? '-' : (slumpDiff >= 0 ? '+' : '') + f(slumpDiff, 1) + L(' سم', ' cm'), label: L('فرق الهبوط عن المطلوب', 'Slump vs specified'), tone: slumpOut ? 'accent' : 'grey' });

      if (wcmOut) out.diags.push({
        sev: 1,
        title: L('نسبة م/أ فوق حد ACI 318 لفئة التعرض', 'w/cm above the ACI 318 limit for the exposure class'),
        why: L('م/أ بعد إضافة المية ', 'w/cm after the site addition ') + f(wcS, 2) + L(' والحد للفئة ', ' and the limit for ') + cls.label + ' = ' + f(cls.max, 2) + '.',
        problems: [L('متانة أقل (اختراق مية وأيونات أعلى)', 'Lower durability (higher water and ion penetration)'), L('مقاومة أقل وانكماش أكبر', 'Lower strength and more shrinkage')],
        check: L('راجع تذكرة الخلط: مية التصميم + أي مية مضافة. م/أ الفعلية هي (مية التصميم + المضافة) ÷ الأسمنت.', 'Check the batch ticket: design water plus any added water. Actual w/cm = (design water + added) / cement.'),
        fix: [L('امنع أي إضافة مية إضافية وعدّل بالملدن', 'Stop further water additions; adjust with the water reducer'), L('لو الخلطة اتخلطت بزيادة، اعتبرها في التقييم', 'If the batch is already over-watered, account for it in the assessment'), L('راجع تصميم الخلطة مع فئة التعرض', 'Review the mix design against the exposure class')],
        ref: SRC.aci318wcm
      });

      if (addLate || addMulti) out.diags.push({
        sev: 1,
        title: L('إضافة المية في الموقع خارج شرط ASTM C94', 'Site water addition outside the ASTM C94 condition'),
        why: L('C94 §12.7 بيسمح بإضافة مية مرة واحدة في الموقع، وكل الإضافات تخلص خلال 15 دقيقة من أول إضافة، ومن غير تجاوز محتوى المية الأقصى للخلطة.', 'C94 12.7 allows one water addition at the site, all additions completed within 15 minutes of the first, without exceeding the mix maximum water content.') + ' ' + L('الزمن المسجل ', 'Recorded time ') + f(v.wTime, 0) + L(' دقيقة، وعدد المرات: ', ' min, additions: ') + (addMulti ? L('أكتر من مرة', 'more than once') : L('مرة', 'once')) + '.',
        problems: [L('م/أ غير معروفة بدقة', 'w/cm no longer known precisely'), L('خلطة غير متجانسة لو المية اتضافت متأخر', 'Non-uniform mix if water is added late')],
        check: L('اطلب من المحطة سجل الإضافات، وسجّل الكمية والوقت.', 'Get the plant addition log; record amount and time.'),
        fix: [L('وقف الإضافة المتأخرة', 'Stop late additions'), L('لو الهبوط ناقص، الحل ملدن مش مية', 'If slump is short, use water reducer, not water')],
        ref: SRC.c94water
      });

      if (slumpOut) out.diags.push({
        sev: 2,
        title: L('الهبوط خارج تفاوت ASTM C94', 'Slump outside the ASTM C94 tolerance'),
        why: L('المطلوب ', 'Specified ') + f(v.wSlumpSpec, 1) + L(' سم والمسموح ±', ' cm, tolerance ±') + f(tol, 1) + L(' سم، والمقاس ', ' cm, measured ') + f(v.wSlumpDel, 1) + ' سم.',
        problems: [L('هبوط أعلى من المطلوب غالبًا معناه مية زيادة', 'Higher slump than specified usually means extra water')],
        check: L('لو الهبوط أعلى، اسأل عن سبب الإضافة، وقيس م/أ الفعلية.', 'If slump is high, ask why water was added and compute actual w/cm.'),
        fix: [L('ضبط بالملدن بدل المية', 'Control with water reducer instead of water'), L('التفاوت المسموح في C94 §7.1.2', 'Tolerance per C94 7.1.2')],
        ref: SRC.c94slump
      });

      if (doseOver) out.diags.push({
        sev: 2,
        title: L('جرعة الإضافة فوق أقصى جرعة للشركة المصنعة', 'Admixture dose above the manufacturer maximum'),
        why: L('الجرعة ', 'Dose ') + f(v.wDose, 1) + L(' لتر/م³ والحد اللي دخلته ', ' L/m³ vs the entered maximum ') + f(v.wDoseMax, 1) + L(' — الرقم من نشرة المنتج (UNVERIFIED).', ' - from the product data sheet (UNVERIFIED).'),
        problems: [L('تأخر شك أو هواء محبوس زيادة حسب نوع الإضافة', 'Delayed set or excess air depending on the admixture'), L('فصل أو نزف في بعض الأنواع', 'Separation or bleeding with some types')],
        check: L('راجع نشرة المنتج والجرعة الفعلية، وقيس زمن الشك بـ ASTM C403 لو الشك اتأخر.', 'Check the product data sheet and the actual dose; measure setting time by ASTM C403 if set is delayed.'),
        fix: [L('ارجع للجرعة الموصى بها', 'Return to the recommended dose'), L('لو الجرعة زادت بالغلط، راجع زمن الشك قبل الصب', 'If overdosed, check setting time before placing')],
        ref: SRC.c403
      });

      if (lateBatch) out.diags.push({
        sev: 1,
        title: L('الزمن من الخلط فوق المدة المتفق عليها للمشروع', 'Time since batching above the project-agreed discharge time'),
        why: L('الزمن من الخلط ', 'Time since batching ') + f(v.wTime, 0) + L(' دقيقة والمدة المتفق عليها ', ' min against the agreed ') + f(agreed, 0) + L(' دقيقة. المدة بتيجي من تذكرة المشروع، مش من رقم ثابت في الكود.', ' min. The time comes from the project ticket, not from a fixed number in the code.'),
        problems: [L('خرسانة عدّت المدة المتفق عليها قبل الصب', 'Concrete past the agreed time before placing')],
        check: L('راجع تذكرة المشروع وسجل زمن الخروج من المحطة والوصول.', 'Check the project ticket and the plant-out and arrival times.'),
        fix: [L('لو المدة اتعدت، القرار للمهندس المسؤول حسب التذكرة', 'If the time is exceeded, the decision is the responsible engineer\'s, per the ticket')],
        ref: SRC.c94water
      });
      else if (agreed == null && v.wTime != null) out.notes.push({ t: L('الزمن من الخلط ', 'Time since batching ') + f(v.wTime, 0) + L(' دقيقة — مفيش مدة تفريغ متفق عليها مسجلة. C94 مابتحطش مدة افتراضية؛ المدة بتتفق للمشروع وتتكتب على التذكرة، وادخلها فوق عشان يبقى فيه حكم.', ' min - no agreed discharge time is recorded. C94 sets no default; the time is agreed per project and written on the ticket. Enter it above to get a verdict.') });

      out.rows.push({ n: L('م/أ التصميم', 'Design w/cm'), v: wcD == null ? '-' : f(wcD, 2), s: L('محسوبة من الكميات', 'calculated from quantities'), tag: 'calc' });
      out.rows.push({ n: L('م/أ بعد إضافة الموقع', 'w/cm after site addition'), v: wcS == null ? '-' : f(wcS, 2), s: L('(مية التصميم + المضافة) ÷ الأسمنت', '(design water + added) / cement'), tag: 'calc' });
      out.rows.push({ n: L('حد ACI 318 للفئة', 'ACI 318 limit for the class'), v: cls.max == null ? L('مفيش', 'none') : f(cls.max, 2), s: SRC.aci318wcm, tag: 'code' });
      out.rows.push({ n: L('تفاوت الهبوط المسموح', 'Allowed slump tolerance'), v: tol == null ? '-' : '±' + f(tol, 1) + L(' سم', ' cm'), s: SRC.c94slump, tag: 'code' });
      out.rows.push({ n: L('أقصى جرعة (من نشرة المنتج)', 'Max dose (product data sheet)'), v: v.wDoseMax == null ? '-' : f(v.wDoseMax, 1) + L(' لتر/م³', ' L/m³'), s: L('مدخلة — UNVERIFIED', 'entered - UNVERIFIED'), tag: 'unv' });
      out.rows.push({ n: L('الزمن من الخلط', 'Time since batching'), v: v.wTime == null ? '-' : f(v.wTime, 0) + L(' دقيقة', ' min'), s: SRC.c94water + ' · ' + (agreed == null ? L('مفيش مدة متفق عليها', 'no agreed time') : L('المتفق ', 'agreed ') + f(agreed, 0) + L(' دقيقة', ' min')), tag: 'meas' });
      return out;
    },
    refs: [SRC.aci318wcm, SRC.c94slump, SRC.c94water, SRC.c403]
  });


  /* ===== ٤) الشك ===== */
  PATHS.push({
    id: 'setting',
    essentials: ['t2Air', 't2Conc'],
    tab: L('الشك', 'Setting'),
    title: L('مسار الشك والتأخير', 'Setting and retardation path'),
    intro: L('الجو وحرارة الصب مقابل C94 وACI 306R. القياس الحقيقي محتاج C403.', 'Weather and placing temperature against C94 and ACI 306R. Real measurement needs C403.'),
    groups: [
      { t: L('الجو وحرارة الخرسانة (مقاس)', 'Weather and concrete temperature (measured)'), f: ['t2Air', 't2Conc', 't2Section'] },
      { t: L('الخلطة', 'Mix'), f: ['t2Cem', 't2Adm'] },
      { t: L('الملاحظة', 'Observation'), f: ['t2Hours', 't2Obs'] }
    ],
    fields: {
      t2Air: { l: L('حرارة الجو °م', 'Air temp °C'), d: '8' },
      t2Conc: { l: L('حرارة الخرسانة عند الصب °م', 'Concrete temp at placing °C'), d: '12' },
      t2Section: { l: L('أصغر بُعد للقطاع', 'Smallest section dimension'), type: 'sel', d: 's300', opts: [{ v: 's300', l: L('أقل من 300 مم', 'under 300 mm') }, { v: 's900', l: L('300 – 900 مم', '300-900 mm') }, { v: 's1800', l: L('900 – 1800 مم', '900-1800 mm') }, { v: 'big', l: L('أكبر من 1800 مم', 'over 1800 mm') }] },
      t2Cem: { l: L('أسمنت كجم/م³', 'Cement kg/m³'), d: '400' },
      t2Adm: { l: L('إضافة مؤخرة (Type G) لتر/م³', 'Retarder (Type G) L/m³'), d: '9.5', hint: L('صفر لو مفيش', 'zero if none') },
      t2Hours: { l: L('الزمن من الصب (ساعة)', 'Time since placing (h)'), d: '6' },
      t2Obs: { l: L('الملاحظة', 'Observation'), type: 'sel', d: 'slow', opts: [{ v: 'normal', l: L('شك عادي', 'normal set') }, { v: 'slow', l: L('شك متأخر', 'slow set') }, { v: 'very', l: L('لسه طري جدًا', 'still very soft') }, { v: 'fast', l: L('شك سريع', 'rapid set') }] }
    },
    compute: function (v) {
      var out = { pills: [], kpis: [], diags: [], rows: [], notes: [] };
      var minT = { s300: 13, s900: 10, s1800: 7, big: 5 }[v.t2Section];
      var cold = v.t2Air != null && v.t2Air < 4;
      var lowT = v.t2Conc != null && v.t2Conc < minT;
      var hot = v.t2Conc != null && v.t2Conc >= 35;
      var slow = v.t2Obs === 'slow' || v.t2Obs === 'very';
      var fast = v.t2Obs === 'fast';
      var retarder = (v.t2Adm || 0) > 0;
      var bad = cold || lowT || slow || fast;

      var stTitle;
      if (lowT) stTitle = L('حرارة الصب ', 'Placing temp ') + f(v.t2Conc, 1) + L(' °م أقل من الحد ', ' °C below the limit ') + f(minT, 0) + L(' بـ ', ' by ') + f(minT - v.t2Conc, 1);
      else if (cold) stTitle = L('جو ', 'air ') + f(v.t2Air, 1) + L(' °م — طقس بارد (تحت 4 °م)', ' °C - cold weather (below 4 °C)');
      else if (slow) stTitle = L('شك متأخر بعد ', 'slow set after ') + f(v.t2Hours, 0) + L(' ساعة', ' h') + (retarder ? L(' مع مؤخر ', ' with retarder ') + f(v.t2Adm, 1) + L(' لتر/م³', ' L/m³') : '');
      else if (fast) stTitle = L('شك سريع عند حرارة ', 'rapid set at ') + f(v.t2Conc, 1) + L(' °م', ' °C');
      else stTitle = L('حرارة الصب ', 'Placing temp ') + f(v.t2Conc, 1) + L(' °م فوق الحد ', ' °C above the limit ') + f(minT, 0) + L(' والملاحظة عادية', ' and the observation is normal');
      out.verdict = { cls: bad ? ((slow && cold) || (slow && retarder) ? 'hot' : 'warn') : 'ok', title: stTitle };

      out.pills.push({ t: L('حرارة الجو ', 'Air temp ') + f(v.t2Air, 1) + L(' °م — ', ' °C - ') + (cold ? L('طقس بارد (أقل من 4 °م)', 'cold weather (below 4 °C)') : L('مش طقس بارد', 'not cold weather')), c: cold ? 'red' : 'green' });
      out.pills.push({ t: L('حرارة الخرسانة ', 'Concrete temp ') + f(v.t2Conc, 1) + L(' °م — الحد الأدنى للقطاع ده ', ' °C - minimum for this section ') + f(minT, 0) + L(' °م', ' °C'), c: lowT ? 'red' : 'green' });
      out.pills.push({ t: L('الملاحظة: ', 'Observation: ') + (v.t2Obs === 'normal' ? L('شك عادي', 'normal') : v.t2Obs === 'slow' ? L('متأخر', 'slow') : v.t2Obs === 'very' ? L('لسه طري', 'still soft') : L('سريع', 'rapid')), c: slow ? 'red' : (fast ? 'amber' : 'green') });

      out.kpis.push({ big: L('تقدير', 'estimate'), label: L('زمن الشك — مش مقاس (محتاج C403)', 'Setting time - not measured (needs C403)'), tone: 'grey' });
      out.kpis.push({ big: f(minT, 0) + L(' °م', ' °C'), label: L('أقل حرارة صب مسموحة للقطاع', 'Minimum placing temp for the section'), tone: 'grey' });
      out.kpis.push({ big: f(v.t2Hours, 0) + L(' ساعة', ' h'), label: L('الزمن من الصب', 'Time since placing'), tone: 'accent' });

      if (cold || lowT) out.diags.push({
        sev: cold ? 1 : 2,
        title: L('طقس بارد أو حرارة صب أقل من الحد', 'Cold weather or placing temperature below the limit'),
        why: L('ACI 306R-16 بيعرّف الطقس البارد لما حرارة الجو تنزل أو يُتوقع تنزل تحت 40 °ف (4 °م) خلال فترة الحماية. وASTM C94 §12.8 بيحدد أقل حرارة للخرسانة وقت الصب حسب حجم القطاع: 13 °م لأقل من 300 مم، و10 °م لـ300–900، و7 °م لـ900–1800، و5 °م لأكبر من 1800.', 'ACI 306R-16 defines cold weather as air temperature at or expected below 40 °F (4 °C) during the protection period. ASTM C94 12.8 sets minimum concrete temperature at placing by section size: 13 °C under 300 mm, 10 °C for 300-900, 7 °C for 900-1800, 5 °C over 1800.') + ' ' + L('المسجل: جو ', 'Recorded: air ') + f(v.t2Air, 1) + L(' °م، خرسانة ', ' °C, concrete ') + f(v.t2Conc, 1) + L(' °م، والحد للقطاع ', ' °C, limit for the section ') + f(minT, 0) + L(' °م.', ' °C.'),
        problems: [L('تأخر الشك وضعف مقاومة مبكرة', 'Delayed set and low early strength'), L('خطر تجمد المية في العجينة لو نزلت تحت الصفر قبل المقاومة', 'Risk of freezing water in the paste before strength develops'), L('سطح ضعيف وغبار', 'Weak, dusty surface')],
        check: L('قيس حرارة الخرسانة عند الصب، وسجّل أقل حرارة جو متوقعة خلال فترة الحماية. الحماية من التجمد مطلوبة لحد ما المقاومة توصل 3.5 ميجاباسكال (500 psi) حسب مبدأ ACI 306R.', 'Measure concrete temperature at placing and record the lowest expected air temperature during the protection period. Protection against freezing is required until the concrete reaches 3.5 MPa (500 psi) per ACI 306R.'),
        fix: [L('تدفئة المكونات والمية (من غير تجاوز 32 °م للخرسانة)', 'Heat the materials and water (without exceeding 32 °C concrete)'), L('عزل القوالب وتغطية السطح', 'Insulate the forms and cover the surface'), L('تسريع مناسب لو موصى به (ACI 306R)', 'A suitable accelerator where recommended (ACI 306R)'), L('متفكش العزل مرة واحدة — نزّل الحرارة تدريجي', 'Do not strip insulation at once - reduce temperature gradually')],
        ref: L('ACI 306R-16 §1.1 و§2.2 (تعريف الطقس البارد)، §3.2 (الحماية لحد 3.5 ميجاباسكال)، ASTM C94 §12.8 (أقل حرارة صب)', 'ACI 306R-16 1.1 and 2.2 (cold weather definition), 3.2 (protection to 3.5 MPa), ASTM C94 12.8 (minimum placing temperature)')
      });

      if (slow && retarder) out.diags.push({
        sev: 2,
        title: L('تأخر شك مع وجود مؤخر — احتمال جرعة زيادة', 'Slow set with a retarder present - possible overdose'),
        why: L('الخلطة فيها مؤخر Type G بجرعة ', 'The mix has a Type G retarder at ') + f(v.t2Adm, 1) + L(' لتر/م³، والملاحظة شك متأخر بعد ', ' L/m³, and the observation is slow set after ') + f(v.t2Hours, 0) + L(' ساعة.', ' h.'),
        problems: [L('تأخر التشطيب وفك القوالب', 'Delayed finishing and formwork removal'), L('نزف وفرز في بعض الحالات', 'Bleeding or segregation in some cases'), L('مقاومة مبكرة أقل', 'Lower early strength')],
        check: L('راجع جرعة المؤخر في تذكرة الخلط ونشرة المنتج. القياس الحقيقي لزمن الشك بـ ASTM C403 (مقاومة اختراق على المونة المصفّاة) — مش موجود في المعمل، فالمسجل هنا ملاحظة مش رقم.', 'Check the retarder dose on the batch ticket and product sheet. Real setting time is measured by ASTM C403 (penetration resistance on sieved mortar) - not in the lab, so what is recorded here is an observation, not a number.'),
        fix: [L('ارجع للجرعة الموصى بها', 'Return to the recommended dose'), L('متستعجلش التشطيب — اتبع الملاحظة', 'Do not rush finishing - follow the observation'), L('لو الشك اتأخر جدًا، راجع مع المصمم قبل فك القوالب', 'If set is very late, review with the designer before removing forms')],
        ref: L('ASTM C403/C403M (زمن الشك على المونة المصفّاة) — غير متاح في المعمل', 'ASTM C403/C403M (time of setting) - not available in the lab')
      });

      if (fast || hot) out.diags.push({
        sev: 2,
        title: L('شك سريع — حرارة عالية', 'Rapid set - high temperature'),
        why: L('ACI 305R-20 §3.1 بيذكر زيادة معدل الشك مع الحرارة، وحرارة الخرسانة المسجلة ', 'ACI 305R-20 3.1 lists accelerated setting with temperature; recorded concrete temperature ') + f(v.t2Conc, 1) + ' °م.',
        problems: [L('صعوبة التشغيل والتشطيب ووصلات باردة', 'Harder placing and finishing, cold joints')],
        check: L('قيس حرارة الخرسانة عند الصب، وشوف الهبوط قبل وبعد النقل.', 'Measure concrete temperature at placing and compare slump before and after the haul.'),
        fix: [L('تبريد الخلطة (تلج أو مية مبردة)', 'Cool the mix (ice or chilled water)'), L('مؤخر شك Type G بالجرعة الموصى بها', 'Type G retarder at the recommended dose'), L('تقصير النقل', 'Shorten the haul')],
        ref: L('ACI 305R-20 §3.1 و§3.3', 'ACI 305R-20 3.1 and 3.3')
      });

      out.rows.push({ n: L('الحد الأدنى لحرارة الصب (القطاع)', 'Minimum placing temp (section)'), v: f(minT, 0) + L(' °م', ' °C'), s: L('ASTM C94 §12.8', 'ASTM C94 12.8'), tag: 'code' });
      out.rows.push({ n: L('حرارة الخرسانة المسجلة', 'Recorded concrete temp'), v: f(v.t2Conc, 1) + L(' °م', ' °C'), s: L('قراءة ترمومتر', 'thermometer reading'), tag: 'meas' });
      out.rows.push({ n: L('حرارة الجو', 'Air temp'), v: f(v.t2Air, 1) + L(' °م', ' °C'), s: L('قراءة', 'reading'), tag: 'meas' });
      out.rows.push({ n: L('تعريف الطقس البارد', 'Cold weather definition'), v: L('أقل من 4 °م', 'below 4 °C'), s: L('ACI 306R-16 §1.1 و§2.2', 'ACI 306R-16 1.1 and 2.2'), tag: 'code' });
      out.rows.push({ n: L('زمن الشك', 'Setting time'), v: L('مش مقاس', 'not measured'), s: L('محتاج ASTM C403 — مش في المعمل', 'needs ASTM C403 - not in the lab'), tag: 'none' });
      out.notes.push({ t: L('الكارت ده بيعتمد على الملاحظة والزمن، مش على قياس شك. أي رقم زمني هنا «تقدير» ومش «مقاس».', 'This card relies on observation and time, not on a setting measurement. Any time value here is an estimate, not a measurement.') });
      return out;
    },
    refs: [L('ACI 306R-16 — Guide to Cold Weather Concreting (§1.1، §2.2، §3.2، §7)', 'ACI 306R-16 - Guide to Cold Weather Concreting (1.1, 2.2, 3.2, 7)'), L('ACI 305R-20 §3.1 و§3.3', 'ACI 305R-20 3.1 and 3.3'), L('ASTM C94 §12.8 — أقل حرارة صب', 'ASTM C94 12.8 - minimum placing temperature'), L('ASTM C403/C403M — زمن الشك بمقاومة الاختراق (غير متاح)', 'ASTM C403/C403M - time of setting by penetration resistance on sieved mortar (not available)')]
  });

  /* ===== ٥) المقاومة ===== */
  PATHS.push({
    id: 'strength',
    essentials: ['c2Fc', 'c2R1', 'c2R2', 'c2R3'],
    tab: L('المقاومة', 'Strength'),
    title: L('مسار نقص المقاومة', 'Strength deficiency path'),
    intro: L('القبول على ECP 203-2025 بند ٨-٨، أو ACI 318-19 §26.12.3.1 حسب اختيارك.', 'Acceptance per ECP 203-2025 clause 8-8, or ACI 318-19 26.12.3.1 depending on your choice.'),
    groups: [
      { t: L('الكود', 'Code'), f: ['c2Code'] },
      { t: L('التصميم', 'Design'), f: ['c2Fc', 'c2Type'] },
      { t: L('٣ نتائج مكعبات من نفس القلبة (كجم/سم²)', 'Three cube results from the same batch (kg/cm²)'), f: ['c2R1', 'c2R2', 'c2R3'] },
      { t: L('سجل النتائج السابقة', 'Previous results record'), f: ['c2Hist', 'c2Vol'] },
      { t: L('ظروف التنفيذ', 'Execution conditions'), f: ['c2Age', 'c2Conf', 'c2Wc', 'c2Cure'] },
      { t: L('تقدير ٢٨ يوم (مش حكم)', '28-day estimate (not a verdict)'), f: ['eCem', 'eGrade', 'eR7'] }
    ],
    fields: {
      c2Code: { l: L('الكود', 'Code'), type: 'sel', d: 'ecp', opts: [{ v: 'ecp', l: 'ECP 203-2025' }, { v: 'aci', l: 'ACI 318-19' }] },
      c2Fc: { l: L('المقاومة المطلوبة fcu كجم/سم²', 'Specified fcu kg/cm²'), d: '300' },
      c2Hist: { l: L('نتائج سابقة لنفس الرتبة والمورد (كجم/سم²، مفصولة بفاصلة)', 'Previous results, same grade and supplier (kg/cm², comma separated)'), type: 'txt', d: '', hint: L('الأقدم ← الأحدث', 'oldest -> newest') },
      c2Vol: { l: L('حجم الصب م³', 'Pour volume m³'), d: '', hint: L('اختياري — لعدد المكعبات', 'optional - cube count') },
      c2Type: { l: L('نوع العينة', 'Specimen type'), type: 'sel', d: 'cyl', opts: [{ v: 'cyl', l: L('أسطوانة (ASTM C39)', 'cylinder (ASTM C39)') }, { v: 'cube', l: L('مكعب', 'cube') }] },
      c2R1: { l: L('نتيجة ١', 'Result 1'), d: '285' },
      c2R2: { l: L('نتيجة ٢', 'Result 2'), d: '272' },
      c2R3: { l: L('نتيجة ٣', 'Result 3'), d: '258' },
      c2Age: { l: L('العمر عند الاختبار', 'Test age'), type: 'sel', d: '28', opts: [{ v: '28', l: L('٢٨ يوم — مؤكد', '28 days - confirmed') }, { v: 'other', l: L('عمر تاني / غير مؤكد', 'other / not confirmed') }] },
      c2Conf: { l: L('النتائج دي إيه؟', 'What are these results?'), type: 'sel', d: 'no', opts: [{ v: 'yes', l: L('متوسط ٣ اختبارات أسطوانية متتالية', 'average of three consecutive cylinder tests') }, { v: 'no', l: L('عينات فردية / مش متأكد', 'individual specimens / not confirmed') }] },
      c2Wc: { l: L('نسبة م/أ', 'w/cm'), d: '0.49' },
      c2Cure: { l: L('المعالجة', 'Curing'), type: 'sel', d: 'wet', opts: [{ v: 'wet', l: L('معالجة مية', 'water curing') }, { v: 'compound', l: L('مركب معالجة', 'curing compound') }, { v: 'none', l: L('مفيش', 'none') }] },
      eCem: { l: L('محتوى الأسمنت كجم/م³', 'Cement content kg/m³'), d: '350' },
      eGrade: { l: L('درجة الأسمنت (MPa)', 'Cement grade (MPa)'), type: 'sel', d: '42.5', opts: [{ v: '32.5', l: '32.5' }, { v: '42.5', l: '42.5' }, { v: '52.5', l: '52.5' }] },
      eR7: { l: L('مقاومة ٧ يوم مقاسة (MPa)', 'Measured 7-day strength (MPa)'), d: '', hint: L('اختياري — للمعادلة التانية بس', 'optional - second method only') }
    },
    compute: function (v) {
      var out = { pills: [], kpis: [], diags: [], rows: [], notes: [] };
      var U = L(' كجم/سم²', ' kg/cm²');
      var fc = v.c2Fc;
      var res = [v.c2R1, v.c2R2, v.c2R3].filter(function (x) { return x != null; });
      var hist = String(v.c2Hist == null ? '' : v.c2Hist).split(/[,;\s]+/).map(function (x) { return n(x); }).filter(function (x) { return x != null; });
      var code = v.c2Code === 'aci' ? 'aci' : 'ecp';
      var mean = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
      var grpAvg = mean(res);
      var kept = grpAvg == null ? [] : res.filter(function (x) { return Math.abs(x - grpAvg) <= 0.2 * grpAvg; });
      var result = mean(kept);
      var low = res.length ? Math.min.apply(null, res) : null;
      var fcm = fc == null ? null : fc * 0.9;              // 90% من fcu
      var limAci = fc == null ? null : (fc > 357 ? 0.9 * fc : fc - 35.7); // 3.5 MPa = 35.7 كجم/سم² لحد 35 MPa
      var prev2 = hist.slice(-2);
      var all = hist.concat(result == null ? [] : [result]); // بند ٨-٨: النسبة على نتايج الاختبارات، مش على مكعبات فردية
      var below = fc == null ? null : all.filter(function (x) { return x < fc; }).length;
      var pct = (below == null || !all.length) ? null : below / all.length * 100;
      var a1 = (result != null && fcm != null) ? result >= fcm : null;
      var a2 = pct == null ? null : pct <= 5;
      var bAvg = (result != null && prev2.length === 2) ? mean([result].concat(prev2)) : null;
      var bOk = bAvg == null || fc == null ? null : bAvg >= fc;
      var needCubes = v.c2Vol == null ? null : 6 * Math.max(1, Math.ceil(v.c2Vol / 100));

      out.rows.push({ n: L('النتيجة (٨-٨)', 'Result (8-8)'), v: result == null ? L('مش محسوبة', 'not computed') : f(result, 1) + U, s: L('متوسط المكعبات الباقية بعد استبعاد > ٢٠٪', 'average of kept cubes after >20% rejection'), tag: 'calc' });
      out.rows.push({ n: L('مكعبات مستبعدة', 'Cubes rejected'), v: f(res.length - kept.length, 0) + L(' من ', ' of ') + f(res.length, 0), s: L('بند ٨-٨ — أي مكعب يبعد > ٢٠٪ من متوسط المجموعة', 'clause 8-8 - any cube more than 20% off the group average'), tag: 'code' });

      var dataOk = res.length >= 3 && hist.length >= 2;
      if (code === 'ecp') {
        var allowed = all.length ? Math.floor(0.05 * all.length) : null;
        var fail = (a1 === false) || (a2 === false) || (bOk === false);
        var title;
        if (res.length < 3 || fc == null) title = L('ناقص بيانات للحكم على بند ٨-٨ — محتاج ٣ مكعبات وfcu', 'Not enough data to judge clause 8-8 - three cubes and fcu are needed');
        else if (!dataOk) title = L('ناقص بيانات للحكم على بند ٨-٨ — ناقص سجل النتائج السابقة', 'Not enough data to judge clause 8-8 - the previous results record is missing');
        else if (fail) title = L('نتيجة خارج شروط القبول — ECP 203-2025 بند ٨-٨', 'Result outside the acceptance conditions - ECP 203-2025 clause 8-8');
        else title = L('النتيجة محققة لشروط ٨-٨ الثلاثة', 'The result meets the three 8-8 conditions');
        out.verdict = { cls: dataOk ? (fail ? 'hot' : 'ok') : 'warn', title: title };
        out.pills.push({ t: L('ECP 203-2025 — بند ٨-٨', 'ECP 203-2025 - clause 8-8'), c: 'grey' });
        out.pills.push(dataOk
          ? { t: L('(أ-١) مفيش نتيجة أقل من ٩٠٪ من fcu: ', '(a-1) no result below 90% of fcu: ') + (result == null ? '-' : f(result, 1)) + L(' ≥ ', ' >= ') + (fcm == null ? '-' : f(fcm, 1)), c: a1 === false ? 'red' : (a1 === true ? 'green' : 'grey') }
          : { t: L('(أ-١) مش قادر أحكم — ناقص سجل', '(a-1) cannot judge - record missing'), c: 'grey' });
        out.pills.push(dataOk
          ? { t: L('(أ-٢) نسبة اللي تحت fcu: ', '(a-2) share below fcu: ') + f(pct, 1) + L('٪ — الحد ٥٪ (يعني ', '% - limit 5% (i.e. ') + f(allowed, 0) + L(' من ', ' of ') + f(all.length, 0) + L(' نتائج)', ' results)'), c: a2 === false ? 'red' : 'green' }
          : { t: L('(أ-٢) مش قادر أحكم — ناقص سجل', '(a-2) cannot judge - record missing'), c: 'grey' });
        out.pills.push(dataOk
          ? { t: L('(ب) متوسط ٣ نتائج ', '(b) average of three ') + f(bAvg, 1) + L(' مقابل fcu ', ' vs fcu ') + f(fc, 1), c: bOk === false ? 'red' : 'green' }
          : { t: L('(ب) مش قادر أحكم — ناقص سجل', '(b) cannot judge - record missing'), c: 'grey' });
        out.kpis.push({ big: result == null ? '-' : f(result, 1), label: L('النتيجة كجم/سم²', 'Result kg/cm²'), tone: (dataOk && a1 === false) ? 'accent' : 'grey' });
        out.kpis.push({ big: dataOk ? f(pct, 1) + '٪' : '-', label: L('اختبارات تحت fcu', 'tests below fcu'), tone: (dataOk && a2 === false) ? 'accent' : 'grey' });
        out.kpis.push({ big: dataOk ? f(bAvg, 1) : '-', label: L('متوسط النتيجة وآخر نتيجتين', 'result + last two'), tone: (dataOk && bOk === false) ? 'accent' : 'grey' });
        out.rows.push({ n: L('شرط (أ-١) — مفيش نتيجة أقل من ٩٠٪ من fcu', '(a-1) - no result below 90% of fcu'), v: (result == null || fcm == null) ? '-' : f(result, 1) + L(' ≥ ', ' >= ') + f(fcm, 1), s: L('بند ٨-٨', 'clause 8-8'), tag: 'code' });
        out.rows.push({ n: L('شرط (أ-٢) — نسبة تحت fcu', '(a-2) - share below fcu'), v: dataOk ? (f(pct, 1) + L('٪ — الحد ٥٪ (يعني ', '% - limit 5% (i.e. ') + f(allowed, 0) + L(' من ', ' of ') + f(all.length, 0) + L(' نتائج)', ' results)')) : L('مش قادر أحكم — ناقص سجل', 'cannot judge - record missing'), s: L('بند ٨-٨', 'clause 8-8'), tag: dataOk ? 'code' : 'unv' });
        out.rows.push({ n: L('شرط (ب) — متوسط النتيجة وآخر نتيجتين', '(b) - result and two before'), v: dataOk ? f(bAvg, 1) + U : L('مش قادر أحكم — ناقص سجل', 'cannot judge - record missing'), s: L('بند ٨-٨ — نفس الرتبة ونفس المورد', 'clause 8-8 - same grade and supplier'), tag: dataOk ? 'calc' : 'unv' });
        out.rows.push({ n: L('عدد المكعبات (٨-٢-ج)', 'Cube count (8-2-c)'), v: needCubes == null ? L('٦ لكل ١٠٠ م³ + ٦ لكل ١٠٠ زيادة', '6 per 100 m³ + 6 per extra 100') : f(needCubes, 0) + L(' مكعب', ' cubes'), s: L('جدول ٨-٢-ج — وكل يوم صب وتغيير رتبة', 'Table 8-2-c - and every pour day and grade change'), tag: 'code' });
        out.rows.push({ n: L('معاملات التحويل (٢-٤)', 'Conversion factors (2-4)'), v: L('مكعب ١٠٠=٠٫٩٧ · ١٥٠=١٫٠٠ · ٢٠٠=١٫٠٥', 'cube 100=0.97, 150=1.00, 200=1.05'), s: L('أسطوانة ١٠٠×٢٠٠=١٫٢٠ · ١٥٠×٣٠٠=١٫٢٥ — استرشادي لرتبة ≤ ٤٠', 'cylinder 100x200=1.20, 150x300=1.25 - guidance for grade <= 40'), tag: 'code' });
        out.rows.push({ n: L('القلوب (٨-١٣)', 'Cores (8-13)'), v: L('≥ ٣ قلوب · متوسط ≥ ٧٥٪ · مفيش قلب < ٦٥٪', '>= 3 cores, average >= 75%, none < 65%'), s: L('بند ٨-١٣', 'clause 8-13'), tag: 'code' });
        if (dataOk && fail) out.diags.push({
          sev: 1,
          title: L('نتيجة مقاومة خارج شروط ECP 203-2025', 'Strength result outside the ECP 203-2025 conditions'),
          why: L('بند ٨-٨: النتيجة = متوسط ≥ ٣ مكعبات من نفس القلبة بعد استبعاد أي مكعب يبعد > ٢٠٪ من متوسط المجموعة. القبول بثلاثة شروط معًا: (أ) مفيش نتيجة < ٩٠٪ من fcu، ونسبة الاختبارات اللي لم تحقق fcu ≤ ٥٪ من إجمالي الاختبارات؛ (ب) متوسط النتيجة والنتيجتين السابقتين (نفس الرتبة ونفس المورد) ≥ fcu.', 'Clause 8-8: the result is the average of at least three cubes from the same batch after rejecting any cube more than 20% off the group average. Acceptance requires all three: (a) no result below 90% of fcu, and at most 5% of all tests below fcu; (b) the average of the result and the two previous results (same grade and supplier) at least fcu.'),
          problems: [L('عنصر مش مطابق للمقاومة المطلوبة', 'Member not meeting the specified strength'), L('لو النقص كبير، قرار إنشائي مطلوب', 'If the deficit is large, a structural decision is needed')],
          check: L('راجع العينات والاختبار نفسه أولًا (معايرة الماكينة، معدل التحميل، المعالجة، نقل العينات).', 'Check the specimens and the test first (machine calibration, loading rate, curing, transport).'),
          fix: [L('قلوب: ≥ ٣، متوسطها ≥ ٧٥٪ من fcu ومفيش قلب < ٦٥٪ (بند ٨-١٣)', 'Cores: at least 3, average >= 75% of fcu, none below 65% (clause 8-13)'), L('أي تعديل إنشائي قرار المصمم مش البرنامج', 'Any structural remedy is the designer decision, not the app')],
          ref: L('ECP 203-2025 بند ٨-٨ و٨-١٣، جدول ٨-٢-ج، جدول ٢-٤', 'ECP 203-2025 clauses 8-8 and 8-13, tables 8-2-c and 2-4')
        });
      } else {
        var aAvg = grpAvg;
        var failAvg = (aAvg != null && fc != null) ? aAvg < fc : null;
        var failLow = (low != null && limAci != null) ? low < limAci : null;
        var fail2 = failAvg === true || failLow === true;
        var t2;
        if (aAvg == null || fc == null) t2 = L('مش قادر أحكم — محتاج ٣ نتائج وf\'c', 'cannot judge - needs three results and f\'c');
        else if (failAvg) t2 = L('متوسط ٣ نتائج ', 'Average of three ') + f(aAvg, 1) + L(' أقل من f\'c ', ' below f\'c ') + f(fc, 1);
        else if (failLow) t2 = L('أقل نتيجة ', 'Lowest result ') + f(low, 1) + L(' أقل من الحد ', ' below the limit ') + f(limAci, 1);
        else t2 = L('النتائج محققة لشرطي ACI 318-19 §26.12.3.1', 'Results meet both ACI 318-19 26.12.3.1 conditions');
        out.verdict = { cls: (aAvg == null || fc == null) ? 'warn' : (fail2 ? 'hot' : 'ok'), title: t2 };
        out.pills.push({ t: L('ACI 318-19 — §26.12.3.1', 'ACI 318-19 - 26.12.3.1'), c: 'grey' });
        out.pills.push({ t: L('متوسط ٣ نتائج ', 'Average of three ') + (aAvg == null ? '-' : f(aAvg, 1)) + L(' مقابل f\'c ', ' vs f\'c ') + (fc == null ? '-' : f(fc, 1)), c: failAvg === true ? 'red' : (failAvg === false ? 'green' : 'grey') });
        out.pills.push({ t: L('أقل نتيجة ', 'Lowest result ') + (low == null ? '-' : f(low, 1)) + L(' — الحد ', ' - limit ') + (limAci == null ? '-' : f(limAci, 1)), c: failLow === true ? 'red' : (failLow === false ? 'green' : 'grey') });
        out.kpis.push({ big: aAvg == null ? '-' : f(aAvg, 1), label: L('متوسط ٣ نتائج كجم/سم²', 'Average of three kg/cm²'), tone: failAvg === true ? 'accent' : 'grey' });
        out.kpis.push({ big: low == null ? '-' : f(low, 1), label: L('أقل نتيجة', 'Lowest result'), tone: failLow === true ? 'accent' : 'grey' });
        out.kpis.push({ big: fc == null ? '-' : f(fc, 1), label: L('المقاومة المطلوبة', 'Specified strength'), tone: 'grey' });
        out.rows.push({ n: L('متوسط ٣ نتائج', 'Average of three'), v: aAvg == null ? '-' : f(aAvg, 1) + U, s: L('محسوب من نتائجك', 'calculated from your results'), tag: 'calc' });
        out.rows.push({ n: L('حد الفردي (f\'c − 3.5 ميجا)', 'Individual limit (f\'c - 3.5 MPa)'), v: limAci == null ? '-' : f(limAci, 1) + U, s: L('ACI 318-19 §26.12.3.1 — فوق 35 ميجا يبقى 0.9 f\'c', 'ACI 318-19 26.12.3.1 - above 35 MPa it is 0.9 f\'c'), tag: 'code' });
        if (fail2) out.diags.push({
          sev: 1,
          title: L('نتيجة مقاومة خارج حدود ACI 318', 'Strength result outside the ACI 318 limits'),
          why: L('ACI 318-19 §26.12.3.1: (١) متوسط ٣ اختبارات متتالية ≥ f\'c، و(٢) كل اختبار > f\'c − 3.5 ميجا لحد 35 ميجا، أو 0.9 f\'c فوقها.', 'ACI 318-19 26.12.3.1: (1) the average of three consecutive tests is at least f\'c, and (2) each test exceeds f\'c - 3.5 MPa up to 35 MPa, or 0.9 f\'c above that.'),
          problems: [L('عنصر مش مطابق للمقاومة المطلوبة', 'Member not meeting the specified strength')],
          check: L('راجع العينات والاختبار نفسه أولًا.', 'Check the specimens and the test first.'),
          fix: [L('قلوب: ٣ قلوب، متوسط ≥ ٨٥٪ من f\'c ومفيش قلب < ٧٥٪ (ACI 318-19 §26.12.6.1)', 'Cores: three, average at least 85% of f\'c, none below 75% (ACI 318-19 26.12.6.1)')],
          ref: L('ACI 318-19 §26.12.3.1 و§26.12.6.1', 'ACI 318-19 26.12.3.1 and 26.12.6.1')
        });
      }
      if (v.c2Cure === 'none') out.notes.push({ t: L('مفيش معالجة مسجلة — سبب مباشر لمقاومة أقل.', 'No curing recorded - a direct cause of lower strength.') });
      out.rows.push({ n: L('العمر عند الاختبار', 'Test age'), v: v.c2Age === '28' ? L('٢٨ يوم — مؤكد', '28 days - confirmed') : L('غير مؤكد', 'not confirmed'), s: L('من سجل الاختبار', 'from the test record'), tag: v.c2Age === '28' ? 'meas' : 'unv' });
      out.notes.push({ t: L('أرقام ECP هنا مقروءة من نسخة سكان غير رسمية للتحديث السادس — راجعها على الطبعة المطبوعة قبل أي استخدام رسمي.', 'The ECP numbers here were read from an unofficial scan of the sixth update - verify them against the printed edition before any official use.') });
      return out;
    },
    refs: [L('Dreux–Gorisse — معادلة Bolomey f = K(C/W − 0.5) مع K = G′ × σ′c (تقدير ٢٨ يوم)', 'Dreux-Gorisse - Bolomey f = K(C/W - 0.5) with K = G\' x sigma\'c (28-day estimate)'), L('ACI 209R-92 جدول ٢٫٢٫١ — نمو المقاومة بالعمر (معامل ٧ ← ٢٨ يوم)', 'ACI 209R-92 Table 2.2.1 - strength gain with age (7 -> 28 day factor)'), L('ACI 318-19 §26.12.3.1 — قبول نتائج المقاومة', 'ACI 318-19 26.12.3.1 - acceptance of strength results'), L('ACI 318-19 §26.12.6.1 — العينات القلبية (85٪ / 75٪)', 'ACI 318-19 26.12.6.1 - cores (85% / 75%)'), L('ASTM C39/C39M — مقاومة الضغط', 'ASTM C39/C39M - compressive strength'), L('ACI 308R — المعالجة', 'ACI 308R - curing'), L('ECP 203 — مش متحقق عندنا (الكود مش محمّل)', 'ECP 203 - not verified here (code not loaded)')]
  });

  /* ===== ٦) فك الشدة ===== */
  PATHS.push({
    id: 'strip',
    essentials: ['r2Age'],
    tab: L('فك الشدة', 'Stripping'),
    title: L('مسار سقوط العنصر عند فك الشدة', 'Early stripping / formwork removal path'),
    intro: L('الفك قرار مقاومة: العمر لوحده مش دليل، وأي علامة خطر = وقف فورًا.', 'Stripping is a strength decision: age alone is not evidence, and any danger sign means stop.'),
    groups: [
      { t: L('العنصر', 'Member'), f: ['r2El', 'r2Age'] },
      { t: L('المقاومة', 'Strength'), f: ['r2Fc', 'r2Req', 'r2Meas'] },
      { t: L('الملاحظة في الموقع', 'Site observation'), f: ['r2Signs', 'r2Props'] }
    ],
    fields: {
      r2El: { l: L('نوع العنصر', 'Member type'), type: 'sel', d: 'slab', opts: [{ v: 'slab', l: L('بلاطة', 'slab') }, { v: 'beam', l: L('كمرة', 'beam') }, { v: 'col', l: L('عمود', 'column') }, { v: 'wall', l: L('حائط', 'wall') }] },
      r2Age: { l: L('العمر عند الفك (يوم)', 'Age at stripping (days)'), d: '3' },
      r2Fc: { l: L('المقاومة المطلوبة f\'c كجم/سم²', 'Specified f\'c kg/cm²'), d: '300' },
      r2Req: { l: L('المقاومة المطلوبة للفك (من المصمم) كجم/سم²', 'Required strength for stripping (from designer) kg/cm²'), d: '', hint: L('من المصمم — UNVERIFIED', 'from the designer - UNVERIFIED') },
      r2Meas: { l: L('مقاومة مقاسة عند الفك كجم/سم²', 'Measured strength at stripping kg/cm²'), d: '', hint: L('C39 أو اختبار في الموقع', 'C39 or in-place test') },
      r2Signs: { l: L('علامات في الموقع', 'Signs on site'), type: 'sel', d: 'none', opts: [{ v: 'none', l: L('مفيش', 'none') }, { v: 'deflect', l: L('ترخيم واضح', 'visible deflection') }, { v: 'crack', l: L('شقوق', 'cracks') }, { v: 'sound', l: L('صوت أو اهتزاز', 'noise or movement') }] },
      r2Props: { l: L('الدعامات/الشدات', 'Props and shores'), type: 'sel', d: 'kept', opts: [{ v: 'kept', l: L('لسه مركبة', 'still in place') }, { v: 'partial', l: L('فك جزئي', 'partially removed') }, { v: 'all', l: L('اتفكت كلها', 'all removed') }] }
    },
    compute: function (v) {
      var out = { pills: [], kpis: [], diags: [], rows: [], notes: [] };
      var danger = v.r2Signs !== 'none';
      var noStrength = v.r2Meas == null;
      var haveReq = v.r2Req != null;
      var below = (v.r2Meas != null && haveReq) ? v.r2Meas < v.r2Req : null;

      var rTitle, rCls;
      if (danger) {
        rCls = 'hot';
        rTitle = L('علامة خطر مسجلة (', 'danger sign recorded (') + (v.r2Signs === 'deflect' ? L('ترخيم', 'deflection') : v.r2Signs === 'crack' ? L('شقوق', 'cracks') : L('صوت/اهتزاز', 'noise/movement')) + L(') — وقف العمل، إبعاد الناس، والمهندس الإنشائي المسؤول', ') - stop work, keep people away, the responsible structural engineer decides');
      } else if (noStrength) {
        rCls = 'warn';
        rTitle = L('مفيش مقاومة مقاسة للعنصر — مش قادر أحكم، متستخدمش التطبيق في قرار الفك', 'no measured strength for the member - cannot judge, do not use this app for a stripping decision');
      } else if (!haveReq) {
        rCls = 'warn';
        rTitle = L('فيه مقاومة مقاسة ', 'measured strength ') + f(v.r2Meas, 1) + L(' كجم/سم² ومفيش مقاومة مطلوبة للفك من المصمم — مش قادر أحكم، متستخدمش التطبيق في قرار الفك', ' kg/cm² and no required stripping strength from the designer - cannot judge, do not use this app for a stripping decision');
      } else if (below) {
        rCls = 'hot';
        rTitle = L('المقاسة ', 'measured ') + f(v.r2Meas, 1) + L(' أقل من المطلوبة ', ' below required ') + f(v.r2Req, 1) + L(' بـ ', ' by ') + f(v.r2Req - v.r2Meas, 1) + L(' كجم/سم² — متفكش', ' kg/cm² - do not strip');
      } else {
        rCls = 'warn';
        rTitle = L('بيانات مطابقة للحد (', 'data at the limit (') + f(v.r2Meas, 1) + L(' ≥ ', ' >= ') + f(v.r2Req, 1) + L(') — القرار للمهندس الإنشائي المسؤول', ') - the responsible structural engineer decides');
      }
      out.verdict = { cls: rCls, title: rTitle };

      out.pills.push(danger ? { t: L('علامة خطر مسجلة', 'danger sign recorded'), c: 'red' } : { t: L('مفيش علامة خطر', 'no danger sign'), c: 'green' });
      out.pills.push(noStrength ? { t: L('مقاومة الفك: مش مقاسة', 'stripping strength: not measured'), c: 'red' } : { t: L('مقاومة مقاسة ', 'measured strength ') + f(v.r2Meas, 1), c: below ? 'red' : 'green' });
      out.pills.push({ t: L('العمر ', 'age ') + f(v.r2Age, 0) + L(' يوم — العمر لوحده مش دليل', ' days - age alone is not evidence'), c: 'amber' });

      out.kpis.push({ big: noStrength ? L('مش مقاسة', 'not measured') : f(v.r2Meas, 1), label: L('مقاومة العنصر عند الفك كجم/سم²', 'In-place strength at stripping kg/cm²'), tone: noStrength ? 'grey' : (below ? 'accent' : 'accent') });
      out.kpis.push({ big: haveReq ? f(v.r2Req, 1) : L('مش محدد', 'not set'), label: L('المطلوبة للفك (من المصمم)', 'Required for stripping (designer)'), tone: 'grey' });
      out.kpis.push({ big: f(v.r2Age, 0) + L(' يوم', ' days'), label: L('العمر عند الفك', 'Age at stripping'), tone: 'grey' });

      if (danger) out.diags.push({
        sev: 1,
        title: L('علامة خطر — وقف العمل فورًا', 'Danger sign - stop work now'),
        why: L('علامة مسجلة: ', 'Recorded sign: ') + (v.r2Signs === 'deflect' ? L('ترخيم واضح', 'visible deflection') : v.r2Signs === 'crack' ? L('شقوق', 'cracks') : L('صوت أو اهتزاز', 'noise or movement')) + L(' مع حالة الدعامات: ', ' with props: ') + (v.r2Props === 'kept' ? L('لسه مركبة', 'still in place') : v.r2Props === 'partial' ? L('فك جزئي', 'partially removed') : L('اتفكت كلها', 'all removed')) + '.',
        problems: [L('خطر سقوط عنصر أو انهيار جزئي', 'Risk of collapse or partial failure'), L('خطر على الناس في الموقع', 'Risk to people on site')],
        check: L('أوقف العمل، أبعد الناس عن المنطقة، وبلّغ المهندس الإنشائي المسؤول. متدعمش العنصر بنفسك ومتحاولش تصلّحه.', 'Stop work, keep people away from the area, and tell the responsible structural engineer. Do not shore or repair the member yourself.'),
        fix: [L('إبعاد الناس ووقف العمل في المنطقة', 'Keep people away and stop work in the area'), L('المهندس الإنشائي المسؤول يبص ويقرر', 'The responsible structural engineer inspects and decides'), L('مترجعش للفك غير بقرار مكتوب', 'Do not resume stripping without a written decision')],
        ref: L('ACI 347R-14 §5.7 (فك الشدات والدعامات) — القرار قرار مقاومة ومهندس', 'ACI 347R-14 5.7 (removal of forms and supports) - a strength and engineer decision')
      });

      if (below) out.diags.push({
        sev: 1,
        title: L('المقاسة أقل من المطلوبة للفك', 'Measured strength below the required value'),
        why: L('المقاسة ', 'Measured ') + f(v.r2Meas, 1) + L(' والمطلوبة ', ' vs required ') + f(v.r2Req, 1) + L(' كجم/سم² (المطلوبة من المصمم — UNVERIFIED).', ' kg/cm² (required value from the designer - UNVERIFIED).'),
        problems: [L('العنصر مش قادر يشيل نفسه والحمل عليه', 'Member cannot carry its own weight and the load on it')],
        check: L('سيب الدعامات زي ما هي، وراجع المقاومة بعد فترة مع المصمم. متفكش على مراحل من غير قراره.', 'Leave the props as they are, re-check strength later with the designer. Do not remove in stages without his decision.'),
        fix: [L('متلمسش الدعامات', 'Do not touch the props'), L('مراجعة المقاومة لاحقًا مع المصمم', 'Re-check strength later with the designer')],
        ref: L('ACI 347R-14 §5.7', 'ACI 347R-14 5.7')
      });

      out.rows.push({ n: L('العمر عند الفك', 'Age at stripping'), v: f(v.r2Age, 0) + L(' يوم', ' days'), s: L('مقاس من تاريخ الصب', 'from the placing date'), tag: 'meas' });
      out.rows.push({ n: L('مقاومة عند الفك', 'Strength at stripping'), v: noStrength ? L('مش مقاسة', 'not measured') : f(v.r2Meas, 1) + L(' كجم/سم²', ' kg/cm²'), s: noStrength ? L('محتاج C39 أو اختبار موقع', 'needs C39 or an in-place test') : L('اختبار مقاومة', 'strength test'), tag: noStrength ? 'none' : 'meas' });
      out.rows.push({ n: L('المطلوبة للفك', 'Required for stripping'), v: haveReq ? f(v.r2Req, 1) + L(' كجم/سم²', ' kg/cm²') : L('مش محددة', 'not set'), s: L('من المصمم — UNVERIFIED', 'from the designer - UNVERIFIED'), tag: haveReq ? 'unv' : 'none' });
      out.notes.push({ t: L('مفيش في البرنامج ساعات فك ولا درجة للفك: الفك قرار مقاومة، وعلامة الخطر بتوقف العمل لحد ما المهندس يبص.', 'The app has no stripping hours and no stripping score: stripping is a strength decision, and a danger sign stops work until the engineer looks.') });
      return out;
    },
    refs: [L('ACI 347R-14 §5.7 — فك الشدات والدعامات (قرار مقاومة)', 'ACI 347R-14 5.7 - removal of forms and supports (a strength decision)'), L('ACI 306R-16 §7.6 (فرق الحرارة المسموح عند الفك) و§8.5 (تحقيق مقاومة التصميم)', 'ACI 306R-16 7.6 (allowable temperature differential at stripping) and 8.5 (attainment of design strength)'), L('ASTM C39/C39M — مقاومة الضغط', 'ASTM C39/C39M - compressive strength'), L('ECP 203 — مش متحقق عندنا', 'ECP 203 - not verified here')]
  });

  /* ---------- الرسم ---------- */
  var TAGLAB = {
    meas: L('مقاس', 'measured'), calc: L('محسوب', 'calculated'), est: L('تقدير', 'estimate'),
    code: L('كود', 'code'), unv: L('UNVERIFIED', 'UNVERIFIED'), obs: L('ملاحظة', 'observed'), none: ''
  };
  var TAGCLS = { meas: 'green', calc: 'grey', est: 'amber', code: 'green', unv: 'amber', obs: 'grey', none: 'grey' };

  function curPath() {
    var p = PATHS.filter(function (x) { return x.id === S.path; })[0];
    return p || PATHS[0];
  }

  function vals(p) {
    if (!S.vals[p.id]) {
      var o = {};
      Object.keys(p.fields).forEach(function (k) { var fl = p.fields[k]; o[k] = (fl.type === 'sel') ? fl.d : ''; });
      S.vals[p.id] = o;
    }
    return S.vals[p.id];
  }

  function readVals(p) {
    var o = {}, st = vals(p);
    Object.keys(p.fields).forEach(function (k) {
      var fld = p.fields[k], el = $('f_' + k);
      var raw = el ? el.value : st[k];
      o[k] = (fld.type === 'sel' || fld.type === 'txt') ? raw : n(raw);
    });
    return o;
  }

  function renderTabs() {
    var all = PATHS.concat([{ id: 'log', tab: L('السجل', 'Log') }, { id: 'keys', tab: L('المفاتيح', 'Key') }]);
    $('tabs').innerHTML = all.map(function (p) {
      return '<button class="tab' + (p.id === S.path ? ' on' : '') + '" data-p="' + p.id + '">' + esc(p.tab) + '</button>';
    }).join('');
    Array.prototype.forEach.call(document.querySelectorAll('.tab'), function (b) {
      b.onclick = function () { S.path = b.getAttribute('data-p'); location.hash = S.path; render(); };
      if (b.getAttribute('data-p') === S.path && b.scrollIntoView) { try { b.scrollIntoView({ block: 'nearest', inline: 'center' }); } catch (e) {} }
    });
  }

  function renderForm(p) {
    var st = vals(p), h = '';
    p.groups.forEach(function (g) {
      h += '<section class="card"><h2>' + esc(g.t) + '</h2><div class="grid2">';
      g.f.forEach(function (k) {
        var fld = p.fields[k];
        var v = st[k] == null ? '' : st[k];
        if (fld.type === 'sel') {
          h += '<div><label for="f_' + k + '">' + esc(fld.l) + (fld.hint ? ' <span class="hint">(' + esc(fld.hint) + ')</span>' : '') + '</label><select id="f_' + k + '">'
            + fld.opts.map(function (o) { return '<option value="' + esc(o.v) + '"' + (String(o.v) === String(v) ? ' selected' : '') + '>' + esc(o.l) + '</option>'; }).join('')
            + '</select></div>';
        } else {
          h += '<div><label for="f_' + k + '">' + esc(fld.l) + (fld.hint ? ' <span class="hint">(' + esc(fld.hint) + ')</span>' : '') + '</label><input id="f_' + k + '" inputmode="decimal" value="' + esc(String(v)) + '"></div>';
        }
      });
      h += '</div></section>';
    });
    $('form').innerHTML = h;
    Object.keys(p.fields).forEach(function (k) {
      var el = $('f_' + k);
      if (el) el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', function () {
        vals(p)[k] = el.value; try { localStorage.setItem('cdx-vals', JSON.stringify(S.vals)); } catch (e) {} drawOut(p);
      });
    });
  }

  /* ---------- تقدير ٢٨ يوم ---------- */
  // Bolomey (Dreux-Gorisse): f28 = K * (C/W - 0.5), K = G' * sigma'c
  var EST_G = 0.50, EST_G_LO = 0.45, EST_G_HI = 0.55;      // جدول ٤: ركام bonne/courante، Dmax ٢٠–٣١٫٥ مم
  var EST_SC = { '32.5': 45, '42.5': 55, '52.5': 60 };      // جدول ٢: الدرجة -> الكلاس الحقيقي (52.5 = «> 60»، بناخد ٦٠ حد أدنى)
  // ACI 209R-92 جدول ٢٫٢٫١: f(t)=t/(a+bt)، معالجة مية. ٧ يوم: Type I (4.0/0.85) وType III (2.3/0.92)
  var EST_F7 = (4.0 + 0.85 * 7) / 7;          // 1.4214
  var EST_F7_LO = (2.3 + 0.92 * 7) / 7;       // 1.2486

  function ltr(x) { return '\u2066' + x + '\u2069'; }
  function rng(a, b, u) { return a + '\u2011' + b + (u ? '\u00a0' + u : ''); }
  function estMiss(what) { return '<div class="note empty" style="grid-column:1/-1"><b>' + esc(L('مش قادر يقدّر', 'cannot estimate')) + '</b> — ' + esc(what) + '</div>'; }
  function estKpi(big, label) {
    return '<div class="kpi"><div class="big grey">' + esc(big) + '</div><small>' + esc(label) + '</small></div>';
  }

  function estBlock(v) {
    var h = '<section class="card"><h2>' + esc(L('تقدير ٢٨ يوم', '28-day estimate')) + ' <span class="hint">' + esc(L('(تقدير مش حكم)', '(an estimate, not a verdict)')) + '</span></h2>';
    var rows = [];

    // (١) من الخلطة
    var miss1 = [];
    if (v.c2Wc == null || v.c2Wc <= 0) miss1.push(L('نسبة م/أ', 'w/c'));
    if (v.eCem == null || v.eCem <= 0) miss1.push(L('محتوى الأسمنت كجم/م³', 'cement content kg/m3'));
    var sc = EST_SC[v.eGrade] || EST_SC['42.5'];
    var cw = (v.c2Wc != null && v.c2Wc > 0) ? 1 / v.c2Wc : null;
    h += '<div class="kpis">';
    if (miss1.length) {
      h += estMiss(L('من الخلطة — ناقص: ', 'from the mix - missing: ') + miss1.join(' · '));
    } else if (cw == null || cw - 0.5 <= 0) {
      h += estMiss(L('من الخلطة — نسبة م/أ مش منطقية', 'from the mix - w/c not plausible'));
    } else {
      var kMid = EST_G * sc, f28 = kMid * (cw - 0.5);
      var lo1 = EST_G_LO * sc * (cw - 0.5), hi1 = EST_G_HI * sc * (cw - 0.5);
      h += estKpi(f(f28, 1) + ' MPa', L('تقدير من الخلطة — النطاق ', 'from the mix - range ') + ltr(rng(f(lo1, 1), f(hi1, 1), 'MPa')));
      rows.push([L('σ′c من الدرجة ', 'sigma c from grade ') + v.eGrade, f(sc, 1) + ' MPa', 'est']);
      rows.push(['G′', f(EST_G, 2), 'est']);
      rows.push([L('نطاق G′', 'G-prime range'), ltr(rng(f(EST_G_LO, 2), f(EST_G_HI, 2), '')), 'est']);
      rows.push(['K = G′ × σ′c', f(kMid, 1) + ' MPa', 'est']);
      rows.push([L('ماء الخلط', 'Mixing water'), f(v.eCem * v.c2Wc, 1) + L(' كجم/م³', ' kg/m3'), 'est']);
      rows.push(['C/W', f(cw, 2), 'est']);
      rows.push([L('الناتج', 'Result'), f(f28, 1) + ' MPa', 'est']);
      rows.push([L('النطاق', 'Range'), ltr(rng(f(lo1, 1), f(hi1, 1), 'MPa')), 'est']);
    }

    // (٢) من نتيجة ٧ يوم
    if (v.eR7 == null || v.eR7 <= 0) {
      h += estMiss(L('من ٧ يوم — ناقص: مقاومة ٧ يوم مقاسة (MPa)', 'from 7 days - missing: measured 7-day strength (MPa)'));
    } else {
      var ecp = v.c2Code !== 'aci';
      var lo7 = ecp ? v.eR7 / 0.85 : v.eR7 * EST_F7_LO;
      var hi7 = ecp ? v.eR7 / 0.80 : v.eR7 * EST_F7;
      var e28 = (lo7 + hi7) / 2;
      h += estKpi(f(e28, 1) + ' MPa', L('تقدير من ٧ يوم — النطاق ', 'from 7 days - range ') + ltr(rng(f(lo7, 1), f(hi7, 1), 'MPa')));
      rows.push([L('f₇ المقاسة', 'Measured f7'), f(v.eR7, 1) + ' MPa', 'meas']);
      rows.push([ecp ? L('نسبة ٧/٢٨ = ٠٫٨٠–٠٫٨٥ (بند ٢-٣-٢-١)', '7/28 ratio 0.80-0.85 (clause 2-3-2-1)') : L('معامل النمو ', 'Growth factor ') + ltr('(ACI 209R-92)'), ecp ? ltr('0.80–0.85') : f(EST_F7, 2), 'est']);
      rows.push([L('النطاق', 'Range'), ltr(rng(f(lo7, 1), f(hi7, 1), 'MPa')), 'est']);
    }
    h += '</div>';

    if (rows.length) {
      h += '<div class="tbl"><table><tbody>' + rows.map(function (r) {
        var tag = r[2] === 'meas' ? pill(TAGLAB.meas, 'green') : pill(TAGLAB.est, 'amber');
        return '<tr><th>' + esc(r[0]) + '</th><td class="v">' + esc(r[1]) + '</td><td class="tagcell">' + tag + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    }
    h += '<div class="note"><b>' + esc(L('المعادلة', 'Equation')) + ':</b> <span dir="ltr" style="display:inline-block">' + esc('f = K × (C/W − 0.5) , K = G′ × σ′c') + '</span><br>'
      + esc(L('التقدير ده مش حكم، ومش بيدخل مقارنة مع المقاومة المطلوبة — الحكم على النتائج المقاسة بس. المصادر في تبويب «المفاتيح».', 'This estimate is not a verdict and never enters a comparison with the specified strength - the verdict is on measured results only. Sources are in the Key tab.')) + '</div>';
    return h + '</section>';
  }

  /* ---------- الإجراء ----------
     بلوك «الإجراء» بيظهر مع النتيجة: ٣–٥ خطوات مرقمة، سطر لكل خطوة.
     عرض بس — مفيش أي حساب جديد هنا: الخطوات مبنية على نفس المصادر اللي
     المسار بيستخدمها (ACI/ASTM/ECP) وعلى نصوص التشخيص اللي فوق.
     أي خطوة فيها اجتهاد هندسي مش مسنود على بند، جانبها «راجع مع الاستشاري». */
  var CONSULT = L('راجع مع الاستشاري', 'check with the consultant');
  var ACTIONS = {
    heat: {
      hot: {
        flag: true,
        steps: [
          L('وقّف صب العنصر ده لحد ما حرارة الخرسانة تنزل تحت 35 °م — الحكم للمقاس بالترمومتر مش للمحسوب.', 'Stop placing on this member until the concrete temperature is below 35 °C - the thermometer reading governs, not the calculated value.'),
          L('قرار الاستشاري: متقبلش الشحنة اللي حرارتها فوق 35 °م، وبلّغ المحطة ترجعها أو تستبدلها (' + CONSULT + ').', 'Consultant decision: do not accept a load above 35 °C; tell the plant to take it back or replace it (' + CONSULT + ').'),
          L('برّد الخلطة في المحطة: تلج أو مية مبردة، ورش الركام قبل الخلط (ACI 305R ملحق ب).', 'Cool the mix at the plant: ice or chilled water, and wet the aggregate before mixing (ACI 305R Appendix B).'),
          L('قصّر النقل وغطّي البراميل، وجدول الصب في أبرد وقت من اليوم.', 'Shorten the haul, cover the drums, and schedule the pour for the coolest part of the day.'),
          L('لو السطح لسه مكشوف، رش مية ضبابي أو غطّيه فورًا — الحرارة دي معناها شقوق لدنة.', 'If the surface is still exposed, fog-spray or cover it at once - at this temperature plastic cracks are likely.')
        ]
      },
      warn: {
        steps: [
          L('رش مية ضبابي على السطح فور التشطيب — متسيبش السطح ينشف في الهوا.', 'Fog-spray the surface right after finishing - do not let it dry in the air.'),
          L('غطّي السطح بمعالج تبخير أو مشمع بعد التشطيب مباشرة.', 'Cover the surface with an evaporation retarder or sheeting right after finishing.'),
          L('اعمل حاجز شمس ورياح على العنصر، وقلّل الزمن بين الخلط والتشطيب.', 'Shade the member, break the wind, and cut the time between mixing and finishing.'),
          L('راقب السطح أول ساعة: شبكة شقوق غير منتظمة = وقّف وغطّي فورًا.', 'Watch the surface for the first hour: an irregular crack network means stop and cover at once.')
        ]
      },
      ok: {
        steps: [
          L('سجّل حرارة الخرسانة وحرارة الجو قبل الصب — الرقم اللي يحكم هو المقاس.', 'Record concrete and air temperature before placing - the measured value governs.'),
          L('غطّي البراميل أثناء النقل، وقصّر زمن النقل.', 'Cover the drums during the haul and keep the haul short.'),
          L('رش مية ضبابي أول ما يبدأ السطح ينشف، خصوصًا لو الرياح زادت.', 'Fog-spray as soon as the surface starts to dry, especially if the wind picks up.'),
          L('خلّي معالج التبخير والتغطية في الموقع قبل ما الصب يبدأ.', 'Have the evaporation retarder and covers on site before the pour starts.')
        ]
      }
    },
    segregation: {
      hot: {
        flag: true,
        steps: [
          L('وقّف صب العنصر ده لحد ما تشوف شحنة متماسكة.', 'Stop placing on this member until you see a cohesive load.'),
          L('لو الهبوط انهيار كامل: ارفض الشحنة وبلّغ المحطة — الخلطة مش متماسكة (ASTM C143).', 'If the slump is a full collapse, reject the load and tell the plant - the mix lacks cohesion (ASTM C143).'),
          L('لو فيه طبقة مية واضحة: أجّل التشطيب لحد ما النزف يوقف، ومتزوّدش مية.', 'If there is a visible water layer, delay finishing until bleeding stops and add no water.'),
          L('اطلب تعديل نسبة الرمل أو الركام الخشن في الخلطة الجاية (ACI 211.1 فصل ٦).', 'Have the sand or coarse aggregate proportion adjusted in the next batch (ACI 211.1 Chapter 6).'),
          L('الشحنة دي في عنصر إنشائي: قرار قبولها للاستشاري (' + CONSULT + ').', 'This load in a structural member: acceptance is the consultant decision (' + CONSULT + ').')
        ]
      },
      warn: {
        steps: [
          L('زوّد نسبة الرمل شوية أو قلّل الركام الخشن في تصميم الخلطة (ACI 211.1 فصل ٦).', 'Raise the sand ratio a little or reduce coarse aggregate in the mix design (ACI 211.1 Chapter 6).'),
          L('راجع جرعة الملدن ومحتوى العجينة قبل الشحنة الجاية.', 'Review the water reducer dose and paste content before the next load.'),
          L('فرّغ على مراحل بمضخة أو مزلقان، مش صب من ارتفاع في تسليح كثيف.', 'Discharge in stages by pump or chute, not from a height into congested reinforcement.'),
          L('راقب النزف بعد الصب، وأجّل التشطيب لو ظهرت طبقة مية.', 'Watch for bleeding after placing and delay finishing if a water layer appears.')
        ]
      },
      ok: {
        steps: [
          L('اتأكد إن الهبوط نوعه حقيقي عند الاستلام، مش قص ولا انهيار (ASTM C143).', 'Confirm the slump is true at delivery, not shear or collapse (ASTM C143).'),
          L('راجع وزن الرمل في تذكرة الخلط مطابق لتصميمك.', 'Check the sand weight on the batch ticket matches your design.'),
          L('فرّغ بمضخة أو مزلقان على مراحل، خصوصًا في التسليح الكثيف (ASCC PS#17).', 'Discharge by pump or chute in stages, especially into congested reinforcement (ASCC PS#17).'),
          L('بص على أول متر في الصب: ركام بيتجمع لوحده = بلّغ المحطة.', 'Watch the first metre of the pour: aggregate collecting on its own means call the plant.')
        ]
      }
    },
    water: {
      hot: {
        flag: true,
        steps: [
          L('وقّف أي إضافة مية في الموقع من دلوقتي، ومتسمحش بإضافة على العربية.', 'Stop all site water additions now and allow none on the truck.'),
          L('سجّل كمية المية المضافة ووقتها على تذكرة الخلطة قبل ما العربية تتحرك.', 'Record the water added and its time on the batch ticket before the truck leaves.'),
          L('اطلب شحنة جديدة بالملدن بدل المية — نفس الهبوط من غير مية زيادة.', 'Order a fresh load adjusted with water reducer instead of water - same slump, no extra water.'),
          L('الشحنة اللي م/أ بتاعها فوق حد فئة التعرض: قرار استخدامها للاستشاري (' + CONSULT + ').', 'A load whose w/cm is above the exposure class limit: the consultant decides whether it is used (' + CONSULT + ').'),
          L('راجع تصميم الخلطة على فئة التعرض قبل الشحنة الجاية (ACI 318-19 جدول 19.3.2.1).', 'Review the mix design against the exposure class before the next load (ACI 318-19 Table 19.3.2.1).')
        ]
      },
      warn: {
        flag: true,
        steps: [
          L('لو الهبوط ناقص، اضبط بالملدن مش بالمية (ASTM C94 §12.7).', 'If slump is short, adjust with water reducer, not water (ASTM C94 12.7).'),
          L('لو لسه فيه إضافة: مرة واحدة بس، وكلها خلال ١٥ دقيقة من أول إضافة، ومن غير تجاوز مية الخلطة.', 'If water is still added: once only, all within 15 minutes of the first addition, without exceeding the mix water content.'),
          L('لو الجرعة فوق حد الشركة المصنعة، ارجع للجرعة الموصى بها وراجع زمن الشك بـ C403.', 'If the dose is above the manufacturer maximum, return to the recommended dose and check setting time by C403.'),
          L('لو الزمن من الخلط عدّى المدة المتفق عليها، القرار للمهندس المسؤول حسب التذكرة (' + CONSULT + ').', 'If the time since batching is past the agreed limit, the responsible engineer decides per the ticket (' + CONSULT + ').'),
          L('سجّل الكمية والوقت والسبب على التذكرة، وبلّغ المحطة.', 'Record amount, time and reason on the ticket, and tell the plant.')
        ]
      },
      ok: {
        steps: [
          L('قيس الهبوط عند الاستلام وقارنه بالمطلوب مع تفاوت ASTM C94 §7.1.2.', 'Measure slump at delivery against the specified value and the ASTM C94 7.1.2 tolerance.'),
          L('امنع أي إضافة مية بعد ١٥ دقيقة من أول إضافة (ASTM C94 §12.7).', 'Allow no water addition more than 15 minutes after the first (ASTM C94 12.7).'),
          L('راجع التذكرة: (مية التصميم + المضافة) ÷ الأسمنت = م/أ الفعلية.', 'Check the ticket: (design water + added) / cement = actual w/cm.'),
          L('اتأكد إن الجرعة داخل حد الشركة المصنعة قبل الصب.', 'Confirm the admixture dose is within the manufacturer maximum before placing.')
        ]
      }
    },
    setting: {
      hot: {
        flag: true,
        steps: [
          L('وقّف التشطيب وفك الشدة على العنصر ده لحد ما الشك يبدأ.', 'Stop finishing and formwork removal on this member until set begins.'),
          L('راجع جرعة المؤخر Type G في تذكرة الخلط ونشرة المنتج.', 'Check the Type G retarder dose on the batch ticket and product sheet.'),
          L('لو الشك متأخر جدًا، قرار فك الشدة للاستشاري (' + CONSULT + ').', 'If set is very late, formwork removal is the consultant decision (' + CONSULT + ').'),
          L('قيس زمن الشك بـ ASTM C403 لو المعمل يقدر؛ لو لأ سجّل الملاحظة والزمن.', 'Measure setting time by ASTM C403 if the lab can; if not, record the observation and the time.'),
          L('امنع أي حمل أو تشغيل على العنصر لحد ما المقاومة تكفي للفك.', 'Keep all load and traffic off the member until strength is enough for stripping.')
        ]
      },
      warn: {
        steps: [
          L('لو الجو أو حرارة الخرسانة تحت الحد: دفّي المية والمكونات، واعزل القوالب وغطّي السطح — من غير ما الخرسانة تعدّي 32 °م (ACI 306R).', 'If air or concrete temperature is below the limit, heat the water and materials, insulate the forms and cover the surface - without taking the concrete above 32 °C (ACI 306R).'),
          L('لو الشك سريع والحرارة عالية: برّد الخلطة بتلج أو مية مبردة، وقصّر النقل.', 'If set is rapid and temperature high, cool the mix with ice or chilled water and shorten the haul.'),
          L('متفكش العزل ولا الشدة مرة واحدة — نزّل الحرارة تدريجي.', 'Do not strip insulation or forms all at once - reduce the temperature gradually.'),
          L('اتأكد إن الخرسانة محمية لحد ما توصل 3.5 ميجاباسكال (ACI 306R §3.2).', 'Confirm the concrete is protected until it reaches 3.5 MPa (ACI 306R 3.2).'),
          L('سجّل أقل حرارة جو متوقعة خلال فترة الحماية قبل ما تسيب الموقع.', 'Record the lowest air temperature expected during protection before you leave site.')
        ]
      },
      ok: {
        flag: true,
        steps: [
          L('سجّل حرارة الخرسانة عند الصب وحرارة الجو المتوقعة خلال فترة الحماية.', 'Record concrete temperature at placing and the air temperature expected during protection.'),
          L('غطّي العنصر بعد التشطيب، وامنع فقد الرطوبة.', 'Cover the member after finishing and prevent moisture loss.'),
          L('راقب الشك بالملاحظة: شك سريع أو متأخر غير المتوقع = سجّل وقيس.', 'Watch the set: an unexpected rapid or slow set means record it and measure.'),
          L('متفكش الشدة على العمر لوحده — الفك قرار مقاومة (' + CONSULT + ').', 'Do not strip on age alone - stripping is a strength decision (' + CONSULT + ').')
        ]
      }
    },
    strength: {
      hot: {
        flag: true,
        steps: [
          L('راجع العينات والاختبار قبل أي قرار: معايرة الماكينة، معدل التحميل، المعالجة، نقل العينات.', 'Check the specimens and the test before any decision: machine calibration, loading rate, curing, transport.'),
          L('خد ٣ قلوب من العنصر واختبرهم (ECP 203 بند ٨-١٣ أو ACI 318-19 §26.12.6.1).', 'Take three cores from the member and test them (ECP 203 clause 8-13 or ACI 318-19 26.12.6.1).'),
          L('قارن القلوب بحد الكود اللي اخترته: ECP متوسط ≥ ٧٥٪ ومفيش قلب < ٦٥٪؛ ACI متوسط ≥ ٨٥٪ ومفيش قلب < ٧٥٪.', 'Compare the cores with the limit of the code you selected: ECP average at least 75% with none below 65%; ACI average at least 85% with none below 75%.'),
          L('أي تدعيم أو تعديل إنشائي قرار المصمم مش البرنامج (' + CONSULT + ').', 'Any strengthening or structural remedy is the designer decision, not the app (' + CONSULT + ').'),
          L('سجّل النتيجة والقلوب في السجل، وبلّغ المصمم بالورق.', 'Record the result and cores in the log and notify the designer in writing.')
        ]
      },
      warn: {
        steps: [
          L('كمّل سجل النتائج السابقة — آخر نتيجتين على الأقل لنفس الرتبة ونفس المورد.', 'Complete the previous results record - at least the last two for the same grade and supplier.'),
          L('اتأكد إن ٣ مكعبات من نفس القلبة موجودة، وإن العمر عند الاختبار ٢٨ يوم.', 'Confirm three cubes from the same batch are there and the test age is 28 days.'),
          L('راجع المعالجة ونقل العينات لو أي رقم مش منطقي.', 'Check curing and specimen transport if any number looks off.'),
          L('متاخدش قرار قبول أو رفض على بيانات ناقصة — كمّل السجل الأول.', 'Do not accept or reject on incomplete data - finish the record first.')
        ]
      },
      ok: {
        steps: [
          L('سجّل النتيجة والنتيجتين اللي قبلها — القبول على السلسلة مش على نتيجة واحدة.', 'Log the result with the two before it - acceptance runs on the series, not one result.'),
          L('حافظ على نفس الرتبة ونفس المورد في السجل، ومتخلطش مصادر.', 'Keep the same grade and supplier in the record and do not mix sources.'),
          L('اتأكد من عدد المكعبات: ٦ لكل ١٠٠ م³ + ٦ لكل ١٠٠ زيادة، وكل يوم صب.', 'Confirm the cube count: 6 per 100 m3 plus 6 per extra 100, and every pour day.'),
          L('راقب المعالجة — صب من غير معالجة مسجّلة سبب مباشر لمقاومة أقل.', 'Watch curing - a pour with no recorded curing is a direct cause of lower strength.')
        ]
      }
    },
    strip: {
      hot: {
        flag: true,
        steps: [
          L('وقّف العمل في المنطقة، وأبعد الناس عن العنصر فورًا.', 'Stop work in the area and keep people away from the member at once.'),
          L('متدعّمش العنصر بنفسك ومتحاولش تصلّحه — سيب الدعامات زي ما هي.', 'Do not shore or repair the member yourself - leave the props as they are.'),
          L('بلّغ المهندس الإنشائي المسؤول حالًا، وصوّر العلامة (ترخيم/شقوق/صوت) وسجّلها.', 'Tell the responsible structural engineer now, and photograph and record the sign (deflection, cracks, noise).'),
          L('مترجعش للفك غير بقرار مكتوب من المهندس (' + CONSULT + ').', 'Do not resume stripping without a written decision from the engineer (' + CONSULT + ').'),
          L('لو الدعامات اتفكت، رجّعها أو دعم العنصر زي ما المهندس يوجّه (' + CONSULT + ').', 'If the props were removed, reinstate them or shore the member as the engineer directs (' + CONSULT + ').')
        ]
      },
      warn: {
        flag: true,
        steps: [
          L('متفكش الشدة على العمر لوحده — العمر مش دليل مقاومة.', 'Do not strip on age alone - age is not evidence of strength.'),
          L('اطلب مقاومة مقاسة للعنصر (C39 أو اختبار في الموقع) قبل أي فك.', 'Get a measured strength for the member (C39 or an in-place test) before any stripping.'),
          L('خد المقاومة المطلوبة للفك من المصمم مكتوبة، مش تقدير من الموقع.', 'Get the required stripping strength from the designer in writing, not a site estimate.'),
          L('لو المقاسة ≥ المطلوبة، القرار برضه للمهندس الإنشائي المسؤول (' + CONSULT + ').', 'Even when the measured value is at or above the required one, the responsible structural engineer decides (' + CONSULT + ').'),
          L('سجّل المقاسة والمطلوبة في التذكرة قبل الفك.', 'Record the measured and required values on the ticket before stripping.')
        ]
      }
    }
  };

  function actBlock(cls, a) {
    if (!a || !a.steps || !a.steps.length) return '';
    var lvl = cls === 'hot' ? 'hot' : (cls === 'warn' ? 'warn' : 'ok');
    var tag = lvl === 'hot' ? L('إسعافي — نفّذه فورًا', 'emergency - do this now')
      : lvl === 'warn' ? L('تصحيحي — قبل ما تكمّل', 'corrective - before you continue')
        : L('وقائي — على الشغل الجاي', 'preventive - for the next pour');
    return '<div class="act ' + lvl + '">'
      + '<h4>' + esc(L('الإجراء', 'Action')) + ' <span class="hint">' + esc(tag) + '</span></h4>'
      + '<ol>' + a.steps.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ol>'
      + (a.flag ? '<div class="act-note">' + esc(L('أي خطوة جانبها «راجع مع الاستشاري» اجتهاد هندسي مش مسنود على بند في الكود — قرارها للاستشاري.', 'A step marked "check with the consultant" is engineering judgement, not backed by a code clause - the consultant decides it.')) + '</div>' : '')
      + '</div>';
  }

  function drawOut(p) {
    var v = readVals(p), r;
    var missing = (p.essentials || []).filter(function (k) { return v[k] == null; });
    if (p.id === 'strip' && v.r2Signs && v.r2Signs !== 'none') { missing = []; }
    var estH = p.id === 'strength' ? estBlock(v) : '';
    if (missing.length) {
      $('out').innerHTML = '<div class="note empty"><b>' + L('دخل الأرقام دي الأول: ', 'Enter these first: ') + '</b>'
        + missing.map(function (k) { return esc(p.fields[k].l); }).join(' · ') + '</div>' + estH;
      return;
    }
    try { r = p.compute(v); } catch (e) { r = null; }
    if (!r) { $('out').innerHTML = ''; return; }
    var h = '<div class="verdict ' + r.verdict.cls + '"><h3>' + esc(r.verdict.title) + '</h3><div class="pills">'
      + (r.pills || []).map(function (x) { return pill(x.t, x.c); }).join('') + '</div></div>';

    h += actBlock(r.verdict.cls, ACTIONS[p.id] && ACTIONS[p.id][r.verdict.cls]);

    h += '<div class="kpis">' + r.kpis.map(function (k) {
      return '<div class="kpi"><div class="big' + (k.tone === 'grey' ? ' grey' : '') + '">' + esc(k.big) + '</div><small>' + esc(k.label) + '</small></div>';
    }).join('') + '</div>';

    (r.diags || []).forEach(function (d) {
      var sev = d.sev === 1 ? 'sev-1' : (d.sev === 2 ? 'sev-2' : '');
      h += '<div class="diag ' + sev + '"><h4>' + esc(d.title) + (d.measured ? ' ' + pill(TAGLAB.meas, 'green') : '') + '</h4>'
        + '<p class="why">' + esc(d.why) + '</p>'
        + '<div class="blk"><b>' + L('المشاكل المتوقعة', 'Expected problems') + '</b><ul>' + d.problems.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>'
        + '<div class="blk"><b>' + L('الرقم اللي تتأكد منه في الموقع', 'The number to verify on site') + '</b><div>' + esc(d.check) + '</div></div>'
        + '<div class="blk"><b>' + L('التصحيح', 'Correction') + '</b><ul>' + d.fix.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>'
        + '<span class="src">' + L('المصدر: ', 'Source: ') + esc(d.ref) + '</span></div>';
    });

    if (!(r.diags || []).length && r.verdict.cls === 'ok') h += '<div class="note">' + L('مفيش مؤشر فوق الحدود بالأرقام دي. الرقم اللي يحكم دايمًا هو المقاس في الموقع.', 'No indicator above the limits with these values. The measured site value always governs.') + '</div>';

    h += '<div class="tbl"><table><tbody>' + r.rows.map(function (x) {
      var tag = x.tag && x.tag !== 'none' ? pill(TAGLAB[x.tag] || '', TAGCLS[x.tag] || 'grey') : '';
      return '<tr><th>' + esc(x.n) + '</th><td class="v">' + esc(x.v) + '<span class="t">' + esc(x.s) + '</span></td><td class="tagcell">' + tag + '</td></tr>';
    }).join('') + '</tbody></table></div>';

    (r.notes || []).forEach(function (nt) { if (nt && nt.t) h += '<div class="note">' + esc(nt.t) + '</div>'; });
    h += estH;

    $('out').innerHTML = h;
  }

  function renderRefs(p) {
    $('refs').innerHTML = '<h2>' + L('المصادر المستخدمة في المسار', 'Sources used in this path') + '</h2><ul>'
      + p.refs.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('') + '</ul>';
  }

  /* ---------- سجل النتائج ---------- */
  var LOG_KEY = 'cdx-log';
  var AREA = { cube15: 225, cyl15: 176.71 };
  var TYPELAB = { cube15: L('مكعب', 'cube'), cyl15: L('أسطوانة', 'cyl') };
  function loadLog() { try { return JSON.parse(localStorage.getItem(LOG_KEY) || '[]') || []; } catch (e) { return []; } }
  function saveLog(a) { try { localStorage.setItem(LOG_KEY, JSON.stringify(a)); } catch (e) {} }
  function sOf(kN, type) { return kN == null ? null : kN * 101.9716 / (AREA[type] || 225); }
  function dmy(x) { if (!x) return '-'; var m = String(x).match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? (m[3] + '/' + m[2] + '/' + m[1]) : String(x); }
  function ageDays(cast, t) {
    if (!cast || !t) return null;
    var a = Date.parse(cast + 'T00:00:00'), b = Date.parse(t + 'T00:00:00');
    if (isNaN(a) || isNaN(b)) return null;
    return Math.round((b - a) / 86400000);
  }
  function recCalc(r) {
    var ss = (r.s || []).filter(function (x) { return x != null; });
    var avg = ss.length ? ss.reduce(function (a, b) { return a + b; }, 0) / ss.length : null;
    return { ss: ss, n: ss.length, avg: avg, pct: (avg != null && r.grade) ? avg / r.grade * 100 : null, age: ageDays(r.cast, r.t) };
  }
  function grpKey(r) { return (r.grade || 0) + '|' + (r.el || '-') + '|' + (r.sup || '-'); }
  function avgOf(a) { return (a && a.length) ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
  function exclOutlier(ss) {
    /* بند ٨-٨: استبعاد المكعب اللي يزيد عن متوسط القلبة بأكتر من ٢٠٪. */
    if (!ss || ss.length < 2) return { ss: ss || [], out: 0 };
    var m = avgOf(ss);
    var kept = ss.filter(function (x) { return x <= m * 1.2; });
    if (!kept.length) return { ss: ss, out: 0 };
    return { ss: kept, out: ss.length - kept.length };
  }
  function grpVerdict(list, useExcl) {
    /* فرز أولي على بند ٨-٨: كل مجموعة بنفس الرتبة ونفس المورد/المقاول */
    var rows = list.slice().sort(function (a, b) { return (a.t || '') < (b.t || '') ? -1 : 1; });
    var valid = [], short = 0, ages = [];
    rows.forEach(function (r) {
      var c = recCalc(r);
      if (c.n >= 3) { valid.push(c); if (c.age != null) ages.push(c.age); }
      else if (c.n > 0) { short++; }
    });
    var res = valid.map(function (c) { return useExcl ? avgOf(exclOutlier(c.ss).ss) : c.avg; }).filter(function (x) { return x != null; });
    var g = rows[0] ? rows[0].grade : null;
    var base = { n: res.length, short: short, ages: ages, useExcl: !!useExcl };
    if (!g) return { cls: 'warn', t: L('فرز أولي: مش مكتمل — مفيش رتبة', 'preliminary: incomplete - no grade'), res: null, why: [], short: short, ages: ages };
    if (res.length < 3) {
      var lab = res.length === 1 ? L('نتيجة واحدة', 'one result') : (res.length === 2 ? L('نتيجتين', 'two results') : L('بدون نتائج', 'no results'));
      base.cls = 'warn';
      base.t = L('فرز أولي: مش مكتمل — ناقص سجل (', 'preliminary: incomplete - record missing (') + lab + ')';
      base.res = res.length ? res[res.length - 1] : null;
      base.why = [];
      return base;
    }
    var result = res[res.length - 1];
    var prev2 = res.slice(-3, -1);
    var bAvg = (result + prev2[0] + prev2[1]) / 3;
    var below = res.filter(function (x) { return x < g; }).length;
    var pct = below / res.length * 100;
    var minRes = Math.min.apply(null, res);
    var a1 = minRes >= 0.9 * g;
    var a2 = pct <= 5;
    var bOk = bAvg >= g;
    var why = [];
    if (!a1) why.push(L('في نتيجة تحت ٩٠٪ من الرتبة', 'a result is below 90% of the grade'));
    if (!a2) why.push(L('أكتر من ٥٪ من النتائج تحت الرتبة', 'more than 5% of results are below the grade'));
    if (!bOk) why.push(L('متوسط الاختبار والاختبارين اللي قبله أقل من الرتبة', 'average of the test and the two before it is below the grade'));
    var fail = !a1 || !a2 || !bOk;
    base.cls = fail ? 'hot' : 'ok';
    base.t = fail ? L('فرز أولي: مرفوض', 'preliminary: rejected') : L('فرز أولي: مقبول', 'preliminary: accepted');
    base.why = why; base.res = result; base.bAvg = bAvg; base.pct = pct; base.g = g;
    base.a1 = a1; base.a2 = a2; base.bOk = bOk; base.minRes = minRes;
    return base;
  }
  function dlFile(name, text, type) {
    var b = new Blob([text], { type: type });
    var u = URL.createObjectURL(b), a = document.createElement('a');
    a.href = u; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(u); if (a.parentNode) a.parentNode.removeChild(a); }, 1500);
  }
  function todayISO() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function expJson() {
    var d = { app: 'MDiRa', version: APP_VER, exported: new Date().toISOString(), records: loadLog() };
    dlFile('mdira-records-' + todayISO() + '.json', JSON.stringify(d, null, 1), 'application/json');
  }
  function expCsv() {
    var head = ['date', 'cast', 'type', 'element', 'supplier', 'grade', 'w1', 'w2', 'w3', 'kN1', 'kN2', 'kN3', 's1', 's2', 's3', 'avg', 'pct', 'source'];
    var rows = [head];
    loadLog().forEach(function (r) {
      rows.push([r.t, r.cast, r.type, r.el, r.sup, r.grade, r.w && r.w[0], r.w && r.w[1], r.w && r.w[2], r.kN && r.kN[0], r.kN && r.kN[1], r.kN && r.kN[2], r.s && r.s[0], r.s && r.s[1], r.s && r.s[2], r.avg, r.pct, r.src]);
    });
    var csv = rows.map(function (row) {
      return row.map(function (x) { return '"' + String(x == null ? '' : x).replace(/"/g, '""') + '"'; }).join(',');
    }).join('\r\n');
    dlFile('mdira-records-' + todayISO() + '.csv', '\ufeff' + csv, 'text/csv;charset=utf-8');
  }
  function readImport(txt) {
    var d;
    try { d = JSON.parse(txt); } catch (e) { return { err: L('الملف مش JSON صالح.', 'The file is not valid JSON.') }; }
    var recs = d && d.records;
    if (!Array.isArray(recs)) return { err: L('الملف مش تصدير سجل MDiRa (مفيش records).', 'Not an MDiRa records export (no records array).') };
    var bad = recs.filter(function (r) { return !r || typeof r !== 'object' || !r.id; });
    if (bad.length) return { err: L('في سجلات ناقصة في الملف (', 'Some records are malformed (') + f(bad.length, 0) + L(').', ').') };
    return { records: recs, version: d.version || '-', exported: d.exported || '-' };
  }
  function renderLog() {
    var log = loadLog();
    $('intro').innerHTML = '<p><b>' + L('سجل نتائج التكسير', 'Strength test log') + '</b> — ' + L('كل سجل: التاريخ، الصب، نوع العينة، الرتبة، الأوزان والأحمال والمقاومة. الفرز على ECP ٨-٨ لكل مجموعة (نفس الرتبة والعنصر والمورد) لوحدها، وده فرز أولي مش حكم نهائي.', 'Each record: date, cast date, specimen type, grade, weights, loads and strength. The ECP 8-8 sort is per group (same grade, element and supplier), and it is a preliminary sort, not a final verdict.') + '</p>';
    var h = '<section class="card"><h2>' + esc(L('إضافة / تعديل نتيجة', 'Add / edit a result')) + '</h2><div class="grid2">';
    var F = [['lg_t', L('تاريخ الاختبار', 'Test date'), 'date'], ['lg_cast', L('تاريخ الصب', 'Cast date'), 'date'], ['lg_el', L('العنصر / الخلطة', 'Element / mix'), 'text'], ['lg_sup', L('المورد / المقاول', 'Supplier / contractor'), 'text'], ['lg_grade', L('الرتبة المطلوبة كجم/سم²', 'Required grade kg/cm²'), 'number'], ['lg_w1', L('وزن ١ (جم)', 'Weight 1 (g)'), 'number'], ['lg_w2', L('وزن ٢ (جم)', 'Weight 2 (g)'), 'number'], ['lg_w3', L('وزن ٣ (جم)', 'Weight 3 (g)'), 'number'], ['lg_k1', L('حمل ١ (kN)', 'Load 1 (kN)'), 'number'], ['lg_k2', L('حمل ٢ (kN)', 'Load 2 (kN)'), 'number'], ['lg_k3', L('حمل ٣ (kN)', 'Load 3 (kN)'), 'number']];
    F.forEach(function (x) { h += '<div><label for="' + x[0] + '">' + esc(x[1]) + '</label><input id="' + x[0] + '" inputmode="decimal" type="' + (x[2] === 'date' ? 'date' : 'text') + '" value=""></div>'; });
    h += '<div><label for="lg_type">' + esc(L('نوع العينة', 'Specimen type')) + '</label><select id="lg_type"><option value="cube15">' + esc(TYPELAB.cube15) + '</option><option value="cyl15">' + esc(TYPELAB.cyl15) + '</option></select></div>';
    h += '<div><label for="lg_src">' + esc(L('المصدر', 'Source')) + '</label><input id="lg_src" value="' + esc(L('إدخال يدوي من ورقة', 'manual entry from a sheet')) + '"></div>';
    h += '</div><div class="pills" style="margin-top:12px"><button class="tab on" id="lg_save" type="button">' + esc(L('حفظ النتيجة', 'Save result')) + '</button><button class="tab" id="lg_cancel" type="button">' + esc(L('تفريغ', 'Clear')) + '</button></div><div id="lg_msg" class="note" style="display:none"></div></section>';

    h += '<section class="card"><h2>' + esc(L('تصدير واستيراد', 'Export and import')) + '</h2><div class="pills">'
      + '<button class="tab on" id="lg_expj" type="button">' + esc(L('تصدير JSON', 'Export JSON')) + '</button>'
      + '<button class="tab on" id="lg_expc" type="button">' + esc(L('تصدير CSV', 'Export CSV')) + '</button>'
      + '<button class="tab on" id="lg_imp" type="button">' + esc(L('استيراد', 'Import')) + '</button>'
      + '</div><input type="file" id="lg_file" accept=".json,application/json" style="display:none">'
      + '<div id="lg_impbox" class="note" style="display:none;margin-top:12px"></div></section>';

    h += '<div class="tbl"><table><thead><tr><th>' + esc(L('الاختبار', 'Test')) + '</th><th>' + esc(L('النوع', 'Type')) + '</th><th>' + esc(L('المقاومة', 'Strength')) + '</th><th></th></tr></thead><tbody>';
    if (!log.length) h += '<tr><td colspan="4">' + esc(L('مفيش سجلات', 'no records')) + '</td></tr>';
    log.forEach(function (r) {
      var c = recCalc(r);
      var flag = (r.type === 'cyl15' && r.w && r.w[0] && r.w[0] < 9000) ? ' ⚠' : '';
      var ageTxt = c.age == null ? '' : L('عمر ', 'age ') + f(c.age, 0) + L(' يوم', ' d') + (c.age === 28 ? '' : ' ⚠');
      h += '<tr><td><b>' + esc(ltr(dmy(r.t))) + '</b><span class="t">' + esc(L('صب ', 'cast ') + ltr(dmy(r.cast))) + (ageTxt ? '<br>' + esc(ageTxt) : '') + '</span></td>'
        + '<td style="white-space:nowrap">' + esc(TYPELAB[r.type] || r.type) + '<span class="t" style="white-space:normal;display:block;font-weight:400;font-size:10.5px;color:#6b7076">' + esc(L('رتبة ', 'grade ') + f(r.grade, 0)) + (r.el ? '<br>' + esc(r.el) : '') + (r.sup ? '<br>' + esc(r.sup) : '') + (c.n < 3 ? '<br>⚠ ' + esc(L('أقل من ٣ مكعبات', 'fewer than 3 cubes')) : '') + '</span></td>'
        + '<td class="v">' + (c.avg == null ? '-' : f(c.avg, 1)) + '<span class="t">' + (c.pct == null ? '' : f(c.pct, 1) + L('٪ من المطلوب', '% of required')) + flag + '</span></td>'
        + '<td class="tagcell"><button class="tab" style="padding:4px 7px;font-size:11px" data-edit="' + esc(r.id) + '" type="button">' + esc(L('تعديل', 'edit')) + '</button> <button class="tab" data-del="' + esc(r.id) + '" type="button" style="padding:4px 7px;font-size:11px">' + esc(L('حذف', 'del')) + '</button></td></tr>';
    });
    h += '</tbody></table></div>';

    var groups = {};
    log.forEach(function (r) { var k = grpKey(r); (groups[k] = groups[k] || []).push(r); });
    var useExcl = true;
    try { if (localStorage.getItem('cdx-out') === '0') useExcl = false; } catch (e) {}
    h += '<section class="card"><h2>' + esc(L('فرز أولي — مش حكم نهائي (ECP ٨-٨)', 'Preliminary sort - not a final verdict (ECP 8-8)')) + '</h2>'
      + '<div class="note">' + esc(L('المعايير من ملخصات منشورة لبند ٨-٨ في ECP 203 — مش من نص الكود: نتيجة الاختبار = متوسط ٣ مكعبات على الأقل من نفس القلبة؛ مفيش نتيجة أقل من ٩٠٪ من الرتبة؛ النتائج اللي تحت الرتبة ما تزيدش عن ٥٪؛ متوسط الاختبار والاختبارين اللي قبله (نفس الرتبة ونفس المورد) ما يقلش عن الرتبة. راجعها على النسخة المطبوعة قبل أي قرار.',
        'The criteria come from published summaries of ECP 203 clause 8-8, not from the code text: a test result is the average of at least 3 cubes from the same batch; no result below 90% of the grade; results below the grade must not exceed 5%; the average of the test and the two before it (same grade, same supplier) must not be below the grade. Check them against the printed code before any decision.')) + '</div>'
      + '<div class="note"><label style="display:flex;gap:8px;align-items:center"><input type="checkbox" id="lg_out"' + (useExcl ? ' checked' : '') + '> <span>' + esc(L('استبعاد المكعب اللي يزيد عن متوسط القلبة بأكتر من ٢٠٪ (بند ٨-٨)', 'Exclude a cube more than 20% above the batch average (clause 8-8)')) + '</span></label> '
      + '<span class="t">' + esc(L('مطبّق افتراضيًا.', 'Applied by default.')) + '</span></div>';
    Object.keys(groups).forEach(function (k) {
      var list = groups[k], v = grpVerdict(list, useExcl), g = list[0].grade;
      h += '<div class="note"><b>' + esc(L('مجموعة رتبة ', 'grade group ') + f(g, 0) + L(' — ', ' - ') + (list[0].el || L('بدون عنصر', 'no element')) + (list[0].sup ? L(' · مورد: ', ' · supplier: ') + list[0].sup : '')) + '</b> · ' + esc(L('عدد النتائج ', 'results ') + f(v.n, 0)) + '<br>'
        + '<span class="pill ' + (v.cls === 'hot' ? 'red' : (v.cls === 'ok' ? 'green' : 'grey')) + '">' + esc(v.t) + '</span>';
      if (v.why && v.why.length) h += '<div class="t" style="color:#a12626">' + esc(v.why.join(' · ')) + '</div>';
      if (v.short) h += '<div class="t" style="color:#a12626">' + esc(L('فيه ', 'there are ') + f(v.short, 0) + L(' نتيجة أقل من ٣ مكعبات — مش محسوبة كسجل كامل.', ' result(s) with fewer than 3 cubes - not counted as a full record.')) + '</div>';
      if (v.ages && v.ages.length) {
        var odd = v.ages.filter(function (a) { return a !== 28; });
        if (odd.length) h += '<div class="t">' + esc(L('فيه نتائج عمرها مش ٢٨ يوم (', 'some results are not at 28 days (') + odd.join('، ') + L(' يوم) — القبول لعمر ٢٨ يوم.', ' days) - acceptance is for 28 days.')) + '</div>';
      }
      if (v.n >= 3) h += '<div class="t">' + esc(L('أقل نتيجة ', 'lowest result ') + f(v.minRes, 1) + L(' · النتيجة الأخيرة ', ' · latest result ') + f(v.res, 1) + L(' · نسبة تحت الرتبة ', ' · below grade ') + f(v.pct, 1) + L('٪ · متوسط آخر ٣ ', '% · last-3 avg ') + f(v.bAvg, 1)) + '</div>';
      h += '</div>';
    });
    h += '<div class="note">' + esc(L('كل سجل هنا مُدخل يدويًا من ورقة — راجعه. الثلاثة مكعبات ١٥ سم (وزن ~٨٫٢ كجم، مساحة ٢٢٥ سم²).', 'Every record here was entered by hand from a sheet - review it. All three are 15 cm cubes (~8.2 kg, 225 cm²).')) + '</div></section>';

    $('form').innerHTML = '';
    $('refs').innerHTML = '';
    $('out').innerHTML = h;
    var editing = null;
    function refresh() { renderLog(); }
    var ob = $('lg_out');
    if (ob) ob.onchange = function () { try { localStorage.setItem('cdx-out', ob.checked ? '1' : '0'); } catch (e) {} renderLog(); };
    $('lg_save').onclick = function () {
      var r = {
        id: editing || ('r' + Date.now()),
        t: $('lg_t').value, cast: $('lg_cast').value, type: $('lg_type').value,
        el: $('lg_el').value.trim(), sup: $('lg_sup').value.trim(), grade: n($('lg_grade').value),
        w: [n($('lg_w1').value), n($('lg_w2').value), n($('lg_w3').value)],
        kN: [n($('lg_k1').value), n($('lg_k2').value), n($('lg_k3').value)],
        s: [], avg: null, pct: null, src: $('lg_src').value, manual: true
      };
      r.s = r.kN.map(function (k) { var x = sOf(k, r.type); return x == null ? null : Math.round(x); });
      var c = recCalc(r); r.avg = c.avg == null ? null : Math.round(c.avg); r.pct = c.pct == null ? null : Math.round(c.pct * 10) / 10;
      var all = loadLog();
      if (editing) { all = all.map(function (x) { return x.id === editing ? r : x; }); } else { all.push(r); }
      saveLog(all); refresh();
    };
    $('lg_cancel').onclick = function () { refresh(); };
    Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function (b) {
      b.onclick = function () { saveLog(loadLog().filter(function (x) { return x.id !== b.getAttribute('data-del'); })); refresh(); };
    });
    $('lg_expj').onclick = expJson;
    $('lg_expc').onclick = expCsv;
    $('lg_imp').onclick = function () { $('lg_file').click(); };
    $('lg_file').onchange = function () {
      var file = this.files && this.files[0];
      if (!file) return;
      var fr = new FileReader();
      fr.onload = function () {
        var res = readImport(String(fr.result || ''));
        var box = $('lg_impbox');
        box.style.display = 'block';
        if (res.err) {
          box.innerHTML = '<b>' + esc(L('مش قادر أستورد', 'Cannot import')) + '</b> — ' + esc(res.err) + '<br>' + esc(L('البيانات الحالية زي ما هي.', 'Your current data is untouched.'));
          return;
        }
        var ts = res.records.map(function (r) { return r.t; }).filter(Boolean).sort();
        box.innerHTML = '<b>' + esc(L('ملف فيه ', 'File has ') + f(res.records.length, 0) + L(' سجل', ' records')) + '</b><br>'
          + esc(L('من ', 'from ') + (ts[0] || '-') + L(' إلى ', ' to ') + (ts[ts.length - 1] || '-')) + '<br>'
          + esc(L('إصدار الملف: ', 'file version: ') + res.version)
          + '<div class="pills" style="margin-top:10px"><button class="tab on" id="lg_merge" type="button">' + esc(L('دمج مع الموجود', 'Merge')) + '</button>'
          + '<button class="tab" id="lg_replace" type="button">' + esc(L('استبدال', 'Replace')) + '</button>'
          + '<button class="tab" id="lg_cancel2" type="button">' + esc(L('إلغاء', 'Cancel')) + '</button></div>';
        $('lg_merge').onclick = function () {
          var cur = loadLog(), ids = {};
          cur.forEach(function (r) { ids[r.id] = 1; });
          res.records.forEach(function (r) { if (!ids[r.id]) cur.push(r); });
          saveLog(cur); renderLog();
        };
        $('lg_replace').onclick = function () { saveLog(res.records); renderLog(); };
        $('lg_cancel2').onclick = function () { box.style.display = 'none'; };
      };
      fr.readAsText(file);
    };
    Array.prototype.forEach.call(document.querySelectorAll('[data-edit]'), function (b) {
      b.onclick = function () {
        var r = loadLog().filter(function (x) { return x.id === b.getAttribute('data-edit'); })[0];
        if (!r) return;
        editing = r.id;
        $('lg_t').value = r.t || ''; $('lg_cast').value = r.cast || ''; $('lg_type').value = r.type || 'cube15';
        $('lg_el').value = r.el || ''; $('lg_sup').value = r.sup || ''; $('lg_grade').value = r.grade || '';
        ['w', 'kN'].forEach(function (arr, i) { for (var j = 0; j < 3; j++) { var el = $('lg_' + (i ? 'k' : 'w') + (j + 1)); if (el) el.value = (r[arr] && r[arr][j] != null) ? r[arr][j] : ''; } });
        $('lg_src').value = r.src || '';
        window.scrollTo(0, 0);
      };
    });
  }

  function renderKeys() {
    $('intro').innerHTML = '<p><b>' + L('مفاتيح الأرقام والمصادر', 'Number and source keys') + '</b> — ' + L('كل رقم في البرنامج جنبه وسمو. الشرح هنا مرة واحدة، ومش متكرر في كل مسار.', 'every number carries a tag. Explained once here, not repeated in every path.') + '</p>';
    $('form').innerHTML = '';
    $('refs').innerHTML = '';
    $('out').innerHTML = '<div class="tbl"><table><tbody>'
      + '<tr><th>' + L('مقاس', 'measured') + '</th><td class="v">' + L('قراءة من الموقع (ترمومتر، هبوط، اختبار).', 'a site reading (thermometer, slump, test).') + '</td></tr>'
      + '<tr><th>' + L('محسوب', 'calculated') + '</th><td class="v">' + L('حساب من مدخلاتك بمعادلة منشورة.', 'computed from your inputs with a published equation.') + '</td></tr>'
      + '<tr><th>' + L('تقدير', 'estimate') + '</th><td class="v">' + L('مدخلات لسه مش مقاسة في الصبة.', 'inputs not measured on the pour.') + '</td></tr>'
      + '<tr><th>' + L('كود', 'code') + '</th><td class="v">' + L('حد مقتبس ببنده من ACI أو ASTM.', 'a limit quoted with its clause from ACI or ASTM.') + '</td></tr>'
      + '<tr><th>' + L('K في Bolomey', 'Bolomey K') + '</th><td class="v">' + L('K = G′ × σ′c. σ′c من درجة الأسمنت (جدول ٢ عند Dreux–Gorisse): 32.5 ← 45، 42.5 ← 55، 52.5 ← 60 ميجاباسكال (والجدول بيقول «> 60»، فبناخد ٦٠ حد أدنى). G′ = ٠٫٥٠ لركام bonne/courante وDmax ٢٠–٣١٫٥ مم، والنطاق ٠٫٤٥–٠٫٥٥ من جدول ٤. المصدر: Dreux–Gorisse، «Formulation du béton» (نشرة مقرر، جامعة باتنة ٢).', 'K = G\' x sigma\'c. sigma\'c comes from the cement grade (Table 2 in Dreux-Gorisse): 32.5 -> 45, 42.5 -> 55, 52.5 -> 60 MPa (the table says "> 60", so 60 is taken as a minimum). G\' = 0.50 for bonne/courante aggregate with Dmax 20-31.5 mm, range 0.45-0.55 from Table 4. Source: Dreux-Gorisse, Formulation du beton (course handout, University of Batna 2).') + '</td></tr>'
      + '<tr><th>' + L('معامل ٧ ← ٢٨ يوم', '7 -> 28 day factor') + '</th><td class="v">' + L('١٫٤٢ من ACI 209R-92 جدول ٢٫٢٫١: f(t) = t/(a + b·t) بمعالجة مية، Type I (a = 4.0، b = 0.85) ← f28 = f7 × 1.42. النطاق ١٫٢٥–١٫٤٢ بيغطي Type III (a = 2.3، b = 0.92) من نفس الجدول. المصدر: ACI 209R-92 عبر توثيق WSDOT PGSuper (Time-Dependent Material Models).', '1.42 from ACI 209R-92 Table 2.2.1: f(t) = t/(a + b*t) for moist curing, Type I (a = 4.0, b = 0.85) -> f28 = f7 x 1.42. The 1.25-1.42 range covers Type III (a = 2.3, b = 0.92) from the same table. Source: ACI 209R-92 via WSDOT PGSuper documentation (Time-Dependent Material Models).') + '</td></tr>'
      + '<tr><th>UNVERIFIED</th><td class="v">' + L('قيمة من مواصفتك أو نشرة منتج، لسه مش متأكدة من مصدر رسمي عندنا.', 'a value from your specification or a product sheet, not yet confirmed against an official source here.') + '</td></tr>'
      + '</tbody></table></div>'
      + '<div class="note">' + L('معايير قبول المقاومة (بند ٨-٨) مأخوذة من ملخصات منشورة، مش من نص الكود: handsaxyz.com/2026/03/2025_9.html (ECP 203/2025، الفقرة ٨-٨) وlinkedin.com/pulse/evaluation-acceptance-criteria-compressive-strength-test-bahaa-salman (ECP، ٩٠٪ و٥٪ ومتوسط الاختبار والاختبارين السابقين). نسبة استبعاد المكعب الشاذ متعارضة بينهم (٢٠٪ فوق / ٢٥٪ فوق وتحت) ومعلّمة UNVERIFIED.', 'The strength acceptance criteria (clause 8-8) come from published summaries, not the code text: handsaxyz.com/2026/03/2025_9.html (ECP 203/2025, clause 8-8) and linkedin.com/pulse/evaluation-acceptance-criteria-compressive-strength-test-bahaa-salman (ECP: 90%, 5%, and the average of the test with the two before it). The outlier exclusion percentage conflicts between them (20% above / 25% both ways) and is marked UNVERIFIED.') + '</div>'
      + '<div class="note">' + L('نص بنود الكود مش محمّل: بنسمّي القسم والموضوع ومش بننقل نص البند. قيم ECP 203 بتتدخل بإيدك ومعلّمة UNVERIFIED لحد ما الكود يتحمل، وأي فرق بين ACI وECP بيتقال صريح في المسار.', 'Code clause text is not loaded: we name the section and topic and do not quote the clause. ECP 203 values are entered by you and marked UNVERIFIED until the code is loaded, and any ACI-vs-ECP difference is stated explicitly in the path.') + '</div>'
      + '<div class="note">' + L('فك الشدة: مفيش ساعات فك ولا درجة — الفك قرار مقاومة، وأي علامة خطر بتوقف العمل لحد ما المهندس الإنشائي المسؤول يبص.', 'Stripping: no stripping hours and no score - it is a strength decision, and any danger sign stops work until the responsible structural engineer looks.') + '</div>';
  }

  function render() {
    var p = curPath();
    document.documentElement.lang = S.lang;
    document.documentElement.dir = S.lang === 'en' ? 'ltr' : 'rtl';
    $('appName').textContent = 'MDiRa';
    $('appSub').textContent = L('ستة مسارات + تقدير ٢٨ يوم', 'six paths + 28-day estimate');
    $('verBtn').textContent = '\u21bb ' + APP_VER;
    $('brandMark').textContent = 'M';
    $('langBtn').textContent = S.lang === 'en' ? 'ع' : 'EN';
    $('foot').textContent = L('نسخة ٠٫٩٫٥ — الحرارة · الانفصال · المياه والإضافات · الشك · المقاومة · فك الشدة. أي رقم تقديري مكتوب عليه «تقدير»، و«من الكود» بتظهر بس لحد مقتبس ببنده.', 'v0.9.5 - heat, segregation, water and admixtures, setting, strength, stripping. Estimates are labelled, and "from code" appears only for a limit quoted with its clause.');
    $('intro').innerHTML = '<p><b>' + esc(p.title) + '</b> — ' + esc(p.intro) + '</p>';
    renderTabs();
    if (S.path === 'log') { renderLog(); return; }
    if (S.path === 'keys') { renderKeys(); return; }
    renderForm(p);
    drawOut(p);
    renderRefs(p);
  }

  function toast(msg) {
    var d = document.getElementById('toast');
    if (!d) { d = document.createElement('div'); d.id = 'toast'; document.body.appendChild(d); }
    d.textContent = msg;
    d.className = 'toast show';
    clearTimeout(d._t);
    d._t = setTimeout(function () { d.className = 'toast'; }, 3500);
  }

  $('verBtn').onclick = async function () {
    var btn = this, label = '\u21bb ' + APP_VER;
    btn.disabled = true;
    btn.textContent = L('بيحدّث…', 'updating…');
    try {
      if (!('serviceWorker' in navigator)) {
        toast(L('المتصفح ده مش بيدعم التحديث التلقائي', 'This browser does not support auto-update'));
        return;
      }
      /* فك الـSW القديم ومسح كاش التطبيق، وبعدها تحميل من الشبكة.
         سجل النتائج والمدخلات في localStorage — مش بتتمسح. */
      var regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map(function (r) { return r.unregister(); }));
      var keys = await caches.keys();
      await Promise.all(keys.filter(function (k) { return k.indexOf('cdx-') === 0; }).map(function (k) { return caches.delete(k); }));
      toast(L('بنمسح النسخة القديمة وبنحمّل من الشبكة', 'Clearing the old version and reloading from the network'));
      setTimeout(function () { location.reload(); }, 600);
    } catch (e) {
      toast(L('مش قادر يحدّث دلوقتي — اقفل التطبيق وافتحه', 'Could not update now - close and reopen the app'));
      btn.disabled = false;
      btn.textContent = label;
    }
  };

  $('langBtn').onclick = function () {
    var p = curPath();
    S.vals[p.id] = readVals(p);
    S.lang = S.lang === 'en' ? 'ar' : 'en';
    localStorage.setItem('cdx-lang', S.lang);
    // النصوص المتولدة بالـL() بتتحسب من جديد عند الرسم، فبنعيد بناء الكائنات
    location.reload();
  };

  window.addEventListener('hashchange', function () {
    var h = (location.hash || '#heat').slice(1);
    if ((PATHS.filter(function (x) { return x.id === h; }).length || h === 'keys' || h === 'log') && h !== S.path) { S.path = h; render(); }
  });
  if (!PATHS.filter(function (x) { return x.id === S.path; }).length && S.path !== 'keys' && S.path !== 'log') S.path = PATHS[0].id;
  render();

  /* ---------- التحديث التلقائي ----------
     SW جديد بياخد التحكم فورًا (skipWaiting + clients.claim)، وهنا بنعمل
     إعادة تحميل واحدة بس لما التحكم يتغير — عشان النسخة الجديدة تظهر
     من غير ما المستخدم يقفل ويفتح. أول تثبيت مش بيعمل reload. */
  var SW_RELOADED = false;
  var SW_HAD_CONTROLLER = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!SW_HAD_CONTROLLER || SW_RELOADED) { return; }
      SW_RELOADED = true;
      location.reload();
    });
  }
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' })
        .then(function (reg) { try { reg.update(); } catch (e) {} })
        .catch(function () { /* أوفلاين مش متاح */ });
    });
    /* التطبيق بيرجع من الخلفية: فحص سريع للتحديث */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { return; }
      navigator.serviceWorker.getRegistration().then(function (reg) {
        if (reg) { reg.update(); }
      }).catch(function () { });
    });
  }
})();
