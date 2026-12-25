/* MDiRa ↔ MixOra bridge (v0.10.4)
   Read-only view of the MixOra database on the same origin (elhalawany-lab.github.io).
   It never upgrades the database and never writes to it: open without a version, read, close.

   v0.10.1 fixes the read picking the wrong database:
   - probing a name that does not exist no longer leaves an empty database behind (the open is aborted),
   - every database found is listed with its row count, version and any read error,
   - the user can point the read at the right database and that choice sticks,
   - a MixOra backup file can be read instead, so the numbers match MixOra even when the data
     sits in another browser or another app storage. */
(function () {
  'use strict';
  var DB = 'mixora-go';
  var CHOSEN = 'cdx-mxdb';
  var FILEKEY = 'cdx-mxfile'; // a MixOra backup the user picked, kept across reloads
  // every database name a MixOra build has ever used; probed without creating anything
  var KNOWN = ['mixora-go', 'mixora', 'mixora-go-legacy', 'MixOra', 'mixora-db', 'mixora-go-v6'];
  var L = function (ar, en) { return (localStorage.getItem('cdx-lang') === 'en') ? en : ar; };
  var f = function (x, d) { return (x == null || !isFinite(x)) ? '-' : Number(x).toFixed(d == null ? 1 : d); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var KG = 10.1971621;

  // ---------- read (no version, no upgrade, no write) ----------
  var STORES = ['mixes', 'sets', 'specimens', 'pours', 'pourlogs'];

  function listDbs() {
    var support = !!indexedDB.databases;
    var names = [];
    function add(n) { if (n && names.indexOf(n) < 0) names.push(n); }
    var p = support ? indexedDB.databases().then(function (l) {
      (l || []).forEach(function (d) { if (d && d.name) add(d.name); });
    }).catch(function () {}) : Promise.resolve();
    return p.then(function () {
      var mixora = names.filter(function (n) { return /mixora/i.test(n); });
      var others = names.filter(function (n) { return !/mixora/i.test(n); });
      KNOWN.forEach(function (n) { if (mixora.indexOf(n) < 0) mixora.push(n); });
      if (mixora.indexOf(DB) < 0) mixora.push(DB);
      return { mixora: mixora, others: others, support: support };
    });
  }

  // open a name for reading only. A name that does not exist is aborted and cleaned up,
  // so the probe never creates an empty MixOra database the app could later read by mistake.
  function readOne(name) {
    return new Promise(function (res) {
      var rq, created = false, done = false;
      function finish(v) { if (!done) { done = true; res(v); } }
      try { rq = indexedDB.open(name); } catch (e) { finish({ name: name, err: (e && e.name) || 'open-failed' }); return; }
      rq.onupgradeneeded = function (e) { created = true; try { e.target.transaction.abort(); } catch (x) {} };
      rq.onblocked = function () { finish({ name: name, err: 'blocked' }); };
      rq.onerror = function () {
        if (created) { try { indexedDB.deleteDatabase(name); } catch (e) {} finish({ name: name, err: 'missing' }); return; }
        finish({ name: name, err: (rq.error && rq.error.name) || 'error' });
      };
      rq.onsuccess = function () {
        var db = rq.result;
        if (created) { try { db.close(); } catch (e) {} try { indexedDB.deleteDatabase(name); } catch (e) {} finish({ name: name, err: 'missing' }); return; }
        try {
          var all = Array.prototype.slice.call(db.objectStoreNames);
          if (!all.length) { try { db.close(); } catch (e) {} finish({ name: name, err: 'no-stores' }); return; }
          var tx = db.transaction(all, 'readonly'), out = {};
          all.forEach(function (nm) {
            var g = tx.objectStore(nm).getAll();
            g.onsuccess = function () { out[nm] = g.result || []; };
            g.onerror = function () { out[nm] = []; };
          });
          tx.oncomplete = function () {
            var rows = 0; all.forEach(function (n) { rows += (out[n] || []).length; });
            var ver = db.version;
            try { db.close(); } catch (e) {}
            out.__meta = { db: name, version: ver, stores: all, rows: rows };
            finish({ name: name, data: out });
          };
          tx.onabort = function () { try { db.close(); } catch (e) {} finish({ name: name, err: 'read-aborted' }); };
        } catch (e) { try { db.close(); } catch (e2) {} finish({ name: name, err: (e && e.name) || 'read-failed' }); }
      };
    });
  }

  function readAll() {
    return listDbs().then(function (info) {
      return Promise.all(info.mixora.map(readOne)).then(function (res) {
        var found = [], failed = [];
        res.forEach(function (r) {
          if (r && r.data) found.push(r.data);
          else if (r && r.err && r.err !== 'missing') failed.push({ db: r.name, err: r.err });
        });
        // the database with the most rows wins, unless the user picked one himself
        found.sort(function (a, b) { return (b.__meta.rows || 0) - (a.__meta.rows || 0); });
        var meta = {
          candidates: found.map(function (d) { return { db: d.__meta.db, version: d.__meta.version, rows: d.__meta.rows }; }),
          failed: failed, others: info.others, support: info.support
        };
        if (!found.length) return { empty: true, missing: true, candidates: [], __meta: meta };
        var saved = null;
        try { saved = localStorage.getItem(CHOSEN); } catch (e) {}
        var best = null;
        if (saved) { for (var i = 0; i < found.length; i++) if (found[i].__meta.db === saved) best = found[i]; }
        var manual = !!best;
        if (!best) best = found[0];
        best.__meta.candidates = meta.candidates;
        best.__meta.failed = meta.failed;
        best.__meta.others = meta.others;
        best.__meta.support = meta.support;
        best.__meta.manual = manual;
        if (!best.__meta.rows) best.empty = true;
        return best;
      });
    });
  }

  // ---------- the same data, from a MixOra backup file ----------
  // MixOra: المزيد ← النسخة الاحتياطية ← تنزيل ينتج {app:'mixora-backup', version, exported_at, tables:{...}}
  function dataFromBackup(j, name) {
    if (!j || !j.tables || typeof j.tables !== 'object') return null;
    var t = j.tables, data = {}, rows = 0, keys = Object.keys(t);
    keys.forEach(function (k) { if (Array.isArray(t[k])) rows += t[k].length; });
    if (!keys.length) return null;
    STORES.concat(['ncrs', 'equipment', 'receiving', 'plants', 'moisture']).forEach(function (k) { data[k] = Array.isArray(t[k]) ? t[k] : []; });
    data.__meta = {
      db: name || 'backup.json', file: true, version: j.version, rows: rows, stores: keys,
      exported_at: j.exported_at || null, candidates: [], failed: [], others: [], support: true
    };
    return data;
  }

  function fromBackup(file) {
    return new Promise(function (res) {
      var rd = new FileReader();
      rd.onerror = function () { res(null); };
      rd.onload = function () {
        var j = null;
        try { j = JSON.parse(String(rd.result || '')); } catch (e) { res(null); return; }
        var d = dataFromBackup(j, (file && file.name) || 'backup.json');
        if (!d) { res(null); return; }
        try {
          localStorage.setItem(FILEKEY, JSON.stringify({ name: (file && file.name) || 'backup.json', saved_at: new Date().toISOString(), payload: j }));
        } catch (e) { /* quota: still usable for this view */ }
        res(d);
      };
      rd.readAsText(file);
    });
  }

  // the file the user picked earlier, kept so the numbers survive a reload
  function storedFile() {
    var raw = null;
    try { raw = localStorage.getItem(FILEKEY); } catch (e) { return null; }
    if (!raw) return null;
    var o = null;
    try { o = JSON.parse(raw); } catch (e) { return null; }
    if (!o || !o.payload) return null;
    var d = dataFromBackup(o.payload, o.name);
    if (d) d.__meta.saved_at = o.saved_at || null;
    return d;
  }

  function clearFile() { try { localStorage.removeItem(FILEKEY); } catch (e) {} }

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

    // ---------- the whole picture, as one block of text for the model ----------
  function overallText(data, out) {
    var c = (out && out.counts) || {}, m = data.__meta || {};
    var sets = (data.sets || []).slice(), sps = data.specimens || [], mixes = data.mixes || [], pours = data.pours || [];
    var byId = {}, bySet = {};
    mixes.forEach(function (x) { byId[x.id] = x; });
    sps.forEach(function (s) { (bySet[s.set_id] = bySet[s.set_id] || []).push(s); });
    var today = new Date(); today.setHours(0, 0, 0, 0);
    var withRes = [], overdue = [], below90 = 0, belowGrade = 0;
    sets.sort(function (a, b) { return key(a) < key(b) ? -1 : 1; });
    sets.forEach(function (s) {
      var mix = byId[s.mix_id] || {}, g = parseFloat(mix.grade);
      var v = (bySet[s.id] || []).filter(function (x) { return !x.excluded && parseInt(x.age_days, 10) === 28 && x.strength_mpa != null; }).map(function (x) { return x.strength_mpa; });
      var open = (bySet[s.id] || []).filter(function (x) { return parseInt(x.age_days, 10) === 28 && x.strength_mpa == null; }).length;
      var r = cubeAvg(v);
      if (r != null) {
        if (isFinite(g)) { if (r < g * 0.9) below90++; if (r < g) belowGrade++; }
        withRes.push((s.label || s.id) + ' · ' + (s.date || '-') + ' · ' + L('رتبة ', 'grade ') + (isFinite(g) ? f(g, 0) : '-')
          + ' · ' + L('نتيجة ', 'result ') + f(r, 1) + ' MPa (' + f(r * KG, 0) + ' ' + L('كجم/سم²', 'kg/cm²') + ')'
          + ' · ' + L('م/أ ', 'w/c ') + (mix.wc != null ? f(mix.wc, 2) : '-') + ' · ' + L('أسمنت ', 'cement ') + (mix.cement_kg != null ? f(mix.cement_kg, 0) : '-'));
      } else if (open && s.date) {
        var due = new Date(s.date + 'T00:00:00'); due.setDate(due.getDate() + 28);
        if (due < today) overdue.push((s.label || s.id) + ' · ' + s.date + ' · ' + L('مكعبات فاضية ', 'open cubes ') + open);
      }
    });
    var lines = [];
    lines.push(L('الأرقام', 'Counts') + ': ' + c.mixes + ' ' + L('خلطة', 'mixes') + ' · ' + c.sets + ' ' + L('عينة', 'sets') + ' · ' + c.cubes + ' ' + L('مكعب', 'cubes') + ' · ' + c.results + ' ' + L('نتيجة ٢٨ يوم', '28-day results') + ' · ' + c.pours + ' ' + L('صبّة', 'pours'));
    lines.push(L('المصدر', 'Source') + ': ' + (m.file ? L('ملف ', 'file ') : '') + (m.db || '') + (m.version ? ' · v' + m.version : '') + (m.exported_at ? ' · ' + L('تصدير ', 'exported ') + String(m.exported_at).slice(0, 10) : ''));
    lines.push(L('نتايج تحت ٩٠٪ من الرتبة', 'Results under 90% of grade') + ': ' + below90 + ' · ' + L('تحت الرتبة', 'under grade') + ': ' + belowGrade + ' · ' + L('عينات مستحقة من غير نتيجة', 'overdue sets with no result') + ': ' + overdue.length);
    if (withRes.length) lines.push('', L('العينات اللي عليها نتايج', 'Sets with results') + ':', withRes.slice(0, 20).map(function (x) { return '- ' + x; }).join('\n'));
    if (overdue.length) lines.push('', L('عينات مستحقة', 'Overdue sets') + ':', overdue.slice(0, 10).map(function (x) { return '- ' + x; }).join('\n'));
    var iss = (out && out.issues) || [];
    if (iss.length) lines.push('', L('الملاحظات المفتوحة', 'Open findings') + ' (' + iss.length + '):', iss.slice(0, 10).map(function (it) { return '- ' + it.title + ' — ' + (it.why || ''); }).join('\n'));
    if (pours.length) lines.push('', L('الصبّات', 'Pours') + ':', pours.slice(0, 8).map(function (p) {
      return '- ' + (p.pour_no || p.id) + ' · ' + L('حجم ', 'volume ') + f(parseFloat(p.vol), 1) + ' م³ · ' + L('هدر مُدخل ', 'entered waste ') + (p.waste_pct != null ? f(parseFloat(p.waste_pct), 1) + '٪' : '-');
    }).join('\n'));
    return lines.join('\n');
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
    var m = data.__meta || {}, cands = m.candidates || [], failed = m.failed || [], others = m.others || [];
    var ss = span(data.sets, ['date', 'created_at']);
    var sp = span(data.specimens, ['created_at']);
    var pp = span(data.pours, ['date', 'created_at']);
    var all = (data.sets || []).concat(data.specimens || [], data.pours || [], data.mixes || [], data.pourlogs || []);
    var last = span(all, ['updated_at', 'created_at']);
    var pl = (data.pourlogs || []).length;
    var row = function (k, v) { return '<tr><td style="padding:2px 6px;color:#667085">' + k + '</td><td style="padding:2px 6px;font-weight:700">' + v + '</td></tr>'; };
    var html = '<details class="mxNums" style="margin:10px 0"><summary style="cursor:pointer"><b>' + L('فحص الأرقام — دي أرقام ميكسورا؟', 'Numbers check - are these MixOra numbers?') + '</b></summary>'
      + '<div class="muted" style="margin:6px 0">' + L('قارنها بأرقام ميكسورا: المزيد ← النسخة الاحتياطية (بتطبع عدد كل جدول).', 'Compare with MixOra: More - Backup (it prints every table count).') + '</div>'
      + '<table style="width:100%;font-size:13px;border-collapse:collapse">'
      + row(L('المصدر', 'Source'), (m.file ? L('ملف ', 'file ') : '') + esc(m.db || DB) + (m.version ? ' · v' + m.version : '') + ' · ' + (m.rows || 0) + L(' صف', ' rows'))
      + (m.file && m.exported_at ? row(L('تاريخ التصدير', 'Exported'), esc(String(m.exported_at).slice(0, 10))) : '')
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

    if (!m.file && cands.length) {
      html += '<div class="muted" style="margin:8px 0 4px">' + L('قواعد ميكسورا على المتصفح ده (الأكبر بيتقرأ تلقائي):', 'MixOra databases in this browser (largest is read automatically):') + '</div>'
        + '<table style="width:100%;font-size:13px;border-collapse:collapse">'
        + cands.map(function (d) {
          var on = d.db === m.db;
          return '<tr><td style="padding:2px 6px">' + esc(d.db) + ' · v' + d.version + '</td><td style="padding:2px 6px;font-weight:700">' + d.rows + L(' صف', ' rows') + (on ? ' ✓' : '') + '</td>'
            + '<td style="padding:2px 6px;text-align:left">' + (on ? '' : '<button class="btn sec small" type="button" data-mxdb="' + esc(d.db) + '">' + L('اقرأ دي', 'Read this') + '</button>') + '</td></tr>';
        }).join('')
        + '</table>';
      if (m.manual) html += '<button class="btn sec small" id="mxNumsAuto" type="button" style="margin-top:6px">' + L('رجّع الاختيار التلقائي (الأكبر)', 'Back to automatic (largest)') + '</button>';
    }
    if (!m.file && failed.length) {
      html += '<div class="muted" style="margin:8px 0 4px;color:#b42318">' + L('قواعد موجودة بس مقدرتش يقراها:', 'Found but could not be read:') + ' '
        + failed.map(function (x) { return esc(x.db) + ' (' + esc(x.err) + ')'; }).join(' · ') + '</div>';
    }
    if (!m.file) {
      if (!m.support) html += '<div class="muted" style="margin:8px 0 4px">' + L('المتصفح ده مش بيعرض قائمة القواعد، فمديرا جرّب الأسماء المعروفة بس.', 'This browser cannot list databases, so MDiRa only tried the known names.') + '</div>';
      if (others.length) html += '<div class="muted" style="margin:8px 0 4px">' + L('قواعد تانية على المتصفح: ', 'Other databases in this browser: ') + esc(others.join(' · ')) + '</div>';
    }
    html += '<div style="margin-top:10px;border-top:1px solid #e4e7ec;padding-top:8px">'
      + '<div class="muted" style="margin-bottom:6px">' + (m.file
        ? L('الأرقام دي من ملف النسخة الاحتياطية، مش من ذاكرة المتصفح. لو بيانات ميكسورا اتغيرت، نزّل نسخة جديدة واقرأها هنا.', 'These numbers come from the backup file, not from browser storage. If MixOra changed, download a fresh backup and read it here.')
        : L('الأرقام لسه مش زي ميكسورا؟ نزّل نسخة ميكسورا الاحتياطية (المزيد ← النسخة الاحتياطية ← تنزيل) واقرأها هنا:', 'Numbers still differ from MixOra? Download a MixOra backup (More - Backup - Download) and read it here:')) + '</div>'
      + '<label class="btn sec small" style="display:inline-block">' + (m.file ? L('غيّر الملف', 'Change the file') : L('اقرأ نسخة ميكسورا', 'Read a MixOra backup'))
      + '<input type="file" id="mxBkFile" accept="*/*" style="display:none"></label>'
      + (m.file ? ' <button class="btn sec small" id="mxBkClear" type="button">' + L('امسح الملف واقرأ من المتصفح', 'Clear the file and read the browser') + '</button>' : '')
      + '<div id="mxBkMsg" class="muted" style="display:none;color:#b42318;margin-top:6px"></div>'
      + '</div>'
      + '<button class="btn sec small" id="mxNumsReload" type="button" style="margin-top:8px">' + L('اقرأ تاني', 'Read again') + '</button></details>';
    return html;
  }

  // ---------- screen ----------
  var host = null, busy = false, fromFile = null;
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

  function head(title) { return '<h2>' + title + '</h2>'; }

  function wire() {
    var rl = document.getElementById('mxNumsReload');
    if (rl) rl.onclick = function () { fromFile = null; render(); };
    var auto = document.getElementById('mxNumsAuto');
    if (auto) auto.onclick = function () { try { localStorage.removeItem(CHOSEN); } catch (e) {} render(); };
    Array.prototype.forEach.call(document.querySelectorAll('#mxBridge [data-mxdb]'), function (b) {
      b.onclick = function () { try { localStorage.setItem(CHOSEN, b.getAttribute('data-mxdb')); } catch (e) {} render(); };
    });
    var fi = document.getElementById('mxBkFile');
    if (fi) fi.onchange = function () {
      var file = fi.files && fi.files[0];
      if (!file) return;
      fromBackup(file).then(function (d) {
        if (d) { fromFile = d; paint(d); return; }
        var nm = String(file.name || '').toLowerCase();
        var msg = /[.](xlsx|xls|csv)$/.test(nm)
          ? L('الملف ده Excel. مديرا بيقرا ملف JSON من ميكسورا: المزيد ← النسخ الاحتياطي الكامل ← «نسخة احتياطية كاملة» (اسمه mixora-full-backup-….json).', 'That is an Excel file. MDiRa reads the JSON backup: More - Full backup - Full backup (mixora-full-backup-….json).')
          : L('الملف «' + (file.name || '') + '» مش نسخة ميكسورا. المتوقع ملف JSON من ميكسورا: المزيد ← النسخ الاحتياطي الكامل ← «نسخة احتياطية كاملة».', 'The file “' + (file.name || '') + '” is not a MixOra backup. Expected the JSON from MixOra: More - Full backup - Full backup.');
        var el = document.getElementById('mxBkMsg');
        if (el) { el.textContent = msg; el.style.display = ''; }
      });
    };
    var bb = document.getElementById('mxBkClear');
    if (bb) bb.onclick = function () { clearFile(); fromFile = null; render(); };
    var rt = document.getElementById('mxRetry');
    if (rt) rt.onclick = function () { fromFile = null; render(); };
  }

  function paint(data) {
    busy = false;
    var mm = data.__meta || {};
    var out = diagnose(data), c = out.counts;
    out.source = mm.file
      ? { kind: 'file', label: mm.db + (mm.exported_at ? ' · ' + L('تصدير ', 'exported ') + String(mm.exported_at).slice(0, 10) : '') }
      : { kind: 'db', label: (mm.db || '') + (mm.version ? ' · v' + mm.version : '') + ' · ' + (mm.rows || 0) + L(' صف', ' rows') };
    out.overall = overallText(data, out);
    var banner = '';
    if (mm.file) {
      banner = '<div style="margin:8px 0;padding:8px 10px;border:1px solid #f0b429;background:#fffaeb;border-radius:8px">'
        + '<b>' + L('المصدر: ملف نسخة احتياطية', 'Source: a backup file') + '</b> — ' + esc(mm.db)
        + (mm.exported_at ? ' · ' + L('تصدير ', 'exported ') + esc(String(mm.exported_at).slice(0, 10)) : '')
        + (mm.saved_at ? ' · ' + L('محفوظ في المتصفح ', 'kept in this browser ') + esc(String(mm.saved_at).slice(0, 10)) : '')
        + '<br><span class="muted">' + L('الأرقام دي من الملف، مش من ذاكرة المتصفح.', 'These numbers come from the file, not from browser storage.') + '</span></div>';
    }
    var html = head(L('ميكسورا — التشخيص التلقائي', 'MixOra - automatic diagnosis'))
      + banner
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
          + '<p><b>الحل المقترح</b> ' + esc(it.fix) + '</p></details>';
      });
    }
    html += '<p class="muted" style="margin-top:10px">' + L('قراءة فقط — مديرا مش بيكتب في بيانات ميكسورا.', 'Read-only - MDiRa never writes to MixOra data.') + '</p>';
    showMsg(html);
    wire();
    if (window.MDAI_enhance) { try { window.MDAI_enhance(document.getElementById('mxBridge'), out); } catch (e) {} }
  }

  function emptyState(data) {
    var m = (data && data.__meta) || {}, cands = m.candidates || [], failed = m.failed || [], others = m.others || [];
    var html = head(L('ميكسورا — التشخيص التلقائي', 'MixOra - automatic diagnosis'))
      + '<p><b>' + L('مفيش بيانات ميكسورا في المتصفح ده.', 'No MixOra data in this browser.') + '</b></p>'
      + '<p class="muted">' + L('افتح ميكسورا مرة من نفس المتصفح ده وبعدها ارجع هنا. ولو ميكسورا على تليفونك تطبيق منفصل، نزّل نسخة احتياطية واقرأها من هنا.', 'Open MixOra once in this same browser, then come back. If MixOra on your phone is a separate app, download a backup and read it here.') + '</p>';
    if (cands.length || failed.length || others.length || m.support === false) {
      html += '<details class="mxNums" style="margin:10px 0"><summary style="cursor:pointer"><b>' + L('إيه اللي مديرا شايفه', 'What MDiRa can see') + '</b></summary>'
        + '<div class="muted" style="margin:6px 0">'
        + L('قواعد ميكسورا: ', 'MixOra databases: ') + (cands.length ? esc(cands.map(function (d) { return d.db + '(v' + d.version + ' · ' + d.rows + ')'; }).join(' · ')) : L('مفيش', 'none'))
        + (failed.length ? ' · ' + L('مقرتش: ', 'could not read: ') + esc(failed.map(function (x) { return x.db + '(' + x.err + ')'; }).join(' · ')) : '')
        + (others.length ? ' · ' + L('قواعد تانية: ', 'other databases: ') + esc(others.join(' · ')) : '')
        + (m.support === false ? ' · ' + L('المتصفح مش بيعرض قائمة القواعد', 'this browser cannot list databases') : '')
        + '</div></details>';
    }
    html += '<div style="margin-top:10px">'
      + '<label class="btn sec small" style="display:inline-block">' + L('اقرأ نسخة ميكسورا الاحتياطية', 'Read a MixOra backup')
      + '<input type="file" id="mxBkFile" accept="*/*" style="display:none"></label>'
      + ' <button class="btn" id="mxRetry" type="button">' + L('إعادة المحاولة', 'Try again') + '</button></div>';
    showMsg(html);
    wire();
  }

  function render() {
    if (!isMx()) return;
    var h = ensureHost(); h.style.display = ''; hideNative(true);
    if (fromFile) { paint(fromFile); return; }
    var f = storedFile();
    if (f) { paint(f); return; }
    if (busy) return;
    busy = true;
    showMsg(head(L('ميكسورا — التشخيص التلقائي', 'MixOra - automatic diagnosis')) + '<p class="muted">' + L('بيقرأ من بيانات ميكسورا على نفس الجهاز…', 'Reading the MixOra data on this device…') + '</p>');
    readAll().then(function (data) {
      busy = false;
      if (!data || data.empty) { emptyState(data); return; }
      paint(data);
    }).catch(function (e) {
      busy = false;
      showMsg(head(L('ميكسورا — التشخيص التلقائي', 'MixOra - automatic diagnosis'))
        + '<p><b>' + L('مش قادر يقرأ بيانات ميكسورا دلوقتي.', 'Could not read MixOra data now.') + '</b></p>'
        + '<p class="muted">' + esc((e && e.name) || '') + '</p>'
        + '<button class="btn" id="mxRetry" type="button">' + L('إعادة المحاولة', 'Try again') + '</button>');
      wire();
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
  window.MXBRIDGE = { readAll: readAll, diagnose: diagnose, fromBackup: fromBackup, storedFile: storedFile, clearFile: clearFile, version: '0.10.4' };
})();
