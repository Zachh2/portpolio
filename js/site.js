// Zachary Navea's portfolio. Plain JavaScript, no build step.
{
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const still = { value: calm };                 // shared with the 3D device: true stops everything that moves by itself
const wait = ms => new Promise(done => setTimeout(done, ms));
const near = (v, a, b) => Math.min(b, Math.max(a, v));

/* ---------- The classic 5 x 7 dot font of character screens ---------- */
const FONT = '000000000000005F00000007000700147F147F14242A7F2A12231308646236495620500008070300001C2241000041221C002A1C7F1C2A08083E08080080703000080808080800006060002010080402' +
'3E5149453E00427F400072494949462141494D331814127F1027454545393C4A49493141211109073649494936464949291E0000140000004034000000081422411414141414004122140802015909063E415D594E' +
'7C1211127C7F494949363E414141227F4141413E7F494949417F090909013E414151737F0808087F00417F41002040413F017F081422417F404040407F021C027F7F0408107F3E4141413E7F090909063E4151215E7F09192946' +
'264949493203017F01033F4040403F1F2040201F3F4038403F631408146303047804036159494D43007F4141410204081020004141417F040201020440404040400003070800' +
'20545478407F284444383844444428384444287F385454541800087E090218A4A49C787F0804047800447D40002040403D007F1028440000417F40007C047804787C080404783844444438FC1824241818242418FC7C08040408' +
'485454542404043F44243C4040207C1C2040201C3C4030403C44281028444C9090907C4464544C44000836410000007700000041360800' + '0201020402';
/** The lit dots of one character, as [column, row] pairs. */
const dotsOf = ch => {
  const n = ch.charCodeAt(0) - 32, i = n < 0 || n > 94 ? 0 : n, out = [];
  for (let c = 0; c < 5; c++) {
    const bits = parseInt(FONT.substr((i * 5 + c) * 2, 2), 16);
    for (let r = 0; r < 8; r++) if (bits >> r & 1) out.push([c, r]);
  }
  return out;
};
const linesOf = text => (typeof text === 'string' ? text.split('|') : text).concat('', '', '', '').slice(0, 4).map(l => l.slice(0, 20).padEnd(20));

/** A 20 x 4 blue character screen on its own canvas. */
function makeLcd(changed) {
  const U = 8, canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  canvas.width = 127 * U; canvas.height = 46 * U;
  const back = g.createLinearGradient(0, 0, canvas.width, canvas.height);
  back.addColorStop(0, '#2a22e8'); back.addColorStop(1, '#3f56ff');
  let text = '', seen = 0, tick = 0;
  function paint() {
    const off = new Path2D(), lit = new Path2D();
    for (let i = 0; i < 80; i++) {
      const x = 4 + i % 20 * 6, y = 4 + Math.floor(i / 20) * 10;
      for (let c = 0; c < 5; c++) for (let r = 0; r < 8; r++) off.rect((x + c) * U, (y + r) * U, U * .84, U * .84);
      if (i < seen) for (const [c, r] of dotsOf(text[i] || ' ')) lit.rect((x + c) * U, (y + r) * U, U * .84, U * .84);
    }
    g.fillStyle = back; g.fillRect(0, 0, canvas.width, canvas.height);
    g.fillStyle = 'rgba(255,255,255,.085)'; g.fill(off);
    g.shadowColor = 'rgba(190,205,255,.9)'; g.shadowBlur = U * 1.5; g.fillStyle = '#f4f7ff'; g.fill(lit); g.shadowBlur = 0;
    changed();
  }
  return { canvas, show(lines, atOnce) {
    const next = linesOf(lines).join('');
    if (next === text && seen >= 80) return;
    text = next; cancelAnimationFrame(tick);
    if (atOnce || still.value) { seen = 80; paint(); return; }
    seen = 0;
    const step = () => { seen += 5; paint(); if (seen < 80) tick = requestAnimationFrame(step); };
    step();
  } };
}

/* ---------- Hero: the keypad opens every part of the site ---------- */
const hero = $('.hero'), device = $('#device'), keys = $$('.key', device), rooms = $$('.room i'), motionKey = $('#motion');
const IDLE = 'Zachary Navea|Full-stack, AI-first|7 projects inside|Press any key';
let box = null, play = null;                   // the two 3D devices: hero, and the copy to type on
const lcd = makeLcd(() => box?.screen());
let chosen = null, heroInView = true, waitUntil = 0;
function choose(key) {
  if (key === chosen) return;
  chosen = key;
  lcd.show(key ? key.dataset.lcd : IDLE);
  const color = key?.dataset.c || '#b45cff';
  hero.style.setProperty('--c', color);
  box?.light(keys.indexOf(key), key?.dataset.tint || color);
  if (key?.dataset.room) rooms.forEach(r => r.classList.toggle('on', r.dataset.room === key.dataset.room));
}
lcd.show(IDLE, true);
const rest = ms => { waitUntil = Date.now() + ms; };
async function tap(target, i) { target?.press(i, true); await wait(170); target?.press(i, false); }
keys.forEach((k, i) => {
  k.addEventListener('pointerenter', e => { if (e.pointerType !== 'touch') { rest(6e4); choose(k); } });
  k.addEventListener('focus', () => { rest(6e4); choose(k); });
  k.addEventListener('pointerdown', () => box?.press(i, true));
});
addEventListener('pointerup', () => keys.forEach((k, i) => box?.press(i, false)));
addEventListener('pointercancel', () => keys.forEach((k, i) => box?.press(i, false)));
device.addEventListener('pointerleave', () => rest(3000));
device.addEventListener('focusout', e => { if (!device.contains(e.relatedTarget)) rest(3000); });
addEventListener('pointermove', e => {
  if (e.pointerType === 'touch') return;
  const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1;
  if (heroInView) box?.aim(x, y);
  play?.aim(x, y);
}, { passive: true });
const heroWatch = new IntersectionObserver(([e]) => { heroInView = e.isIntersecting; if (heroInView) buildHero(); }); heroWatch.observe(hero);

// Left alone, the device presses its own project keys, one after another.
const projectKeys = keys.filter(k => k.dataset.room);
let turn = 0;
setInterval(() => {
  if (still.value || Date.now() < waitUntil || home.hidden || document.hidden || !heroInView || !box) return;
  const k = projectKeys[turn++ % projectKeys.length];
  tap(box, keys.indexOf(k)); choose(k);
}, 3400);

function setStill(on) {
  still.value = on;
  document.documentElement.classList.toggle('still', on);
  motionKey.setAttribute('aria-pressed', on);
  $$('.pic.in video').forEach(v => on ? v.pause() : v.play().catch(() => {}));
  lcd.show(on ? '* Motion is off.|Press * again|to start it.|' : '* Motion is on.|Press * again|to stop it.|', true);
  box?.wake(); play?.wake();
}
motionKey.addEventListener('click', () => setStill(!still.value));

/* ---------- 3D: a still picture is shown until this is ready, and stays if it can't run ---------- */
async function build3d(stage, screen, buttons) {
  await Promise.race([document.fonts.load('800 40px "Mona Sans"'), wait(2500)]);
  const canvas = $('canvas', stage);
  const made = window.EdithDevice.start({ canvas, lcd: screen.canvas, still,
    keys: buttons.map(el => ({ cap: el.dataset.cap, label: el.dataset.label, red: el.classList.contains('red'), el })) });
  // From now on the 3D device decides where the links are.
  const show = () => stage.classList.add('gl', 'drawn');
  made.ready.then(show);
  // If the graphics card drops the drawing, the still picture comes back until it is redrawn.
  canvas.addEventListener('webglcontextlost', () => { stage.classList.remove('gl', 'drawn'); buttons.forEach(el => { el.style.cssText = ''; }); });
  canvas.addEventListener('webglcontextrestored', () => { made.restore(); show(); });
  return made;
}
const device3d = new Promise(ok => { if (window.EdithDevice) ok(); else addEventListener('edith-device', ok, { once: true }); });
let heroBuilt = false;                          // built the first time it is on screen, not behind a project page
async function buildHero() {
  if (heroBuilt) return;
  heroBuilt = true;
  await device3d;
  try { box = await build3d(device, lcd, keys); box.light(keys.indexOf(chosen), chosen?.dataset.tint || chosen?.dataset.c || '#b45cff'); } catch { box = null; }
}

/* ---------- Living pictures: they only move while you can see them ---------- */
const cases = $$('.case'), cardOf = id => $(`.card[href="#${id}"]`);
// Every project page opens with the picture of its card. EDITH-tionary opens with the 3D copy instead.
cases.forEach(c => { if (!$('.play', c)) $('.cover', c).prepend($('.pic', cardOf(c.id)).cloneNode(true)); });
const inSight = new IntersectionObserver(list => list.forEach(({ target, isIntersecting }) => {
  target.classList.toggle('in', isIntersecting);
  const v = $('video', target);
  if (v) { if (isIntersecting && !still.value) v.play().catch(() => {}); else v.pause(); }
}), { rootMargin: '60px' });
[hero, $('.steps'), ...$$('.pic')].forEach(p => inSight.observe(p));

const LETTERS = { 2: 'abc', 3: 'def', 4: 'ghi', 5: 'jkl', 6: 'mno', 7: 'pqrs', 8: 'tuv', 9: 'wxyz' };
const keyFor = ch => { const k = Object.keys(LETTERS).find(n => LETTERS[n].includes(ch)); return k ? [k, LETTERS[k].indexOf(ch) + 1] : ['0', 1]; };
const WORDS = {
  idea: ['A thought about what', 'to make or do.'], code: ['Instructions that a', 'computer can follow.'], robot: ['A machine that does', 'work by itself.'],
  word: ['Letters that mean', 'something together.'], test: ['A way to find out if', 'something works.'], bug: ['A mistake inside a', 'program.'],
  learn: ['To get to know', 'something new.'], team: ['People who work', 'together.'], music: ['Sounds put together', 'to enjoy.'],
  hello: ['What you say when', 'you meet someone.'], eureka: ['A shout of joy at', 'finding something.'], dream: ['Pictures in the mind', 'while you sleep.'],
  build: ['To make by putting', 'parts together.'], question: ['Words that ask for', 'an answer.'], answer: ['What comes back', 'after a question.'],
  book: ['Pages held together', 'to be read.'], friend: ['Someone you like', 'and trust.'], water: ['What rain, rivers', 'and seas are made of'],
  light: ['What lets our eyes', 'see things.'], home: ['The place where you', 'live.'], help: ['To make a job easier', 'for someone.'],
  time: ['What clocks measure.'], star: ['A ball of hot gas', 'that shines at night'], play: ['To do something just', 'for fun.'],
  love: ['A deep feeling of', 'care.'], safe: ['Free from danger.'],
};

/* The real photo of EDITH-tionary, typing the way the device does */
async function typeOnPhoto(svg) {
  const pic = svg.closest('.pic'), dots = $('.dots', svg);
  const draw = (...lines) => dots.setAttribute('d', lines.map((line, r) => [...line].map((ch, c) => dotsOf(ch).map(([x, y]) => `M${4 + c * 6 + x} ${4 + r * 10 + y}h.86v.86h-.86z`).join('')).join('')).join(''));
  const flash = async k => { const key = $(`.lit-key[data-k="${k}"]`, svg); key.classList.add('on'); await wait(120); key.classList.remove('on'); await wait(90); };
  draw('> idea', '', ...WORDS.idea);
  if (calm) return;
  for (const words = ['idea', 'code', 'hello']; ; words.push(words.shift())) {
    let typed = '';
    for (const ch of words[0]) {
      while (still.value || document.hidden || !pic.classList.contains('in')) await wait(400);
      const [k, times] = keyFor(ch);
      for (let t = 0; t < times; t++) { draw('> ' + typed + LETTERS[k][t] + '_'); await flash(k); }
      typed += ch; await wait(170);
    }
    await flash('A');
    draw('> ' + typed, '', ...WORDS[typed]);
    await wait(3800);
  }
}
$$('.edith').forEach(typeOnPhoto);

/* The robot looks at the pointer, or around the room when there is none */
const robots = $$('.robot');
let lastLook = 0;
const look = (svg, x, y) => { svg.style.setProperty('--lx', x.toFixed(2)); svg.style.setProperty('--ly', y.toFixed(2)); };
if (!calm) {
  addEventListener('pointermove', e => {
    if (still.value || e.pointerType === 'touch') return;
    lastLook = Date.now();
    for (const svg of robots) if (svg.closest('.pic').classList.contains('in')) {
      const r = svg.getBoundingClientRect();
      look(svg, near((e.clientX - r.left - r.width * .29) / (innerWidth * .3), -1, 1), near((e.clientY - r.top - r.height * .41) / (innerHeight * .35), -1, 1));
    }
  }, { passive: true });
  setInterval(() => { if (!still.value && Date.now() - lastLook > 3000) robots.forEach(svg => look(svg, Math.random() * 2 - 1, Math.random() * 1.6 - .8)); }, 2300);
}

/* Cards lean towards the pointer, and light follows it */
if (!calm && matchMedia('(hover:hover)').matches) $$('.card').forEach(card => {
  const wipe = $('.wipe', card);
  card.addEventListener('pointermove', e => {
    if (still.value) return;
    const r = card.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height, k = Math.min(1, 640 / r.width);
    card.style.setProperty('--ry', ((x - .5) * 7 * k).toFixed(2) + 'deg'); card.style.setProperty('--rx', ((.5 - y) * 5 * k).toFixed(2) + 'deg');
    card.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    if (wipe) { wipe.style.animation = 'none'; wipe.style.setProperty('--p', near(x * 100, 4, 96).toFixed(1) + '%'); }
  });
  card.addEventListener('pointerleave', () => {
    card.style.setProperty('--rx', '0deg'); card.style.setProperty('--ry', '0deg');
    if (wipe) { wipe.style.animation = ''; wipe.style.removeProperty('--p'); }
  });
});

/* ---------- Numbers on a dot display ---------- */
$$('.led').forEach(el => {
  const text = el.textContent, value = Number(text.replace(/\D/g, ''));
  const width = [...text].reduce((w, ch) => w + (ch === ',' ? 4 : 6), -1);
  const dot = (x, y) => `M${(x + .08).toFixed(2)} ${(y + .08).toFixed(2)}h.84v.84h-.84z`;
  el.innerHTML = `<span class="vh">${text}</span><svg viewBox="0 0 ${width} 7" style="--u:${width}" aria-hidden="true"><path class="off"/><path class="lit"/></svg>`;
  const lit = $('.lit', el);
  let grid = '', at = 0;
  for (const ch of text) { const w = ch === ',' ? 3 : 5; for (let x = 0; x < w; x++) for (let y = 0; y < 7; y++) grid += dot(at + x, y); at += w + 1; }
  $('.off', el).setAttribute('d', grid);
  const draw = n => {
    const now = n.toLocaleString('en-US').padStart(text.length);
    let x0 = 0, d = '';
    [...text].forEach((ch, i) => {
      const c = now[i], shift = ch === ',' ? 1 : 0;
      for (const [x, y] of dotsOf(c)) d += dot(x0 + x - shift, y);
      x0 += ch === ',' ? 4 : 6;
    });
    lit.setAttribute('d', d);
  };
  draw(value);
  if (calm) return;
  const once = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    once.disconnect();
    const t0 = performance.now(), run = t => { const k = Math.min(1, (t - t0) / 1300); draw(Math.round(value * (1 - (1 - k) ** 3))); if (k < 1) requestAnimationFrame(run); };
    requestAnimationFrame(run);
  });
  once.observe(el);
});

