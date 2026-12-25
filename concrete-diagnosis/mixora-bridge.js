/* MDiRa ↔ MixOra bridge (v0.10.0)
   Read-only view of the MixOra database on the same origin (elhalawany-lab.github.io).
   It never upgrades the database and never writes to it: open without a version, read, close. */
(function () {
  'use strict';
  var DB = 'mixora-go';
  var L = function (ar, en) { return (localStorage.getItem('cdx-lang') === 'en') ? en : ar; };
  var f = function (x, d) { return (x == null || !isFinite(x)) ? '-' : Number(x).toFixed(d == null ? 1 : d); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var KG = 10.1971621;

  // ---------- read (no version, no upgrade, no write) ----------
  var STORES = ['mixes', 'sets', 'specimens', 'pours', 'pourlogs'];
  // every MixOra database the browser has (a legacy build or a second install can leave another one behind)
  function listDbs() {
    if (!indexedDB.databases) return Promise.resolve([{ name: DB }]);
    return indexedDB.databases().then(function (l) {
      var names = (l || []).map(function (d) { return d && d.name; }).filter(function (n) { return n && /mixora/i.test(n); });
      if (names.indexOf(DB) < 0) names.push(DB);
      return names.map(function (n) { return { name: n }; });
    }).catch(function () { return [{ name: DB }]; });
  }
  function readOne(name) {
    return new Promise(function (res) {
      var rq;
      try { rq = indexedDB.open(name); } catch (e) { res(null); return; }
      rq.onerror = function () { res(null); };
      rq.onblocked = function () { res(null); };
      rq.onsuccess = function () {
        var db = rq.result;
        try {
          var want = STORES.filter(function (n) { return db.objectStoreNames.contains(n); });
          if (!want.length) { try { db.close(); } catch (e) {} res(null); return; }
          var tx = db.transaction(want, 'readonly'), out = {};
          var finish = function () {
            try { db.close(); } catch (e) {}
            var rows = 0; want.forEach(function (n) { rows += (out[n] || []).length; });
            out.__meta = { db: name, version: db.version, stores: want.slice(), rows: rows };
            res(out);
          };
          want.forEach(function (nm) {
            var g = tx.objectStore(nm).getAll();
            g.onsuccess = function () { out[nm] = g.result || []; };
            g.onerror = function () { out[nm] = []; };
          });
          // close only after the transaction commits: closing mid-transaction aborts the reads
          tx.oncomplete = finish;
          tx.onabort = function () { try { db.close(); } catch (e) {} res(null); };
        } catch (e) { try { db.close(); } catch (e2) {} res(null); }
      };
    });
  }
  function readAll() {
    return listDbs().then(function (list) {
      return Promise.all(list.map(function (d) { return readOne(d.name); })).then(function (res) {
        var found = res.filter(Boolean);
        if (!found.length) return { empty: true, missing: true, candidates: [] };
        // pick the database that actually holds the records (never by name alone)
        found.sort(function (a, b) { return (b.__meta.rows || 0) - (a.__meta.rows || 0); });
        var best = found[0];
        best.__meta.candidates = found.map(function (d) { return { db: d.__meta.db, version: d.__meta.version, rows: d.__meta.rows }; });
        if (!best.__meta.rows) best.empty = true;
        return best;
      });
    });
  }

  // ---------- the same rules MixOra judges with ----------
  function avg(a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; }
  function cubeAvg(vals, disc) {
    var v = (vals || []).filter(function (x) { return x != null && isFinite(x); });
    if (v.length < 3) return null;
    var m = avg(v), lim = (disc == null ? 20 : disc) / 100;
    var kept = v.filter(function (x) { return Math.abs(x - m) / m <= lim; });
    return kept.length ? avg(kept) : null;
  }
  function key(s) { return String(s.date || '') + '|' + String(s.created_at || ''); }

  function diagnose(data) {
    var mixes = {}, sets = (data.sets || []).slice(), sps = data.specimens || [], pours = data.pours || [];
    (data.mixes || []).forEach(function (m) { mixes[m.id] = m; });
    var bySet = {};
    sps.forEach(function (s) { (bySet[s.set_id] = bySet[s.set_id] || []).push(s); });
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var rows = [];
    sets.sort(function (a, b) { return key(a) < key(b) ? -1 : 1; });
    sets.forEach(function (s) {
      var mix = mixes[s.mix_id] || {}, g = parseFloat(mix.grade);
      var vals = (bySet[s.id] || []).filter(function (x) { return !x.excluded && parseInt(x.age_days, 10) === 28 && x.strength_mpa != null; }).map(function (x) { return x.strength_mpa; });
      rows.push({ set: s, mix: mix, grade: isFinite(g) ? g : null, vals: vals, res: cubeAvg(vals) });
    });
    function priors(row, sameSupplier) {
      return rows.filter(function (r) {
        if (r === row || !r.grade || r.grade !== row.grade || r.res == null) return false;
        if (key(r.set) >= key(row.set)) return false;
        if (sameSupplier && String(r.set.supplier || '') !== String(row.set.supplier || '')) return false;
        return true;
      }).map(function (r) { return r.res; });
    }
    function ctxOf(r, openN) {
      var mix = r.mix || {};
      return { kind: 'set', label: r.set.label || r.set.id, date: r.set.date || null, supplier: r.set.supplier || null,
        grade: r.grade, result: r.res, results: (r.vals || []).slice(), openCubes: openN,
        mix: { name: mix.name, cement: mix.cement_kg, water: mix.water_l, sand: mix.sand_kg, g1: mix.gravel1_kg, g2: mix.gravel2_kg, admix: mix.admixture_ml, wc: mix.wc, type: mix.cement_type },
        notes: r.set.notes || null };
    }
    var issues = [];
    rows.forEach(function (r) {
      var g = r.grade, id = (r.set.label || r.set.id) + (r.set.date ? ' · ' + r.set.date : '');
      if (r.res == null) {
        // no 28-day result yet: is it due?
        var open = (bySet[r.set.id] || []).filter(function (x) { return parseInt(x.age_days, 10) === 28 && x.strength_mpa == null; });
        if (open.length && r.set.date) {
          var due = new Date(r.set.date + 'T00:00:00'); due.setDate(due.getDate() + 28);
          var days = Math.round((today - due) / 86400000);
          if (days > 0) issues.push({ sev: 2, title: 'عينة ' + id + ' — مفيش نتايج ٢٨ يوم', ctx: ctxOf(r, open.length), why: 'مستحقة من ' + days + ' يوم (' + open.length + ' مكعب فاضي من ' + (bySet[r.set.id] || []).length + ').', fix: 'اختبر المكعبات وسجّل النتيجة، أو لو العينة اتلغت سجّل ملاحظة عشان تخرج من المستحق.' });
        }
        if (open.length && open.length < (bySet[r.set.id] || []).length && r.vals.length) issues.push({ sev: 1, title: 'عينة ' + id + ' — مكعبات ناقصة', ctx: ctxOf(r, open.length), why: 'مسجّل ' + r.vals.length + ' مكعب من ' + (bySet[r.set.id] || []).length + '.', fix: 'كمّل باقي المكعبات عشان نتيجة الاختبار تبقى متوسط ٣ على الأقل.' });
        return;
      }
      if (!g) { issues.push({ sev: 1, title: 'عينة ' + id + ' — من غير رتبة', why: 'الخلطة المربوطة ملهاش مقاومة مميزة.', fix: 'حدّد رتبة الخلطة من تاب «الخلطات» في ميكسورا.' }); return; }
      if (r.res < g * 0.90) issues.push({ sev: 3, title: 'عينة ' + id + ' — تحت ٩٠٪ من الرتبة', ctx: ctxOf(r, 0), why: 'النتيجة ' + f(r.res * KG, 0) + ' كجم/سم² مقابل حد أدنى ' + f(g * 0.90 * KG, 0) + ' (' + f(g, 1) + ' MPa).', fix: 'راجع تصميم الخلطة (م/أ ' + (r.mix.wc != null ? f(r.mix.wc, 2) : '-') + ' · أسمنت ' + (r.mix.cement_kg != null ? f(r.mix.cement_kg, 0) : '-') + ' كجم) وطريقة المعالجة، وافتح NCR للموقع.' });
      var same = priors(r, true), seq = same.concat([r.res]).slice(-3);
      if (seq.length >= 3 && avg(seq) < g) issues.push({ sev: 2, title: 'عينة ' + id + ' — متوسط آخر ٣ نتايج أقل من الرتبة', ctx: ctxOf(r, 0), why: 'المتوسط ' + f(avg(seq) * KG, 0) + ' كجم/سم² مقابل ' + f(g * KG, 0) + '.', fix: 'الانحراف مستمر مش حالة فردية — راجع ثبات المحطة والمواد قبل ما تكمل بنفس الخلطة.' });
      var grade = priors(r, false).concat([r.res]), below = grade.filter(function (x) { return x < g; }).length;
      var share = below / grade.length * 100;
      if (share > 5) issues.push({ sev: grade.length >= 20 ? 3 : 1, title: 'عينة ' + id + ' — نسبة اللي تحت الرتبة ' + f(share, 0) + '٪', ctx: ctxOf(r, 0), why: below + ' من ' + grade.length + ' نتيجة لنفس الرتبة.' + (grade.length < 20 ? ' العدد أقل من ٢٠ نتيجة، فالقاعدة (بند ٨-٨) لسه مش ذات معنى إحصائي — دي ملاحظة مش رفض.' : ''), fix: grade.length < 20 ? 'كمّل نتايج لنفس الرتبة لحد ٢٠ قبل أي حكم؛ مش مطلوب إجراء دلوقتي.' : 'النتايج الواطية بقت نمط — راجع الخلطة والمحطة لنفس الرتبة.' });
    });
    // real waste per pour
    var wasteUnknown = [];
    pours.forEach(function (p) {
      var vol = parseFloat(p.vol), w = parseFloat(p.waste_pct);
      if (!isFinite(vol)) return;
      var produced = vol * (1 + (isFinite(w) ? w : 0) / 100);
      var placed = parseFloat(p.placed_m3 != null ? p.placed_m3 : p.placed);
      if (isFinite(placed) && placed > 0) {
        var real = (produced - placed) / produced * 100;
        if (real > (isFinite(w) ? w : 0) + 1) issues.push({ sev: 2, title: 'صبّة ' + (p.pour_no || p.id) + ' — الهدر الحقيقي ' + f(real, 1) + '٪', why: 'المنتج ' + f(produced, 1) + ' م³ والمنفَّذ ' + f(placed, 1) + ' م³، والمُدخل ' + f(w, 0) + '٪.', fix: 'الهدر أعلى من المخطط — راجع كمية الأمر وسعة العربية.' });
      } else if (isFinite(w) && w > 0) {
        wasteUnknown.push({ no: p.pour_no || p.id, vol: vol, w: w, prod: produced });
      }
    });
    if (wasteUnknown.length) {
      var nos = wasteUnknown.map(function (x) { return x.no + ' (' + f(x.vol, 0) + ' م³ · ' + f(x.w, 0) + '٪)'; }).join(' · ');
      issues.push({ sev: 0, ctx: { kind: 'waste', pours: wasteUnknown.map(function (x) { return { no: x.no, vol: x.vol, wastePct: x.w, produced: x.prod }; }) }, title: wasteUnknown.length + ' صبّات — الهدر نسبة مُدخلة مش محسوبة', why: nos, fix: 'سجّل الكمية المنفَّذة لكل صبّة عشان الهدر الحقيقي يتحسب: (المنتج − المنفَّذ) ÷ المنتج × ١٠٠.' });
    }
    issues.sort(function (a, b) { return b.sev - a.sev; });
    var res0 = { issues: issues, counts: { mixes: (data.mixes || []).length, sets: sets.length, cubes: sps.length, pours: pours.length, results: rows.filter(function (r) { return r.res != null; }).length } };
    window.MXBRIDGE = window.MXBRIDGE || {}; window.MXBRIDGE.last = res0;
    return res0;
  }

  // ---------- numbers check: are these the numbers MixOra itself shows? ----------
  function dayOf(v) {
    var s = String(v == null ? '' : v).slice(0, 10);
    return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : null;
  }
  function span(list, fields) {
    var ds = [];
    (list || []).forEach(function (r) {
      for (var i = 0; i < fields.length; i++) { var d = dayOf(r[fields[i]]); if (d) { ds.push(d); break; } }
    });
    if (!ds.length) return null;
    ds.sort();
    return { from: ds[0], to: ds[ds.length - 1] };
  }
  function numbersCard(data, c) {
    var m = data.__meta || {}, cands = m.candidates || [];
    var ss = span(data.sets, ['date', 'created_at']);
    var sp = span(data.specimens, ['created_at']);
    var pp = span(data.pours, ['date', 'created_at']);
    var all = (data.sets || []).concat(data.specimens || [], data.pours || [], data.mixes || [], data.pourlogs || []);
    var last = span(all, ['updated_at', 'created_at']);
    var pl = (data.pourlogs || []).length;
    var row = function (k, v) { return '<tr><td style="padding:2px 6px;color:#667085">' + k + '</td><td style="padding:2px 6px;font-weight:700">' + v + '</td></tr>'; };
    var html = '<details class="mxNums" style="margin:10px 0"><summary style="cursor:pointer"><b>' + L('فحص الأرقام — دي أرقام ميكسورا؟', 'Numbers check - are these MixOra numbers?') + '</b></summary>'
      + '<div class="muted" style="margin:6px 0">' + L('قارنها بأرقام ميكسورا: المزيد ← النسخة الاحتياطية (بتطبع عدد كل جدول). لو الأرقام مختلفة، يبقى مديرا فاتح قاعدة أو متصفح تاني.', 'Compare with MixOra: More - Backup (it prints every table count). If the numbers differ, MDiRa is reading another database or another browser.') + '</div>'
      + '<table style="width:100%;font-size:13px;border-collapse:collapse">'
      + row(L('القاعدة', 'Database'), esc(m.db || DB) + (m.version ? ' · v' + m.version : '') + ' · ' + (m.rows || 0) + L(' صف', ' rows'))
      + row(L('آخر تحديث', 'Last update'), last ? last.to : '-')
      + row(L('الجداول المقروءة', 'Stores read'), esc((m.stores || []).join(', ') || '-'))
      + row(L('خلطات', 'Mixes'), c.mixes) + row(L('عينات', 'Sets'), c.sets) + row(L('مكعبات', 'Cubes'), c.cubes)
      + row(L('صبّات', 'Pours'), c.pours) + row(L('سجل صبّات', 'Pour log'), pl)
      + row(L('نتايج ٢٨ يوم', '28-day results'), c.results)
      + row(L('أقدم عينة', 'Oldest set'), ss ? ss.from : '-')
      + row(L('أحدث عينة', 'Newest set'), ss ? ss.to : '-')
      + row(L('أحدث مكعب مسجّل', 'Newest cube'), sp ? sp.to : '-')
      + row(L('أقدم صبّة', 'Oldest pour'), pp ? pp.from : '-')
      + row(L('أحدث صبّة', 'Newest pour'), pp ? pp.to : '-')
      + '</table>';
    if (cands.length > 1) {
      html += '<div class="muted" style="margin:8px 0 4px">' + L('قواعد ميكسورا على المتصفح ده (اختار الأكبر):', 'MixOra databases in this browser (largest picked):') + '</div>'
        + '<table style="width:100%;font-size:13px;border-collapse:collapse">'
        + cands.map(function (d) { return row(esc(d.db) + ' · v' + d.version, d.rows + L(' صف', ' rows') + (d.db === m.db ? ' ✓' : '')); }).join('')
        + '</table>';
    }
    html += '<button class="btn sec small" id="mxNumsReload" type="button" style="margin-top:8px">' + L('اقرأ تاني', 'Read again') + '</button></details>';
    return html;
  }

  // ---------- screen ----------
  var host = null, busy = false;
  function ensureHost() {
    if (host && document.body.contains(host)) return host;
    host = document.createElement('section');
    host.id = 'mxBridge';
    host.className = 'card';
    host.style.display = 'none';
    var main = document.querySelector('main') || document.body;
    main.insertBefore(host, main.firstChild);
    return host;
  }
  function hideNative(on) {
    ['intro', 'form', 'out', 'refs'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.style.display = on ? 'none' : '';
    });
  }
  function showMsg(html) { ensureHost().innerHTML = html; }
  function isMx() { return (location.hash || '').replace('#', '') === 'mixora'; }
  function leave() { if (!isMx()) { var h = ensureHost(); h.style.display = 'none'; hideNative(false); } }

  function render() {
    if (!isMx()) return;
    var h = ensureHost(); h.style.display = ''; hideNative(true);
    if (busy) return;
    busy = true;
    showMsg('<h2>' + L('ميكسورا — التشخيص التلقائي', 'MixOra - automatic diagnosis') + '</h2><p class="muted">' + L('بيقرأ من بيانات ميكسورا على نفس الجهاز…', 'Reading the MixOra data on this device…') + '</p>');
    readAll().then(function (data) {
      busy = false;
      if (!data || data.empty) {
        showMsg('<h2>' + L('ميكسورا — التشخيص التلقائي', 'MixOra - automatic diagnosis') + '</h2>'
          + '<p><b>' + L('مفيش بيانات ميكسورا على الجهاز.', 'No MixOra data on this device.') + '</b></p>'
          + '<p class="muted">' + L('افتح ميكسورا مرة من نفس المتصفح (elhalawany-lab.github.io/MixOra/) وبعدها ارجع هنا — القراءة بتحصل لوحدها.', 'Open MixOra once in the same browser, then come back here - it reads by itself.') + '</p>'
          + '<button class="btn" id="mxRetry" type="button">' + L('إعادة المحاولة', 'Try again') + '</button>');
        var b = document.getElementById('mxRetry'); if (b) b.onclick = render;
        return;
      }
      var out = diagnose(data);
      var c = out.counts;
      var html = '<h2>' + L('ميكسورا — التشخيص التلقائي', 'MixOra - automatic diagnosis') + '</h2>'
        + '<p class="muted">' + c.mixes + ' ' + L('خلطة', 'mixes') + ' · ' + c.sets + ' ' + L('عينة', 'sets') + ' · ' + c.cubes + ' ' + L('مكعب', 'cubes') + ' · ' + c.results + ' ' + L('نتيجة ٢٨ يوم', '28-day results') + ' · ' + c.pours + ' ' + L('صبّة', 'pours') + '</p>'
        + numbersCard(data, c);
      if (!out.issues.length) {
        html += '<p><b>' + L('مفيش مشاكل مفتوحة في البيانات الحالية.', 'No open issues in the current data.') + '</b></p>';
      } else {
        html += '<p><b>' + out.issues.length + ' ' + L('ملاحظة', 'item(s)') + '</b> — ' + L('مرتبة بالأهم.', 'most important first.') + '</p>';
        out.issues.forEach(function (it, i) {
          var cls = it.sev >= 3 ? 'bad' : it.sev === 2 ? 'warn' : 'info';
          html += '<details class="mxIssue"' + (i === 0 ? ' open' : '') + '><summary><span class="pill ' + cls + '">' + (it.sev >= 3 ? L('عالي', 'high') : it.sev === 2 ? L('متوسط', 'medium') : L('منخفض', 'low')) + '</span> ' + esc(it.title) + '</summary>'
            + '<p><b>' + L('السبب المرجّح', 'Likely cause') + ':</b> ' + esc(it.why) + '</p>'
            + '<p><b>' + L('الحل المقترح', 'Suggested fix') + ':</b> ' + esc(it.fix) + '</p></details>';
        });
      }
      html += '<p class="muted" style="margin-top:10px">' + L('قراءة فقط — مديرا مش بيكتب في بيانات ميكسورا.', 'Read-only - MDiRa never writes to MixOra data.') + '</p>';
      showMsg(html);
      var rl = document.getElementById('mxNumsReload'); if (rl) rl.onclick = render;
      if (window.MDAI_enhance) { try { window.MDAI_enhance(document.getElementById('mxBridge'), out); } catch (e) {} }
    }).catch(function () {
      busy = false;
      showMsg('<h2>' + L('ميكسورا — التشخيص التلقائي', 'MixOra - automatic diagnosis') + '</h2><p><b>' + L('مش قادر يقرأ بيانات ميكسورا دلوقتي.', 'Could not read MixOra data now.') + '</b></p><button class="btn" id="mxRetry" type="button">' + L('إعادة المحاولة', 'Try again') + '</button>');
      var b = document.getElementById('mxRetry'); if (b) b.onclick = render;
    });
  }

  // tab: MDiRa rebuilds #tabs on every render, so re-add ours whenever it changes
  function addTab() {
    var tabs = document.getElementById('tabs');
    if (!tabs || tabs.querySelector('[data-mx]')) return;
    var b = document.createElement('button');
    b.className = 'tab' + (isMx() ? ' on' : '');
    b.setAttribute('data-mx', '1');
    b.textContent = L('ميكسورا', 'MixOra');
    b.onclick = function () {
      location.hash = 'mixora';
      Array.prototype.forEach.call(tabs.querySelectorAll('.tab'), function (x) { x.classList.remove('on'); });
      b.classList.add('on');
      render();
    };
    tabs.appendChild(b);
  }
  function watchTabs() {
    addTab();
    var tabs = document.getElementById('tabs');
    if (tabs && window.MutationObserver) new MutationObserver(addTab).observe(tabs, { childList: true });
  }
  window.addEventListener('hashchange', function () { if (isMx()) render(); else leave(); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && isMx()) render(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { watchTabs(); if (isMx()) render(); });
  else { watchTabs(); if (isMx()) render(); }
  window.MXBRIDGE = { readAll: readAll, diagnose: diagnose };
})();
