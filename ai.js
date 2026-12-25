/* MDiRa AI analysis (v0.9.9)
   The key lives only in this browser (localStorage) and is never printed to the console or the page.
   The model receives the numbers shown on screen as text; it cannot add or recompute a value. */
(function () {
  'use strict';
  var STORE = 'mdira-ai';
  var PROVIDERS = {
    groq: { name: 'Groq', model: 'openai/gpt-oss-120b', url: 'https://api.groq.com/openai/v1/chat/completions' },
    openrouter: { name: 'OpenRouter', model: 'meta-llama/llama-3.3-70b-instruct', url: 'https://openrouter.ai/api/v1/chat/completions' },
    gemini: { name: 'Gemini', model: 'gemini-3.8-flash', url: 'https://generativelanguage.googleapis.com/v1beta/models/' }
  };
  var L = function (ar, en) { return (localStorage.getItem('cdx-lang') === 'en') ? en : ar; };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  function cfg() { try { return JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { return {}; } }
  function save(o) { try { localStorage.setItem(STORE, JSON.stringify(o)); } catch (e) {} }
  function hasKey() { var c = cfg(); return !!(c.key && String(c.key).trim()); }

  function summary(ctx) {
    if (!ctx) return L('مفيش بيانات كفاية للتحليل.', 'Not enough data to analyse.');
    if (ctx.kind === 'waste') {
      return L('صبّات مسجّلة بنسبة هدر مُدخلة من غير كمية منفَّذة:', 'Pours with an entered waste percentage but no placed volume:') + '\n'
        + ctx.pours.map(function (p) { return '- ' + p.no + ': ' + p.vol + ' م³، هدر ' + p.wastePct + '٪، المنتج ' + p.produced.toFixed(1) + ' م³'; }).join('\n');
    }
    var m = ctx.mix || {};
    var lines = [];
    lines.push(L('العينة', 'Set') + ': ' + ctx.label + (ctx.date ? ' · ' + ctx.date : '') + (ctx.supplier ? ' · ' + ctx.supplier : ''));
    lines.push(L('الرتبة', 'Grade') + ': ' + (ctx.grade != null ? ctx.grade + ' MPa (' + Math.round(ctx.grade * 10.1971621) + ' kg/cm²)' : '-'));
    if (ctx.result != null) lines.push(L('نتيجة ٢٨ يوم', '28-day result') + ': ' + ctx.result.toFixed(1) + ' MPa (' + Math.round(ctx.result * 10.1971621) + ' kg/cm²)');
    if (ctx.results && ctx.results.length) lines.push(L('نتايج المكعبات', 'Cube results') + ': ' + ctx.results.map(function (x) { return x.toFixed(1); }).join(' · ') + ' MPa');
    if (ctx.openCubes) lines.push(L('مكعبات من غير نتيجة', 'Cubes without a result') + ': ' + ctx.openCubes);
    lines.push(L('الخلطة لكل م³', 'Mix per m³') + ': ' + L('أسمنت', 'cement') + ' ' + (m.cement != null ? m.cement : '-') + ' kg · ' + L('ماء', 'water') + ' ' + (m.water != null ? m.water : '-') + ' L · ' + L('رمل', 'sand') + ' ' + (m.sand != null ? m.sand : '-') + ' kg · ' + L('ركام', 'gravel') + ' ' + (m.g1 != null ? m.g1 : '-') + '/' + (m.g2 != null ? m.g2 : '-') + ' kg · ' + L('م/أ', 'w/c') + ' ' + (m.wc != null ? m.wc : '-'));
    if (ctx.notes) lines.push(L('ملاحظات', 'Notes') + ': ' + ctx.notes);
    return lines.join('\n');
  }
  function prompt(ctx, issue) {
    return (L(
      'انت مهندس جودة خرسانة. عندك البيانات دي من تطبيق ميكسورا. رد بالعربي المصري، مختصر، ومفيش أي رقم من عندك: استخدم بس الأرقام اللي في البيانات.',
      'You are a concrete quality engineer. Here is data from the MixOra app. Answer in Egyptian Arabic, briefly, and never invent a number: use only the numbers given.'))
      + '\n\n' + (issue ? L('الملاحظة', 'Finding') + ': ' + issue.title + '\n' + issue.why + '\n' : '')
      + '\n' + L('البيانات', 'Data') + ':\n' + summary(ctx)
      + '\n\n' + L('المطلوب: (١) الأسباب المرجّحة مرتبة من الأقرب للأبعد. (٢) خطة تصحيح عملية بالخطوات. (٣) البيانات الناقصة اللي محتاجها عشان تحكم صح. متكررش الأرقام كلها، وعلق على اللي يخصها بس. ومتستخدمش جداول — قوائم قصيرة أوضح.',
        'Give: (1) likely causes, most likely first. (2) a practical correction plan. (3) the data you would need to judge properly. Do not repeat all the numbers.');
  }

  // the whole picture, not one set: counts, results against the mix design, overdue sets, open findings
  function promptAll(out) {
    var src = (out && out.source && out.source.label) ? out.source.label : '';
    return (L(
      'انت مهندس جودة خرسانة. اللي جاي ملخص بيانات ميكسورا كلها، مش عينة واحدة. رد بالعربي المصري، مختصر، ومفيش أي رقم من عندك: استخدم بس الأرقام اللي في البيانات.',
      'You are a concrete quality engineer. Below is the whole MixOra picture, not a single set. Answer in Egyptian Arabic, briefly, and never invent a number: use only the numbers given.'))
      + '\n\n' + L('مصدر الأرقام', 'Numbers from') + ': ' + src
      + '\n\n' + L('البيانات', 'Data') + ':\n' + ((out && out.overall) ? out.overall : '')
      + '\n\n' + L('المطلوب: (١) تقييم عام سريع لوضع الخرسانة دلوقتي. (٢) أهم ٣ أسباب محتملة مرتبة من الأقرب للأبعد. (٣) خطة تصحيح عملية بالخطوات. (٤) البيانات الناقصة اللي محتاجها عشان تحكم صح. متكررش الأرقام كلها.',
        'Give: (1) a quick overall read of where the concrete stands. (2) the top three likely causes, most likely first. (3) a practical correction plan. (4) the data you would need to judge properly. Do not repeat all the numbers, and do not use tables - short lists read better.');
  }

  function call(provider, key, text) {
    var P = PROVIDERS[provider] || PROVIDERS.groq;
    if (provider === 'gemini') {
      return fetch(P.url + P.model + ':generateContent?key=' + encodeURIComponent(key), {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ contents: [{ parts: [{ text: text }] }] })
      }).then(readGemini);
    }
    var headers = { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key };
    if (provider === 'openrouter') { headers['HTTP-Referer'] = location.origin; headers['X-Title'] = 'MDiRa'; }
    return fetch(P.url, { method: 'POST', headers: headers, body: JSON.stringify({ model: P.model, messages: [{ role: 'user', content: text }], temperature: 0.2, max_tokens: 900 }) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (o) {
        if (!o.ok) throw new Error((o.j && o.j.error && (o.j.error.message || o.j.error)) || L('الطلب فشل', 'Request failed'));
        var t = o.j && o.j.choices && o.j.choices[0] && o.j.choices[0].message && o.j.choices[0].message.content;
        if (!t) throw new Error(L('رد فاضي من الموديل', 'Empty reply from the model'));
        return String(t);
      });
  }
  function readGemini(r) {
    return r.json().then(function (j) {
      if (!r.ok) throw new Error((j && j.error && j.error.message) || L('الطلب فشل', 'Request failed'));
      var c = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
      var t = c && c.map(function (p) { return p.text || ''; }).join('');
      if (!t) throw new Error(L('رد فاضي من الموديل', 'Empty reply from the model'));
      return String(t);
    });
  }

  // ---------- settings card ----------
  function settingsHtml() {
    var c = cfg(), prov = c.provider || 'groq', masked = hasKey();
    return '<details class="mxAi" id="mxAiSet"><summary><b>' + L('إعدادات التحليل بالذكاء الاصطناعي', 'AI analysis settings') + '</b>'
      + (masked ? ' <span class="pill green">' + L('مفتاح محفوظ', 'key saved') + '</span>' : '') + '</summary>'
      + '<div><label>' + L('المزوّد', 'Provider') + '</label><select id="aiProv">'
      + Object.keys(PROVIDERS).map(function (k) { return '<option value="' + k + '"' + (k === prov ? ' selected' : '') + '>' + PROVIDERS[k].name + ' — ' + PROVIDERS[k].model + '</option>'; }).join('')
      + '</select></div>'
      + '<div><label>' + L('مفتاح API', 'API key') + '</label><input id="aiKey" type="password" autocomplete="off" placeholder="' + (masked ? '••••••••' : 'sk-…') + '" value=""></div>'
      + '<div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap">'
      + '<button class="btn" id="aiSave" type="button">' + L('حفظ', 'Save') + '</button>'
      + '<button class="btn sec" id="aiTest" type="button">' + L('اختبر المفتاح', 'Test key') + '</button>'
      + (masked ? '<button class="btn sec" id="aiClear" type="button">' + L('امسح المفتاح', 'Clear key') + '</button>' : '')
      + '</div><div id="aiMsg" class="note"></div>'
      + '<div class="note">' + L('المفتاح بيتخزن على الجهاز بس، ومش بيتبعت لأي حاجة غير المزوّد اللي اخترته.', 'The key is stored on this device only and is sent to the chosen provider only.') + '</div></details>';
  }
  function wireSettings(host) {
    var p = host.querySelector('#aiProv'), k = host.querySelector('#aiKey'), msg = host.querySelector('#aiMsg');
    var saveBtn = host.querySelector('#aiSave'), testBtn = host.querySelector('#aiTest'), clearBtn = host.querySelector('#aiClear');
    if (!p || !saveBtn) return;
    saveBtn.onclick = function () {
      var c = cfg(); c.provider = p.value;
      var v = (k.value || '').trim();
      if (v) c.key = v;
      if (!c.key) { msg.textContent = L('اكتب المفتاح الأول.', 'Enter the key first.'); return; }
      save(c); k.value = '';
      msg.textContent = L('اتحفظ على الجهاز.', 'Saved on this device.');
      if (window.MDAI_enhance && window.MXBRIDGE && window.MXBRIDGE.last) window.MDAI_enhance(host, window.MXBRIDGE.last);
    };
    if (clearBtn) clearBtn.onclick = function () { var c = cfg(); delete c.key; save(c); msg.textContent = L('المفتاح اتمسح.', 'Key cleared.'); if (window.MDAI_enhance && window.MXBRIDGE && window.MXBRIDGE.last) window.MDAI_enhance(host, window.MXBRIDGE.last); };
    testBtn.onclick = function () {
      var c = cfg(); c.provider = p.value;
      var v = (k.value || '').trim() || c.key;
      if (!v) { msg.textContent = L('مفيش مفتاح.', 'No key.'); return; }
      msg.textContent = L('بيفحص…', 'Testing…');
      call(c.provider, v, 'Reply with the single word: OK').then(function () {
        c.key = v; save(c); k.value = '';
        msg.textContent = L('المفتاح شغال مع ' + PROVIDERS[c.provider].name + '.', 'Key works with ' + PROVIDERS[c.provider].name + '.');
      }).catch(function (e) { msg.textContent = L('فشل: ', 'Failed: ') + (e && e.message ? e.message : L('خطأ غير معروف', 'unknown error')); });
    };
  }

  // ---------- analysis on the MixOra screen ----------
  // markdown-lite for the model reply: **bold**, ## heading, - / 1. lists, blank lines -> spacing
  function mdToHtml(t) {
    var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var inline = function (s) {
      return esc(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
    };
    var lines = String(t == null ? '' : t).replace(/\r/g, '').split('\n');
    var html = '', list = null, table = null;
    var close = function () { if (list) { html += '</' + list + '>'; list = null; } };
    var flushTable = function () {
      if (!table) return;
      var rows = table.filter(function (r) { return !/^[\s|:\-]+$/.test(r); }).map(function (r) {
        return r.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map(function (c) { return c.trim(); });
      });
      table = null;
      if (!rows.length) return;
      var head = rows[0], body = rows.slice(1);
      html += '<table class="aiT"><thead><tr>' + head.map(function (c) { return '<th>' + inline(c) + '</th>'; }).join('') + '</tr></thead><tbody>'
        + body.map(function (r) { return '<tr>' + r.map(function (c) { return '<td>' + inline(c) + '</td>'; }).join('') + '</tr>'; }).join('')
        + '</tbody></table>';
    };
    lines.forEach(function (raw) {
      var line = raw.trim();
      if (!line) { flushTable(); close(); return; }
      if (line.charAt(0) === '|') { close(); (table = table || []).push(line); return; }
      flushTable();
      var h = line.match(/^#{1,6}\s+(.*)$/) || line.match(/^\*\*([^*]+)\*\*:?$/);
      if (h) { close(); html += '<div class="aiH">' + inline(h[1]) + '</div>'; return; }
      var ol = line.match(/^([0-9]+|[٠-٩]+)[.)\-]\s+(.*)$/);
      if (ol) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += '<li>' + inline(ol[2]) + '</li>'; return; }
      var ul = line.match(/^[-*•]\s+(.*)$/);
      if (ul) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += '<li>' + inline(ul[1]) + '</li>'; return; }
      close(); html += '<p>' + inline(line) + '</p>';
    });
    flushTable();
    close();
    return html;
  }

  window.MDAI_enhance = function (host, out) {
    if (!host || !out) return;
    var old = host.querySelector('#mxAiBlock');
    if (old) old.remove();
    var box = document.createElement('div');
    box.id = 'mxAiBlock';
    box.className = 'card';
    var allLabel = L('تحليل بالـAI للصورة الكاملة', 'Analyse the whole picture with AI');
    box.innerHTML = '<div style="margin-bottom:12px">'
      + '<button class="btn block" id="aiAll" type="button">' + (hasKey() ? allLabel : L('ضيف مفتاح من الإعدادات', 'Add a key in settings')) + '</button>'
      + '<div class="note" id="aiAllSrc"></div>'
      + '<div id="aiAllOut" class="note" style="margin-top:10px"></div></div>'
      + settingsHtml() + '<style>.aiMd .aiH{font-weight:700;margin:10px 0 4px}.aiMd p{margin:0 0 8px;line-height:1.7}.aiMd ul,.aiMd ol{margin:0 0 8px;padding-inline-start:20px}.aiMd li{margin:0 0 4px;line-height:1.6}.aiMd b{font-weight:700}.aiMd table.aiT{width:100%;border-collapse:collapse;font-size:13px;margin:6px 0}.aiMd table.aiT th,.aiMd table.aiT td{border:1px solid #e4e7ec;padding:4px 6px;text-align:start}.aiMd table.aiT th{background:#f9fafb;font-weight:700}</style>' + '<div id="aiOut" class="note" style="margin-top:10px"></div>';
    host.appendChild(box);
    wireSettings(box);
    var allBtn = box.querySelector('#aiAll'), allOut = box.querySelector('#aiAllOut'), allSrc = box.querySelector('#aiAllSrc');
    if (allSrc) allSrc.textContent = (out.source && out.source.label) ? L('هيشتغل على: ', 'Will use: ') + out.source.label : '';
    if (allBtn) allBtn.onclick = function (ev) {
      ev.preventDefault();
      if (!hasKey()) { var s = box.querySelector('#mxAiSet'); if (s) { s.open = true; s.scrollIntoView({ block: 'center' }); } return; }
      var c = cfg();
      allBtn.disabled = true; allBtn.textContent = L('بيحلل…', 'Analysing…');
      if (allOut) allOut.innerHTML = '';
      call(c.provider, c.key, promptAll(out)).then(function (txt) {
        if (allOut) allOut.innerHTML = '<div class="muted" style="margin-bottom:6px">' + L('المصدر: ', 'Source: ') + esc((out.source && out.source.label) || '') + '</div><div class="aiMd">' + mdToHtml(txt) + '</div>';
        allBtn.disabled = false; allBtn.textContent = allLabel;
      }).catch(function (e) {
        if (allOut) allOut.textContent = L('فشل التحليل: ', 'Analysis failed: ') + (e && e.message ? e.message : '');
        allBtn.disabled = false; allBtn.textContent = allLabel;
      });
    };
    var issues = host.querySelectorAll('details.mxIssue');
    Array.prototype.forEach.call(issues, function (det, i) {
      if (det.querySelector('.aiBtn')) return;
      var it = out.issues[i]; if (!it) return;
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'btn sec aiBtn';
      b.style.marginTop = '8px';
      b.textContent = hasKey() ? L('تحليل بالـAI', 'Analyse with AI') : L('ضيف مفتاح من الإعدادات', 'Add a key in settings');
      b.onclick = function (ev) {
        ev.preventDefault();
        if (!hasKey()) { var s = host.querySelector('#mxAiSet'); if (s) { s.open = true; s.scrollIntoView({ block: 'center' }); } return; }
        var c = cfg(), outEl = host.querySelector('#aiOut');
        b.disabled = true; b.textContent = L('بيحلل…', 'Analysing…');
        call(c.provider, c.key, prompt(it.ctx, it)).then(function (txt) {
          outEl.innerHTML = '<div class="aiMd">' + mdToHtml(txt) + '</div>'; outEl.scrollIntoView({ block: 'start' });
          b.disabled = false; b.textContent = L('تحليل بالـAI', 'Analyse with AI');
        }).catch(function (e) {
          outEl.textContent = L('فشل التحليل: ', 'Analysis failed: ') + (e && e.message ? e.message : '');
          b.disabled = false; b.textContent = L('تحليل بالـAI', 'Analyse with AI');
        });
      };
      det.appendChild(b);
    });
  };
  window.MDAI = { hasKey: hasKey, cfg: cfg, prompt: prompt, promptAll: promptAll, summary: summary, md: mdToHtml, PROVIDERS: PROVIDERS };
})();

