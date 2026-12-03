/* HOWstud.io site behaviour: mobile menu and the Start a Project form. */
(function () {
  'use strict';

  // ---- Mobile menu -------------------------------------------------------
  var btn = document.getElementById('mbtn');
  var nav = document.getElementById('mnav');
  function setMenu(open) {
    if (!btn || !nav) return;
    nav.hidden = !open;
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  }
  if (btn && nav) {
    btn.addEventListener('click', function () { setMenu(nav.hidden); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !nav.hidden) { setMenu(false); btn.focus(); }
    });
  }

  // ---- Start a Project form ---------------------------------------------
  var form = document.getElementById('inquiry');
  if (!form) return;

  var cfg = window.HOW_CONFIG || {};
  var ENDPOINT = cfg.inquiryEndpoint || '/api/inquiry';
  var TIMEOUT_MS = 10000;
  var BORDER_OK = 'rgba(245,241,233,0.4)';
  var BORDER_BAD = '#FF9E96';

  var fields = {
    name: form.querySelector('#f-name'),
    email: form.querySelector('#f-email'),
    company: form.querySelector('#f-company'),
    message: form.querySelector('#f-msg'),
    budget: form.querySelector('#f-budget'),
    timeline: form.querySelector('#f-time'),
    consent: form.querySelector('input[name="consent"]'),
    website: form.querySelector('#f-website')
  };
  var submitBtn = form.querySelector('[data-submit]');
  var submitLabel = submitBtn ? submitBtn.textContent : '';
  var state = { touched: {}, submitted: false, status: 'idle', service: '', token: '' };
  var startedAt = Date.now();

  function ifBlock(name) { return document.querySelector('[data-if="' + name + '"]'); }
  function show(name, on) { var el = ifBlock(name); if (el) el.hidden = !on; }

  function values() {
    return {
      name: fields.name.value.trim(),
      email: fields.email.value.trim(),
      company: fields.company ? fields.company.value.trim() : '',
      service: state.service,
      message: fields.message.value.trim(),
      budget: fields.budget ? fields.budget.value : '',
      timeline: fields.timeline ? fields.timeline.value : '',
      consent: !!fields.consent.checked
    };
  }

  function validate(v) {
    var e = {};
    if (!v.name) e.name = 'We need a name so we know who we’re talking to.';
    if (!v.email) e.email = 'We need an email address to reply to.';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) e.email = 'That email doesn’t look quite right.';
    if (!v.message) e.msg = 'Tell us a little about what you’re working on.';
    if (!v.consent) e.consent = 'Check this so we know it’s OK to reply.';
    return e;
  }

  var errKeys = { name: fields.name, email: fields.email, msg: fields.message, consent: fields.consent };
  var ifNames = { name: 'eName', email: 'eEmail', msg: 'eMsg', consent: 'eConsent' };

  function render() {
    var errs = validate(values());
    var any = false;
    Object.keys(errKeys).forEach(function (k) {
      var msg = (state.submitted || state.touched[k]) && errs[k] ? errs[k] : '';
      var input = errKeys[k];
      var slot = form.querySelector('[data-err="' + k + '"]');
      if (slot) slot.textContent = msg;
      show(ifNames[k], !!msg);
      input.setAttribute('aria-invalid', msg ? 'true' : 'false');
      if (k !== 'consent') input.style.borderColor = msg ? BORDER_BAD : BORDER_OK;
      if (errs[k]) any = true;
    });
    show('hasErrors', state.submitted && any && state.status !== 'success');
    show('isError', state.status === 'error');
    show('isSuccess', state.status === 'success');
    show('showForm', state.status !== 'success');
    var sending = state.status === 'sending';
    if (submitBtn) {
      submitBtn.disabled = sending;
      submitBtn.setAttribute('aria-busy', sending ? 'true' : 'false');
      submitBtn.textContent = sending ? 'Sending…' : submitLabel;
    }
    return errs;
  }

  ['name', 'email', 'msg'].forEach(function (k) {
    errKeys[k].addEventListener('blur', function () { state.touched[k] = true; render(); });
    errKeys[k].addEventListener('input', function () { if (state.submitted || state.touched[k]) render(); });
  });
  fields.consent.addEventListener('change', function () { state.touched.consent = true; render(); });

  Array.prototype.forEach.call(form.querySelectorAll('[data-svc]'), function (pill) {
    pill.addEventListener('click', function () {
      var label = pill.getAttribute('data-svc');
      state.service = state.service === label ? '' : label;
      Array.prototype.forEach.call(form.querySelectorAll('[data-svc]'), function (p) {
        var on = p.getAttribute('data-svc') === state.service;
        p.setAttribute('aria-pressed', on ? 'true' : 'false');
        p.style.background = on ? '#F05A28' : '#2B2C31';
      });
    });
  });

  function send(payload) {
    var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, TIMEOUT_MS);
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: ctl ? ctl.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error('Inquiry request failed: ' + res.status);
      return res.json().catch(function () { return {}; });
    }).then(function (data) {
      if (data && data.ok === false) throw new Error('Inquiry rejected: ' + (data.error || 'unknown'));
    }).finally(function () { clearTimeout(timer); });
  }

  function submit(e) {
    if (e) e.preventDefault();
    if (state.status === 'sending') return;
    state.submitted = true;
    var v = values();
    var errs = render();
    if (Object.keys(errs).length) {
      var first = ['name', 'email', 'msg', 'consent'].filter(function (k) { return errs[k]; })[0];
      if (first && errKeys[first]) errKeys[first].focus();
      return;
    }
    state.status = 'sending';
    render();
    v.website = fields.website ? fields.website.value : '';
    v.elapsedMs = Date.now() - startedAt;
    v.turnstileToken = state.token;
    v.page = location.pathname;
    send(v).then(function () {
      var first = v.name.split(/\s+/)[0] || 'there';
      var slot = document.querySelector('[data-first-name]');
      if (slot) slot.textContent = first;
      state.status = 'success';
      render();
      var ok = ifBlock('isSuccess');
      if (ok && ok.scrollIntoView) ok.scrollIntoView({ block: 'center', behavior: 'smooth' });
    }).catch(function (err) {
      if (window.console) console.error('Inquiry send failed', err);
      state.status = 'error';
      if (window.turnstile && state.widget !== undefined) { try { window.turnstile.reset(state.widget); } catch (_) {} state.token = ''; }
      render();
    });
  }

  form.addEventListener('submit', submit);
  var retry = form.querySelector('[data-retry]');
  if (retry) retry.addEventListener('click', submit);

  // ---- Optional Cloudflare Turnstile (only when a site key is configured) --
  if (cfg.turnstileSiteKey) {
    var slot = document.getElementById('turnstile-slot');
    window.howTurnstileReady = function () {
      if (!slot || !window.turnstile) return;
      slot.hidden = false;
      state.widget = window.turnstile.render(slot, {
        sitekey: cfg.turnstileSiteKey,
        theme: 'dark',
        callback: function (t) { state.token = t; },
        'expired-callback': function () { state.token = ''; },
        'error-callback': function () { state.token = ''; }
      });
    };
    var s = document.createElement('script');
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?onload=howTurnstileReady&render=explicit';
    s.async = true; s.defer = true;
    document.head.appendChild(s);
  }

  render();
})();

