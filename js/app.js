import { FOODS, CAT_EMOJI } from './foods.js';
import { addsUp } from './label.js';
import { parseMeal, searchFoods, scale, fmt, MAX_GRAMS } from './parser.js';
import { targets, ACTIVITY, GOAL, GENDER, bmi } from './nutrition.js';
import * as store from './store.js';
import * as cloud from './cloud.js';

/* ---------- helpers ---------- */
const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const r0 = n => Math.round(n).toLocaleString('en-IN');
const r1 = n => n >= 100 ? r0(n) : String(Math.round(n * 10) / 10);
const pad = n => String(n).padStart(2, '0');
const keyOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const dateOf = key => { const [y, m, d] = key.split('-').map(Number); return new Date(y, m - 1, d); };
const shift = (key, days) => { const d = dateOf(key); d.setDate(d.getDate() + days); return keyOf(d); };
const todayKey = () => keyOf(new Date());
const dayName = key => key === todayKey() ? 'Today' : key === shift(todayKey(), -1) ? 'Yesterday' : dateOf(key).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });

const ICONS = {
  scan: '<path d="M4 8V6.500A2.500 2.500 0 0 1 6.500 4H8M16 4h1.500A2.500 2.500 0 0 1 20 6.500V8M20 16v1.500a2.500 2.500 0 0 1-2.500 2.500H16M8 20H6.500A2.500 2.500 0 0 1 4 17.500V16M8 9h8M8 12h8M8 15h5"/>',
  home: '<path d="M3 10.5 12 3l9 7.5V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><path d="M12 14v3"/>',
  book: '<path d="M12 6.5C10 5 7 4.500 3.500 4.500v13.500c3.500 0 6.500.5 8.500 2 2-1.500 5-2 8.500-2V4.500C17 4.500 14 5 12 6.500zM12 6.500V20"/>',
  wand: '<path d="m4 20 10.500-10.500M12.500 7.500l4 4M17 3v4M15 5h4M20 12v3M18.500 13.500h3M8 3v3M6.500 4.500h3"/>',
  chart: '<rect x="3" y="3" width="18" height="18" rx="5"/><path d="M8 16v-4M12 16V8M16 16v-6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.500-7 8-7s8 3 8 7"/>',
  back: '<path d="M19 12H5M11 6l-6 6 6 6"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>',
  down: '<path d="m6 9 6 6 6-6"/>', right: '<path d="m9 6 6 6-6 6"/>', plus: '<path d="M12 5v14M5 12h14"/>', search: '<circle cx="11" cy="11" r="7"/><path d="m16.500 16.500 4 4"/>',
  cal: '<rect x="3.500" y="5" width="17" height="15.500" rx="4"/><path d="M3.500 10h17M8 3v4M16 3v4"/>', globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18"/>',
  p: '<path d="M3 10v4M6 7v10M18 7v10M21 10v4M6 12h12"/>', c: '<path d="M12 21V9M12 13c-4 0-5-2.500-5-5 3 0 5 1.500 5 5zM12 13c4 0 5-2.500 5-5-3 0-5 1.500-5 5zM12 8c-2-2-2-4 0-6 2 2 2 4 0 6z"/>',
  f: '<path d="M12 3c4 5 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2-6 6-11z"/>', b: '<path d="M5 19C4 10 10 4 20 4c0 10-6 16-15 15zM5 19l8-8"/>',
  flame: '<path d="M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.500 2-4.500.5 1.500 1.500 2 2 2C10 8 10.500 5 12 3z"/>', ruler: '<path d="M8 3h8v18H8zM8 7h3M8 11h4M8 15h3"/>', scale: '<rect x="3.500" y="4" width="17" height="16" rx="5"/><path d="M8 9a6 6 0 0 1 8 0l-2 2.500h-4z"/>',
  cake: '<path d="M4 20h16v-7a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2zM4 16c2 1.500 4 1.500 5.300 0 1.400 1.500 4 1.500 5.400 0 1.300 1.500 3.300 1.500 5.300 0M12 11V7M12 4v.5"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  run: '<path d="M3 12h4l3-8 4 16 3-8h4"/>', out: '<path d="M12 15V4M8 8l4-4 4 4M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>', in: '<path d="M12 4v11M8 11l4 4 4-4M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/>',
  phone: '<rect x="7" y="2.500" width="10" height="19" rx="3"/><path d="M11 18.500h2"/>', female: '<circle cx="12" cy="9" r="5.500"/><path d="M12 14.500V21M9 18h6"/>', male: '<circle cx="10" cy="14" r="5.500"/><path d="m14 10 6-6M15 4h5v5"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;
const orb = (n, color, cls = '') => `<span class="orb ${cls}" style="--o:var(--${color})">${icon(n)}</span>`;

const NUTRIENTS = [['p', 'Protein'], ['c', 'Carbs'], ['f', 'Fat'], ['b', 'Fibre']];
const ALL = [['kcal', 'Calories'], ...NUTRIENTS];
const emojiOf = f => /paneer|cheese|mozzarella|tofu/i.test(f.name) && /dairy|pulse/.test(f.cat) ? '🧀' : CAT_EMOJI[f.cat] || '🍽️';
const unitOf = k => k === 'kcal' ? 'kcal' : 'g';
const quad = n => `<div class="quad num">${NUTRIENTS.map(([k, l]) => `<div><b>${r1(n[k])}g</b><span><i class="dot" style="background:var(--${k})"></i>${l}</span></div>`).join('')}</div>`;
const sum = list => list.reduce((t, e) => { for (const [k] of ALL) t[k] += e.n[k]; return t; }, { kcal: 0, p: 0, c: 0, f: 0, b: 0 });

/* ---------- state ---------- */
let state = store.load();
let selected = todayKey(), knownToday = selected, screen = 'home';
let allFoods = [];
const refreshFoods = () => { allFoods = [...state.custom, ...FOODS]; };
refreshFoods();
const myTargets = () => targets(state.profile);
const dayOf = key => state.days[key] || store.emptyDay();
const targetsFor = key => key !== todayKey() && dayOf(key).targets?.kcal ? dayOf(key).targets : myTargets();
const persist = () => { if (!store.save(state)) toast('Could not save. Browser storage is full or turned off.'); syncSoon(); };
/** Deletes logged food, leaving a marker so other devices delete it too. */
function removeEntries(key, ids) {
  const day = state.days[key];
  if (!day) return;
  for (const e of day.entries) if (ids.includes(e.id)) day.gone[e.id] = store.stamp(e.m);
  day.entries = day.entries.filter(e => !ids.includes(e.id));
  persist();
}
function setTargets(day) { const { kcal, p, c, f, b } = myTargets(); day.targets = { kcal, p, c, f, b, m: store.stamp(day.targets?.m) }; }
const eat = list => list.length && navigator.vibrate?.(8);

function addEntries(list, key = selected) {
  const day = state.days[key] ||= store.emptyDay();
  day.entries.push(...list);
  if (key === todayKey() || !day.targets) setTargets(day);
  persist();
  navigator.storage?.persist?.().catch(() => {});
  eat(list);
}
const makeEntry = (food, grams, label = '') => ({ id: store.uid(), t: Date.now(), m: store.stamp(), foodId: food.id, name: food.name, cat: food.cat, grams, label, n: scale(food.n, grams) });
const amountText = e => e.label ? `${e.label} · ${r1(e.grams)} g` : `${r1(e.grams)} g`;

/* ---------- toast & sheet ---------- */
let toastTimer;
function toast(text, action, fn) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(text)}</span>${action ? `<button type="button">${esc(action)}</button>` : ''}`;
  if (action) $('button', t).onclick = () => { hideToast(); fn(); };
  if (t.showPopover) { hideToast(); t.showPopover(); } // re-opening puts it above any open sheet
  clearTimeout(toastTimer);
  toastTimer = setTimeout(hideToast, action ? 6000 : 3000);
}
function hideToast() { const t = $('#toast'); if (t.hidePopover && t.matches(':popover-open')) t.hidePopover(); }

const sheet = $('#sheet');
let closing = 0;
function openSheet(title, html) {
  clearTimeout(closing);
  sheet.classList.remove('closing');
  sheet.innerHTML = `<div class="grab"></div><div class="sheet-head"><h2 tabindex="-1" autofocus>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>${html}`;
  sheet.setAttribute('aria-label', title);
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
  $('[data-close]', sheet).onclick = closeSheet;
  let y0 = null;
  const grab = $('.grab', sheet);
  grab.onpointerdown = e => { y0 = e.clientY; grab.setPointerCapture(e.pointerId); };
  grab.onpointermove = e => { if (y0 !== null) sheet.style.transform = `translateY(${Math.max(0, e.clientY - y0)}px)`; };
  grab.onpointerup = grab.onpointercancel = e => { const far = y0 !== null && e.clientY - y0 > 80; y0 = null; sheet.style.transform = ''; if (far) closeSheet(); };
  return sheet;
}
function closeSheet() {
  if (!sheet.open || sheet.classList.contains('closing')) return;
  sheet.classList.add('closing');
  closing = setTimeout(() => { sheet.classList.remove('closing'); sheet.close(); }, 230);
}
sheet.addEventListener('cancel', e => { e.preventDefault(); closeSheet(); });
sheet.addEventListener('click', e => { if (e.target === sheet) closeSheet(); });
// Keep sheets above the on-screen keyboard.
window.visualViewport?.addEventListener('resize', () => {
  const v = visualViewport;
  sheet.style.setProperty('--kb', (v.scale > 1.01 ? 0 : Math.max(0, innerHeight - v.height - v.offsetTop)) + 'px');
});

/* ---------- wheel picker ---------- */
const wheel = (k, label, from, to, value) => `<div class="wheel" tabindex="0" role="spinbutton" data-k="${k}" data-from="${from}" data-to="${to}" data-v="${value}" aria-label="${label}" aria-valuemin="${from}" aria-valuemax="${to}" aria-valuenow="${value}">${Array.from({ length: to - from + 1 }, (_, i) => `<i>${from + i}</i>`).join('')}</div>`;
function bindWheels(root, onChange) {
  for (const w of $$('.wheel', root)) {
    const from = +w.dataset.from, to = +w.dataset.to, H = 48;
    let typed = '', timer, ready = false;
    const go = (v, smooth = true) => w.scrollTo({ top: (Math.min(Math.max(v, from), to) - from) * H, behavior: smooth ? 'smooth' : 'instant' });
    go(+w.dataset.v, false);
    requestAnimationFrame(() => { go(+w.dataset.v, false); ready = true; });
    w.onscroll = () => {
      if (!ready) return;
      const v = Math.min(Math.max(from + Math.round(w.scrollTop / H), from), to);
      if (v === +w.dataset.v) return;
      w.dataset.v = v; w.setAttribute('aria-valuenow', v); onChange(w.dataset.k, v);
    };
    w.onclick = e => { if (e.target.tagName === 'I') go(+e.target.textContent); };
    w.onkeydown = e => {
      const step = { ArrowUp: -1, ArrowDown: 1, PageUp: -5, PageDown: 5 }[e.key];
      if (step) { e.preventDefault(); go(+w.dataset.v + step, false); } else if (/^\d$/.test(e.key)) {
        typed += e.key; clearTimeout(timer); timer = setTimeout(() => { typed = ''; }, 900);
        if (+typed >= from && +typed <= to) go(+typed, false);
      }
    };
  }
}

/* ---------- profile questions (shared by onboarding and Profile) ---------- */
const STEPS = {
  name: { icon: 'user', title: 'What’s your name?', sub: 'Just for your greeting. It stays on this device.', label: 'Name' },
  gender: { icon: 'wand', title: 'Choose your gender', sub: 'Used to work out your daily energy and nutrition needs', label: 'Gender' },
  age: { icon: 'cake', title: 'How old are you?', sub: 'Energy needs change with age', label: 'Age' },
  height: { icon: 'ruler', title: 'How tall are you?', sub: 'In feet and inches', label: 'Height' },
  weight: { icon: 'scale', title: 'What do you weigh?', sub: 'You can update this any time', label: 'Weight' },
  activity: { icon: 'run', title: 'How active are you?', sub: 'Think of a normal week', label: 'Activity' },
  goal: { icon: 'target', title: 'What’s your goal?', sub: 'This adjusts your calories and protein', label: 'Goal' },
};
const CHOICES = {
  gender: [GENDER, { male: ['male', 'p'], female: ['female', 'b'], other: ['user', 'f'] }],
  activity: [ACTIVITY, { sedentary: ['home', 'f'], light: ['run', 'p'], moderate: ['p', 'kcal'], high: ['flame', 'c'] }],
  goal: [GOAL, { lose: ['flame', 'c'], maintain: ['check', 'kcal'], gain: ['p', 'p'] }],
};
function stepBody(step, d) {
  if (step === 'name') return `<input class="input" name="name" maxlength="30" autocomplete="given-name" placeholder="Your name" aria-label="Your name" enterkeyhint="done" value="${esc(d.name)}">`;
  if (step === 'age') return `<div class="wheels">${wheel('age', 'Age in years', 13, 100, d.age)}<span>years</span></div>`;
  if (step === 'height') return `<div class="wheels">${wheel('ft', 'Feet', 3, 7, d.ft)}<span>ft</span>${wheel('inch', 'Inches', 0, 11, d.inch)}<span>in</span></div>`;
  if (step === 'weight') return `<div class="wheels">${wheel('kg', 'Kilograms', 25, 250, Math.floor(d.kg))}<span>.</span>${wheel('dec', 'Tenths of a kilogram', 0, 9, Math.round(d.kg * 10) % 10)}<span>kg</span></div>`;
  const [list, icons] = CHOICES[step];
  return `<div class="opts" role="radiogroup" aria-label="${STEPS[step].label}">${Object.entries(list).map(([k, o]) => `<button type="button" class="opt" role="radio" data-v="${k}" aria-checked="${d[step] === k}">${orb(...icons[k])}<span><b>${o.label}</b>${o.sub ? `<small>${o.sub}</small>` : ''}</span><span class="tick">${icon('check')}</span></button>`).join('')}</div>`;
}
function bindStep(root, step, d, changed = () => {}) {
  const input = $('input[name=name]', root);
  if (input) input.oninput = () => { d.name = input.value.trim(); changed(); };
  bindWheels(root, (k, v) => {
    const tenths = Math.round(d.kg * 10);
    if (k === 'kg') d.kg = (v * 10 + tenths % 10) / 10;
    else if (k === 'dec') d.kg = (Math.floor(tenths / 10) * 10 + v) / 10;
    else d[k] = v;
    d.kg = Math.min(d.kg, 250);
    changed();
  });
  for (const b of $$('.opt', root)) b.onclick = () => { d[step] = b.dataset.v; $$('.opt', root).forEach(x => x.setAttribute('aria-checked', x === b)); changed(); };
}

/* ---------- onboarding ---------- */
const ORDER = [...Object.keys(STEPS), 'plan'];
let draft, stepIndex;
function startOnboarding() {
  draft = { name: cloud.user()?.name.split(' ')[0].slice(0, 30) || '', gender: '', age: 25, ft: 5, inch: 6, kg: 65, activity: '', goal: '' };
  stepIndex = 0;
  $('#app').hidden = true; $('#onboard').hidden = false;
  setTheme('#eef6ef');
  renderStep();
}
function renderStep() {
  const step = ORDER[stepIndex], el = $('#onboard');
  const top = `<div class="ob-top"><button type="button" class="icon-btn" id="ob-back" aria-label="Back" ${stepIndex ? '' : 'style="visibility:hidden"'}>${icon('back')}</button><div class="track" role="progressbar" aria-label="Setup progress" aria-valuemin="0" aria-valuemax="${ORDER.length}" aria-valuenow="${stepIndex + 1}"><i style="width:${stepIndex / ORDER.length * 100}%"></i></div></div>`;
  let body;
  if (step === 'plan') {
    const t = targets(draft);
    body = `${orb('check', 'green', 'big')}<h1 tabindex="-1">${draft.name ? `${esc(draft.name)}, your` : 'Your'} daily plan</h1><p class="sub">Based on your age, height, weight, activity and goal</p>
      <div class="card plan"><div class="v num">${r0(t.kcal)} <small>kcal</small></div>${quad(t)}</div>${planNote(t)}`;
  } else body = `${orb(STEPS[step].icon, 'green', 'big')}<h1 tabindex="-1">${STEPS[step].title}</h1><p class="sub">${STEPS[step].sub}</p>${stepBody(step, draft)}`;
  el.innerHTML = `${top}<form class="ob-body">${body}</form><div class="ob-foot"><button type="button" class="btn" id="ob-next">${icon('wand')}${step === 'plan' ? 'Start tracking' : 'Continue'}</button></div>`;
  requestAnimationFrame(() => { const bar = $('.track i', el); if (bar) bar.style.width = `${(stepIndex + 1) / ORDER.length * 100}%`; });
  const next = $('#ob-next');
  const check = () => { next.disabled = step in CHOICES && !draft[step]; };
  if (step !== 'plan') bindStep(el, step, draft, check);
  check();
  const advance = () => {
    if (next.disabled) return;
    if (step === 'plan') { state.profile = { ...draft, m: store.stamp() }; persist(); showApp(); } else { stepIndex++; renderStep(); }
  };
  next.onclick = advance;
  $('form', el).onsubmit = e => { e.preventDefault(); advance(); };
  $('#ob-back').onclick = () => { stepIndex--; renderStep(); };
  scrollTo(0, 0);
  if (stepIndex) $('h1', el).focus({ preventScroll: true });
}
const planNote = t => `<p class="note">${t.noDeficit ? 'We kept your calories at maintenance: cutting calories isn’t suggested under 18 or when underweight. ' : ''}This is a general estimate, not medical advice. If you are pregnant or have a health condition, follow your doctor’s guidance.</p>`;

/* ---------- navigation ---------- */
const setTheme = c => $('meta[name=theme-color]').setAttribute('content', c);
const TABS = [['home', 'home', 'Today'], ['foods', 'book', 'Foods'], ['add', 'wand', 'Add food'], ['stats', 'chart', 'Progress'], ['me', 'user', 'Profile']];
function showApp() {
  $('#onboard').hidden = true; $('#onboard').innerHTML = ''; $('#app').hidden = false;
  $('#nav').innerHTML = TABS.map(([id, ic, label]) => `<button type="button" data-go="${id}" class="${id === 'add' ? 'add' : ''}" aria-label="${label}" title="${label}">${icon(ic)}</button>`).join('');
  $$('#nav button').forEach(b => { b.onclick = () => b.dataset.go === 'add' ? focusComposer() : go(b.dataset.go); });
  go('home');
}
function go(id) {
  screen = id;
  for (const s of ['home', 'foods', 'stats', 'me']) $('#' + s).hidden = s !== id;
  $$('#nav button').forEach(b => b.dataset.go === id ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  setTheme(id === 'home' ? '#127a37' : '#eef6ef');
  if (id === 'foods') foodQuery = '';
  render();
  scrollTo(0, 0);
}
function focusComposer() {
  if (screen !== 'home') go('home');
  $('#meal').focus({ preventScroll: true });
  $('#composer').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function render() { ({ home: renderHome, foods: renderFoods, stats: renderStats, me: renderMe })[screen](); }

/* ---------- home ---------- */
let shown = { kcal: 0, p: 0, c: 0, f: 0, b: 0 }; // what is on screen now, so changes animate from it
let newIds = new Set();
function renderHome() { renderHero(); renderQuick(); renderPreview(); renderLog(); }

function renderHero() {
  const t = targetsFor(selected), got = sum(dayOf(selected).entries);
  const hour = new Date().getHours();
  const name = state.profile.name;
  const hello = hour < 5 ? 'Good night' : hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const today = todayKey();
  const logged = Object.keys(state.days).filter(k => state.days[k].entries.length && k <= today).sort();
  let from = [shift(today, -13), logged[0] || today].sort()[0];
  if (from < shift(today, -180)) from = shift(today, -180);
  if (selected < from) from = shift(selected, -3);
  const days = [];
  for (let k = from; k <= today; k = shift(k, 1)) days.push(k);
  const left = Math.round(t.kcal) - Math.round(got.kcal);
  const pct = v => Math.min(100, Math.max(0, v));
  $('#hero').innerHTML = `<div class="hero-top"><button type="button" class="avatar" id="to-me" aria-label="Open profile">${name ? esc([...name][0].toUpperCase()) : icon('user')}</button>
    <div class="hello"><small>${hello}</small><b>${esc(name || 'Welcome')} 👋</b></div>
    <span class="cal">${icon('cal')}<input type="date" id="date" aria-label="Go to date" max="${today}" value="${selected}"></span></div>
    <div class="days" role="group" aria-label="Choose a day">${days.map(k => { const d = dateOf(k); return `<button type="button" class="day ${state.days[k]?.entries.length ? 'has' : ''}" data-day="${k}" aria-pressed="${k === selected}" aria-label="${d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}">${d.toLocaleDateString('en-GB', { weekday: 'short' }).slice(0, 2)}<b>${d.getDate()}</b></button>`; }).join('')}</div>
    <p class="eaten-label">${selected === today ? 'Today’s calories' : 'Calories · ' + dayName(selected)}</p>
    <div class="eaten"><span data-count="kcal">${r0(shown.kcal)}</span><small>kcal</small></div>
    <div class="left-row num"><span>${left >= 0 ? 'Calories left' : 'Over target by'}</span><span>${r0(Math.abs(left))} of ${r0(t.kcal)}</span></div>
    <div class="bar ${left < 0 ? 'over' : ''}"><div><i data-w="${pct(got.kcal / t.kcal * 100)}" style="width:${pct(shown.kcal / t.kcal * 100)}%"></i></div></div>`;
  $('#macros').innerHTML = NUTRIENTS.map(([k, l]) => {
    const rest = Math.round(t[k]) - Math.round(got[k]);
    return `<div class="card macro num"><header>${l}${orb(k, k, 'sm')}</header><div class="v"><span data-count="${k}">${r1(shown[k])}</span> <small>/ ${r0(t[k])} g</small></div><div class="thin"><i data-w="${pct(got[k] / t[k] * 100)}" style="width:${pct(shown[k] / t[k] * 100)}%;background:var(--${k})"></i></div><span class="rest">${rest > 0 ? `${r0(rest)} g left` : rest === 0 ? 'Target reached' : `${r0(-rest)} g over`}</span></div>`;
  }).join('');
  animate(got);

  $('#to-me').onclick = () => go('me');
  const date = $('#date');
  date.onclick = () => { try { date.showPicker?.(); } catch { /* the native control opens itself */ } };
  date.onchange = () => { if (date.value && date.value <= todayKey()) selectDay(date.value); };
  $$('.day').forEach(b => { b.onclick = () => selectDay(b.dataset.day); });
  const strip = $('.days'), on = $('.day[aria-pressed=true]');
  strip.scrollLeft = on.offsetLeft - strip.clientWidth + on.offsetWidth + (selected === today ? 20 : strip.clientWidth / 2);
}
let raf;
function animate(to) {
  const from = { ...shown }, start = performance.now();
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  cancelAnimationFrame(raf);
  const nodes = $$('[data-count]'), bars = $$('#home [data-w]');
  const step = now => {
    bars.forEach(b => { b.style.width = b.dataset.w + '%'; });
    const x = still ? 1 : Math.min(1, Math.max(0, (now - start) / 650)), e = 1 - (1 - x) ** 4;
    for (const k in to) shown[k] = from[k] + (to[k] - from[k]) * e;
    nodes.forEach(n => { const k = n.dataset.count; n.textContent = k === 'kcal' ? r0(shown[k]) : r1(shown[k]); });
    if (x < 1) raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(() => { raf = requestAnimationFrame(step); });
}
function selectDay(key) { selected = key; renderHero(); renderPreview(); renderLog(); }

const meal = $('#meal');
let picks = {}; // food chosen from the menu for the text being typed
const parsed = () => parseMeal(meal.value, allFoods, { ...Object.fromEntries(Object.entries(state.choices).map(([q, c]) => [q, c.id])), ...picks });
function renderQuick() {
  const seen = new Map();
  for (const k of Object.keys(state.days).sort().reverse().slice(0, 30)) for (const e of [...state.days[k].entries].reverse()) if (!seen.has(e.name)) seen.set(e.name, e);
  const recent = [...seen.values()].slice(0, 8);
  $('#quick').innerHTML = recent.length
    ? recent.map((e, i) => `<button type="button" class="chip" data-i="${i}" aria-label="Add ${esc(e.name)}, ${esc(amountText(e))}">+ ${esc(e.name)} · ${r1(e.grams)} g</button>`).join('')
    : ['20g soyabean', '50g paneer', '2 rotis', '1 katori dal', '2 eggs'].map(x => `<button type="button" class="chip" data-text="${x}">${x}</button>`).join('');
  $$('#quick .chip').forEach(b => {
    b.onclick = () => {
      if (b.dataset.text) { meal.value = [meal.value.trim(), b.dataset.text].filter(Boolean).join(', '); mealChanged(); return; }
      const e = recent[b.dataset.i];
      commit([{ ...e, id: store.uid(), t: Date.now(), m: store.stamp(), n: { ...e.n } }]);
    };
  });
}
function renderPreview() {
  const items = parsed(), ok = items.filter(i => i.status === 'ok');
  $('#meal-clear').hidden = !meal.value;
  $('#quick').hidden = !!meal.value && Object.keys(state.days).length > 0;
  $('#meal-hint').hidden = !!items.length;
  const html = items.map((it, i) => {
    if (it.status === 'ok') {
      const note = !it.sure ? '<small class="warn">Closest match. Tap the name to change it.</small>' : it.exact ? `<small>${r1(it.grams)} g</small>` : `<small>${it.label ? esc(it.label) + ' ≈ ' : 'Assuming '}${r1(it.grams)} g</small>`;
      const label = it.options.length > 1 ? `<span class="pick"><span>${esc(it.food.name)}</span>${icon('down')}<select data-i="${i}" aria-label="Change food">${it.options.map(f => `<option value="${esc(f.id)}" ${f === it.food ? 'selected' : ''}>${esc(f.name)} (${r1(f.n.p)} g protein / 100 g)</option>`).join('')}</select></span>` : `<span class="pick">${esc(it.food.name)}</span>`;
      return `<div class="hit"><div class="hit-top"><span class="emoji" style="background:#fff">${emojiOf(it.food)}</span><div>${label}<br>${note}</div><div class="kcal num">${r0(it.n.kcal)} <small>kcal</small></div></div>${quad(it.n)}</div>`;
    }
    if (it.status === 'unknown') return `<div class="miss"><p>“${esc(it.query)}” isn’t in the food list yet.</p><div class="btn-row"><button type="button" class="chip" data-online="${esc(it.query)}">Search packaged foods</button><button type="button" class="chip" data-create="${esc(it.query)}">Add it myself</button></div></div>`;
    return `<p class="hint">${it.status === 'toobig' ? `That’s more than ${MAX_GRAMS / 1000} kg. Check the amount for “${esc(it.query)}”.` : it.query ? `Add an amount for “${esc(it.query)}”.` : 'Now type the food name.'}</p>`;
  }).join('');
  const t = sum(ok);
  $('#preview').innerHTML = html + (ok.length > 1 ? `<div class="total num"><b>Total ${r0(t.kcal)} kcal</b><span>P ${r1(t.p)} · C ${r1(t.c)} · F ${r1(t.f)} · Fibre ${r1(t.b)} g</span></div>` : '')
    + (ok.length ? `<button type="submit" class="btn">${icon('plus')}Add ${ok.length > 1 ? ok.length + ' foods' : ''} to ${selected === todayKey() ? 'today' : esc(dayName(selected))}</button>` : '');
  $$('#preview select').forEach(s => { s.onchange = () => { picks[items[s.dataset.i].query] = s.value; renderPreview(); }; });
  $$('#preview [data-online]').forEach(b => { b.onclick = () => onlineSheet(b.dataset.online); });
  $$('#preview [data-create]').forEach(b => { b.onclick = () => customSheet(null, b.dataset.create); });
}
function mealChanged() { meal.style.height = 'auto'; meal.style.height = meal.scrollHeight + 3 + 'px'; renderPreview(); }
function commit(entries) {
  const key = selected;
  addEntries(entries, key);
  newIds = new Set(entries.map(e => e.id));
  if (screen === 'home') { renderHero(); renderQuick(); renderPreview(); renderLog(); } else render();
  newIds = new Set();
  const t = sum(entries);
  toast(`Added · ${r1(t.p)} g protein, ${r0(t.kcal)} kcal`, 'Undo', () => {
    removeEntries(key, entries.map(e => e.id)); render();
  });
}
function submitMeal() {
  const items = parsed(), ok = items.filter(i => i.status === 'ok');
  if (!ok.length) return;
  for (const i of ok) if (Object.hasOwn(picks, i.query)) state.choices[i.query] = { id: picks[i.query], m: store.stamp(state.choices[i.query]?.m) };
  // Anything we could not read stays in the box so it isn't lost.
  meal.value = items.filter(i => i.status !== 'ok' && i.query).map(i => i.query).join(', ');
  picks = {};
  meal.style.height = 'auto';
  meal.blur();
  commit(ok.map(i => makeEntry(i.food, i.grams, i.label)));
  if (innerWidth < 960) scrollTo({ top: 0, behavior: 'smooth' });
}
meal.oninput = mealChanged;
meal.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); submitMeal(); } };
$('#composer').onsubmit = e => { e.preventDefault(); submitMeal(); };
$('#meal-clear').innerHTML = icon('x');
$('#scan-label').innerHTML = `${icon('scan')}Scan a nutrition label`;
$('#scan-label').onclick = () => pickLabel();
$('#meal-clear').onclick = () => { meal.value = ''; picks = {}; mealChanged(); meal.focus(); };

function renderLog() {
  const { entries } = dayOf(selected);
  $('#log').innerHTML = `<div class="section-head"><h2>${dayName(selected)}’s food</h2><span class="muted num">${entries.length ? `${entries.length} item${entries.length > 1 ? 's' : ''}` : ''}</span></div>` + (entries.length
    ? `<div class="card list">${[...entries].reverse().map(e => `<button type="button" class="row ${newIds.has(e.id) ? 'in' : ''}" data-id="${esc(e.id)}"><span class="emoji">${emojiOf(e)}</span><span class="t"><b>${esc(e.name)}</b><small class="num">${esc(amountText(e))}</small></span><span class="end num">${r1(e.n.p)} g protein<small>${r0(e.n.kcal)} kcal</small></span></button>`).join('')}</div>`
    : `<div class="card empty">${orb('wand', 'green')}<b>Nothing logged yet</b>${selected === todayKey() ? 'Type your first food above to get started.' : 'You can still add food to this day.'}</div>`);
  $$('#log .row').forEach(b => { b.onclick = () => { const e = entries.find(x => x.id === b.dataset.id); if (e) foodSheet({ entry: e, key: selected }); }; });
}

/* ---------- food sheets ---------- */
/** Add a food, or edit something already logged (pass entry). */
function foodSheet({ food, entry, key = selected }) {
  const per100 = entry ? scale(entry.n, 1e4 / entry.grams) : food.n;
  const units = (food || allFoods.find(f => f.id === entry.foodId))?.units || {};
  const [first] = Object.keys(units);
  let grams = entry ? entry.grams : units[first] || 100, label = entry ? entry.label : first ? `1 ${first}` : '';
  openSheet((food || entry).name, `<form><label class="amount"><input id="g" inputmode="decimal" autocomplete="off" aria-label="Amount in grams" value="${fmt(grams)}"><span>g</span></label>
    <div class="wrap">${Object.entries(units).filter(([u]) => u !== 'ml').slice(0, 4).map(([u, g]) => `<button type="button" class="chip" data-u="${u}" data-g="${g}">1 ${u} · ${fmt(g)} g</button>`).join('')}${units.g ? '' : '<button type="button" class="chip" data-g="100">100 g</button>'}</div>
    <div id="live" aria-live="polite"></div>
    <div class="btn-row">${entry ? `<button type="button" class="btn danger" id="del">${icon('trash')}Delete</button>` : ''}<button class="btn" id="ok">${entry ? 'Save' : `Add to ${key === todayKey() ? 'today' : esc(dayName(key))}`}</button></div></form>`);
  const input = $('#g', sheet);
  const live = () => {
    const ok = grams > 0 && grams <= MAX_GRAMS;
    $('#ok', sheet).disabled = !ok;
    const n = scale(per100, ok ? grams : 0);
    $('#live', sheet).innerHTML = `${quad(n)}<p class="hint num" style="text-align:center">${ok ? `${r0(n.kcal)} kcal` : `Enter an amount between 1 and ${MAX_GRAMS} g`}</p>`;
  };
  input.oninput = () => { grams = parseFloat(input.value.replace(',', '.')) || 0; label = ''; live(); };
  input.onfocus = () => input.select();
  $$('[data-g]', sheet).forEach(b => { b.onclick = () => { grams = +b.dataset.g; label = b.dataset.u ? `1 ${b.dataset.u}` : ''; input.value = fmt(grams); live(); }; });
  $('form', sheet).onsubmit = e => {
    e.preventDefault();
    if (!(grams > 0 && grams <= MAX_GRAMS)) return;
    closeSheet();
    if (entry) {
      // Look it up again: a sync may have replaced the copy this sheet opened with.
      const day = state.days[key] ||= store.emptyDay(), live = day.entries.find(x => x.id === entry.id);
      const next = { ...entry, grams, label, n: scale(per100, grams), m: store.stamp(Math.max(entry.m, live?.m || 0, day.gone[entry.id] || 0)) };
      if (live) Object.assign(live, next); else day.entries.push(next);
      delete day.gone[entry.id];
      persist(); render(); toast('Updated'); } else commit([makeEntry(food, grams, label)]);
  };
  if (entry) $('#del', sheet).onclick = () => {
    removeEntries(key, [entry.id]); closeSheet(); render();
    toast(`Deleted ${entry.name}`, 'Undo', () => {
      const day = state.days[key] ||= store.emptyDay();
      day.entries.push({ ...entry, m: store.stamp(Math.max(entry.m, day.gone[entry.id] || 0)) });
      day.entries.sort((x, y) => x.t - y.t);
      delete day.gone[entry.id];
      persist(); render();
    });
  };
  live();
}

function saveCustom(food, query) {
  state.custom = [{ ...food, m: store.stamp(Math.max(food.m || 0, state.customGone[food.id] || 0)) }, ...state.custom.filter(f => f.id !== food.id)];
  delete state.customGone[food.id];
  if (query) picks[query] = food.id;
  refreshFoods(); persist();
}
function customSheet(food, query = '') {
  const v = k => food ? fmt(food.n[k]) : '';
  const field = (k, label, ph) => `<label>${label}<input class="input num" name="${k}" inputmode="decimal" autocomplete="off" placeholder="${ph}" value="${v(k)}"></label>`;
  openSheet(food ? 'Edit food' : 'New food', `<form><div class="grid2"><label class="wide">Name<input class="input" name="name" maxlength="60" autocomplete="off" placeholder="e.g. Mum’s paneer curry" value="${esc(food?.name || query)}"></label>
    <p class="wide muted" style="font-size:14px">Values per 100 g, as printed on the pack</p>${field('p', 'Protein (g)', '0')}${field('c', 'Carbs (g)', '0')}${field('f', 'Fat (g)', '0')}${field('b', 'Fibre (g)', '0')}${field('kcal', 'Calories (optional)', 'Auto')}
    <label>1 piece weighs (g)<input class="input num" name="piece" inputmode="decimal" autocomplete="off" placeholder="Optional" value="${food?.units?.piece ? fmt(food.units.piece) : ''}"></label></div>
    <p class="err" role="alert" hidden></p><div class="btn-row">${food ? '<button type="button" class="btn danger" id="del">Delete</button>' : ''}<button class="btn">Save food</button></div></form>`);
  const form = $('form', sheet);
  form.onsubmit = e => {
    e.preventDefault();
    const get = k => { const s = form.elements[k].value.trim().replace(',', '.'); return s === '' ? null : Number(s); };
    const name = form.elements.name.value.trim();
    const n = { kcal: get('kcal'), p: get('p') ?? 0, c: get('c') ?? 0, f: get('f') ?? 0, b: get('b') ?? 0 }, piece = get('piece');
    const bad = !name ? 'Give the food a name.' : [...Object.values(n), piece].some(x => x !== null && !(x >= 0)) ? 'Use numbers only, like 12.5.'
      : n.p + n.c + n.f > 100.5 ? 'Protein, carbs and fat add up to more than 100 g. Enter values per 100 g.' : n.b > n.c && n.c > 0 ? 'Fibre is part of carbs, so it can’t be higher than carbs.'
        : n.kcal > 900 ? 'Calories can’t be more than 900 per 100 g.' : piece > MAX_GRAMS ? 'That piece weight looks too high.' : n.p + n.c + n.f + n.b + (n.kcal || 0) === 0 ? 'Enter at least one value.' : '';
    if (bad) { const p = $('.err', sheet); p.textContent = bad; p.hidden = false; return; }
    n.kcal ??= Math.round(n.p * 4 + Math.max(0, n.c - n.b) * 4 + n.b * 2 + n.f * 9);
    saveCustom({ id: food?.id || 'my-' + store.uid(), name, cat: 'custom', custom: true, aliases: [], n, units: { ...(piece ? { piece } : {}), ...(food?.units?.serving ? { serving: food.units.serving } : {}) } }, query);
    closeSheet(); render(); toast(`${name} saved`);
  };
  if (food) $('#del', sheet).onclick = () => { state.custom = state.custom.filter(f => f.id !== food.id); state.customGone[food.id] = store.stamp(food.m); refreshFoods(); persist(); closeSheet(); render(); toast(`Deleted ${food.name}`, 'Undo', () => { saveCustom(food); render(); }); };
}

function onlineSheet(query = '') {
  openSheet('Packaged foods', `<form class="search">${icon('search')}<input class="input" style="background:var(--fill);box-shadow:none" name="q" type="search" enterkeyhint="search" autocomplete="off" aria-label="Search packaged foods" placeholder="Brand or product name" value="${esc(query)}"></form><div id="res" aria-live="polite"></div><p class="note">Results come from Open Food Facts, a public database. Only your search words are sent. Check the values against the pack.</p>`);
  const res = $('#res', sheet), form = $('form', sheet);
  let ctrl;
  const run = async () => {
    const q = form.elements.q.value.trim();
    if (!q) return;
    ctrl?.abort();
    const mine = ctrl = new AbortController();
    const timer = setTimeout(() => mine.abort('timeout'), 12000);
    res.innerHTML = '<div class="spin" role="status" aria-label="Searching"></div>';
    try {
      const r = await fetch(`https://search.openfoodfacts.org/search?${new URLSearchParams({ q, page_size: 30, fields: 'code,product_name,brands,nutriments' })}`, { signal: mine.signal });
      if (!r.ok) throw new Error(r.status);
      const { hits = [] } = await r.json();
      if (mine !== ctrl || !res.isConnected) return;
      const g = (h, k) => { const x = h.nutriments?.[k + '_100g']; return Number.isFinite(+x) && x !== null && x !== '' ? +x : null; };
      const foods = hits.map(h => {
        const p = g(h, 'proteins'), c = g(h, 'carbohydrates'), f = g(h, 'fat'), b = g(h, 'fiber') ?? 0;
        if (!h.product_name || p === null || c === null || f === null || p < 0 || c < 0 || f < 0 || b < 0 || p + c + f > 105) return null;
        const brand = String([h.brands].flat()[0] || '').replace(/^\w\w:/, '');
        const base = String(h.product_name);
        return { id: 'off-' + h.code, name: (brand && !base.toLowerCase().includes(brand.toLowerCase()) ? `${brand} ${base}` : base).slice(0, 80), cat: 'custom', custom: true, aliases: [], n: { kcal: g(h, 'energy-kcal') ?? Math.round(p * 4 + c * 4 + f * 9), p, c, f, b }, units: {} };
      }).filter(Boolean).slice(0, 15);
      res.innerHTML = foods.length ? foods.map((f, i) => `<button type="button" class="row" data-i="${i}" style="padding-inline:0"><span class="t"><b>${esc(f.name)}</b><small class="num">P ${r1(f.n.p)} · C ${r1(f.n.c)} · F ${r1(f.n.f)} · Fibre ${r1(f.n.b)} g</small></span><span class="end num">${r0(f.n.kcal)}<small>kcal / 100 g</small></span></button>`).join('') : '<p class="empty"><b>No products found</b>Try a shorter name, or add the food yourself.</p>';
      $$('.row', res).forEach(b => {
        b.onclick = () => { const f = foods[b.dataset.i]; saveCustom(f, screen === 'home' ? query : ''); render(); if (screen === 'home' && query) { closeSheet(); toast('Saved to your foods'); } else foodSheet({ food: f }); };
      });
    } catch (err) {
      if (mine !== ctrl || !res.isConnected) return;
      res.innerHTML = `<p class="empty"><b>Search didn’t work</b>${navigator.onLine ? 'The food database isn’t responding. Try again in a moment.' : 'You’re offline. Connect to the internet and try again.'}</p>`;
    } finally { clearTimeout(timer); }
  };
  form.onsubmit = e => { e.preventDefault(); form.elements.q.blur(); run(); };
  run();
}