/* ---------- One light for each test of the last full run ---------- */
{
  const TOTAL = 488, SKIPPED = [171, 402], canvas = $('#lights'), g = canvas.getContext('2d'), count = $('#count');
  // A fixed shuffle: tests finish in no particular order.
  const order = Array.from({ length: TOTAL }, (_, i) => (i * 197 + 61) % TOTAL), doneAt = new Float32Array(TOTAL).fill(-1);
  let cols = 61, size = 0, pointer = null, started = calm, t0 = 0, busy = false;
  if (calm) doneAt.fill(0);
  const lamp = (color, glow) => {
    const c = document.createElement('canvas'), k = c.getContext('2d'); c.width = c.height = 64;
    if (glow) { k.shadowColor = color; k.shadowBlur = 16; }
    k.fillStyle = color; k.beginPath(); k.roundRect(16, 16, 32, 32, 9); k.fill(); k.shadowBlur = 0;
    if (glow) { k.fillStyle = 'rgba(255,255,255,.55)'; k.beginPath(); k.roundRect(21, 20, 22, 7, 3.5); k.fill(); }
    return c;
  };
  const off = lamp('#1d332b'), green = lamp('#35d481', true), yellow = lamp('#ffc02b', true), white = lamp('#eafff4', true);
  function draw(now) {
    const w = canvas.width / cols, run = Math.min(1, (now - t0) / 2600);
    let lit = 0, moving = false;
    g.clearRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < TOTAL; i++) {
      if (started && doneAt[i] < 0 && order[i] < run * TOTAL) doneAt[i] = now;
      const on = doneAt[i] >= 0, age = on ? now - doneAt[i] : 0, x = (i % cols + .5) * w, y = (Math.floor(i / cols) + .5) * w;
      if (on) lit++;
      let s = w * 1.72, fresh = on && !calm && age < 420;
      if (fresh) { s *= 1 + .5 * (1 - age / 420); moving = true; }
      if (pointer) { const d = Math.hypot(x - pointer.x, y - pointer.y) / (w * 5); if (d < 1) s *= 1 + .55 * (1 - d) ** 2; }
      g.drawImage(!on ? off : fresh && age < 130 ? white : SKIPPED.includes(i) ? yellow : green, x - s / 2, y - s / 2, s, s);
    }
    count.textContent = started ? lit : TOTAL;
    if (started && lit < TOTAL || moving) requestAnimationFrame(draw); else busy = false;
  }
  const redraw = () => { if (!busy) { busy = true; requestAnimationFrame(draw); } };
  const fit = new ResizeObserver(() => {
    const w = canvas.clientWidth;
    if (!w || w === size) return;
    size = w; cols = w > 900 ? 61 : w > 520 ? 41 : 24;
    const d = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * d); canvas.height = Math.round(w / cols * Math.ceil(TOTAL / cols) * d);
    redraw();
  });
  fit.observe(canvas);
  canvas.addEventListener('pointermove', e => { const k = canvas.width / canvas.clientWidth; pointer = { x: e.offsetX * k, y: e.offsetY * k }; redraw(); });
  canvas.addEventListener('pointerleave', () => { pointer = null; redraw(); });
  const begin = new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; t0 = performance.now(); redraw(); begin.disconnect(); } }, { threshold: .35 });
  begin.observe(canvas);
}

