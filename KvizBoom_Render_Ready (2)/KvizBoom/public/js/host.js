const SHAPES = ['▲', '◆', '●', '■'];
const COLORS = ['red', 'blue', 'yellow', 'green'];
const MODES = [
  { id: 'classic', icon: '🎯', name: 'Класичний', desc: 'Кожен грає сам. Бали за правильність і швидкість.' },
  { id: 'team', icon: '🤝', name: 'Командний', desc: 'Гравці об’єднуються у команди. Перемагає команда з найбільшою сумою балів.' },
  { id: 'survival', icon: '💀', name: 'Виживання', desc: 'Одна помилка — і ти вибуваєш. Перемагає останній вцілілий!' },
  { id: 'blind', icon: '🙈', name: 'Сліпий', desc: 'На пристроях гравців лише кольори та фігури — текст бачить тільки хост.' },
  { id: 'flag', icon: '🚩', name: 'Захопи прапор', desc: 'Дві команди, три варіанти відповіді. Хто швидше відповість правильно — просувається до прапора. Перша команда на прапорі перемагає!' },
  { id: 'blitz', icon: '⚡', name: 'Бліц', desc: 'Дуже короткий таймер — щонайбільше 7 секунд. Реакція вирішує все!' },
  { id: 'zen', icon: '🧘', name: 'Дзен', desc: 'Довгий таймер (від 60 с) і рівні 1000 балів за правильну відповідь. Без стресу.' },
  { id: 'double', icon: '✨', name: 'Подвійні бали', desc: 'Усі бали подвоюються. Швидкість і серії правильних відповідей важать удвічі більше!' },
  { id: 'hardcore', icon: '🔥', name: 'Хардкор', desc: 'Виживання на максималках: одна помилка — вибування, і лише 10 секунд на відповідь.' },
  { id: 'chaos', icon: '🎲', name: 'Хаос', desc: 'Щоразу випадковий таймер (5–30 с). Ніхто не знає, скільки часу буде!' },
  { id: 'combo', icon: '🔗', name: 'Комбо', desc: 'Серії правильних відповідей дають величезний бонус. Тримай комбо!' },
  { id: 'reverse', icon: '🙃', name: 'Навпаки', desc: 'Усе навпаки! Бали отримуєш за НЕПРАВИЛЬНУ відповідь. Обери будь-яку хибну — але не правильну!' },
  { id: 'penalty', icon: '⚠️', name: 'Штраф', desc: 'Ризик заради балів: правильна відповідь дає очки, а помилка забирає −500. Рахунок може піти в мінус!' },
  { id: 'escalation', icon: '📈', name: 'Ескалація', desc: 'Що питання — то менше часу (−3 с) і більше балів (×1.5 щокрок). Напруга зростає до фіналу!' },
  { id: 'lucky', icon: '🍀', name: 'Фортуна', desc: 'Щоразу випадковий множник балів ×1, ×2 або ×3. Талань може принести величезний відрив!' },
  { id: 'freeze', icon: '🧊', name: 'Заморозка', desc: 'Помилився — замерз на наступне питання й пропускаєш його. Відповідай обережно!' },
  { id: 'puzzle', icon: '🧩', name: 'Пазл', desc: 'Перетягни варіанти у правильному порядку — як у Kahoot Puzzle.' },
  { id: 'type', icon: '⌨️', name: 'Введи відповідь', desc: 'Не вгадуй із варіантів: надрукуй правильну відповідь самостійно.' },
  { id: 'poll', icon: '📊', name: 'Опитування', desc: 'Голосуй за варіант. Тут немає правильних і неправильних відповідей.' },
  { id: 'sudden', icon: '💥', name: 'Раптовий раунд', desc: 'Лише 5 секунд на кожну відповідь — швидко, але без складних правил.' },
  { id: 'marathon', icon: '🏁', name: 'Марафон', desc: 'До 60 секунд на питання. Можна спокійно подумати.' },
  { id: 'steady', icon: '🌿', name: 'Спокійний темп', desc: 'Щонайменше 40 секунд на питання — комфортна гра.' },
  { id: 'streak', icon: '🔥', name: 'Серія перемог', desc: 'Кожна правильна відповідь поспіль додає більший бонус.' },
];
const MODE_NAMES = { classic: '🎯 Класичний', team: '🤝 Командний', survival: '💀 Виживання', blind: '🙈 Сліпий', flag: '🚩 Захопи прапор', blitz: '⚡ Бліц', zen: '🧘 Дзен', double: '✨ Подвійні бали', hardcore: '🔥 Хардкор', chaos: '🎲 Хаос', combo: '🔗 Комбо', reverse: '🙃 Навпаки', penalty: '⚠️ Штраф', escalation: '📈 Ескалація', lucky: '🍀 Фортуна', freeze: '🧊 Заморозка', puzzle: '🧩 Пазл', type: '⌨️ Введи відповідь', poll: '📊 Опитування', sudden: '💥 Раптовий раунд', marathon: '🏁 Марафон', steady: '🌿 Спокійний темп', streak: '🔥 Серія перемог' };
const ELIMINATION_MODES = new Set(['survival', 'hardcore']);
const MODE_HINTS = {
  reverse: '🙃 Гравці мають обрати НЕПРАВИЛЬНУ відповідь — саме вона дає бали!',
  penalty: '⚠️ Помилка коштує −500 очок. Рахунок може піти в мінус!',
  escalation: '📈 Що питання — то менше часу й більше балів!',
  freeze: '🧊 Помилка заморожує гравця на наступне питання!',
};
function modeHint(mode, mult) {
  if (mode === 'lucky') return `🍀 Фортуна: множник цього питання ×${mult || 1}!`;
  return MODE_HINTS[mode] || '';
}
const TEAM_NAMES = ['Червоні', 'Сині', 'Жовті', 'Зелені'];
const FLAG_GOAL = 3;
let flagAnswerImages = [];

