const stages = [
  ['Existing owner', 'While you’re away, can your team'],
  ['Planning retirement or a sale', 'After you step back, can your successor'],
  ['Buying a business', 'If the sale closes, could the team'],
  ['Recently acquired', 'With the previous owner unavailable, can the new team'],
  ['Family succession', 'After the family handover, can the next generation']
];
const questions = [
  ['Pricing', 'quote standard work and handle pricing exceptions within clear limits?', 'Document standard pricing, who can approve exceptions and the point at which a quote must pause.'],
  ['Customers', 'handle customer requests and resolve routine complaints using shared records?', 'Put active accounts, commitments and complaint escalation steps in one place a backup can access.'],
  ['Suppliers', 'reorder essentials and handle a supplier disruption?', 'List supplier contacts, reorder thresholds, approved alternatives and who can authorize changes.'],
  ['Staffing', 'cover shifts, absences and last-minute schedule changes?', 'Assign scheduling responsibility and document staffing coverage and escalation contacts.'],
  ['Finance', 'invoice customers, track cash commitments and handle routine payments safely?', 'Write down the billing and payment calendar, approval limits and who reviews exceptions.'],
  ['Procedures', 'find up-to-date procedures and complete routine work with them?', 'Write one editable procedure and watch a backup complete a real case using it.'],
  ['Decisions', 'make routine decisions and know when to escalate?', 'List the decisions the team can make and the limits that trigger approval.'],
  ['Technology', 'access the tools and records needed to work and recover from a problem?', 'Assign authorized backups, check their access and test a recovery step.'],
  ['Emergencies', 'act on a serious disruption using an agreed response plan?', 'List immediate actions and escalation contacts, then rehearse one likely emergency.'],
  ['Succession', 'identify who owns key responsibilities if the owner can’t return?', 'Name an accountable successor or interim lead and document the authority they can exercise.']
];
const options = [
  [0, '0 · Needs the owner'],
  [1, '1 · Can do parts with help'],
  [2, '2 · Can do routine work independently'],
  [3, '3 · Can handle routine work and exceptions'],
  ['unknown', 'I don’t know yet']
];
const bands = [
  [0, 'Owner-dependent', 'Start with a workflow whose delays cost the business time or money.'],
  [25, 'Partially delegated', 'Pick one recurring workflow and make responsibility and escalation explicit.'],
  [50, 'Routine work can transfer', 'Run an exception and a recovery test with the backup.'],
  [75, 'Ready to test a two-week handover', 'Run a two-week dry run and track the decisions that return to the owner.']
];
const key = 'howstudio-two-week-vacation-v1';
const fresh = () => ({stage: null, step: 0, answers: Array(questions.length).fill(null)});
const root = document.getElementById('assessment');
let state = fresh();
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && Number.isInteger(saved.stage) && stages[saved.stage] && Number.isInteger(saved.step) &&
      saved.step >= 0 && saved.step <= questions.length + 1 &&
      Array.isArray(saved.answers) && saved.answers.length === questions.length &&
      saved.answers.every(answer => answer === null || options.some(([value]) => value === answer)) &&
      saved.answers.slice(0, saved.step - 1).every(answer => answer !== null)) state = saved;
} catch {
  // A blocked or stale local save does not prevent use.
}

function persist() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Navigation and results still work in the current session.
  }
}

function move(step) {
  state.step = step;
  persist();
  render(true);
}

function controls(next, back = true) {
  return `<div class="actions">${back ? '<button type="button" class="button" data-back>Back</button>' : ''}<button type="submit" class="button primary">${next}</button></div>`;
}

function choice(name, value, label, current) {
  return `<label class="option"><input required type="radio" name="${name}" value="${value}" ${value === current ? 'checked' : ''}>${label}</label>`;
}

function setupMarkup() {
  return `<form><fieldset><legend tabindex="-1">Which stage describes you?</legend>${stages.map(([label], index) =>
    choice('stage', index, label, state.stage)).join('')}</fieldset>${controls('Start test', false)}</form>`;
}

function questionMarkup() {
  const index = state.step - 1;
  const [area, question] = questions[index];
  return `<form><p class="progress">Question ${state.step} of ${questions.length} · ${area}</p>
    <fieldset><legend tabindex="-1">${stages[state.stage][1]} ${question}</legend>
    ${options.map(([value, label]) => choice('answer', value, label, state.answers[index])).join('')}</fieldset>
    ${controls(state.step === questions.length ? 'See results' : 'Next question')}</form>`;
}