/* ---------- Brief to tests ---------- */
const MAPS = [
  ['Real failures first, typos apart', '-errors ranks real failures first and lists ❌ answers below'],
  ['Remove links, keys, IDs and emails', 'reasons never keep links, keys, IDs, emails or folders'],
  ['Keep 7 days', 'counts are saved, reloaded and dropped after 7 days'],
  ['A dropped connection is “not sent”', 'a connection problem is "not sent", not a crash'],
  ['Say so when nothing failed, in every language', '-errors: nothing failed, one command, unknown command, every language'],
  ['Refuse people who aren’t admins', 'only bot admins can use -errors']];
$('#maps').innerHTML = MAPS.map(([rule, test]) => `<button type="button"><svg viewBox="0 0 18 18" aria-hidden="true"><path d="m3 9.5 4 4 8-9" fill="none" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" stroke-linejoin="round"/></svg><b>${rule}</b><em>${test}</em></button>`).join('');
const pairs = $$('#maps button');
const showPair = i => {
  pairs.forEach((b, n) => b.classList.toggle('on', n === i));
  $$('#brief-text [data-rule]').forEach(l => l.classList.toggle('hot', Number(l.dataset.rule) === i));
};
pairs.forEach((b, i) => ['pointerenter', 'focus', 'click'].forEach(type => b.addEventListener(type, () => showPair(i))));
showPair(0);
$('#copy').addEventListener('click', async e => {
  const b = e.currentTarget, text = $('#brief-text').textContent.replace(/ +$/gm, '');
  try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; }
  catch { const r = document.createRange(); r.selectNodeContents($('#brief-text')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, press Ctrl+C'; }
  setTimeout(() => { b.textContent = 'Copy'; }, 2200);
});

/* ---------- Chat demo: message texts are the bot's own ---------- */
const LONG = { en: 'This is taking too long. Please try again.', tl: 'Masyadong matagal ito. Pakisubukan ulit.', ilo: 'Napaut unay daytoy. Padasem manen.', ceb: 'Dugay kaayo kini. Palihog sulayi pag-usab.', hil: 'Malawig gid ini. Palihog tilawi liwat.' };
const EMPTY = { en: 'The command finished without a result. Check how it is used:', tl: 'Natapos ang command pero walang resulta. Tingnan kung paano ito gamitin:', ilo: 'Nalpas ti command ngem awan ti resulta. Kitaen no kasano nga usaren:', ceb: 'Nahuman ang command pero walay resulta. Tan-awa kung unsaon kini paggamit:', hil: 'Natapos ang command pero wala sang resulta. Tan-awa kon paano ini gamiton:' };
const CRASH = { en: 'Having some unexpected error when using command music, error: ETIMEDOUT', tl: 'Nagkakaroon ng ilang hindi inaasahang error kapag gumagamit ng command na music, error: ETIMEDOUT', ilo: 'Adda biddut iti panagaramat ti komando music: ETIMEDOUT', ceb: 'Adunay pipila ka wala damha nga sayop sa paggamit sa command music, imong sayop: ETIMEDOUT', hil: 'May sala sa paggamit sang sugo music: ETIMEDOUT' };
const frame = (mark, ...lines) => `╭┈ ❒ [ MUSIC ${mark} ]\n${lines.map(l => '├ ' + l).join('\n')}\n╰┈━━━━━━━`;
const WAITING = '╭┈ ❒ [ MUSIC ⏳ ]\n├ Downloading…\n╰┈➤ please wait';
const CASES = {
  crash: { when: 'A moment later', extra: CRASH, now: l => frame('❌', CRASH[l]), b: 'The box still says “please wait”, and a second message lands under it.', a: 'The box itself turns into the error. One message, one answer.' },
  hang: { when: '10 minutes later', now: l => frame('⚠️', LONG[l]), b: '“Please wait” stays up, and this person can’t use -\u2060music again until the bot restarts.', a: 'The person is told, and -\u2060music works for them again.' },
  empty: { when: '30 seconds after it ends', now: l => frame('⚠️', EMPTY[l], '-music <song name>'), b: 'The command is over, but nobody in the chat can tell.', a: 'The box says so, and shows how to use the command.' } };
const bubble = (text, cls = '') => { const p = document.createElement('p'); p.className = 'msg ' + cls; p.textContent = text; return p; };
const line = (text, cls) => { const p = document.createElement('p'); p.className = cls; p.textContent = text; return p; };
let round = 0;
function chat(animate) {
  const c = CASES[$('input[name=fail]:checked').value], l = $('#lang').value, mine = ++round;
  const asked = () => [bubble('-music lofi beats', 'me'), bubble(WAITING)];
  const end = () => {
    if (mine !== round) return;
    $('#before').replaceChildren(...asked(), line(c.when, 'when'), ...(c.extra ? [bubble(c.extra[l])] : []), line(c.b, 'said'));
    $('#after').replaceChildren(bubble('-music lofi beats', 'me'), line(c.when, 'when'), bubble(c.now(l), 'done'), line(c.a, 'said'));
  };
  if (!animate || still.value) return end();
  $('#before').replaceChildren(...asked()); $('#after').replaceChildren(...asked()); setTimeout(end, 900);
}
$$('input[name=fail]').forEach(i => i.addEventListener('change', () => chat(true)));
$('#lang').addEventListener('change', () => chat(false));
chat(false);

/* ---------- Before and after ---------- */
$('#wipe').addEventListener('input', e => $('#slider').style.setProperty('--p', e.target.value + '%'));

/* ---------- Photo viewer ---------- */
const viewer = $('#viewer');
$$('.shot').forEach(b => b.addEventListener('click', () => {
  const img = $('#viewer-img'); img.src = b.dataset.full; img.alt = $('img', b).alt; $('#viewer-cap').textContent = b.dataset.cap; viewer.showModal();
}));
$('#viewer-close').addEventListener('click', () => viewer.close());
viewer.addEventListener('click', e => { if (e.target === viewer) viewer.close(); });

/* ---------- The copy of EDITH-tionary you can type on ---------- */
const stage = $('#play'), taps = $$('.key', stage), copyLcd = makeLcd(() => play?.screen());
const HELP = 'Type a word:|2 once is a,|2 twice is b.|# shows the meaning';
let typed = '', open = null, playing = 0;      // open: the letter that can still change
const text = () => typed + (open ? LETTERS[open.key][open.at] : '');
const settle = () => { if (open) { clearTimeout(open.timer); typed = text().slice(0, 16); open = null; } };
const screen = () => copyLcd.show([`> ${text()}_`, '', '', '# Enter   * Delete'], true);
function lookUp() {
  settle();
  const word = typed.trim(), found = Object.hasOwn(WORDS, word) && WORDS[word];
  copyLcd.show(!word ? HELP : found ? [word, '', ...found] : [word, 'Not in this copy.', 'Press A for a word', 'that is.']);
  $('#play-said').textContent = !word ? '' : found ? `${word}: ${found.join(' ')}` : `${word} is not in this copy.`;
  typed = '';
}
async function typeForMe() {
  const mine = ++playing, list = Object.keys(WORDS).filter(w => w !== typeForMe.last), word = list[Math.floor(Math.random() * list.length)];
  typeForMe.last = word; typed = ''; open = null;
  for (const ch of word) {
    const [k, times] = keyFor(ch);
    for (let t = 0; t < times; t++) {
      if (mine !== playing) return;
      open = { key: k, at: t }; screen();
      if (!still.value) { tap(play, taps.findIndex(b => b.dataset.cap === k)); await wait(230); }
    }
    settle();
    if (!still.value) await wait(120);
  }
  if (mine === playing) lookUp();
}
function type(cap) {
  playing++;
  if (LETTERS[cap]) {
    if (open?.key === cap) { clearTimeout(open.timer); open.at = (open.at + 1) % LETTERS[cap].length; }
    else { settle(); open = { key: cap, at: 0 }; }
    open.timer = setTimeout(() => { settle(); screen(); }, 1100);
    return screen();
  }
  if (cap === '#') return lookUp();
  if (cap === 'A') return typeForMe();
  settle();
  if (cap === '*') typed = typed.slice(0, -1);
  if (cap === 'D') typed = '';
  if (cap === '0' && typed) typed += ' ';
  if (cap === '1') typed += '1';
  if (cap === 'C') return copyLcd.show(HELP);
  screen();
}
taps.forEach((b, i) => {
  b.addEventListener('pointerdown', () => play?.press(i, true));
  b.addEventListener('pointerenter', () => play?.light(i, '#ffc02b'));
  b.addEventListener('focus', () => play?.light(i, '#ffc02b'));
  b.addEventListener('click', e => { if (!e.detail) tap(play, i); type(b.dataset.cap); });
});
stage.addEventListener('pointerleave', () => play?.light(-1));
addEventListener('pointerup', () => taps.forEach((b, i) => play?.press(i, false)));
copyLcd.show(HELP, true);
let playMade = false;
async function openPlay() {
  if (playMade) return;
  playMade = true;
  // No 3D graphics here: open with the photo, like the other project pages.
  const plain = () => {
    const cover = $('.play'), photo = $('.pic', cardOf('edith-tionary')).cloneNode(true);
    cover.classList.remove('play'); cover.prepend(photo);
    stage.hidden = $('.howto').hidden = true;
    inSight.observe(photo); typeOnPhoto($('.edith', photo));
  };
  await Promise.race([device3d, wait(9000)]);
  try { play = await build3d(stage, copyLcd, taps); play.light(-1, '#ffc02b'); } catch { play = null; plain(); }
}

/* ---------- Real keyboard: 1 to 9 on the first screen, letters on EDITH-tionary ---------- */
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey || viewer.open || /INPUT|SELECT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const press = i => tap($('#edith-tionary').hidden ? box : play, i);
  if (!$('#edith-tionary').hidden) {
    if (scrollY > innerHeight * .7) return;
    if (/^[a-z]$/i.test(e.key)) { playing++; settle(); typed = (typed + e.key.toLowerCase()).slice(0, 16); press(taps.findIndex(b => b.dataset.cap === keyFor(e.key.toLowerCase())[0])); screen(); }
    else if (e.key === 'Backspace') { playing++; press(12); type('*'); }
    else if (e.key === 'Enter' && !/^(A|BUTTON)$/.test(document.activeElement?.tagName)) { press(14); lookUp(); }
    return;
  }
  // * also switches these shortcuts off.
  if (home.hidden || !heroInView || e.repeat || (still.value && e.key !== '*')) return;
  const i = keys.findIndex(k => k.dataset.cap === e.key);
  if (i < 0) return;
  e.preventDefault(); rest(4000); choose(keys[i]); press(i);
  setTimeout(() => keys[i].click(), 240);
});