/* ---------- nutrition label photos ---------- */
const photo = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*', hidden: true, id: 'label-photo' });
document.body.append(photo);
let photoUrl = '', scanning = 0;
const pickLabel = () => { photo.value = ''; photo.click(); };
photo.onchange = () => { if (photo.files[0]) scanSheet(photo.files[0]); };

async function scanSheet(file) {
  const mine = ++scanning;
  URL.revokeObjectURL(photoUrl);
  photoUrl = URL.createObjectURL(file);
  openSheet('Reading the label', `<div class="scan"><img alt="Your label photo"><i></i></div><div class="thin scan-bar"><i style="width:2%"></i></div><p class="note" role="status">The photo is read on this device and isn’t uploaded. The first scan takes longer because the reader has to download (about 6 MB).</p>`);
  const img = $('.scan img', sheet), here = () => mine === scanning && sheet.open && img.isConnected;
  img.src = photoUrl;
  const fail = (title, text) => {
    if (!here()) return;
    openSheet(title, `<p class="muted">${text}</p><div class="btn-row"><button type="button" class="btn soft" id="by-hand">Type the values</button><button type="button" class="btn" id="again">${icon('scan')}Try another photo</button></div>`);
    $('#again', sheet).onclick = pickLabel;
    $('#by-hand', sheet).onclick = () => checkLabel({ n: { kcal: null, p: null, c: null, f: null, b: null }, per: 100, serving: null, unit: 'g', typed: true });
  };
  try { await img.decode(); } catch { return fail('Can’t open this photo', 'Choose a JPG or PNG photo of the label.'); }
  try {
    const { scan } = await import('./scan.js');
    const r = await scan(img, p => { if (here()) $('.scan-bar i', sheet).style.width = Math.round(p * 100) + '%'; });
    if (!here()) return;
    if (Object.values(r.n).filter(v => v !== null).length < 2) return fail('Couldn’t read the label', 'Take the photo straight on, in good light, with the nutrition table filling the picture.');
    if (r.sure) labelAmount(r); else checkLabel(r);
  } catch { fail('Couldn’t read the label', navigator.onLine ? 'The label reader didn’t start. Try again in a moment.' : 'The first scan needs the internet to download the reader. After that it works offline.'); }
}