function renderFlagTrack(el, flagPos, opts = {}) {
  const capturedTeam = opts.capturedTeam != null ? opts.capturedTeam : null;
  const flagWinner = opts.flagWinner != null ? opts.flagWinner : null;
  const goal = opts.goal || FLAG_GOAL;
  el.innerHTML = '';
  el.classList.remove('hidden');
  const race = document.createElement('div');
  race.className = 'flag-race';
  for (let t = 0; t < 2; t++) {
    const color = COLORS[t];
    const pos = flagPos ? (flagPos[t] || 0) : 0;
    const won = flagWinner === t;
    const lane = document.createElement('div');
    lane.className = `flag-lane ${color}${won ? ' winner' : ''}`;
    lane.innerHTML = `<div class="lane-label"><span class="team-dot ${color}"></span>${TEAM_NAMES[t]}${won ? ' 🏆' : ''}</div><div class="lane-track"></div>`;
    const track = lane.querySelector('.lane-track');
    for (let c = 0; c <= goal; c++) {
      const isFlag = c === goal;
      const occupied = c === pos;
      const justCaptured = capturedTeam === t && c === pos && pos > 0;
      const cell = document.createElement('div');
      cell.className = `lane-cell${isFlag ? ' flag-cell' : ''}${c === 0 ? ' start-cell' : ''}${occupied ? ' occupied' : ''}${justCaptured ? ' just-captured' : ''}`;
      const base = isFlag ? '🚩' : c === 0 ? '🏠' : `<span class="point-num">${c}</span>`;
      cell.innerHTML = `<span class="cell-base">${base}</span>${occupied ? `<span class="lane-token ${color}">${isFlag ? '🏆' : '●'}</span>` : ''}`;
      track.appendChild(cell);
    }
    race.appendChild(lane);
  }
  el.appendChild(race);
}

function isVideoUrl(url) {
  return /\.(mp4|webm|mov)(\?.*)?$/i.test(url || '');
}

function questionMediaHtml(url) {
  if (!url) return '';
  if (isVideoUrl(url)) {
    return `<video class="question-video" src="${url}" controls autoplay muted playsinline loop></video>`;
  }
  return `<img class="question-image" src="${url}" alt="Ілюстрація до питання">`;
}

let ws = null;
let currentQuiz = null;
let currentMode = 'classic';
let selectedQuizId = null;
let selectedMode = 'classic';
let selectedQuizData = null;
let questionTime = 20;
let currentPin = '';
let currentJoinUrl = '';
let currentJoinBase = '';
let joinCandidates = [];
let joinPort = 0;
let netChecking = false;
let netWatchTimer = null;
let netCategory = '';
let netName = '';

const AVATAR_COLORS = ['red', 'blue', 'yellow', 'green'];

function makeQr(text) {
  const qr = qrcode(0, 'M');
  qr.addData(text);
  qr.make();
  return qr;
}

