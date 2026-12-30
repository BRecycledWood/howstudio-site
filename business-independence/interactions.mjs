for (const button of document.querySelectorAll('[data-feedback]')) {
  button.addEventListener('click', () => {
    for (const option of button.closest('.choices').querySelectorAll('button')) {
      option.setAttribute('aria-pressed', String(option === button));
    }
    document.getElementById(button.getAttribute('aria-controls')).textContent = button.dataset.feedback;
  });
}

const attributionKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
const currentParams = new URLSearchParams(location.search);
const attributionStorage = 'howstudio-business-attribution-v1';
let attribution = {};
try {
  attribution = JSON.parse(sessionStorage.getItem(attributionStorage) || '{}');
} catch {
  // Storage is optional.
}
for (const key of attributionKeys) {
  const value = currentParams.get(key);
  if (value && /^[A-Za-z0-9_. -]{1,80}$/.test(value)) attribution[key] = value;
}
try {
  sessionStorage.setItem(attributionStorage, JSON.stringify(attribution));
} catch {
  // The form works without attribution storage.
}

for (const form of document.querySelectorAll('.lead')) {
  let lastDraft = '';
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = new FormData(form);
    const status = form.querySelector('.status');
    const name = data.get('name').trim();
    const message = data.get('message').trim();
    if (!name || !message || !data.has('consent')) {
      status.textContent = 'Please enter your name and message and confirm consent.';
      return;
    }
    const partner = form.dataset.kind === 'partner';
    const subject = 'Business independence ' + (partner ? 'partner inquiry' : 'consultation request');
    const tracking = Object.entries(attribution).map(([key, value]) => key + '=' + value).join(' | ');
    const body = [
      'Name: ' + name, 'Email: ' + data.get('email').trim(), 'Business: ' + data.get('business').trim(),
      '', message, '', 'Consent: contact me about this request.',
      tracking ? 'Source: ' + tracking : ''
    ].join('\n');
    if (body === lastDraft) {
      status.textContent = 'The same draft was already opened. Check your email app or use the direct email link below.';
      return;
    }
    lastDraft = body;
    status.textContent = 'Send the draft from your email app to submit your request. You can also use the email link below.';
    location.href = 'mailto:hello@howstud.io?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  });
}