/** Shows what was read so it can be corrected. Comes first whenever the reading is doubtful. */
function checkLabel(r) {
  let per = r.per || 100;
  const missing = ['kcal', 'p', 'c', 'f', 'b'].some(k => r.n[k] === null);
  const field = ([k, label]) => `<label>${label} (${unitOf(k)})<input class="input num ${!r.typed && (r.n[k] === null || r.doubt?.includes(k)) ? 'ask' : ''}" name="${k}" inputmode="decimal" autocomplete="off" placeholder="${k === 'b' ? '0' : 'Not found'}" value="${r.n[k] === null ? '' : fmt(r.n[k])}"></label>`;
  openSheet('Check the label', `${r.typed ? '' : `<div class="scan small"><img src="${photoUrl}" alt="Your label photo"></div>`}<form><p class="muted" style="font-size:14px">${r.typed ? 'Copy the values from the pack.' : r.sure ? 'Change anything that doesn’t match the pack.' : missing ? 'Some values couldn’t be read. Fill in the highlighted ones from the pack.' : 'Please compare the highlighted values with the pack. They may have been misread.'}</p>
    <div class="seg" role="radiogroup" aria-label="Values are for"><button type="button" role="radio" data-per="100">Per 100 ${r.unit}</button><button type="button" role="radio" data-per="serving">Per serving</button></div>
    <div class="grid2"><label class="wide" id="serv">One serving (${r.unit})<input class="input num" name="serving" inputmode="decimal" autocomplete="off" placeholder="e.g. 30" value="${r.serving ? fmt(r.serving) : ''}"></label>${ALL.map(field).join('')}</div>
    <p class="err" role="alert" hidden></p><div class="btn-row"><button class="btn">Next</button></div></form>`);
  const form = $('form', sheet), err = $('.err', sheet);
  let warned = '';
  const setPer = () => { $$('[data-per]', sheet).forEach(b => b.setAttribute('aria-checked', String(b.dataset.per === String(per)))); };
  $$('[data-per]', sheet).forEach(b => { b.onclick = () => { per = b.dataset.per === '100' ? 100 : 'serving'; setPer(); }; });
  setPer();
  form.oninput = () => { err.hidden = true; };
  form.onsubmit = e => {
    e.preventDefault();
    const get = k => { const s = form.elements[k].value.trim().replace(',', '.'); return s === '' ? null : Number(s); };
    const n = Object.fromEntries(ALL.map(([k]) => [k, get(k)])), serving = get('serving'), size = per === 100 ? 100 : serving;
    const say = text => { err.textContent = text; err.hidden = false; err.scrollIntoView({ block: 'nearest' }); };
    if ([...Object.values(n), serving].some(x => x !== null && !(x >= 0))) return say('Use numbers only, like 12.5.');
    if (per === 'serving' && !(serving > 0 && serving <= MAX_GRAMS)) return say(`Enter the weight of one serving in ${r.unit}.`);
    const lost = ['p', 'c', 'f'].filter(k => n[k] === null).map(k => ({ p: 'protein', c: 'carbs', f: 'fat' })[k]);
    if (lost.length) return say(`Enter the ${lost.join(', ')}. Type 0 if the pack says none.`);
    n.b ??= 0;
    n.kcal ??= Math.round(n.p * 4 + n.c * 4 + n.f * 9);
    if (n.p + n.c + n.f > size * 1.05) return say(`Protein, carbs and fat add up to more than ${fmt(size)} ${r.unit}. Check the numbers, and whether they are per 100 ${r.unit} or per serving.`);
    if (n.kcal > size * 9.2) return say('The calories look too high. Use kcal, not kJ.');
    // Some foods are genuine exceptions (sweeteners, alcohol), so this warns once and then lets it through.
    const now = JSON.stringify([n, per, serving]);
    if (!addsUp(n) && warned !== now) { warned = now; return say('The calories don’t match the protein, carbs and fat. Check the numbers, or tap Next again if they match the pack.'); }
    labelAmount({ ...r, n, per, serving: serving || null, doubt: [], sure: true });
  };
}