function renderJoinQr() {
  const frame = document.getElementById('qr-frame');
  if (!currentJoinUrl || typeof qrcode !== 'function') {
    frame.innerHTML = '<div class="qr-fallback">Введи PIN вручну</div>';
    return;
  }
  const qr = makeQr(currentJoinUrl);
  const count = qr.getModuleCount();
  const margin = 4;
  const cell = 8;
  const size = (count + margin * 2) * cell;
  let modules = '';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        modules += `<rect x="${(c + margin) * cell}" y="${(r + margin) * cell}" width="${cell}" height="${cell}"/>`;
      }
    }
  }
  frame.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="100%" height="100%" shape-rendering="crispEdges" role="img" aria-label="QR-код для приєднання до гри"><rect width="${size}" height="${size}" fill="#ffffff"/><g fill="#1a0b2e">${modules}</g></svg>`;
}

function probeHealth(base, ms = 4500) {
  const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), ms));
  return Promise.race([
    fetch(`${base}/health`, { cache: 'no-store' }).then(r => r.ok ? r.json() : Promise.reject(new Error('bad'))),
    timeout,
  ]);
}

function setNetState(kind, text) {
  const el = document.getElementById('net-status');
  if (!el) return;
  el.className = 'net-status ' + kind;
  el.textContent = text;
}

async function checkNetwork() {
  if (!currentJoinBase || netChecking) return;
  netChecking = true;
  setNetState('checking', '⏳ Перевірка мережі…');
  let reached = false;
  try {
    await probeHealth(currentJoinBase);
    reached = true;
  } catch (e) {
    // The guessed address may be a dead adapter — try the others the server reports.
    for (const ip of joinCandidates) {
      const base = `http://${ip}:${joinPort}`;
      if (base === currentJoinBase) continue;
      try {
        await probeHealth(base, 2500);
        setJoinBase(base);
        toast(`Робоча адреса: ${ip}:${joinPort}. QR оновлено — покажи учням новий.`, 'info');
        reached = true;
        break;
      } catch (e2) { /* try the next candidate */ }
    }
  }
  // A probe from this very PC always succeeds even when the firewall drops every
  // phone, so the Windows network category is the only local signal that matters.
  const blocked = /^public$/i.test(netCategory);
  setNetState(reached && !blocked ? 'ok' : 'warn', blocked
    ? `⚠ Мережа «${netName || 'WiFi'}» у Windows позначена як ПУБЛІЧНА — тому телефони не заходять. Двачі клікни allow_firewall.bat і натисни «Так» у вікні UAC.`
    : reached
      ? '✓ Доступно в мережі — учні можуть приєднуватись'
      : '⚠ Не бачу адреси в мережі. Усі в одній WiFi? Натисни «Оновити мережу» або запусти allow_firewall.bat');
  renderNetCandidates();
  netChecking = false;
}

function renderNetCandidates() {
  const box = document.getElementById('net-candidates');
  if (!box) return;
  if (joinCandidates.length < 2) { box.innerHTML = ''; return; }
  box.innerHTML = '';
  const label = document.createElement('span');
  label.className = 'net-cand-label';
  label.textContent = 'Адреси цього ПК:';
  box.appendChild(label);
  joinCandidates.forEach(ip => {
    const btn = document.createElement('button');
    btn.className = 'net-cand' + (`http://${ip}:${joinPort}` === currentJoinBase ? ' active' : '');
    btn.textContent = ip;
    btn.addEventListener('click', () => {
      if (setJoinBase(`http://${ip}:${joinPort}`)) toast(`Показую учням адресу ${ip}:${joinPort}`, 'info');
      checkNetwork();
    });
    box.appendChild(btn);
  });
}

// Network can change while the game is open (Wi-Fi reconnect, new DHCP lease),
// so the join address is re-read from the server instead of trusted from creation time.
function isLobbyVisible() {
  const lobby = document.getElementById('lobby');
  return !!lobby && !lobby.classList.contains('hidden');
}

function setJoinBase(base) {
  if (!base || base === currentJoinBase) return false;
  currentJoinBase = base;
  currentJoinUrl = `${base}/play.html?pin=${currentPin}`;
  document.getElementById('join-url').textContent = currentJoinUrl;
  renderJoinQr();
  return true;
}

function applyJoinBase(lanIp, port) {
  const hn = location.hostname;
  const isLocal = hn === 'localhost' || hn === '127.0.0.1' || hn === '[::1]' || hn === '0.0.0.0';
  const p = port || location.port || 8000;
  return setJoinBase((isLocal && lanIp && lanIp !== '127.0.0.1') ? `http://${lanIp}:${p}` : location.origin);
}

async function refreshJoinAddress({ probe = true, announce = false } = {}) {
  if (!currentPin) return;
  try {
    const r = await fetch(`${location.origin}/health`, { cache: 'no-store' });
    if (r.ok) {
      const info = await r.json();
      joinPort = info.port || joinPort;
      netCategory = info.netCategory || '';
      netName = info.netName || '';
      if (Array.isArray(info.ips) && info.ips.length) joinCandidates = info.ips;
      if (applyJoinBase(info.lanIp, info.port) && (announce || isLobbyVisible())) {
        toast('Мережу оновлено — QR і посилання нові. Перевір, що в учнів той самий WiFi.', 'info');
      }
    }
  } catch (e) { /* server busy — keep the previous address */ }
  if (probe) checkNetwork();
}

