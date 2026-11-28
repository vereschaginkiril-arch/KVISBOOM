/* КвізБум! — procedural sound engine (Web Audio, no assets, offline-safe).
   One visible top-right toggle mutes everything. SFX on by default; gentle
   music bed in lobby/landing/podium, silent during questions to keep focus. */
(function () {
  'use strict';

  const MUTE_KEY = 'quizboom-muted';
  let ctx = null, master = null, sfxBus = null, musicBus = null;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === '1'; } catch (e) {}
  let musicWanted = true, musicOn = false, musicTimer = null, musicStep = 0;
  let musicLevel = Number(localStorage.getItem('quizboom-music-volume') || 0.22);
  let sfxLevel = Number(localStorage.getItem('quizboom-sfx-volume') || 0.72);
  let musicStyle = localStorage.getItem('quizboom-music-style') || 'adventure';

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.9;
      master.connect(ctx.destination);
      sfxBus = ctx.createGain(); sfxBus.gain.value = sfxLevel; sfxBus.connect(master);
      musicBus = ctx.createGain(); musicBus.gain.value = 0.0001; musicBus.connect(master);
    } catch (e) { ctx = null; }
    return ctx;
  }

  function now() { return ctx ? ctx.currentTime : 0; }

  function tone(freq, dur, type, vol, when, slideTo, bus) {
    const c = ensure(); if (!c || muted) return;
    const t0 = when != null ? when : c.currentTime;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(1, freq), t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t0 + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); g.connect(bus || sfxBus);
      osc.start(t0); osc.stop(t0 + dur + 0.03);
    } catch (e) {}
  }

  function noise(dur, vol, freq, q, when) {
    const c = ensure(); if (!c || muted) return;
    const t0 = when != null ? when : c.currentTime;
    try {
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq || 1200; bp.Q.value = q || 1;
      const g = c.createGain();
      g.gain.setValueAtTime(vol, t0);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      src.connect(bp); bp.connect(g); g.connect(sfxBus);
      src.start(t0); src.stop(t0 + dur + 0.02);
    } catch (e) {}
  }

  function pad(freq, dur, vol, when) {
    const c = ensure(); if (!c) return;
    const t0 = when != null ? when : c.currentTime;
    try {
      const osc = c.createOscillator(); const osc2 = c.createOscillator();
      const g = c.createGain();
      osc.type = 'triangle'; osc2.type = 'sine';
      osc.frequency.value = freq; osc2.frequency.value = freq * 1.005;
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(vol, t0 + dur * 0.3);
      g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g); osc2.connect(g); g.connect(musicBus);
      osc.start(t0); osc2.start(t0); osc.stop(t0 + dur + 0.05); osc2.stop(t0 + dur + 0.05);
    } catch (e) {}
  }

  const PROG = [
    [220.00, 261.63, 329.63],
    [174.61, 220.00, 261.63],
    [196.00, 246.94, 293.66],
    [164.81, 196.00, 246.94],
  ];

  function startMusic() {
    musicWanted = true;
    const c = ensure(); if (!c || musicOn) return;
    musicOn = true; musicStep = 0;
    try { musicBus.gain.cancelScheduledValues(c.currentTime); musicBus.gain.setTargetAtTime(muted ? 0.0001 : musicLevel, c.currentTime, 0.6); } catch (e) {}
    const bar = 2.4;
    const schedule = () => {
      if (!musicOn || !ctx) return;
      const sets = { adventure: PROG, calm: [[261.63,329.63,392],[220,261.63,329.63],[196,246.94,293.66],[174.61,220,261.63]], arcade: [[261.63,329.63,392],[293.66,369.99,440],[329.63,415.3,493.88],[392,493.88,587.33]], mystery: [[164.81,196,246.94],[146.83,174.61,220],[155.56,185,233.08],[130.81,164.81,196]] };
      const chord = (sets[musicStyle] || PROG)[musicStep % (sets[musicStyle] || PROG).length];
      const t = ctx.currentTime + 0.06;
      chord.forEach((f, i) => pad(f, bar * 0.96, 0.5, t + i * 0.03));
      pad(chord[0] / 2, bar * 0.96, 0.42, t);
      musicStep++;
    };
    schedule();
    musicTimer = setInterval(schedule, bar * 1000);
  }

  function stopMusic() {
    musicWanted = false; musicOn = false;
    if (musicTimer) { clearInterval(musicTimer); musicTimer = null; }
    if (ctx && musicBus) { try { musicBus.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.3); } catch (e) {} }
  }

  function unlock() {
    const c = ensure(); if (!c) return;
    if (c.state === 'suspended') { c.resume().catch(() => {}); }
    if (musicWanted && !musicOn && !muted) startMusic();
  }

  function setMuted(m) {
    muted = !!m;
    try { localStorage.setItem(MUTE_KEY, muted ? '1' : '0'); } catch (e) {}
    if (ctx && master) { try { master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.05); } catch (e) {} }
    if (ctx && musicBus && musicOn) { try { musicBus.gain.setTargetAtTime(muted ? 0.0001 : musicLevel, ctx.currentTime, 0.3); } catch (e) {} }
    updateButton();
  }

  // ---- Event SFX ----
  const A = {
    unlock,
    isMuted: () => muted,
    setMuted,
    toggle() { setMuted(!muted); if (!muted) { unlock(); A.click(); } },
    startMusic, stopMusic,
    setMusicVolume(v) { musicLevel=Math.max(0,Math.min(0.35,Number(v)||0)); localStorage.setItem('quizboom-music-volume',String(musicLevel)); if(ctx&&musicBus&&musicOn) musicBus.gain.setTargetAtTime(muted?0.0001:musicLevel,ctx.currentTime,.15); },
    setSfxVolume(v) { sfxLevel=Math.max(0,Math.min(0.85,Number(v)||0)); localStorage.setItem('quizboom-sfx-volume',String(sfxLevel)); if(ctx&&sfxBus) sfxBus.gain.setTargetAtTime(sfxLevel,ctx.currentTime,.08); },
    setMusicStyle(v) { musicStyle=['adventure','calm','arcade','mystery'].includes(v)?v:'adventure'; localStorage.setItem('quizboom-music-style',musicStyle); if(musicOn){stopMusic();startMusic();} },
    click() { tone(660, 0.06, 'triangle', 0.16); },
    join() { tone(523.25, 0.09, 'sine', 0.24); tone(783.99, 0.13, 'sine', 0.22, now() + 0.07); },
    start() { noise(0.4, 0.16, 900, 0.8); tone(300, 0.4, 'sawtooth', 0.12, now(), 900); },
    tick(urgent) { if (urgent) tone(880, 0.08, 'square', 0.2); else tone(440, 0.035, 'sine', 0.06); },
    correct(streak) {
      const base = [523.25, 659.25, 783.99];
      base.forEach((f, i) => tone(f, 0.18, 'triangle', 0.26, now() + i * 0.07));
      tone(1046.5, 0.22, 'sine', 0.2, now() + 0.21);
      if (streak > 1) { const n = Math.min(streak, 5); for (let i = 0; i < n; i++) tone(1200 + i * 220, 0.1, 'sine', 0.12, now() + 0.28 + i * 0.05); }
    },
    wrong() { tone(196, 0.28, 'sawtooth', 0.2, now(), 90); noise(0.18, 0.1, 300, 0.7); },
    reveal() { [392, 493.88, 587.33].forEach((f, i) => tone(f, 0.22, 'sine', 0.16, now() + i * 0.04)); },
    leaderboard() { tone(587.33, 0.1, 'triangle', 0.18); tone(880, 0.14, 'triangle', 0.16, now() + 0.09); },
    podium() {
      const seq = [523.25, 659.25, 783.99, 1046.5, 1318.5];
      seq.forEach((f, i) => tone(f, 0.3, 'triangle', 0.28, now() + i * 0.12));
      [523.25, 659.25, 783.99, 1046.5].forEach((f) => tone(f, 0.9, 'sine', 0.14, now() + 0.62));
      noise(0.5, 0.12, 2600, 0.6, now() + 0.6);
    },
    freeze() { [1200, 1600, 2000, 2400].forEach((f, i) => tone(f, 0.5, 'sine', 0.12, now() + i * 0.06)); },
    lucky() { tone(987.77, 0.08, 'square', 0.18); tone(1318.5, 0.16, 'square', 0.16, now() + 0.07); },
    streak(n) { const k = Math.min(n, 6); for (let i = 0; i < k; i++) tone(900 + i * 260, 0.1, 'sine', 0.13, now() + i * 0.05); },
  };

  // ---- Visible mute control (top-right, every page) ----
  let btn = null;
  function updateButton() {
    if (!btn) return;
    btn.textContent = muted ? '🔇' : '🔊';
    btn.setAttribute('aria-label', muted ? 'Увімкнути звук' : 'Вимкнути звук');
    btn.setAttribute('aria-pressed', String(muted));
    btn.title = muted ? 'Звук вимкнено — натисни, щоб увімкнути' : 'Звук увімкнено — натисни, щоб вимкнути';
    btn.classList.toggle('muted', muted);
  }
  function buildButton() {
    if (document.getElementById('sound-toggle')) return;
    btn = document.createElement('button');
    btn.id = 'sound-toggle';
    btn.type = 'button';
    btn.addEventListener('click', (e) => { e.stopPropagation(); unlock(); A.toggle(); });
    document.body.appendChild(btn);
    const panel=document.createElement('div'); panel.id='qb-audio-settings'; panel.innerHTML='<b>🔊 Налаштування звуку</b><label>Гучність ефектів <input id=qb-sfx-volume type=range min=0 max=.85 step=.05></label><label>Гучність музики <input id=qb-music-volume type=range min=0 max=.35 step=.01></label><label>Музика <select id=qb-music-style><option value=adventure>Пригодницька</option><option value=calm>Спокійна</option><option value=arcade>Аркадна</option><option value=mystery>Таємнича</option></select></label><small>Рекомендовано не ставити максимальну гучність.</small>'; document.body.appendChild(panel);
    const gear=document.createElement('button'); gear.id='qb-audio-settings-toggle'; gear.type='button'; gear.textContent='⚙️'; gear.title='Налаштування музики та гучності'; gear.addEventListener('click',()=>panel.classList.toggle('open')); document.body.appendChild(gear);
    const st=document.createElement('style'); st.textContent='#qb-audio-settings-toggle{position:fixed;right:68px;top:16px;z-index:10002;border:0;border-radius:50%;padding:10px;background:#211044;color:#fff;font-size:18px}#qb-audio-settings{display:none;position:fixed;right:18px;top:70px;z-index:10001;background:#20113f;color:#fff;padding:16px;border:1px solid #ffffff55;border-radius:14px;width:min(290px,90vw);box-shadow:0 12px 35px #0008;font:600 13px system-ui}#qb-audio-settings.open{display:grid;gap:10px}#qb-audio-settings label{display:grid;gap:4px}#qb-audio-settings input{width:100%}#qb-audio-settings select{padding:7px;border-radius:7px}#sound-toggle{position:fixed;right:18px;top:16px;z-index:10002}'; document.head.appendChild(st);
    panel.querySelector('#qb-sfx-volume').value=sfxLevel; panel.querySelector('#qb-music-volume').value=musicLevel; panel.querySelector('#qb-music-style').value=musicStyle;
    panel.querySelector('#qb-sfx-volume').addEventListener('input',e=>A.setSfxVolume(e.target.value)); panel.querySelector('#qb-music-volume').addEventListener('input',e=>A.setMusicVolume(e.target.value)); panel.querySelector('#qb-music-style').addEventListener('change',e=>A.setMusicStyle(e.target.value));
    btn.title='Увімкнути або вимкнути звук';
    updateButton();
  }


  // User-provided scare sounds: choose a different clip at random for each trigger.
  let lastScreamer = -1;
  window.addEventListener('qb-screamer', () => {
    if (muted) return;
    const clips = ['/media/screamer-sound.mp3', '/media/kingcookiewastaken-jumpscare-154489.mp3', '/media/freesound_community-cringe-scare-47561.mp3', '/media/jeremayjimenez-smile-dog-jumpscare-167171.mp3'];
    let pick = Math.floor(Math.random() * clips.length);
    if (clips.length > 1 && pick === lastScreamer) pick = (pick + 1 + Math.floor(Math.random() * (clips.length - 1))) % clips.length;
    lastScreamer = pick;
    try {
      const sound = new Audio(clips[pick]);
      sound.volume = 1.0;
      sound.play().catch(() => {});
    } catch (e) {}
  });

  function boot() {
    buildButton();
    const gesture = () => { unlock(); };
    document.addEventListener('pointerdown', gesture, { once: false, capture: true });
    document.addEventListener('keydown', gesture, { capture: true });
    document.addEventListener('pointerdown', (e) => {
      const t = e.target && e.target.closest ? e.target.closest('button, .mode-card, .quiz-card, .player-answer-btn, a, .skin-card, .skin-btn') : null;
      if (t && t.id !== 'sound-toggle' && !muted) A.click();
    }, true);
  }

  window.QuizAudio = A;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();