/** Asks how much will be eaten, then shows the result. */
function labelAmount(r) {
  const key = selected, size = r.per === 100 ? 100 : r.serving, per100 = scale(r.n, 1e4 / size), u = r.unit;
  let grams = 0, label = '';
  openSheet('How much will you have?', `<form><label class="amount"><input id="g" inputmode="decimal" autocomplete="off" aria-label="Amount in ${u === 'ml' ? 'millilitres' : 'grams'}" placeholder="0"><span>${u}</span></label>
    <div class="wrap">${r.serving ? [1, 2].map(x => `<button type="button" class="chip" data-g="${r.serving * x}" data-l="${x} serving${x > 1 ? 's' : ''}">${x} serving${x > 1 ? 's' : ''} · ${fmt(r.serving * x)} ${u}</button>`).join('') : `<button type="button" class="chip" data-g="50">50 ${u}</button>`}<button type="button" class="chip" data-g="100">100 ${u}</button></div>
    <div id="live" aria-live="polite"></div>
    <label class="name">Food name (optional)<input class="input" name="name" maxlength="60" autocomplete="off" placeholder="Name it to find it again later"></label>
    <div class="from"><p class="num"><b>On the label, per ${fmt(size)} ${u}</b><br>${r0(r.n.kcal)} kcal · Protein ${r1(r.n.p)} · Carbs ${r1(r.n.c)} · Fat ${r1(r.n.f)} · Fibre ${r1(r.n.b)} g</p><button type="button" class="link" id="fix">Change</button></div>
    <div class="btn-row"><button class="btn" id="ok">Add to ${key === todayKey() ? 'today' : esc(dayName(key))}</button></div></form>`);
  const input = $('#g', sheet), form = $('form', sheet);
  const live = () => {
    const ok = grams > 0 && grams <= MAX_GRAMS, n = scale(per100, ok ? grams : 0);
    $('#ok', sheet).disabled = !ok;
    $('#live', sheet).innerHTML = ok ? `<p class="kcal-big num">${r0(n.kcal)} <small>kcal</small></p>${quad(n)}` : `<p class="hint" style="text-align:center">${grams ? `Enter an amount up to ${MAX_GRAMS} ${u}` : 'Enter the amount, or tap one above'}</p>`;
  };
  input.oninput = () => { grams = parseFloat(input.value.replace(',', '.')) || 0; label = ''; live(); };
  input.onfocus = () => input.select();
  $$('[data-g]', sheet).forEach(b => { b.onclick = () => { grams = +b.dataset.g; label = b.dataset.l || ''; input.value = fmt(grams); live(); }; });
  $('#fix', sheet).onclick = () => checkLabel(r);
  form.onsubmit = e => {
    e.preventDefault();
    if (!(grams > 0 && grams <= MAX_GRAMS)) return;
    const name = form.elements.name.value.trim();
    const food = { id: 'my-' + store.uid(), name: name || 'Scanned food', cat: 'custom', custom: true, aliases: [], n: per100, units: r.serving ? { serving: r.serving } : {} };
    if (name) saveCustom(food);
    closeSheet();
    commit([makeEntry(food, grams, label || (u === 'ml' ? `${fmt(grams)} ml` : ''))]);
  };
  live();
}