/* ---------- Pages: #chia opens a project, #work and friends scroll on the home page ---------- */
const home = $('#home'), nextWrap = $('#next-wrap'), next = $('#next'), top = $('.top');
let homeY = 0, lastCase = null;
const onScroll = () => { if (!home.hidden) homeY = scrollY; top.classList.toggle('solid', scrollY > 30); };
addEventListener('scroll', onScroll, { passive: true });
const jump = y => scrollTo({ top: y, behavior: 'instant' });
const caseAt = hash => cases.find(c => '#' + c.id === hash) || null;
function route(first) {
  const id = location.hash.slice(1), page = caseAt(location.hash), y = homeY;
  $$('#chia video[controls]').forEach(v => v.pause());
  home.hidden = !!page; nextWrap.hidden = !page;
  cases.forEach(c => { c.hidden = c !== page; });
  document.title = page ? page.dataset.title + ', Zachary Navea' : 'Zachary Navea portfolio';
  if (page) {
    const n = cases[(cases.indexOf(page) + 1) % cases.length];
    next.href = '#' + n.id; $('.cap', next).textContent = cases.indexOf(n) + 1; $('strong', next).textContent = n.dataset.title;
    $('i', next).style.backgroundImage = `url(img/room-${n.id}.webp)`;
    if (page.id === 'edith-tionary') openPlay();
    jump(0); if (!first) $('h1', page).focus({ preventScroll: true });
  } else {
    const was = lastCase, target = id && id !== 'home' ? document.getElementById(id) : null, behavior = first || was ? 'instant' : 'auto';
    // Coming back from a project returns to the card that opened it.
    if (was && (id === '' || id === 'work' && y > target.offsetTop - 200)) { jump(y); cardOf(was.id).focus({ preventScroll: true }); }
    else if (target) target.scrollIntoView({ behavior });
    else if (!first) scrollTo({ top: 0, behavior });
  }
  lastCase = page;
  onScroll();
}
addEventListener('hashchange', () => {
  // Contact sits below every page, so it never needs a page change.
  if (location.hash === '#contact') { $('#contact').scrollIntoView(); return; }
  const to = caseAt(location.hash), from = lastCase;
  if (to === from || !document.startViewTransition || still.value || document.hidden) return route(false);
  // The card grows into the top of the project page, and back again.
  const a = from ? $('.cover', from) : cardOf(to.id), b = to ? $('.cover', to) : cardOf(from.id);
  if (a) a.style.viewTransitionName = 'cover';
  const change = document.startViewTransition(() => { if (a) a.style.viewTransitionName = ''; route(false); if (b) b.style.viewTransitionName = 'cover'; });
  // A busy computer may skip the animation; the page has changed all the same.
  change.ready.catch(() => {});
  change.finished.catch(() => {}).then(() => { if (b) b.style.viewTransitionName = ''; });
});
route(true);
}