/* HOWstud.io visit measurement: no cookies, no personal data. See Privacy page. */
(function () {
  'use strict';
  var cfg = window.HOW_CONFIG || {};
  var URL_ = cfg.trackEndpoint;
  var optBtn = document.getElementById('optout'), optMsg = document.getElementById('optout-state');
  function optedOut() { try { return localStorage.getItem('how_optout') === '1'; } catch (e) { return false; } }
  function paintOpt() {
    if (!optBtn) return;
    var off = optedOut();
    optBtn.textContent = off ? 'Turn visit measurement back on' : 'Turn off visit measurement';
    if (optMsg) optMsg.textContent = off ? 'Measurement is off for this browser.' : '';
  }
  if (optBtn) {
    optBtn.addEventListener('click', function () {
      try { if (optedOut()) localStorage.removeItem('how_optout'); else localStorage.setItem('how_optout', '1'); } catch (e) {}
      paintOpt();
    });
    paintOpt();
  }
  if (!URL_ || optedOut() || navigator.doNotTrack === '1' || window.doNotTrack === '1') return;

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16);
    });
  }
  function ss(k, v) { try { if (v !== undefined) sessionStorage.setItem(k, v); return sessionStorage.getItem(k); } catch (e) { return null; } }

  var qs = new URLSearchParams(location.search);
  var tag = (qs.get('r') || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 40);
  if (tag) ss('how_tag', tag); else tag = ss('how_tag') || '';
  var sid = ss('how_sid') || ss('how_sid', uuid());
  var pv = uuid();
  var path = location.pathname.replace(/\/index\.html$/, '/') || '/';
  var ref = '';
  try { if (document.referrer) { var h = new URL(document.referrer).hostname; if (h !== location.hostname) ref = h; } } catch (e) {}

  var active = 0, last = Date.now(), maxScroll = 0, events = [], dirty = true;
  function visible() { return document.visibilityState === 'visible'; }
  function tick() { var n = Date.now(); if (visible()) active += (n - last) / 1000; last = n; }
  function scrollPct() {
    var d = document.documentElement, h = d.scrollHeight - window.innerHeight;
    var p = h <= 0 ? 100 : Math.round((window.pageYOffset / h) * 100);
    if (p > maxScroll) { maxScroll = Math.min(p, 100); dirty = true; }
  }
  function note(e) { if (events.indexOf(e) < 0 && events.length < 30) { events.push(e); dirty = true; } }

  function send(final) {
    tick(); scrollPct();
    if (!dirty && !final) return;
    var body = JSON.stringify({ pv: pv, sid: sid, tag: tag, path: path, ref: ref, active: Math.round(active), scroll: maxScroll, events: events });
    dirty = false;
    try {
      if (final && navigator.sendBeacon) navigator.sendBeacon(URL_, new Blob([body], { type: 'text/plain' }));
      else fetch(URL_, { method: 'POST', body: body, headers: { 'Content-Type': 'text/plain' }, keepalive: true, mode: 'cors' }).catch(function () {});
    } catch (e) {}
  }

  window.addEventListener('scroll', scrollPct, { passive: true });
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a,button') : null;
    if (!a) return;
    var href = a.getAttribute('href') || '';
    if (/start-a-project/.test(href)) note('click:start-a-project');
    else if (/^mailto:/.test(href)) note('click:email');
    else if (/^https?:/.test(href) && href.indexOf(location.hostname) < 0) note('click:external');
    else if (a.hasAttribute('data-submit')) note('form:submit');
  });
  var form = document.getElementById('inquiry');
  if (form) form.addEventListener('focusin', function () { note('form:started'); });

  document.addEventListener('visibilitychange', function () { if (visible()) last = Date.now(); else send(true); });
  window.addEventListener('pagehide', function () { send(true); });
  setInterval(function () { if (visible()) send(false); }, 10000);
  send(false);
})();