function startNetWatch() {
  stopNetWatch();
  netWatchTimer = setInterval(() => refreshJoinAddress(), 5000);
}

function stopNetWatch() {
  if (netWatchTimer) clearInterval(netWatchTimer);
  netWatchTimer = null;
}

function downloadQrPng() {
  if (!currentJoinUrl || typeof qrcode !== 'function') return;
  const qr = makeQr(currentJoinUrl);
  const count = qr.getModuleCount();
  const margin = 4;
  const cell = 16;
  const size = (count + margin * 2) * cell;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#1a0b2e';
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) ctx.fillRect((c + margin) * cell, (r + margin) * cell, cell, cell);
    }
  }
  const a = document.createElement('a');
  a.href = canvas.toDataURL('image/png');
  a.download = `quizboom-join-${currentPin}.png`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  toast('QR-код завантажено', 'success');
}

function copyJoinLink() {
  if (!currentJoinUrl) return;
  const done = () => toast('Посилання скопійовано', 'success');
  const fallback = () => {
    const ta = document.createElement('textarea');
    ta.value = currentJoinUrl;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); }
    catch (e) { toast('Не вдалося скопіювати', 'error'); }
    ta.remove();
  };
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(currentJoinUrl).then(done).catch(fallback);
  } else {
    fallback();
  }
}

function toast(message, kind = 'info') {
  const wrap = document.getElementById('toast-wrap');
  const el = document.createElement('div');
  el.className = `toast ${kind}`;
  el.textContent = message;
  wrap.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => el.remove(), 300);
  }, 2600);
}

function kickPlayer(id, nickname, chipEl) {
  if (!confirm(`Видалити гравця «${nickname}» з гри?`)) return;
  if (chipEl) chipEl.classList.add('kicking');
  send({ type: 'kick_player', playerId: id });
}