/* ---------- foods ---------- */
let foodQuery = '';
function renderFoods() {
  const el = $('#foods');
  el.innerHTML = `<h1>Foods</h1><div class="search">${icon('search')}<input class="input" type="search" id="fq" placeholder="Search ${allFoods.length} foods" aria-label="Search foods" autocomplete="off" enterkeyhint="search" value="${esc(foodQuery)}"></div>
    <div class="foods-actions"><button type="button" class="chip" id="f-new">${icon('plus')}New food</button><button type="button" class="chip" id="f-online">${icon('globe')}Packaged foods</button><button type="button" class="chip" id="f-scan">${icon('scan')}Scan label</button></div><div id="flist"></div>`;
  const row = f => `<button type="button" class="row" data-id="${esc(f.id)}"><span class="emoji">${emojiOf(f)}</span><span class="t"><b>${esc(f.name)}</b><small class="num">C ${r1(f.n.c)} · F ${r1(f.n.f)} · Fibre ${r1(f.n.b)} g</small></span><span class="end num">${r1(f.n.p)} g protein<small>${r0(f.n.kcal)} kcal</small></span></button>`;
  const draw = () => {
    const block = (title, list, extra = '') => list.length ? `<div class="section-head"><h2>${title}</h2>${extra}</div><div class="card list">${list.map(row).join('')}</div>` : '';
    const hits = searchFoods(foodQuery, allFoods, 40).map(m => m.food);
    $('#flist').innerHTML = foodQuery.trim()
      ? block('Results', hits, '<span class="muted">per 100 g</span>') || `<div class="card empty"><b>No match for “${esc(foodQuery)}”</b>Add it as a new food, or search packaged foods.</div>`
      : block('My foods', state.custom, '<button type="button" class="link" id="f-edit">Edit</button>') + block('All foods', [...FOODS].sort((a, b) => a.name.localeCompare(b.name)), '<span class="muted">per 100 g</span>');
    $$('#flist .row').forEach(b => { b.onclick = () => foodSheet({ food: allFoods.find(f => f.id === b.dataset.id) }); });
    const edit = $('#f-edit');
    if (edit) edit.onclick = () => {
      openSheet('Edit my foods', `<div class="list">${state.custom.map(f => `<button type="button" class="row" style="padding-inline:0" data-id="${esc(f.id)}"><span class="t"><b>${esc(f.name)}</b></span>${icon('right')}</button>`).join('')}</div>`);
      $$('.row', sheet).forEach(b => { b.onclick = () => customSheet(state.custom.find(f => f.id === b.dataset.id)); });
    };
  };
  $('#fq').oninput = e => { foodQuery = e.target.value; draw(); };
  $('#f-new').onclick = () => customSheet(null, foodQuery.trim());
  $('#f-scan').onclick = () => pickLabel();
  $('#f-online').onclick = () => onlineSheet(foodQuery.trim());
  draw();
}

