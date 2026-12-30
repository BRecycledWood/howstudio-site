const production = ['https://howstud.io', 'https://www.howstud.io'].includes(location.origin);
const api = 'https://ndaafuxllqkrklfiqwea.supabase.co/functions/v1/';
const startedAt = performance.now();

function read(key) {
  try {
    return sessionStorage.getItem(key);
  } catch {
    return null;
  }
}

function save(key, value) {
  try {
    sessionStorage.setItem(key, value);
  } catch {
    // Storage is optional.
  }
}

const attributionKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const params = new URLSearchParams(location.search);
const attribution = {};
for (const key of attributionKeys) {
  const value = params.get(key) || read('howstudio-business-' + key);
  if (value && /^[A-Za-z0-9_. -]{1,80}$/.test(value)) {
    attribution[key] = value;
    save('howstudio-business-' + key, value);
  }
}

const shareAnalytics = production && navigator.doNotTrack !== '1' &&
  window.doNotTrack !== '1' && !navigator.globalPrivacyControl && !!globalThis.crypto?.randomUUID;
const visitorKey = 'howstudio-business-analytics-session';
const visit = shareAnalytics ? (read(visitorKey) || crypto.randomUUID()) : null;
const page = shareAnalytics ? crypto.randomUUID() : null;
const events = new Set();
if (visit) save(visitorKey, visit);

function track(event) {
  if (!shareAnalytics) return;
  if (event) {
    if (events.has(event)) return;
    events.add(event);
  }
  fetch(api + 'howstudio-track', {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    credentials: 'omit',
    keepalive: true,
    referrerPolicy: 'no-referrer',
    body: JSON.stringify({pv: page, sid: visit, path: location.pathname, events: Array.from(events)})
  }).catch(() => {});
}

track();
document.addEventListener('howstudio-assessment-complete', () => track('business_assessment_complete'));

for (const button of document.querySelectorAll('[data-feedback]')) {
  button.addEventListener('click', () => {
    for (const option of button.closest('.choices').querySelectorAll('button')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    document.getElementById(button.getAttribute('aria-controls')).textContent = button.dataset.feedback;
    track('business_demo_choice');
  });
}

async function submissionKey(payload) {
  const stableFields = [payload.service, payload.email, payload.name, payload.company, payload.message];
  const bytes = new TextEncoder().encode(JSON.stringify(stableFields));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  return 'howstudio-inquiry-' + hash;
}

for (const form of document.querySelectorAll('.lead')) {
  const submit = form.querySelector('[type="submit"]');
  const status = form.querySelector('.status');
  const successful = new Set();
  if (!production) {
    status.textContent = 'Preview only. The form will send requests from the live site.';
  }
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submit.disabled) return;
    if (!production) return;
    const data = new FormData(form);
    const name = data.get('name').trim();
    const message = data.get('message').trim();
    const email = data.get('email').trim().toLowerCase();
    const consent = data.has('consent');
    const website = data.get('website');
    if (!name || !message || !consent || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || /[\r\n]/.test(name)) {
      status.textContent = 'Please enter your name, a valid email and a message, and confirm consent.';
      return;
    }
    if (website) {
      status.textContent = 'This request could not be sent. Please use the email link below.';
      return;
    }
    if (performance.now() - startedAt < 2000) {
      status.textContent = 'Please wait a moment before submitting your request.';
      return;
    }
    const partner = form.dataset.kind === 'partner';
    const tracking = Object.entries(attribution).map(([key, value]) => key + '=' + value).join(' | ');
    const payload = {
      name, email, company: data.get('business').trim(), consent, website,
      service: partner ? 'Business independence partner inquiry' : 'Business independence consultation',
      message: message + (tracking ? '\n\nCampaign source: ' + tracking : ''),
      page: location.pathname,
      elapsedMs: Math.round(performance.now() - startedAt)
    };
    submit.disabled = true;
    status.textContent = 'Sending your request…';
    try {
      const key = await submissionKey({...payload, message});
      if (successful.has(key) || read(key)) {
        status.textContent = 'Your request has already been received.';
        return;
      }
      const response = await fetch(api + 'howstudio-inquiry', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        credentials: 'omit',
        referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(12000),
        body: JSON.stringify(payload)
      });
      const result = await response.json();
      if (!response.ok || result.ok !== true) {
        status.textContent = response.status === 429
          ? 'Too many requests right now. Try again later or use the email link below.'
          : 'Your request could not be confirmed. Please use the email link below.';
        return;
      }
      successful.add(key);
      save(key, '1');
      form.reset();
      status.textContent = 'We received your request. HOWstud.io will reply by email.';
      track(partner ? 'business_partner_inquiry' : 'business_consultation_request');
    } catch {
      status.textContent = 'Your request could not be confirmed. Please use the email link below.';
    } finally {
      submit.disabled = false;
    }
  });
}