function connect() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${location.host}/ws`);
  ws.onopen = () => ws.send(JSON.stringify({ type: 'get_quizzes' }));
  ws.onmessage = (e) => handleMessage(JSON.parse(e.data));
  ws.onclose = () => {
    setTimeout(connect, 2000);
  };
}

function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function showScreen(id) {
  ['quiz-select', 'mode-select', 'lobby', 'question', 'results', 'leaderboard', 'podium'].forEach(s => {
    document.getElementById(s).classList.add('hidden');
  });
  document.getElementById(id).classList.remove('hidden');
  document.getElementById(id).classList.add('fade-in');
}

function handleMessage(data) {
  switch (data.type) {
    case 'screamer':
      window.dispatchEvent(new Event('qb-screamer'));
      break;
    case 'quizzes':
      renderQuizGrid(data.quizzes);
      break;
    case 'game_created':
      currentQuiz = data.quiz;
      currentMode = data.mode;
      currentPin = data.pin;
      joinPort = data.port || Number(location.port) || 8000;
      joinCandidates = (data.ips || [data.lanIp]).filter(ip => ip && ip !== '127.0.0.1');
      applyJoinBase(data.lanIp, data.port);
      document.getElementById('pin-number').textContent = data.pin;
      document.getElementById('lobby-quiz-title').textContent = data.quiz.title;
      document.getElementById('lobby-mode-badge').textContent = MODE_NAMES[data.mode] || data.mode;
      refreshJoinAddress();
      startNetWatch();
      renderLobbyPlayers([]);
      showScreen('lobby');
      if (window.QuizAudio) QuizAudio.startMusic();
      break;
    case 'player_joined':
      renderLobbyPlayers(data.players);
      if (window.QuizAudio) QuizAudio.join();
      break;
    case 'player_left':
      renderLobbyPlayers(data.players);
      break;
    case 'player_kicked':
      renderLobbyPlayers(data.players);
      toast(`Гравця «${data.nickname}» видалено`, 'info');
      break;
    case 'question_start':
    case 'question_live_update':
      renderQuestion(data);
      document.getElementById('timer-ring').classList.remove('urgent');
      if (window.QuizAudio) { QuizAudio.stopMusic(); QuizAudio.start(); }
      break;
    case 'tick':
      document.getElementById('timer').textContent = data.remaining;
      document.getElementById('timer-ring').style.setProperty('--progress', `${(data.remaining / questionTime) * 100}%`);
      document.getElementById('timer-ring').classList.toggle('urgent', data.remaining <= 5);
      if (window.QuizAudio) QuizAudio.tick(data.remaining <= 5);
      break;
    case 'answer_count':
      document.getElementById('answer-count').textContent = `${data.answered} / ${data.total} відповіли`;
      break;
    case 'question_results':
      renderResults(data);
      if (window.QuizAudio) QuizAudio.reveal();
      break;
    case 'leaderboard':
      renderLeaderboard(data);
      if (window.QuizAudio) QuizAudio.leaderboard();
      break;
    case 'podium':
      renderPodium(data);
      if (window.QuizAudio) { QuizAudio.podium(); QuizAudio.startMusic(); }
      break;
    case 'game_ended':
      stopNetWatch();
      showScreen('quiz-select');
      send({ type: 'get_quizzes' });
      break;
    case 'error':
      alert(data.message);
      break;
  }
}

let quizSearchTerm = '';
const quizSearchInput = document.getElementById('quiz-search');
if (quizSearchInput) quizSearchInput.addEventListener('input', () => { quizSearchTerm = quizSearchInput.value.trim().toLowerCase(); if (lastQuizList) renderQuizGrid(lastQuizList); });
let lastQuizList = [];
function renderQuizGrid(quizzes) {
  lastQuizList = quizzes || [];
  const grid = document.getElementById('quiz-grid');
  grid.innerHTML = '';
  const filteredQuizzes = lastQuizList.filter(q => (q.title || '').toLowerCase().includes(quizSearchTerm));
  if (!filteredQuizzes.length) { grid.innerHTML = '<div class="qb-no-search-results">Вікторин не знайдено</div>'; return; }
  filteredQuizzes.forEach(quiz => {
    const card = document.createElement('div');
    card.className = 'quiz-card';
    const isCustom = quiz.id.startsWith('custom-');
    card.innerHTML = `
      <h3>${escapeHtml(quiz.title)}</h3>
      <div class="meta">${quiz.questions.length} питань</div>
      ${isCustom ? `<button class="delete-btn" data-id="${quiz.id}">Видалити</button>` : ''}
    `;
    card.addEventListener('click', (e) => {
      if (e.target.classList.contains('delete-btn')) {
        e.stopPropagation();
        if (confirm('Видалити цю вікторину?')) {
          send({ type: 'delete_quiz', quizId: quiz.id });
          setTimeout(() => send({ type: 'get_quizzes' }), 200);
        }
        return;
      }
      selectedQuizId = quiz.id;
      selectedQuizData = quiz;
      selectedMode = 'classic';
      renderModeGrid();
      showScreen('mode-select');
    });
    grid.appendChild(card);
  });
}

function renderModeGrid() {
  const manual = document.getElementById('manual-question-list');
  const countInput = document.getElementById('random-question-count');
  if (manual && selectedQuizData) { manual.innerHTML = selectedQuizData.questions.map((q,i)=>`<label style="display:block;padding:5px"><input type="checkbox" class="manual-q" value="${i}"> ${i+1}. ${escapeHtml(String(q.question||q.text||'Питання').slice(0,140))}</label>`).join(''); if(countInput) countInput.max=selectedQuizData.questions.length; }
  const grid = document.getElementById('mode-grid');
  grid.innerHTML = '';
  MODES.forEach(m => {
    const card = document.createElement('div');
    card.className = `mode-card ${m.id === selectedMode ? 'selected' : ''}`;
    card.innerHTML = `<span class="mode-icon">${m.icon}</span><h3>${m.name}</h3><p>${m.desc}</p>`;
    card.addEventListener('click', () => {
      selectedMode = m.id;
      renderModeGrid();
    });
    grid.appendChild(card);
  });
}

function confetti() {
  const colors = ['#ff4d6d', '#4cc9f0', '#ffd60a', '#57cc99', '#ffffff', '#c77dff'];
  for (let i = 0; i < 80; i++) {
    const piece = document.createElement('div');
    piece.className = 'confetti-piece';
    piece.style.left = Math.random() * 100 + 'vw';
    piece.style.background = colors[i % colors.length];
    piece.style.animationDuration = (2 + Math.random() * 2.5) + 's';
    piece.style.animationDelay = (Math.random() * 0.8) + 's';
    piece.style.borderRadius = Math.random() > 0.5 ? '50%' : '2px';
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 6000);
  }
}

function renderLobbyPlayers(players) {
  const container = document.getElementById('lobby-players');
  container.innerHTML = '';
  if (players.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'roster-empty';
    empty.innerHTML = '🎈 Ще ніхто не приєднався.<br>Поділись PIN-кодом або QR-кодом вище.';
    container.appendChild(empty);
  } else {
    players.forEach((p, i) => {
      const chip = document.createElement('div');
      chip.className = 'player-chip';
      const color = AVATAR_COLORS[i % AVATAR_COLORS.length];
      const initial = escapeHtml((p.nickname || '?').trim().charAt(0).toUpperCase());
      chip.innerHTML = `
        <span class="chip-avatar ${color}">${initial}</span>
        <span class="chip-name">${escapeHtml(p.nickname)}</span>
        <button class="chip-kick" title="Видалити гравця" aria-label="Видалити ${escapeHtml(p.nickname)}">×</button>`;
      chip.querySelector('.chip-kick').addEventListener('click', () => kickPlayer(p.id, p.nickname, chip));
      container.appendChild(chip);
    });
  }
  document.getElementById('player-count').textContent = `${players.length} грав${players.length === 1 ? 'ець' : players.length < 5 ? 'ці' : 'ців'}`;
  document.getElementById('start-btn').disabled = players.length === 0;
}

function renderQuestion(data) {
  showScreen('question');
  questionTime = data.time;
  const isFlag = data.mode === 'flag';
  const flagTrack = document.getElementById('flag-track-host');
  if (isFlag) {
    renderFlagTrack(flagTrack, data.flagPos, { goal: data.flagGoal });
  } else {
    flagTrack.classList.add('hidden');
    flagTrack.innerHTML = '';
  }
  flagAnswerImages = isFlag ? (data.answerImages || []) : [];
  document.getElementById('q-progress').textContent = `Питання ${data.questionIndex + 1} з ${data.totalQuestions}`;
  const hqHint = document.getElementById('hq-mode-hint');
  const hqText = modeHint(data.mode, data.multiplier);
  hqHint.textContent = hqText;
  hqHint.classList.toggle('hidden', !hqText);
  document.getElementById('q-text').textContent = data.question;
  const mediaBox = document.getElementById('q-media');
  if (data.image) {
    mediaBox.innerHTML = questionMediaHtml(data.image);
    mediaBox.classList.remove('hidden');
  } else {
    mediaBox.innerHTML = '';
    mediaBox.classList.add('hidden');
  }
  document.getElementById('timer').textContent = data.time;
  document.getElementById('timer-ring').style.setProperty('--progress', '100%');
  document.getElementById('answer-count').textContent = `0 / ? відповіли`;
  const grid = document.getElementById('answers-grid');
  grid.innerHTML = '';
  grid.classList.toggle('three', isFlag);
  if (data.inputAnswer) {
    const correctWord = (data.acceptedAnswers || [data.correctAnswer || ''])[0] || '';
    const answer = document.createElement('div');
    answer.className = 'answer-block correct';
    answer.style.gridColumn = '1 / -1';
    answer.innerHTML = `<strong>Правильна відповідь: ${escapeHtml(correctWord)}</strong>`;
    grid.appendChild(answer);
  } else data.answers.forEach((ans, i) => {
    const block = document.createElement('div');
    block.className = `answer-block ${COLORS[i]}`;
    const aImg = (data.answerImages || [])[i];
    block.innerHTML = `<span class="shape">${SHAPES[i]}</span>${aImg ? `<img class="a-img" src="${aImg}" alt="">` : ''}<span>${escapeHtml(ans)}</span>`;
    grid.appendChild(block);
  });
  document.getElementById('skip-btn').classList.remove('hidden');
}

function renderResults(data) {
  showScreen('results');
  const isFlag = data.mode === 'flag';
  const survivalInfo = document.getElementById('survival-info');
  if (ELIMINATION_MODES.has(data.mode)) {
    const elimIcon = data.mode === 'hardcore' ? '🔥' : '💀';
    survivalInfo.textContent = data.survivalOver
      ? `${elimIcon} Гра завершена! Вцілілих: ${data.aliveCount}`
      : `${elimIcon} Вціліло гравців: ${data.aliveCount}`;
    survivalInfo.classList.remove('hidden');
  } else {
    survivalInfo.classList.add('hidden');
  }
  const flagBanner = document.getElementById('flag-banner');
  const flagTrack = document.getElementById('flag-track-results');
  if (isFlag) {
    renderFlagTrack(flagTrack, data.flagPos, { capturedTeam: data.capturedTeam, flagWinner: data.flagWinner });
    flagBanner.classList.remove('hidden');
    if (data.flagWinner != null) {
      flagBanner.className = `flag-banner win ${COLORS[data.flagWinner]}`;
      flagBanner.innerHTML = `🚩 <strong>${TEAM_NAMES[data.flagWinner]}</strong> захопили прапор і перемагають! 🏆`;
    } else if (data.capturedTeam != null) {
      flagBanner.className = `flag-banner capture ${COLORS[data.capturedTeam]}`;
      flagBanner.innerHTML = `⚡ <strong>${TEAM_NAMES[data.capturedTeam]}</strong> відповіли найшвидше і захопили точку! (${data.flagPos[data.capturedTeam]}/${FLAG_GOAL})`;
    } else {
      flagBanner.className = 'flag-banner none';
      flagBanner.innerHTML = '🛡️ Ніхто не відповів правильно — прапор залишається на місці.';
    }
  } else {
    flagBanner.classList.add('hidden');
    flagTrack.classList.add('hidden');
    flagTrack.innerHTML = '';
  }
  const maxCount = Math.max(...data.distribution, 1);
  const chart = document.getElementById('bar-chart');
  chart.innerHTML = '';
  data.distribution.forEach((count, i) => {
    const bar = document.createElement('div');
    bar.className = `bar ${COLORS[i]}`;
    bar.style.height = `${(count / maxCount) * 180 + 4}px`;
    bar.innerHTML = `<span class="bar-count">${count}</span><span class="bar-label">${SHAPES[i]}</span>`;
    chart.appendChild(bar);
  });
  const grid = document.getElementById('results-answers');
  grid.innerHTML = '';
  grid.classList.toggle('three', isFlag);
  const q = currentQuiz.questions[data.questionIndex];
  const answers = isFlag ? data.answers : q.answers;
  const images = isFlag ? flagAnswerImages : (q.answerImages || []);
  const rightOnBoard = new Set(data.correctIndices || [data.correctIndex]);
  if (data.inputAnswer) {
    const correctWord = data.correctAnswer || '';
    grid.innerHTML = `<div class="answer-block correct" style="grid-column:1/-1"><strong>Правильне слово: ${escapeHtml(correctWord)}</strong></div>` +
      (data.results || []).map(r => `<div class="answer-block ${r.correct ? 'correct' : 'dim'}" style="grid-column:1/-1"><strong>${escapeHtml(r.nickname)}:</strong> ${r.answer == null ? 'Не відповів' : escapeHtml(r.answer)} ${r.correct ? '✓' : '✗'}</div>`).join('');
    document.getElementById('next-btn').textContent = 'Далі →';
    return;
  }
  answers.forEach((ans, i) => {
    const block = document.createElement('div');
    block.className = `answer-block ${COLORS[i]} ${rightOnBoard.has(i) ? 'correct' : 'dim'}`;
    const aImg = images[i];
    block.innerHTML = `<span class="shape">${SHAPES[i]}</span>${aImg ? `<img class="a-img" src="${aImg}" alt="">` : ''}<span>${escapeHtml(ans)}</span><span class="count">${data.distribution[i]}</span>`;
    grid.appendChild(block);
  });
  document.getElementById('next-btn').textContent = isFlag && data.flagWinner != null ? 'Фінал 🏆' : 'Далі →';
}

function standingsEntries(data) {
  if ((data.mode === 'team' || data.mode === 'flag') && data.teams) {
    return data.teams.map(t => ({ name: t.name, score: t.score, color: t.color, members: t.members.join(', ') }));
  }
  return data.players.map(p => ({
    name: p.nickname, score: p.score, streak: p.streak || 0,
    color: p.team != null ? COLORS[p.team] : null,
    dead: ELIMINATION_MODES.has(data.mode) && !p.alive,
  }));
}

function renderLeaderboard(data) {
  showScreen('leaderboard');
  const list = document.getElementById('leaderboard-list');
  list.innerHTML = '';
  standingsEntries(data).slice(0, 10).forEach((p, i) => {
    const row = document.createElement('div');
    row.className = `leaderboard-row ${i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : ''}`;
    row.innerHTML = `<span class="rank">${i + 1}</span>${p.color ? `<span class="team-dot ${p.color}"></span>` : ''}<span class="name">${escapeHtml(p.name)}${p.members ? `<div class="members">${escapeHtml(p.members)}</div>` : ''}</span>${p.dead ? '<span class="eliminated-tag">💀 вибув</span>' : ''}<span class="score">${p.score} · 🔥 ${p.streak || 0}</span>`;
    list.appendChild(row);
  });
  const isLast = data.questionIndex >= data.totalQuestions - 1;
  document.getElementById('lb-next-btn').textContent = isLast ? 'Фінал 🏆' : 'Далі →';
}

function renderPodium(data) {
  showScreen('podium');
  confetti();
  const flagBanner = document.getElementById('flag-podium-banner');
  const flagTrack = document.getElementById('flag-track-podium');
  if (data.mode === 'flag' && data.flagWinner != null) {
    flagBanner.className = `flag-banner win ${COLORS[data.flagWinner]}`;
    flagBanner.innerHTML = `🚩 Прапор захопили <strong>${TEAM_NAMES[data.flagWinner]}</strong>! 🏆`;
    flagBanner.classList.remove('hidden');
    renderFlagTrack(flagTrack, data.flagPos, { flagWinner: data.flagWinner });
  } else {
    flagBanner.classList.add('hidden');
    flagTrack.classList.add('hidden');
    flagTrack.innerHTML = '';
  }
  const display = document.getElementById('podium-display');
  display.innerHTML = '';
  const entries = standingsEntries(data);
  const top3 = entries.slice(0, 3);
  const placeClasses = ['first', 'second', 'third'];
  const displayOrder = [1, 0, 2];
  displayOrder.forEach(idx => {
    if (!top3[idx]) return;
    const p = top3[idx];
    const place = document.createElement('div');
    place.className = `podium-place ${placeClasses[idx]}`;
    place.innerHTML = `
      <div class="podium-name">${p.color ? `<span class="team-dot ${p.color}"></span> ` : ''}${escapeHtml(p.name)}</div>
      <div class="podium-score">${p.score} очок</div>
      <div class="podium-block">${idx + 1}</div>
    `;
    display.appendChild(place);
  });
  if (entries.length === 0) {
    display.innerHTML = '<p>Немає гравців</p>';
  }
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

document.getElementById('mode-back-btn').addEventListener('click', () => showScreen('quiz-select'));
document.getElementById('create-game-btn').addEventListener('click', () => {
  const checked = [...document.querySelectorAll('.manual-q:checked')].map(x=>Number(x.value));
  const count = Number(document.getElementById('random-question-count')?.value || 0);
  send({ type: 'host_create', quizId: selectedQuizId, mode: selectedMode, questionIndices: checked, randomQuestionCount: count });
});
document.getElementById('start-btn').addEventListener('click', () => send({ type: 'start_game' }));
document.getElementById('end-game-btn').addEventListener('click', () => {
  if (confirm('Завершити гру?')) send({ type: 'end_game' });
});
document.getElementById('skip-btn').addEventListener('click', () => {
  send({ type: 'skip_question' });
});
document.getElementById('next-btn').addEventListener('click', () => send({ type: 'next' }));
document.getElementById('lb-next-btn').addEventListener('click', () => send({ type: 'next' }));
document.getElementById('copy-link-btn').addEventListener('click', copyJoinLink);
document.getElementById('refresh-net-btn').addEventListener('click', () => refreshJoinAddress({ announce: true }));
document.getElementById('download-qr-btn').addEventListener('click', downloadQrPng);

connect();

// PRO-only AI quiz creation. Uses the existing server API and creates a classic lobby.
(function(){
  let proMode = false;
  try { proMode = localStorage.getItem('quizboom-pro') === '1' &&
    localStorage.getItem('quizboom-pro-unlocked') === '1'; } catch(e) {}
  const aiSection = document.getElementById('ai-quiz-section');
  if (proMode && aiSection) aiSection.classList.remove('hidden');
  const btn = document.getElementById('ai-generate-btn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const topic = document.getElementById('ai-topic').value.trim();
    const grade = document.getElementById('ai-grade').value.trim();
    const count = Math.max(1, Math.min(30, Number(document.getElementById('ai-count').value) || 10));
    const err = document.getElementById('ai-error');
    err.textContent = '';
    if (!proMode) { err.textContent = 'Функція доступна лише в PRO.'; return; }
    if (!topic) { err.textContent = 'Введіть тему квізу.'; return; }
    btn.disabled = true; btn.textContent = '⏳ Генерую…';
    try {
      const resp = await fetch('/api/generate-quiz', {
        method: 'POST', headers: {'Content-Type':'application/json'},
        body: JSON.stringify({topic, grade, count})
      });
      const data = await resp.json().catch(()=>({error:'Сервер повернув некоректну відповідь'}));
      if (!resp.ok || data.error) { err.textContent = data.error || `HTTP ${resp.status}`; return; }
      toast(`Квіз «${data.title}» створено!`, 'success');
      send({type:'host_create', quizId:data.quizId, mode:'classic'});
    } catch(e) {
      err.textContent = 'Не вдалося зв’язатися із сервером. Перевір, чи API розгорнуто разом із сервером.';
    } finally {
      btn.disabled = false; btn.textContent = '🚀 Згенерувати квіз';
    }
  });
  document.getElementById('ai-cancel-btn')?.addEventListener('click',()=>{
    aiSection?.classList.add('hidden');
  });
})();