/* ---------- progress ---------- */
let metric = 'p', range = 7;
function renderStats() {
  const today = todayKey(), t = myTargets();
  const days = Array.from({ length: range }, (_, i) => { const key = shift(today, i - range + 1), { entries } = dayOf(key); return { key, logged: entries.length > 0, n: sum(entries) }; });
  const logged = days.filter(d => d.logged);
  const avg = k => logged.length ? logged.reduce((s, d) => s + d.n[k], 0) / logged.length : 0;
  let streak = 0;
  for (let k = dayOf(today).entries.length ? today : shift(today, -1); dayOf(k).entries.length; k = shift(k, -1)) streak++;
  const label = ALL.find(([k]) => k === metric)[1], u = unitOf(metric);
  const max = Math.max(t[metric], ...days.map(d => d.n[metric])) * 1.12;
  $('#stats').innerHTML = `<h1>Progress</h1>
    <div class="seg" role="group" aria-label="Period">${[7, 30].map(r => `<button type="button" data-r="${r}" aria-pressed="${r === range}">${r} days</button>`).join('')}</div>
    <div class="card chart-card"><div class="quick" style="margin-top:0;margin-bottom:20px" role="group" aria-label="Nutrient">${ALL.map(([k, l]) => `<button type="button" class="chip" data-m="${k}" aria-pressed="${k === metric}">${l}</button>`).join('')}</div>
      <div class="figure num"><div><span class="muted">Daily average</span><div class="v">${metric === 'kcal' ? r0(avg(metric)) : r1(avg(metric))} <small>${u}</small></div></div><span class="muted" style="text-align:right">${logged.length} of ${range}<br>days logged</span></div>
      <div class="chart"><div class="plot"><div class="goal" style="bottom:${t[metric] / max * 100}%"><em class="num">Target ${r0(t[metric])} ${u}</em></div>${days.map((d, i) => {
    const date = dateOf(d.key), show = range === 7 || (range - 1 - i) % 7 === 0;
    return `<button type="button" class="col" data-i="${i}" aria-label="${dayName(d.key)}: ${d.logged ? `${r1(d.n[metric])} ${u}` : 'nothing logged'}">${d.logged ? `<i style="height:${Math.max(1, d.n[metric] / max * 100)}%;background:var(--${metric})"></i>` : ''}${show ? `<span>${range === 7 ? date.toLocaleDateString('en-GB', { weekday: 'short' }) : date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>` : ''}</button>`;
  }).join('')}</div><div class="tip num" hidden></div></div></div>
    <div class="tiles">${[['p', 'Protein'], ['b', 'Fibre']].map(([k, l]) => { const hit = logged.filter(d => d.n[k] >= t[k]).length; return `<div class="card macro num"><header>${l} target met${orb(k, k, 'sm')}</header><div class="v">${hit} <small>of ${logged.length} days</small></div></div>`; }).join('')}
      <div class="card macro num" style="grid-column:1/-1"><header>Logging streak${orb('flame', 'c', 'sm')}</header><div class="v">${streak} <small>day${streak === 1 ? '' : 's'} in a row</small></div></div></div>
    <details class="card"><summary>Daily history</summary><div class="scroll"><table><thead><tr><th>Day</th>${ALL.map(([k, l]) => `<th>${k === 'kcal' ? 'kcal' : l}</th>`).join('')}</tr></thead><tbody>${[...logged].reverse().map(d => `<tr><td><button type="button" class="link" data-open="${d.key}">${dayName(d.key)}</button></td>${ALL.map(([k]) => `<td>${k === 'kcal' ? r0(d.n[k]) : r1(d.n[k])}</td>`).join('')}</tr>`).join('') || '<tr><td colspan="6">Nothing logged in this period</td></tr>'}</tbody></table></div></details>`;
  const el = $('#stats');
  const keep = fn => { const y = scrollY, x = $('.quick', el).scrollLeft; fn(); renderStats(); scrollTo(0, y); $('.quick', el).scrollLeft = x; };
  $$('[data-r]', el).forEach(b => { b.onclick = () => keep(() => { range = +b.dataset.r; }); });
  $$('[data-m]', el).forEach(b => { b.onclick = () => keep(() => { metric = b.dataset.m; }); });
  $$('[data-open]', el).forEach(b => { b.onclick = () => { selected = b.dataset.open; go('home'); }; });
  const tip = $('.tip', el), chart = $('.chart', el);
  $$('.col', el).forEach(c => {
    const on = () => {
      const d = days[c.dataset.i];
      tip.hidden = false; tip.textContent = `${dayName(d.key)} · ${d.logged ? `${metric === 'kcal' ? r0(d.n.kcal) : r1(d.n[metric])} ${u}` : 'not logged'}`;
      const half = tip.offsetWidth / 2;
      tip.style.left = Math.min(Math.max(c.offsetLeft + c.offsetWidth / 2, half), chart.clientWidth - half) + 'px';
    };
    c.onpointerenter = c.onfocus = c.onclick = on;
    c.onpointerleave = e => { if (e.pointerType === 'mouse') tip.hidden = true; };
    c.onblur = () => { tip.hidden = true; };
  });
}