function getResults() {
  const known = state.answers.map((value, index) => ({value, index})).filter(({value}) => typeof value === 'number');
  const coverage = known.length;
  const score = coverage ? Math.round(100 * known.reduce((total, {value}) => total + value, 0) / (3 * coverage)) : null;
  const band = score === null ? null : bands.findLast(([min]) => score >= min);
  const risks = known.filter(({value}) => value < 3).sort((left, right) => left.value - right.value).slice(0, 3);
  const unknown = questions.filter((_, index) => state.answers[index] === 'unknown').map(([area]) => area);
  return {score, coverage, band, risks, unknown};
}

function emailSummary(result) {
  return [
    'Two Week Vacation Test',
    'Stage: ' + stages[state.stage][0],
    result.score === null ? 'No score · all answers unknown' : 'Score: ' + result.score + '% · ' + result.band[1],
    'Coverage: ' + result.coverage + ' of ' + questions.length,
    '',
    ...questions.map(([area], index) => area + ': ' + options.find(([value]) => value === state.answers[index])[1]),
    '',
    ...result.risks.map(({index}) => questions[index][0] + ': ' + questions[index][2]),
    ...(result.unknown.length ? ['Verify separately: ' + result.unknown.join(', ')] : [])
  ].join('\n');
}

function resultMarkup({score, coverage, band, risks, unknown}) {
  return `<div class="results">
    <h2 tabindex="-1">Your Two Week Vacation Test results</h2>
    <p>${stages[state.stage][0]}</p>
    <p class="score">${score === null ? 'No score yet' : score + '%'}</p>
    <h3>${band ? band[1] : 'Verify one area to get a score'}</h3>
    <p>${band ? band[2] : 'These results show which areas you still need to check.'}</p>
    <p><strong>Coverage · ${coverage} of ${questions.length} answered with a score</strong><br>We divide points earned by the maximum for known answers, then round to the nearest whole percent. Unknown answers are excluded.</p>
    <h3>Score breakdown</h3>
    <dl>${questions.map(([area], index) => `<dt>${area}</dt><dd>${state.answers[index] === 'unknown' ? 'Unknown' : state.answers[index] + ' / 3'}</dd>`).join('')}</dl>
    <h3>What to address first</h3>
    ${risks.length ? `<ol>${risks.map(({index}) => `<li><strong>${questions[index][0]}</strong> · ${questions[index][2]}</li>`).join('')}</ol>` : coverage ? '<p>Your scored answers show no immediate gaps. Test the workflow with a backup on a routine case and an exception.</p>' : '<p>Check which responsibilities have a named backup and which steps are documented.</p>'}
    ${unknown.length ? `<p><strong>Verify separately ·</strong> ${unknown.join(', ')}.</p>` : ''}
    <div class="actions">
      <button type="button" class="button primary" data-print>Print results</button>
      <button type="button" class="button" data-back>Back to answers</button>
      <button type="button" class="button" data-reset>Start over</button>
      <a class="button" href="/business-independence/book/">Request a consultation</a>
    </div>
    <details class="results-email">
      <summary>Email yourself a copy</summary>
      <form data-email>
        <label>Your email <input type="email" name="email" required maxlength="180" autocomplete="email"></label>
        <p>This opens a draft with your results in your email app. HOWstud.io does not receive your email or answers.</p>
        <button type="submit" class="button">Open email draft</button>
      </form>
    </details>
  </div>`;
}

function render(focus = false) {
  const complete = state.step > questions.length;
  const results = complete ? getResults() : null;
  root.innerHTML = complete ? resultMarkup(results) : state.step === 0 ? setupMarkup() : questionMarkup();
  if (focus) root.querySelector('[tabindex="-1"]').focus();
  root.querySelector('[data-back]')?.addEventListener('click', () => move(state.step - 1));
  root.querySelector('[data-print]')?.addEventListener('click', () => window.print());
  root.querySelector('[data-reset]')?.addEventListener('click', () => {
    state = fresh();
    move(0);
  });
  const form = root.querySelector('form');
  form.addEventListener('change', () => {
    const data = new FormData(form);
    if (state.step === 0) state.stage = Number(data.get('stage'));
    else if (!complete) {
      const answer = data.get('answer');
      state.answers[state.step - 1] = answer === 'unknown' ? answer : Number(answer);
    }
    if (!complete) persist();
  });
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    if (complete) {
      const email = new FormData(form).get('email').trim();
      location.href = 'mailto:' + encodeURIComponent(email) + '?subject=' +
        encodeURIComponent('Two Week Vacation Test results') + '&body=' + encodeURIComponent(emailSummary(results));
    } else {
      if (state.step === questions.length) document.dispatchEvent(new Event('howstudio-assessment-complete'));
      move(state.step + 1);
    }
  });
}

render();
