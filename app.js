/* تشخيص مشاكل الخرسانة — مسار الحرارة، نسخة ٠٫١
   مساحة عمل مستقلة تمامًا عن MixOra: مفيش أي ملف أو مفتاح مشترك.
   كل رقم على الشاشة ليه مصدر: معادلة منشورة، أو قراءة مقاسة، أو «تقدير». */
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
    d = (d == null ? 1 : d);
    return x.toFixed(d);
  };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };

  // الحدود المستخدمة في التشخيص (حدود مشرف/مواصفة، مش أرقام من الكود)
  var LIM = { temp: 35, evap: 1.0 };

  function read() {
    return {
      ta: n($('ta').value), rh: n($('rh').value), wind: n($('wind').value), haul: n($('haul').value),
      tAgg: n($('tAgg').value), tCem: n($('tCem').value), tWat: n($('tWat').value),
      moist: n($('moist').value) || 0, ice: n($('ice').value) || 0, tMeas: n($('tMeas').value),
      mCem: n($('mCem').value) || 0, mWat: n($('mWat').value) || 0,
      mSand: n($('mSand').value) || 0, mGrav: n($('mGrav').value) || 0,
      slumpIn: n($('slumpIn').value), slumpOut: n($('slumpOut').value)
    };
  }

  // معادلة حرارة الخلط الموزونة: ٠٫٢٢ للركام والأسمنت، والثلج بحرارة انصهاره
  function mixTemp(i) {
    var ma = i.mSand + i.mGrav, mc = i.mCem, mw = i.mWat, mice = i.ice;
    var mwa = ma * i.moist / 100;
    var free = Math.max(0, mw - mwa);
    var num = 0.22 * ((i.tAgg || 0) * ma + (i.tCem || 0) * mc) + (i.tWat || 0) * free + (i.tAgg || 0) * mwa - 80 * mice;
    var den = 0.22 * (ma + mc) + mw + mice;
    if (!(den > 0)) return null;
    return { t: num / den, mwa: mwa, free: free, ma: ma };
  }

  // معادلة منزل لمعدل التبخر (ACI 305R قسم ٤٫٢): E = 5e-6 × [(Tc+18)^2.5 − r(Ta+18)^2.5] × (V+4)
  function evap(i, tc) {
    var r = (i.rh || 0) / 100;
    var e = 5e-6 * (Math.pow(tc + 18, 2.5) - r * Math.pow((i.ta || 0) + 18, 2.5)) * ((i.wind || 0) + 4);
    return { e: e, neg: e < 0 };
  }

  function diag(i, mt, ev, tc, tcSource) {
    var items = [];
    var tempHigh = tc != null && tc >= LIM.temp;
    var evapHigh = ev != null && ev > LIM.evap;

    if (tempHigh) {
      items.push({
        sev: 1,
        title: 'حرارة الخرسانة فوق الحد المتعارف عليه (35 °م)',
        why: 'حرارة الخرسانة المستخدمة ' + f(tc, 1) + ' °م (' + tcSource + ') ≥ ' + f(LIM.temp, 0) + ' °م.',
        problems: [
          'فقد هبوط أسرع، وميل لزيادة المية في الموقع',
          'شك أسرع: صعوبة في التشغيل والتشطيب وخطر وصلات باردة',
          'ميل أكبر للشقوق اللدنة والحرارية',
          'مقاومة أقل لو اتزادت مية عشان تعويض الهبوط'
        ],
        check: 'قيس حرارة الخرسانة بالترمومتر عند الاستلام وقبل الصب — الرقم اللي يحكم في الموقع هو المقاس، مش المحسوب.',
        fix: [
          'تلج في الخلطة أو مية مبردة (ملحق ب في ACI 305R)',
          'تبريد الركام ورشّه بالمياه قبل الخلط',
          'إضافة مؤخر شك Type G (ملدن مبطئ عالي المدى، ASTM C494 Type G) بالجرعة اللي توصي بيها الشركة المصنعة — الجرعة الزايدة بتأخر الشك أكتر من اللازم',
          'تقصير زمن النقل والصب، وتغطية البراميل',
          'صب في وقت أبرد من اليوم لما يكون ممكن'
        ],
        ref: 'ACI 305R-20: ٣٫١ (المشاكل المتوقعة)، ٣٫٣ (الاحتياطات)، ملحق أ (تقدير الحرارة)، ملحق ب (التبريد)'
      });
    }

    if (evapHigh) {
      items.push({
        sev: 1,
        title: 'معدل تبخر عالي — خطر شقوق لدنة',
        why: 'معدل التبخر المحسوب ' + f(ev, 2) + ' كجم/م²/ساعة > ' + f(LIM.evap, 1) + ' كجم/م²/ساعة.',
        problems: [
          'شقوق لدنة على السطح قبل الشك',
          'سطح أضعف وأقل متانة في الطبقة العليا',
          'فقد مية من الخلطة قبل ما الشك يبدأ'
        ],
        check: 'راقب السطح بعد التشطيب مباشرة. علامة الخطر شبكة شقوق سطحية غير منتظمة قبل الشك، مش شق واحد طويل.',
        fix: [
          'رش مية ضبابي (مش غزير) أو تغطية السطح فورًا بعد التشطيب',
          'معالج تبخير (evaporation retarder) على السطح',
          'صد الرياح والشمس عن السطح بأي تغطية متاحة',
          'تقليل الزمن بين الخلط والتشطيب'
        ],
        ref: 'ACI 305R-20: ٤٫٢ (تقدير معدل التبخر)، ٣٫١ (الشقوق اللدنة)'
      });
    }

    // فقد الهبوط المقاس: رقم مقاس، مش تقدير
    if (i.slumpIn != null && i.slumpOut != null) {
      var loss = i.slumpIn - i.slumpOut;
      if (loss > 0) {
        items.push({
          sev: loss >= 5 ? 2 : 0,
          measured: true,
          title: 'فقد هبوط مقاس: ' + f(loss, 1) + ' سم',
          why: 'الهبوط نزل من ' + f(i.slumpIn, 1) + ' سم عند المحطة إلى ' + f(i.slumpOut, 1) + ' سم عند الاستلام' + (i.haul != null ? ' خلال ' + f(i.haul, 0) + ' دقيقة نقل' : '') + '. ده رقم مقاس، مش محسوب.',
          problems: ['لو الفقد اتعوّض بمية في الموقع، نسبة م/أ بتزيد والمقاومة بتقل'],
          check: 'اتأكد إن محدش زوّد مية في الموقع بعد الاستلام. لو زادت، سجّل الكمية — دي اللي بتفسّر نقص المقاومة بعدين.',
          fix: ['مؤخر شك Type G (ASTM C494) بالجرعة الموصى بها', 'تقصير النقل', 'تبريد الخلطة نفسها'],
          ref: 'ACI 305R-20: ٣٫١ (زيادة معدل فقد الهبوط، وزيادة الطلب على المية)'
        });
      }
    }
    return items;
  }

  function pill(txt, cls) { return '<span class="pill ' + cls + '">' + esc(txt) + '</span>'; }

  function render() {
    var i = read();
    var mt = mixTemp(i);
    var calcT = mt ? mt.t : null;
    var tcSource = 'مقاس';
    var tc = i.tMeas;
    if (tc == null) { tc = calcT; tcSource = 'محسوب من المعادلة'; }

    var evObj = (tc != null && i.ta != null && i.rh != null) ? evap(i, tc) : null;
    var ev = evObj ? Math.max(0, evObj.e) : null;

    var out = [];
    var tempHigh = tc != null && tc >= LIM.temp;
    var evapHigh = ev != null && ev > LIM.evap;
    var any = tempHigh || evapHigh;

    // ---- الحكم
    var vcls = any ? (tempHigh && evapHigh ? 'hot' : 'warn') : 'ok';
    var vtitle = any
      ? (tempHigh && evapHigh ? 'الوضع: حرارة عالية وتبخر عالي' : (tempHigh ? 'الوضع: حرارة عالية' : 'الوضع: تبخر عالي'))
      : 'الوضع: مفيش مؤشر فوق الحدود بالأرقام المدخلة';
    out.push('<div class="verdict ' + vcls + '"><h3>' + vtitle + '</h3>'
      + '<div class="pills">'
      + (tc != null
        ? pill('حرارة الخرسانة ' + f(tc, 1) + ' °م — ' + (tempHigh ? 'فوق 35' : 'تحت 35'), tempHigh ? 'red' : 'green')
        : pill('حرارة الخرسانة: كمّل كميات الخلطة', 'grey'))
      + (ev != null
        ? pill('التبخر ' + f(ev, 2) + ' كجم/م²/س — ' + (evapHigh ? 'فوق 1.0' : 'تحت 1.0'), evapHigh ? 'red' : 'green')
        : pill('التبخر: محتاج حرارة ورطوبة ورياح', 'grey'))
      + pill(tcSource === 'مقاس' ? 'حرارة مقاسة' : 'حرارة محسوبة = تقدير', tcSource === 'مقاس' ? 'green' : 'amber')
      + '</div></div>');

    // ---- الأرقام الأساسية
    out.push('<div class="kpis">'
      + '<div class="kpi"><div class="big' + (i.tMeas == null ? ' grey' : '') + '">' + (tc == null ? '-' : f(tc, 1) + ' °م') + '</div><small>' + (i.tMeas == null ? 'حرارة الخرسانة — محسوبة (تقدير)' : 'حرارة الخرسانة المقاسة') + '</small></div>'
      + '<div class="kpi"><div class="big' + (evapHigh ? '' : ' grey') + '">' + (ev == null ? '-' : f(ev, 2)) + '</div><small>معدل التبخر كجم/م²/ساعة</small></div>'
      + '<div class="kpi"><div class="big' + (i.slumpIn != null && i.slumpOut != null ? '' : ' grey') + '">'
      + (i.slumpIn != null && i.slumpOut != null ? f(Math.max(0, i.slumpIn - i.slumpOut), 1) + ' سم' : '-')
      + '</div><small>فقد الهبوط المقاس</small></div>'
      + '</div>');

    // ---- التشخيص
    var items = diag(i, mt, ev, tc, tcSource);
    if (!items.length) {
      out.push('<div class="note"><b>مفيش مشكلة متوقعة بالأرقام دي.</b> راجع برضه: الرقم اللي يحكم في الموقع هو حرارة الخرسانة المقاسة والهبوط المقاس، مش المحسوب. ولو الشك أو التشطيب فيه مشكلة، المشكلة مش بالضرورة حرارة — المسار ده بيغطي الحرارة والتبخر بس.</div>');
    } else {
      items.forEach(function (it) {
        var sev = it.sev === 1 ? 'sev-1' : (it.sev === 2 ? 'sev-2' : '');
        out.push('<div class="diag ' + sev + '">'
          + '<h4>' + esc(it.title) + (it.measured ? ' ' + pill('مقاس', 'green') : '') + '</h4>'
          + '<p class="why">' + esc(it.why) + '</p>'
          + '<div class="blk"><b>المشاكل المتوقعة</b><ul>' + it.problems.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>'
          + '<div class="blk"><b>الرقم اللي تتأكد منه في الموقع</b><div>' + esc(it.check) + '</div></div>'
          + '<div class="blk"><b>التصحيح</b><ul>' + it.fix.map(function (p) { return '<li>' + esc(p) + '</li>'; }).join('') + '</ul></div>'
          + '<span class="src">المصدر: ' + esc(it.ref) + '</span>'
          + '</div>');
      });
    }

    // ---- جدول الأرقام ومصادرها
    var rows = [];
    if (mt) {
      rows.push(['حرارة الخلط المحسوبة', f(calcT, 1) + ' °م', 'معادلة موزونة ٠٫٢٢ — ACI 305R ملحق أ', 'تقدير']);
      rows.push(['مياه الركام', f(mt.mwa, 1) + ' كجم', 'من نفس المعادلة (رطوبة الركام)', 'تقدير']);
      rows.push(['مياه مضافة', f(mt.free, 1) + ' لتر', 'من نفس المعادلة (المية − مياه الركام)', 'تقدير']);
    }
    rows.push(['حرارة الخرسانة المستخدمة', tc == null ? '-' : f(tc, 1) + ' °م', tcSource === 'مقاس' ? 'قراءة ترمومتر في الموقع' : 'محسوبة من المعادلة', tcSource === 'مقاس' ? 'مقاس' : 'تقدير']);
    rows.push(['معدل التبخر', ev == null ? '-' : f(ev, 2) + ' كجم/م²/ساعة', 'معادلة منزل — ACI 305R قسم ٤٫٢', ev == null ? '-' : 'محسوب']);
    if (evObj && evObj.neg) rows.push(['ملاحظة التبخر', 'النتيجة سالبة', 'الجو رطب وحرارة السطح قريبة من حرارة الجو: مفيش تبخر محسوب', '-']);
    rows.push(['فقد الهبوط', (i.slumpIn != null && i.slumpOut != null) ? f(Math.max(0, i.slumpIn - i.slumpOut), 1) + ' سم' : '-', (i.slumpIn != null && i.slumpOut != null) ? 'قراءتين هبوط في الموقع' : 'محتاج قراءتين', (i.slumpIn != null && i.slumpOut != null) ? 'مقاس' : '-']);
    if (i.haul != null) rows.push(['زمن النقل', f(i.haul, 0) + ' دقيقة', 'مدخل من الموقع', 'مقاس']);

    out.push('<div class="tbl"><table><tbody>' + rows.map(function (r) {
      var cls = r[3] === 'مقاس' ? 'green' : (r[3] === 'تقدير' ? 'amber' : (r[3] === 'محسوب' ? 'grey' : 'grey'));
      return '<tr><th>' + esc(r[0]) + '</th><td class="v">' + esc(r[1]) + '<span class="t">' + esc(r[2]) + '</span></td><td style="width:74px;text-align:end">' + (r[3] && r[3] !== '-' ? pill(r[3], cls) : '') + '</td></tr>';
    }).join('') + '</tbody></table></div>');

    out.push('<div class="note"><b>الفرق بين «مقاس» و«تقدير»:</b> «مقاس» يعني قراءة من الموقع أو رقم خارج من معادلة منشورة بمدخلاتك. «تقدير» يعني محسوب من مدخلات لسه مش مقاسة في الصبة (زي حرارة الركام أو الأسمنت لو مش مقاسة بترمومتر) — الرقم ده للتحذير المبكر مش للحكم.</div>');

    $('out').innerHTML = out.join('');
  }

  ['ta', 'rh', 'wind', 'haul', 'tAgg', 'tCem', 'tWat', 'moist', 'ice', 'tMeas', 'mCem', 'mWat', 'mSand', 'mGrav', 'slumpIn', 'slumpOut']
    .forEach(function (id) { var el = $(id); if (el) el.addEventListener('input', render); });

  render();
})();