/* ---------- profile ---------- */
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; if (screen === 'me' && state.profile) render(); });
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function renderMe() {
  const p = state.profile, t = myTargets();
  const value = { name: p.name || 'Not set', gender: GENDER[p.gender].label, age: `${p.age} years`, height: `${p.ft} ft ${p.inch} in`, weight: `${fmt(p.kg)} kg`, activity: ACTIVITY[p.activity].label, goal: GOAL[p.goal].label };
  const colors = { name: 'green', gender: 'f', age: 'b', height: 'p', weight: 'c', activity: 'green', goal: 'b' };
  const line = (id, ic, color, title, sub, cls = '') => `<button type="button" class="row ${cls}" id="${id}">${orb(ic, color)}<span class="t"><b>${title}</b><small style="white-space:normal">${sub}</small></span></button>`;
  $('#me').innerHTML = `<h1>Profile</h1><div class="card me-card"><span class="avatar">${p.name ? esc([...p.name][0].toUpperCase()) : icon('user')}</span><div><b>${esc(p.name || 'Your profile')}</b><span class="muted num">BMI ${fmt(Math.round(bmi(p) * 10) / 10)}</span></div></div>
    <div class="section-head"><h2>Daily targets</h2></div><div class="card plan"><div class="v num">${r0(t.kcal)} <small>kcal</small></div>${quad(t)}</div>${planNote(t)}
    <div class="section-head"><h2>Your details</h2></div><div class="card list">${Object.entries(STEPS).map(([k, s]) => `<button type="button" class="row" data-step="${k}">${orb(s.icon, colors[k])}<span class="t"><b>${s.label}</b></span><span class="muted num">${esc(value[k])}</span>${icon('right')}</button>`).join('')}</div>
    <div class="section-head"><h2>App and data</h2></div><div class="card list">${cloud.enabled ? account() : ''}${installed() ? '' : line('m-install', 'phone', 'green', 'Install app', 'Full screen, works offline')}${line('m-out', 'out', 'p', 'Save a backup', 'Download everything as one file')}${line('m-in', 'in', 'f', 'Restore a backup', 'Adds it to what is already here')}${line('m-erase', 'trash', 'b', 'Erase everything', 'Deletes your profile and history', 'red')}${cloud.user() ? line('m-logout', 'back', 'f', 'Log out', 'Your food log stays in your account') : ''}</div>
    <input type="file" id="m-file" accept=".json,application/json" hidden><p class="note">${cloud.user() ? 'Your food log is saved in your account and on this device, so it also works offline. Log in with the same Google account on any phone or PC to see it there.' : `Your data is saved only in this browser on this device. ${cloud.enabled ? 'Log in to keep it in your account and see it on your other devices.' : 'It does not sync on its own: to move it to another phone or PC, save a backup here and restore it there.'}`} Food values are typical averages and vary by brand and recipe.</p>`;
  $$('[data-step]', $('#me')).forEach(b => { b.onclick = () => editStep(b.dataset.step); });
  if ($('#m-install')) $('#m-install').onclick = install;
  if ($('#m-account')) $('#m-account').onclick = () => { if (cloud.user() && !cloud.user().expired) syncNow(true); else cloud.signIn(); };
  if ($('#m-logout')) $('#m-logout').onclick = logOut;
  $('#m-out').onclick = backup;
  $('#m-in').onclick = () => $('#m-file').click();
  $('#m-file').onchange = async e => {
    const file = e.target.files[0];
    if (!file) return;
    try {
      const raw = JSON.parse(await file.text());
      if (!raw || typeof raw.days !== 'object' || !('profile' in raw)) throw new Error('not a backup');
      state = store.restore(state, raw); refreshFoods(); persist(); render(); toast('Backup restored');
    } catch { toast('That file isn’t a NutriLog backup'); }
    e.target.value = '';
  };
  $('#m-erase').onclick = () => {
    openSheet('Erase everything?', `<p class="muted">This deletes your profile, your own foods and every day you have logged${cloud.user() ? ', on all your devices' : ' on this device'}. It can’t be undone. Save a backup first if you might want it later.</p><div class="btn-row"><button type="button" class="btn soft" data-no>Cancel</button><button type="button" class="btn danger" data-yes>Erase</button></div>`);
    $('[data-no]', sheet).onclick = closeSheet;
    $('[data-yes]', sheet).onclick = () => { resetScreen(cloud.user() ? store.wipe(state) : store.erase()); if (cloud.user()) persist(); closeSheet(); startOnboarding(); };
  };
}
function editStep(step) {
  const d = { ...state.profile };
  openSheet(STEPS[step].label, `<form>${stepBody(step, d)}<button class="btn">Save</button></form>`);
  bindStep(sheet, step, d);
  $('form', sheet).onsubmit = e => {
    e.preventDefault();
    state.profile = { ...d, m: store.stamp(state.profile?.m) };
    const day = state.days[todayKey()];
    if (day) setTargets(day);
    persist(); closeSheet(); render(); toast(step === 'name' ? 'Saved' : 'Saved. Your targets are up to date.');
  };
}
async function install() {
  if (installEvent) { installEvent.prompt(); await installEvent.userChoice; installEvent = null; return; }
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  openSheet('Install app', ios
    ? '<p>1. In Safari, tap the <b>Share</b> button.</p><p class="after">2. Choose <b>Add to Home Screen</b>, then tap <b>Add</b>.</p><p class="note">Do this before you log much food: the Home Screen app keeps its own separate data. ' + (cloud.enabled ? 'Log in there with the same Google account and your food log will appear.' : 'To carry over what you have, save a backup first and restore it there.') + '</p>'
    : '<p>Open your browser’s menu and choose <b>Install app</b> or <b>Add to Home screen</b>. In Chrome and Edge on a PC, there is also an install icon in the address bar.</p>');
}
async function backup() {
  const name = `nutrilog-backup-${todayKey()}.json`;
  const file = new File([JSON.stringify(state, null, 1)], name, { type: 'application/json' });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file); a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('Backup saved to your downloads');
}

