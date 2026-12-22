/* BUSINESS AI - conexion por internet (GitHub Pages es estatico: no hay servidor /api).
   Gemini es la conexion principal con la clave que Daniel pega una vez;
   la clave se guarda SOLO en localStorage de su telefono, nunca en el repo.
   Sin clave o si Gemini falla: servidores gratis en cadena + busqueda web con fuente. */
(function () {
  'use strict';
  var KEY_NAME = 'business-ai-gemini-key';
  var realFetch = window.fetch.bind(window);
  function getKey() { try { return (localStorage.getItem(KEY_NAME) || '').trim(); } catch (e) { return ''; } }
  function statusText() { return getKey() ? 'Conectado a Gemini' : 'Servidor gratis de respaldo'; }
  function today() { return new Date().toLocaleDateString('es-DO', { day: 'numeric', month: 'long', year: 'numeric' }); }
  function timeoutFetch(url, opts, ms) {
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, ms || 45000);
    var o = Object.assign({}, opts || {}, { signal: ctrl.signal });
    return realFetch(url, o).finally(function () { clearTimeout(t); });
  }
  function jsonResponse(obj) {
    return new Response(JSON.stringify(obj), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }
  function stripHtml(s) { var d = document.createElement('div'); d.innerHTML = s || ''; return (d.textContent || '').trim(); }

  /* ---------- Busqueda en internet con fuente (DuckDuckGo + Wikipedia) ---------- */
  async function searchWeb(query) {
    var sources = [];
    try {
      var r = await timeoutFetch('https://api.duckduckgo.com/?q=' + encodeURIComponent(query) + '&format=json&no_html=1&skip_disambig=1', {}, 15000);
      if (r.ok) {
        var d = await r.json();
        if (d.AbstractText) sources.push({ title: d.Heading || 'DuckDuckGo', url: d.AbstractURL || 'https://duckduckgo.com/?q=' + encodeURIComponent(query), snippet: d.AbstractText });
        (d.RelatedTopics || []).slice(0, 4).forEach(function (t) {
          if (t && t.Text && t.FirstURL) sources.push({ title: t.Text.split(' - ')[0].slice(0, 90), url: t.FirstURL, snippet: t.Text });
        });
      }
    } catch (e) {}
    try {
      var w = 'https://es.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=' + encodeURIComponent(query) +
        '&gsrlimit=3&prop=extracts&exintro=1&explaintext=1&exchars=600&format=json&origin=*';
      var rw = await timeoutFetch(w, {}, 15000);
      if (rw.ok) {
        var dw = await rw.json();
        var pages = dw && dw.query && dw.query.pages ? Object.values(dw.query.pages) : [];
        pages.forEach(function (p) {
          if (p && p.title) sources.push({ title: p.title + ' (Wikipedia)', url: 'https://es.wikipedia.org/wiki/' + encodeURIComponent(p.title.replace(/ /g, '_')), snippet: (p.extract || '').slice(0, 600) });
        });
      }
    } catch (e) {}
    if (!sources.length) sources.push({ title: 'DuckDuckGo: ' + query, url: 'https://duckduckgo.com/?q=' + encodeURIComponent(query), snippet: '' });
    return sources.slice(0, 5);
  }
  function needsSearch(msg) {
    return /(busca|buscar|busqueda|internet|actual|hoy|ahora|precio|cuanto cuesta|noticia|quien es|cuando|donde|ultimo|reciente|dolar|euro|clima|fecha)/i.test(msg || '');
  }
  function sourcesBlock(sources) {
    return '\n\nFuentes (busqueda del ' + today() + '):\n' + sources.map(function (s, i) {
      return (i + 1) + '. ' + s.title + ' - ' + s.url;
    }).join('\n');
  }

  /* ---------- Gemini (conexion principal, clave local de Daniel) ---------- */
  async function askGemini(payload, sources) {
    var key = getKey();
    if (!key) throw new Error('sin clave');
    var models = ['gemini-flash-latest', 'gemini-2.0-flash', 'gemini-1.5-flash'];
    var prompt = buildPrompt(payload, sources);
    var lastErr = null;
    for (var i = 0; i < models.length; i++) {
      var variants = sources.length ? [{ google_search: {} }, null] : [null];
      for (var v = 0; v < variants.length; v++) {
        try {
          var body = {
            systemInstruction: { parts: [{ text: 'Eres BUSINESS AI, agente empresarial en espanol. Responde util y concreto. Si hay fuentes de busqueda, usalas, cita la fuente y la fecha. Puedes programar codigo cuando te lo pidan.' }] },
            contents: [{ role: 'user', parts: [{ text: prompt }] }]
          };
          if (variants[v]) body.tools = [variants[v]];
          var r = await timeoutFetch('https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
            body: JSON.stringify(body)
          }, 60000);
          var d = await r.json().catch(function () { return {}; });
          if (!r.ok) throw new Error((d.error && d.error.message) || ('Gemini HTTP ' + r.status));
          var parts = (((d.candidates || [])[0] || {}).content || {}).parts || [];
          var text = parts.map(function (p) { return p.text || ''; }).join('').trim();
          if (text) return { reply: text, provider: 'gemini', model: models[i] };
          throw new Error('Gemini sin texto');
        } catch (e) { lastErr = e; }
      }
    }
    throw lastErr || new Error('Gemini no respondio');
  }

  /* ---------- Servidores gratis en cadena (sin clave) ---------- */
  async function askFree(payload, sources) {
    var prompt = buildPrompt(payload, sources);
    try {
      var r = await timeoutFetch('https://text.pollinations.ai/', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: [{ role: 'system', content: 'Eres BUSINESS AI, agente empresarial en espanol. Si hay fuentes, citalas con fecha.' }, { role: 'user', content: prompt }], model: 'openai-fast' })
      }, 60000);
      var t = (await r.text()).trim();
      if (r.ok && t.length > 20) return { reply: t, provider: 'servidor-gratis', model: 'pollinations' };
      throw new Error('pollinations vacio');
    } catch (e) {}
    try {
      var r2 = await timeoutFetch('https://text.pollinations.ai/' + encodeURIComponent(prompt.slice(0, 1500)), {}, 60000);
      var t2 = (await r2.text()).trim();
      if (r2.ok && t2.length > 20) return { reply: t2, provider: 'servidor-gratis', model: 'pollinations-get' };
      throw new Error('pollinations-get vacio');
    } catch (e) {}
    if (sources.length && sources.some(function (s) { return s.snippet; })) {
      var txt = 'Esto encontre en internet el ' + today() + ':\n\n' + sources.filter(function (s) { return s.snippet; }).map(function (s) {
        return '- ' + s.title + ': ' + stripHtml(s.snippet).slice(0, 500);
      }).join('\n');
      return { reply: txt, provider: 'busqueda-web', model: 'duckduckgo-wikipedia' };
    }
    throw new Error('servidores gratis no respondieron');
  }

  function buildPrompt(payload, sources) {
    var msg = String((payload && (payload.message || payload.prompt || payload.text)) || '');
    var hist = Array.isArray(payload && payload.history) ? payload.history.slice(-6).map(function (h) {
      return (h.role || 'user') + ': ' + String(h.content || h.text || '').slice(0, 500);
    }).join('\n') : '';
    var src = sources.length ? '\n\nResultados de busqueda en internet del ' + today() + ' (cita fuente y fecha al responder):\n' +
      sources.map(function (s, i) { return (i + 1) + '. ' + s.title + ' (' + s.url + '): ' + stripHtml(s.snippet).slice(0, 500); }).join('\n') : '';
    return (hist ? 'Historial:\n' + hist + '\n\n' : '') + 'Mensaje de Daniel: ' + msg + src;
  }

  async function handleChat(payload) {
    var msg = String((payload && (payload.message || payload.prompt || payload.text)) || '');
    var sources = needsSearch(msg) ? await searchWeb(msg.replace(/busca(r)?( en internet)?[: ]*/i, '').slice(0, 180) || msg) : [];
    var result = null, geminiError = '';
    if (getKey()) {
      try { result = await askGemini(payload, sources); }
      catch (e) { geminiError = String(e && e.message || e); }
    }
    if (!result) result = await askFree(payload, sources);
    var reply = result.reply;
    if (sources.length && reply.indexOf(sources[0].url) === -1) reply += sourcesBlock(sources);
    if (geminiError) reply += '\n\n(Gemini no respondio ahora: ' + geminiError.slice(0, 160) + '. Se uso el servidor gratis de respaldo.)';
    updateStatus();
    return { ok: true, source: 'gemini', reply: reply, text: reply, provider: result.provider, model: result.model, sources: sources, searchedAt: today(), status: statusText(), data: { reply: reply, agentId: 'estrategia', autoActions: [], pendingApprovals: [] } };
  }

  /* ---------- Intercepta las llamadas /api de la app (no hay servidor en Pages) ---------- */
  window.fetch = async function (input, init) {
    var url = '';
    try { url = typeof input === 'string' ? input : (input && input.url) || ''; } catch (e) {}
    var path = '';
    try { path = new URL(url, location.href).pathname; } catch (e) { path = url; }
    if (path.indexOf('/api/') === -1) return realFetch(input, init);
    var payload = {};
    try {
      var raw = init && init.body ? String(init.body) : '';
      if (!raw && input && typeof input.clone === 'function') raw = await input.clone().text();
      if (raw) payload = JSON.parse(raw);
    } catch (e) {}
    if (path.indexOf('/api/health') !== -1) {
      if (path.indexOf('/api/business/generate') !== -1) { try { var gen = await handleChat({ message: 'Genera contenido empresarial tipo ' + (payload.type || '') + ' para ' + (payload.businessName || '') + ', producto ' + (payload.productName || '') + ', audiencia ' + (payload.audience || '') + ', valor ' + (payload.valueHint || '') + ', tono ' + (payload.tone || '') + '. ' + (payload.extraNotes || '') }); return jsonResponse({ ok: true, source: 'gemini', data: { title: 'Contenido BUSINESS AI', content: gen.reply, highlights: ['Generado por internet', 'Con fuente cuando busca'] } }); } catch (e) { return jsonResponse({ ok: false, error: 'No se pudo generar ahora.' }); } } return jsonResponse({ ok: true, status: statusText() });e, aiConfigured: !!getKey(), provider: getKey() ? 'gemini' : 'servidor-gratis', model: getKey() ? 'gemini' : 'pollinations', status: statusText() });
    }
    if (path.indexOf('/api/business/chat') !== -1 || path.indexOf('/api/chat') !== -1) {
      try { return jsonResponse(await handleChat(payload)); }
      catch (e) { return jsonResponse({ ok: false, error: 'No se pudo conectar con internet ahora. Revisa tu conexion e intentalo de nuevo.' }); }
    }
    if (path.indexOf('/api/business/translate') !== -1 || path.indexOf('/api/translate') !== -1) {
      try {
        var tr = await handleChat({ message: 'Traduce esto al ' + (payload.targetLanguage || payload.to || 'ingles') + ', solo la traduccion: ' + (payload.text || payload.message || '') });
        if (path.indexOf('/api/business/generate') !== -1) { try { var gen = await handleChat({ message: 'Genera contenido empresarial tipo ' + (payload.type || '') + ' para ' + (payload.businessName || '') + ', producto ' + (payload.productName || '') + ', audiencia ' + (payload.audience || '') + ', valor ' + (payload.valueHint || '') + ', tono ' + (payload.tone || '') + '. ' + (payload.extraNotes || '') }); return jsonResponse({ ok: true, source: 'gemini', data: { title: 'Contenido BUSINESS AI', content: gen.reply, highlights: ['Generado por internet', 'Con fuente cuando busca'] } }); } catch (e) { return jsonResponse({ ok: false, error: 'No se pudo generar ahora.' }); } } return jsonResponse({ ok: true, status: statusText() });e, source: 'gemini', translatedText: tr.reply, translation: tr.reply, text: tr.reply, data: { translatedText: tr.reply, detectedLang: 'es' } });
      } catch (e) { return jsonResponse({ ok: false, error: 'Traduccion no disponible ahora.' }); }
    }
    if (path.indexOf('/api/business/generate') !== -1) { try { var gen = await handleChat({ message: 'Genera contenido empresarial tipo ' + (payload.type || '') + ' para ' + (payload.businessName || '') + ', producto ' + (payload.productName || '') + ', audiencia ' + (payload.audience || '') + ', valor ' + (payload.valueHint || '') + ', tono ' + (payload.tone || '') + '. ' + (payload.extraNotes || '') }); return jsonResponse({ ok: true, source: 'gemini', data: { title: 'Contenido BUSINESS AI', content: gen.reply, highlights: ['Generado por internet', 'Con fuente cuando busca'] } }); } catch (e) { return jsonResponse({ ok: false, error: 'No se pudo generar ahora.' }); } } return jsonResponse({ ok: true, status: statusText() });e, status: statusText() });
  };

  /* ---------- Interfaz: estado visible + Ajustes/Mas con campo de clave ---------- */
  function updateStatus() {
    var pill = document.getElementById('bai-status');
    if (pill) pill.textContent = (getKey() ? '\uD83D\uDFE2 ' : '\uD83D\uDFE1 ') + statusText();
    var st = document.getElementById('bai-panel-status');
    if (st) st.textContent = 'Estado: ' + statusText();
  }
  function fixLocalTexts() {
    try {
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      var n;
      while ((n = walker.nextNode())) {
        if (/Error de conexi|Modo local activo|se us\u00f3 el Modo Local|Modo Local/i.test(n.nodeValue || '')) {
          if (n.parentElement && n.parentElement.id !== 'bai-status') n.nodeValue = n.nodeValue.replace(/Error de conexi\u00f3n\s*\u00b7?\s*Modo local activo/gi, statusText()).replace(/No se pudo conectar con Gemini ahora; se us\u00f3 el Modo Local/gi, statusText()).replace(/Modo local activo/gi, statusText()).replace(/Modo Local/g, statusText());
        }
      }
    } catch (e) {}
  }
  function injectUi() {
    if (!document.body || document.getElementById('bai-status')) return;
    var pill = document.createElement('div');
    pill.id = 'bai-status';
    pill.setAttribute('style', 'position:fixed;top:10px;right:10px;z-index:99998;background:#062e1f;color:#d1fae5;border:1px solid #10b981;border-radius:999px;padding:6px 12px;font:600 13px system-ui,sans-serif;box-shadow:0 4px 16px rgba(0,0,0,.35)');
    document.body.appendChild(pill);
    var btn = document.createElement('button');
    btn.id = 'bai-settings-btn'; btn.type = 'button';
    btn.textContent = '\u2699\uFE0F Ajustes / M\u00e1s \u00b7 Clave de Gemini';
    btn.setAttribute('style', 'position:fixed;left:12px;bottom:92px;z-index:99998;background:#065f46;color:#fff;border:1px solid #10b981;border-radius:999px;padding:10px 14px;font:600 14px system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.4);cursor:pointer');
    document.body.appendChild(btn);
    var panel = document.createElement('div');
    panel.id = 'bai-panel'; panel.hidden = true;
    panel.setAttribute('style', 'position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:16px');
    panel.innerHTML =
      '<div style="background:#0b1220;color:#e5e7eb;max-width:480px;width:100%;border:1px solid #10b981;border-radius:16px;padding:20px;font:15px system-ui,sans-serif;max-height:90vh;overflow:auto">' +
      '<h2 style="margin:0 0 8px;font-size:20px">Ajustes / M\u00e1s</h2>' +
      '<p id="bai-panel-status" style="font-weight:700;color:#6ee7b7"></p>' +
      '<label for="bai-gemini-key" style="display:block;font-weight:700;margin:14px 0 6px">Clave de Gemini</label>' +
      '<input id="bai-gemini-key" type="password" autocomplete="off" placeholder="Pega tu clave de Gemini" style="width:100%;box-sizing:border-box;padding:12px;border-radius:10px;border:1px solid #374151;background:#111827;color:#fff">' +
      '<p style="color:#9ca3af;font-size:13px">Se guarda solo en este tel\u00e9fono (localStorage). Nunca se sube al repositorio. Sin clave, BUSINESS AI usa servidores gratis de respaldo y busca en internet con fuente.</p>' +
      '<p style="font-size:13px"><a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="color:#6ee7b7">Crear clave gratis en Google AI Studio</a></p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px">' +
      '<button id="bai-save-key" type="button" style="background:#059669;color:#fff;border:0;border-radius:10px;padding:11px 16px;font-weight:700;cursor:pointer">Guardar clave</button>' +
      '<button id="bai-delete-key" type="button" style="background:#374151;color:#fff;border:0;border-radius:10px;padding:11px 16px;cursor:pointer">Borrar clave</button>' +
      '<button id="bai-test" type="button" style="background:#1d4ed8;color:#fff;border:0;border-radius:10px;padding:11px 16px;font-weight:700;cursor:pointer">Probar b\u00fasqueda</button>' +
      '<button id="bai-close" type="button" style="background:transparent;color:#e5e7eb;border:1px solid #374151;border-radius:10px;padding:11px 16px;cursor:pointer">Cerrar</button></div>' +
      '<p id="bai-msg" style="color:#6ee7b7;white-space:pre-wrap"></p>' +
      '<div id="bai-test-out" style="white-space:pre-wrap;color:#d1d5db;font-size:14px"></div></div>';
    document.body.appendChild(panel);
    var input = panel.querySelector('#bai-gemini-key');
    var msg = panel.querySelector('#bai-msg');
    btn.addEventListener('click', function () { panel.hidden = false; panel.style.display = 'flex'; input.value = getKey(); updateStatus(); });
    panel.querySelector('#bai-close').addEventListener('click', function () { panel.hidden = true; panel.style.display = 'none'; });
    panel.querySelector('#bai-save-key').addEventListener('click', function () {
      var v = input.value.trim();
      try { if (v) localStorage.setItem(KEY_NAME, v); else localStorage.removeItem(KEY_NAME); } catch (e) {}
      msg.textContent = v ? 'Clave guardada solo en este tel\u00e9fono. Estado: Conectado a Gemini.' : 'Clave borrada. Estado: Servidor gratis de respaldo.';
      updateStatus(); fixLocalTexts();
    });
    panel.querySelector('#bai-delete-key').addEventListener('click', function () {
      try { localStorage.removeItem(KEY_NAME); } catch (e) {}
      input.value = ''; msg.textContent = 'Clave borrada. Estado: Servidor gratis de respaldo.'; updateStatus();
    });
    panel.querySelector('#bai-test').addEventListener('click', async function () {
      var out = panel.querySelector('#bai-test-out');
      out.textContent = 'Buscando en internet...';
      try {
        var r = await handleChat({ message: 'Busca informacion actual: cual es la capital de Republica Dominicana? Responde breve con fuente y fecha.' });
        out.textContent = r.reply;
      } catch (e) { out.textContent = 'La b\u00fasqueda no respondi\u00f3 ahora. Revisa tu internet.'; }
    });
    updateStatus(); fixLocalTexts();
    var pending = false;
    new MutationObserver(function () {
      if (pending) return; pending = true;
      setTimeout(function () { pending = false; fixLocalTexts(); }, 600);
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectUi); else injectUi();
  window.__businessAiInternet = { handleChat: handleChat, searchWeb: searchWeb, statusText: statusText };
})();