/* ---------- account and sync ---------- */
let syncState = { at: 0, problem: '' }, syncTimer;
const PROBLEMS = { offline: 'Saved here. Will sync when you’re online', login: 'Log in again to keep syncing', denied: 'This account no longer has access. Saved on this device only', other: 'Sync had a problem. Will try again' };
function account() {
  const u = cloud.user();
  const sub = !u ? 'See your food log on your phone and PC' : u.expired ? PROBLEMS.login : syncState.problem ? PROBLEMS[syncState.problem] : syncState.at ? 'Synced. Tap to sync now' : 'Syncing…';
  return `<button type="button" class="row" id="m-account">${orb(u ? 'check' : 'user', 'green')}<span class="t"><b>${esc(u ? u.email : 'Log in with Google')}</b><small id="sync-note" style="white-space:normal">${sub}</small></span></button>`;
}
/** Stores what came from another device, without disturbing anything being typed. */
function takeSynced(next) {
  state = next; refreshFoods();
  if (!store.save(state)) toast('Could not save. Browser storage is full or turned off.');
  const onboarding = !$('#onboard').hidden;
  if (onboarding !== !state.profile) { if (sheet.open) closeSheet(); if (!signingIn) route(); return; }
  if (onboarding || sheet.open || document.activeElement?.closest?.('#foods')) return;
  const y = scrollY; render(); scrollTo(0, y);
}
async function syncNow(tell = false) {
  clearTimeout(syncTimer);
  if (!cloud.user() || cloud.user().expired) return;
  try { await cloud.sync(() => state, takeSynced); syncState = { at: Date.now(), problem: '' }; if (tell) toast('Everything is up to date'); } catch (e) {
    syncState.problem = PROBLEMS[e.code] ? e.code : 'other';
    if (tell) toast(PROBLEMS[syncState.problem]);
  }
  const row = $('#m-account');
  if (row && !$('#me').hidden) { row.outerHTML = account(); $('#m-account').onclick = () => { if (cloud.user() && !cloud.user().expired) syncNow(true); else cloud.signIn(); }; }
}
function syncSoon() { if (cloud.user()) { clearTimeout(syncTimer); syncTimer = setTimeout(syncNow, 1200); } }
function resetScreen(next) { state = next; refreshFoods(); selected = todayKey(); shown = { kcal: 0, p: 0, c: 0, f: 0, b: 0 }; meal.value = ''; picks = {}; }
async function logOut() {
  toast('Saving your log to your account…');
  await syncNow();
  hideToast();
  const unsaved = cloud.pending(state);
  openSheet('Log out?', `<p class="muted">${unsaved ? '<b>Some recent changes have not reached your account yet.</b> If you log out now they will be lost. Connect to the internet and try again, or save a backup first.' : 'Your food log is safe in your account. It will be removed from this device until you log in again.'}</p><div class="btn-row"><button type="button" class="btn soft" data-no>Cancel</button><button type="button" class="btn ${unsaved ? 'danger' : ''}" data-yes>Log out${unsaved ? ' anyway' : ''}</button></div>`);
  $('[data-no]', sheet).onclick = closeSheet;
  $('[data-yes]', sheet).onclick = () => { cloud.signOut(); syncState = { at: 0, problem: '' }; resetScreen(store.erase()); closeSheet(); showLogin(); };
}
const GOOGLE = '<svg viewBox="0 0 48 48" aria-hidden="true" style="stroke:none"><path fill="#EA4335" d="M24 9.500c3.540 0 6.710 1.220 9.210 3.600l6.850-6.850C35.900 2.380 30.470 0 24 0 14.620 0 6.510 5.380 2.560 13.220l7.980 6.190C12.430 13.720 17.740 9.500 24 9.500z"/><path fill="#4285F4" d="M46.980 24.550c0-1.570-.15-3.090-.38-4.550H24v9.020h12.940c-.58 2.960-2.260 5.480-4.780 7.180l7.730 6c4.510-4.180 7.090-10.360 7.090-17.650z"/><path fill="#FBBC05" d="M10.530 28.590c-.48-1.450-.76-2.990-.76-4.590s.27-3.140.76-4.590l-7.980-6.190C.92 16.460 0 20.120 0 24c0 3.880.92 7.540 2.560 10.780l7.970-6.190z"/><path fill="#34A853" d="M24 48c6.480 0 11.930-2.130 15.890-5.810l-7.730-6c-2.150 1.450-4.920 2.300-8.160 2.300-6.260 0-11.570-4.220-13.470-9.910l-7.980 6.190C6.510 42.620 14.620 48 24 48z"/></svg>';
function showLogin(problem = '') {
  const el = $('#onboard'), kept = !!state.profile;
  $('#app').hidden = true; el.hidden = false; setTheme('#eef6ef');
  el.innerHTML = `<div class="ob-body login"><img src="icons/icon-192.png" width="96" height="96" alt=""><h1>NutriLog</h1><p class="sub">Log in once and your food log stays the same on your phone and PC</p>${problem ? `<p class="err" role="alert">${esc(problem)}</p>` : ''}</div>
    <div class="ob-foot"><button type="button" class="btn google" id="login">${GOOGLE}Continue with Google</button>${kept ? '<button type="button" class="btn plain" id="later">Not now</button>' : ''}<p class="note">${kept ? 'The food you have already logged on this device will be added to your account.' : 'Your profile and food log are stored in your account. Only you can see them in the app.'}</p></div>`;
  $('#login').onclick = () => { $('#login').disabled = true; cloud.signIn(); };
  if (kept) $('#later').onclick = showApp;
}
addEventListener('pageshow', e => { if (e.persisted && $('#login')) $('#login').disabled = false; }); // came back with the browser's Back button
function route() {
  if (!cloud.enabled || cloud.user()) { if (!state.profile) startOnboarding(); else if ($('#app').hidden) showApp(); else render(); } else showLogin();
}
let signingIn = false;
async function firstSync() {
  signingIn = true;
  const el = $('#onboard');
  $('#app').hidden = true; el.hidden = false;
  el.innerHTML = '<div class="ob-body login"><div class="spin" role="status"></div><h1>Getting your food log</h1></div>';
  try { await cloud.sync(() => state, takeSynced); syncState = { at: Date.now(), problem: '' }; route(); } catch (e) {
    if (e.code === 'denied') { const { email } = cloud.user(); cloud.signOut(); showLogin(`${email} hasn’t been given access yet. Ask the app’s owner to add it.`); } else {
      el.innerHTML = '<div class="ob-body login"><h1>Couldn’t load your food log</h1><p class="sub">Check your internet connection and try again.</p></div><div class="ob-foot"><button type="button" class="btn" id="retry">Try again</button></div>';
      $('#retry').onclick = firstSync;
    }
  } finally { signingIn = false; }
}

/* ---------- start ---------- */
function checkDate() { // a new day starts while the app stays open
  const now = todayKey();
  if (now === knownToday || !state.profile) return;
  if (selected === knownToday) selected = now;
  knownToday = now;
  if (!sheet.open) render();
}
setInterval(checkDate, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDate(); syncNow(); });
addEventListener('online', () => syncNow());
setInterval(() => { if (!document.hidden) syncNow(); }, 45000);
store.onOtherTab(() => {
  state = store.load(); refreshFoods();
  if (sheet.open) closeSheet();
  route();
});

try {
  if (await cloud.finishSignIn()) await firstSync();
  // No profile yet could mean this device has not heard from the account, so ask it first.
  else if (cloud.user() && !state.profile) await firstSync();
  else { route(); syncNow(); }
} catch (e) { if (cloud.user()) { route(); toast(e.message); } else showLogin(e.code === 'offline' ? 'Could not reach Google. Check your internet connection and try again.' : e.message); }
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
