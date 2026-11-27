const SHAPES = ['▲', '◆', '●', '■'];
const COLORS = ['red', 'blue', 'yellow', 'green'];
const MODE_NAMES = { classic: '🎯 Класичний', team: '🤝 Командний', survival: '💀 Виживання', blind: '🙈 Сліпий', flag: '🚩 Захопи прапор', blitz: '⚡ Бліц', zen: '🧘 Дзен', double: '✨ Подвійні бали', hardcore: '🔥 Хардкор', chaos: '🎲 Хаос', combo: '🔗 Комбо', reverse: '🙃 Навпаки', penalty: '⚠️ Штраф', escalation: '📈 Ескалація', lucky: '🍀 Фортуна', freeze: '🧊 Заморозка', puzzle: '🧩 Пазл', type: '⌨️ Введи відповідь', poll: '📊 Опитування' };
const ELIMINATION_MODES = new Set(['survival', 'hardcore']);
const MODE_HINTS = {
  reverse: '🙃 Обери НЕПРАВИЛЬНУ відповідь — саме вона дає бали!',
  penalty: '⚠️ Помилка коштує −500 очок. Ризикуй з розумом!',
  escalation: '📈 Далі — менше часу й більше балів. Тримай темп!',
  freeze: '🧊 Помилка заморозить тебе на наступне питання!',
};
function modeHint(mode, mult) {
  if (mode === 'lucky') return `🍀 Фортуна: множник цього питання ×${mult || 1}!`;
  return MODE_HINTS[mode] || '';
}
const TEAM_NAMES = ['Червоні', 'Сині', 'Жовті', 'Зелені'];
const FLAG_GOAL = 3;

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
    const mine = myTeam === t;
    const lane = document.createElement('div');
    lane.className = `flag-lane ${color}${won ? ' winner' : ''}${mine ? ' mine' : ''}`;
    lane.innerHTML = `<div class="lane-label"><span class="team-dot ${color}"></span>${TEAM_NAMES[t]}${mine ? ' (ти)' : ''}${won ? ' 🏆' : ''}</div><div class="lane-track"></div>`;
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
let myNickname = '';
let myScore = 0;
let myMode = 'classic';
let myTeam = null;
let hasAnswered = false;
let currentQuestionData = null;
let questionTime = 20;
let wasKicked = false;

// PRO mode flag
let proMode = false;
try { proMode = localStorage.getItem('quizboom-pro') === '1' || sessionStorage.getItem('quizboom-pro') === '1'; } catch(e) {}

// Answer log for PRO breakdown
let answerLog = [];
let selectedAnswerForLog = null;

function recordAnswerSubmission(payload) {
  if (!proMode || !currentQuestionData || selectedAnswerForLog) return;
  const q = currentQuestionData;
  let chosen = '';
  if (payload.answerText != null) chosen = String(payload.answerText);
  else if (Array.isArray(payload.answerIndices)) chosen = payload.answerIndices.map(i => q.answers?.[i] || '').join(', ');
  else if (Number.isInteger(payload.answerIndex)) chosen = q.answers?.[payload.answerIndex] || '';
  selectedAnswerForLog = {
    questionIndex: q.questionIndex,
    question: q.question || 'Питання',
    yourAnswer: chosen || 'Не відповів',
    correctAnswer: '',
    correct: false
  };
}
function recordAnswerResult(result) {
  if (!proMode || !currentQuestionData) return;
  if (!selectedAnswerForLog) {
    selectedAnswerForLog = {
      questionIndex: currentQuestionData.questionIndex,
      question: currentQuestionData.question || 'Питання',
      yourAnswer: result.typedAnswer || (result.yourAnswer == null ? 'Не відповів' :
        (Array.isArray(result.yourAnswer) ? result.yourAnswer.map(i => currentQuestionData.answers?.[i] || '').join(', ') :
        (currentQuestionData.answers?.[result.yourAnswer] || String(result.yourAnswer)))),
      correctAnswer: '',
      correct: false
    };
  }
  const correctIndices = result.correctIndices || (Number.isInteger(result.correctIndex) ? [result.correctIndex] : []);
  selectedAnswerForLog.correct = !!result.correct;
  selectedAnswerForLog.correctAnswer = result.correctAnswer ||
    correctIndices.map(i => currentQuestionData.answers?.[i] || '').join(', ');
  if (!selectedAnswerForLog.correct) answerLog.push({ ...selectedAnswerForLog });
  selectedAnswerForLog = null;
}
function renderProBreakdown() {
  const wrap = document.getElementById('pro-breakdown');
  const list = document.getElementById('pro-breakdown-list');
  if (!wrap || !list || !proMode) return;
  wrap.classList.remove('hidden');
  list.innerHTML = '';
  if (!answerLog.length) {
    list.textContent = '🎉 Помилок немає! Чудовий результат.';
    return;
  }
  answerLog.forEach((item, index) => {
    const card = document.createElement('div');
    card.style.cssText = 'background:var(--glass);border:1px solid var(--glass-border);border-radius:12px;padding:14px;margin:10px 0;';
    const q = document.createElement('strong'); q.textContent = `${index + 1}. ${item.question}`;
    const yours = document.createElement('div'); yours.textContent = `Твоя відповідь: ${item.yourAnswer}`;
    const right = document.createElement('div'); right.textContent = `Правильна відповідь: ${item.correctAnswer || 'дивись правильний варіант у грі'}`;
    right.style.color = '#57cc99';
    card.append(q, yours, right); list.appendChild(card);
  });
}
async function explainProMistakes() {
  const grade = document.getElementById('pro-class-input')?.value.trim();
  const output = document.getElementById('pro-explain-result');
  const button = document.getElementById('pro-explain-btn');
  if (!grade) { output.textContent = 'Спочатку впиши свій клас.'; return; }
  if (!answerLog.length) { output.textContent = 'У тебе немає помилок для розбору — молодець!'; return; }
  button.disabled = true; button.textContent = '🤖 ШІ готує пояснення…'; output.textContent = '';
  try {
    const response = await fetch('/api/explain-answers', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grade, mistakes: answerLog })
    });
    const data = await response.json();
    if (!response.ok || data.error) throw new Error(data.error || 'Не вдалося отримати пояснення');
    output.textContent = data.explanation || 'ШІ не повернув пояснення.';
  } catch (error) {
    output.textContent = error.message || 'Помилка з’єднання із сервером.';
  } finally {
    button.disabled = false; button.textContent = '🤖 Пояснити як для мого класу';
  }
}

function updatePlayerTimer(remaining) {
  const el = document.getElementById('player-timer');
  el.textContent = remaining;
  el.classList.toggle('low', remaining <= 5);
}

function updatePlayerProgress(questionIndex, totalQuestions) {
  const done = questionIndex;
  const remaining = totalQuestions - questionIndex;
  document.getElementById('pq-progress').textContent = `Питання ${questionIndex + 1} з ${totalQuestions}`;
  document.getElementById('pq-counts').textContent = `✅ ${done} зроблено · ⏳ ${remaining} залишилось`;
  document.getElementById('pq-bar').style.width = `${((questionIndex + 1) / totalQuestions) * 100}%`;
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

function standingsEntries(data) {
  if ((data.mode === 'team' || data.mode === 'flag') && data.teams) {
    return data.teams.map(t => ({ name: t.name, score: t.score, color: t.color, members: t.members.join(', ') }));
  }
  return data.players.map(p => ({
    name: p.nickname, score: p.score,
    color: p.team != null ? COLORS[p.team] : null,
    dead: ELIMINATION_MODES.has(data.mode) && !p.alive,
  }));
}

function setTeamBanner(el, team) {
  if (team == null) {
    el.classList.add('hidden');
    return;
  }
  el.className = `team-banner ${COLORS[team]}`;
  el.textContent = `${SHAPES[team]} Команда: ${TEAM_NAMES[team]}`;
}

function connect() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${location.host}/ws`);
  ws.onmessage = (e) => handleMessage(JSON.parse(e.data));
  ws.onclose = () => {
    if (wasKicked) return;
    if (!document.getElementById('join-screen').classList.contains('hidden')) return;
    showScreen('disconnected');
  };
}

function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function showScreen(id) {
  ['join-screen', 'player-lobby', 'player-question', 'player-result', 'player-leaderboard', 'player-gameover', 'disconnected', 'kicked'].forEach(s => {
    document.getElementById(s).classList.add('hidden');
  });
  document.getElementById(id).classList.remove('hidden');
  document.getElementById(id).classList.add('fade-in');
}

function handleMessage(data) {
  switch (data.type) {
    case 'joined':
      myNickname = data.nickname;
      answerLog = [];
      myMode = data.mode || 'classic';
      myTeam = null;
      document.getElementById('player-nickname').textContent = data.nickname;
      document.getElementById('lobby-title').textContent = data.quizTitle;
      document.getElementById('lobby-mode').textContent = MODE_NAMES[myMode] || '';
      showScreen('player-lobby');
      if (window.QuizAudio) { QuizAudio.join(); QuizAudio.startMusic(); }
      break;
    case 'question_start':
    case 'question_live_update':
      hasAnswered = false;
      selectedAnswerForLog = null;
      currentQuestionData = data;
      renderPlayerQuestion(data);
      if (window.QuizAudio) {
        QuizAudio.stopMusic(); QuizAudio.start();
        if (data.frozen) QuizAudio.freeze();
        else if (data.mode === 'lucky' && data.multiplier > 1) QuizAudio.lucky();
      }
      break;
    case 'tick':
      updatePlayerTimer(data.remaining);
      if (window.QuizAudio) QuizAudio.tick(data.remaining <= 5);
      break;
    case 'answer_received':
      hasAnswered = true;
      highlightSelectedAnswer(data.answerIndex);
      document.getElementById('waiting-answer').classList.remove('hidden');
      break;
    case 'answer_result':
      recordAnswerResult(data);
      renderPlayerResult(data);
      if (window.QuizAudio) { if (data.correct) QuizAudio.correct(data.streak); else QuizAudio.wrong(); }
      break;
    case 'leaderboard':
      renderPlayerLeaderboard(data);
      if (window.QuizAudio) QuizAudio.leaderboard();
      break;
    case 'game_over':
      renderPlayerGameOver(data);
      if (window.QuizAudio) { QuizAudio.podium(); QuizAudio.startMusic(); }
      break;
    case 'kicked':
      wasKicked = true;
      document.getElementById('kicked-msg').textContent = data.message || 'Хост видалив тебе з лобі.';
      showScreen('kicked');
      break;
    case 'host_disconnected':
    case 'game_ended':
      showScreen('disconnected');
      break;
    case 'error':
      document.getElementById('error-msg').textContent = data.message;
      break;
  }
}

function renderPlayerQuestion(data) {
  showScreen('player-question');
  myMode = data.mode || myMode;
  if (data.team != null) myTeam = data.team;
  const isFlag = myMode === 'flag';
  setTeamBanner(document.getElementById('team-banner'), (myMode === 'team' || isFlag) ? myTeam : null);
  const hint = document.getElementById('pq-mode-hint');
  const hintText = modeHint(myMode, data.multiplier);
  hint.textContent = hintText;
  hint.classList.toggle('hidden', !hintText);
  const flagTrack = document.getElementById('pq-flag');
  if (isFlag) {
    renderFlagTrack(flagTrack, data.flagPos, { goal: data.flagGoal });
  } else {
    flagTrack.classList.add('hidden');
    flagTrack.innerHTML = '';
  }
  questionTime = data.time;
  updatePlayerProgress(data.questionIndex, data.totalQuestions);
  updatePlayerTimer(data.time);
  document.getElementById('pq-text').textContent = data.blind ? '🙈 Сліпий режим — дивись на екран хоста!' : data.question;

  const mediaBox = document.getElementById('pq-media');
  if (data.image) {
    mediaBox.innerHTML = questionMediaHtml(data.image);
    mediaBox.classList.remove('hidden');
  } else {
    mediaBox.innerHTML = '';
    mediaBox.classList.add('hidden');
  }

  const eliminated = ELIMINATION_MODES.has(myMode) && data.alive === false;
  const frozen = myMode === 'freeze' && data.frozen === true;
  document.getElementById('pq-eliminated').classList.toggle('hidden', !eliminated);
  document.getElementById('pq-frozen').classList.toggle('hidden', !frozen);
  document.getElementById('waiting-answer').classList.add('hidden');
  const container = document.getElementById('player-answers');
  container.innerHTML = '';
  container.classList.toggle('three', isFlag);
  if (eliminated || frozen) return;

  if (data.inputAnswer || myMode === 'type') {
    const wrap = document.createElement('div'); wrap.className = 'qb-type-answer';
    const input = document.createElement('input'); input.type = 'text'; input.placeholder = 'Введи одне слово…'; input.maxLength = 40; input.autocomplete = 'off';
    const submit = document.createElement('button'); submit.className = 'btn-primary'; submit.textContent = 'Відповісти';
    const sendTyped = () => { if (hasAnswered || !input.value.trim()) return; const payload={type:'answer', answerText:input.value.trim()}; recordAnswerSubmission(payload); send(payload); };
    submit.addEventListener('click',sendTyped); input.addEventListener('keydown',e=>{if(e.key==='Enter')sendTyped();}); wrap.append(input,submit); container.appendChild(wrap);
  } else if (myMode === 'puzzle') {
    const intro = document.createElement('p'); intro.className='qb-puzzle-instruction'; intro.textContent='Перетягни картки у правильному порядку'; container.appendChild(intro);
    const list = document.createElement('div'); list.className='qb-puzzle-list';
    const order = data.answers.map((ans,i)=>({ans,i})).sort(()=>Math.random()-.5);
    order.forEach(item=>{const card=document.createElement('button');card.type='button';card.className='qb-puzzle-card';card.draggable=true;card.dataset.original=String(item.i);card.textContent=item.ans;card.addEventListener('click',()=>{if(card.previousElementSibling)list.insertBefore(card,card.previousElementSibling);});list.appendChild(card);});
    let dragged=null; list.querySelectorAll('.qb-puzzle-card').forEach(card=>{card.addEventListener('dragstart',()=>{dragged=card;card.classList.add('dragging');});card.addEventListener('dragend',()=>{card.classList.remove('dragging');dragged=null;});card.addEventListener('dragover',e=>{e.preventDefault();if(dragged&&dragged!==card){const r=card.getBoundingClientRect();list.insertBefore(dragged,e.clientY<r.top+r.height/2?card:card.nextSibling);}});});
    const submit=document.createElement('button');submit.className='btn-primary';submit.textContent='Підтвердити порядок';submit.addEventListener('click',()=>{if(hasAnswered)return;const correct=list.querySelectorAll('.qb-puzzle-card');const valid=[...correct].every((el,i)=>Number(el.dataset.original)===i);const payload={type:'answer',answerIndex:valid?0:1}; recordAnswerSubmission(payload); send(payload);});container.append(list,submit);
  } else {
    const selectedMulti = new Set();
    let submitMulti = null;
    data.answers.forEach((ans, i) => {
      const btn = document.createElement('button');
      btn.className = `player-answer-btn ${COLORS[i]}`;
      const img = data.answerImages && data.answerImages[i];
      btn.innerHTML = `<span class="shape">${SHAPES[i]}</span>` +
        (img ? `<img class="a-img" src="${img}" alt="">` : '') +
        `<span class="text">${escapeHtml(ans)}</span>`;
      btn.addEventListener('click', () => {
        if (hasAnswered) return;
        if (data.multiSelect) {
          if (selectedMulti.has(i)) selectedMulti.delete(i); else selectedMulti.add(i);
          btn.classList.toggle('selected', selectedMulti.has(i));
          submitMulti.disabled = selectedMulti.size === 0;
        } else {
          const payload={ type: 'answer', answerIndex: i }; recordAnswerSubmission(payload); send(payload);
        }
      });
      container.appendChild(btn);
    });
    if (data.multiSelect) {
      submitMulti = document.createElement('button');
      submitMulti.className = 'btn-primary';
      submitMulti.textContent = 'Підтвердити відповіді';
      submitMulti.disabled = true;
      submitMulti.addEventListener('click', () => {
        if (!hasAnswered && selectedMulti.size) {
          const payload={ type: 'answer', answerIndices: [...selectedMulti] };
          recordAnswerSubmission(payload); send(payload);
        }
      });
      container.appendChild(submitMulti);
    }
  }
}

function highlightSelectedAnswer(index) {
  const selected = new Set(Array.isArray(index) ? index : [index]);
  const buttons = document.querySelectorAll('.player-answer-btn');
  buttons.forEach((btn, i) => {
    btn.disabled = true;
    if (selected.has(i)) {
      btn.classList.add('selected');
    } else {
      btn.classList.add('dimmed');
    }
  });
}

function renderPlayerResult(data) {
  showScreen('player-result');
  myScore = data.totalScore;
  const icon = document.getElementById('result-icon');
  const text = document.getElementById('result-text');
  const points = document.getElementById('result-points');
  const total = document.getElementById('result-total');
  const rank = document.getElementById('result-rank');
  const streakContainer = document.getElementById('streak-container');

  if (data.correct) {
    icon.textContent = '✅';
    text.textContent = myMode === 'reverse' ? 'Вірно! Обрано хибну відповідь 🙃' : 'Правильно!';
    text.style.color = '#4caf50';
    points.textContent = `+${data.points} очок`;
    points.style.color = '#4caf50';
  } else {
    icon.textContent = '❌';
    text.textContent = data.yourAnswer === null ? 'Час вийшов!'
      : myMode === 'reverse' ? 'Обрано правильну — у «Навпаки» це 0!'
      : data.points < 0 ? 'Неправильно — штраф!' : 'Неправильно';
    text.style.color = '#e21b3c';
    points.textContent = `${data.points > 0 ? '+' : ''}${data.points} очок`;
    points.style.color = '#e21b3c';
  }
  icon.classList.remove('pop', 'shake'); void icon.offsetWidth;
  icon.classList.add(data.correct ? 'pop' : 'shake');
  total.textContent = `Всього: ${data.totalScore} очок`;
  rank.textContent = `Твоє місце: ${data.rank}`;

  streakContainer.innerHTML = '';
  if (data.streak > 1) {
    const badge = document.createElement('div');
    badge.className = 'streak-badge';
    badge.textContent = `🔥 Серія ${data.streak} правильних!`;
    streakContainer.appendChild(badge);
  }
  const flagBanner = document.getElementById('result-flag-banner');
  const flagTrack = document.getElementById('result-flag');
  if (data.mode === 'flag') {
    renderFlagTrack(flagTrack, data.flagPos, { capturedTeam: data.capturedTeam, flagWinner: data.flagWinner });
    flagBanner.classList.remove('hidden');
    if (data.flagWinner != null) {
      flagBanner.className = `flag-banner win ${COLORS[data.flagWinner]}`;
      flagBanner.innerHTML = data.flagWinner === myTeam
        ? '🏆 Твоя команда захопила прапор! Перемога!'
        : `🚩 Прапор захопили ${TEAM_NAMES[data.flagWinner]}.`;
    } else if (data.capturedTeam != null) {
      flagBanner.className = `flag-banner capture ${COLORS[data.capturedTeam]}`;
      flagBanner.innerHTML = data.capturedTeam === myTeam
        ? `⚡ Твоя команда захопила точку! (${data.flagPos[data.capturedTeam]}/${FLAG_GOAL})`
        : `⚡ ${TEAM_NAMES[data.capturedTeam]} захопили точку. (${data.flagPos[data.capturedTeam]}/${FLAG_GOAL})`;
    } else {
      flagBanner.className = 'flag-banner none';
      flagBanner.innerHTML = '🛡️ Ніхто не відповів правильно — позиції без змін.';
    }
  } else {
    flagBanner.classList.add('hidden');
    flagTrack.classList.add('hidden');
    flagTrack.innerHTML = '';
  }
  document.getElementById('result-eliminated').classList.toggle('hidden', !data.eliminated);
}

function renderPlayerLeaderboard(data) {
  showScreen('player-leaderboard');
  const entries = standingsEntries(data);
  const list = document.getElementById('player-lb-list');
  list.innerHTML = '';
  entries.slice(0, 5).forEach((p, i) => {
    const row = document.createElement('div');
    row.className = `leaderboard-row ${i === 0 ? 'top1' : i === 1 ? 'top2' : i === 2 ? 'top3' : ''}`;
    if (data.mode !== 'team' && p.name === myNickname) {
      row.style.outline = '3px solid var(--purple)';
    }
    if (p.dead) row.classList.add('dead');
    const dot = p.color ? `<span class="team-dot ${p.color}"></span>` : '';
    const members = p.members ? `<div class="lb-members">${escapeHtml(p.members)}</div>` : '';
    row.innerHTML = `<span class="rank">${i + 1}</span><span class="name">${dot}${escapeHtml(p.name)}${p.dead ? ' 💀' : ''}${members}</span><span class="score">${p.score}</span>`;
    list.appendChild(row);
  });
  const myRank = (data.mode === 'team' || data.mode === 'flag')
    ? (data.teams || []).findIndex(t => t.members && t.members.includes(myNickname)) + 1
    : data.players.findIndex(p => p.nickname === myNickname) + 1;
  document.getElementById('player-lb-rank').textContent = myRank > 5 ? `Твоє місце: ${myRank} з ${entries.length}` : '';
}

function renderPlayerGameOver(data) {
  showScreen('player-gameover');
  renderProBreakdown();
  const flagBanner = document.getElementById('gameover-flag-banner');
  const flagTrack = document.getElementById('gameover-flag');
  if (data.mode === 'flag' && data.flagWinner != null) {
    flagBanner.className = `flag-banner win ${COLORS[data.flagWinner]}`;
    flagBanner.innerHTML = data.flagWinner === myTeam
      ? '🏆 Твоя команда захопила прапор! Перемога!'
      : `🚩 Прапор захопили ${TEAM_NAMES[data.flagWinner]}.`;
    flagBanner.classList.remove('hidden');
    renderFlagTrack(flagTrack, data.flagPos, { flagWinner: data.flagWinner });
  } else {
    flagBanner.classList.add('hidden');
    flagTrack.classList.add('hidden');
    flagTrack.innerHTML = '';
  }
  const entries = standingsEntries(data);
  const podium = document.getElementById('player-podium');
  podium.innerHTML = '';
  const top3 = entries.slice(0, 3);
  const placeClasses = ['first', 'second', 'third'];
  const displayOrder = [1, 0, 2];
  displayOrder.forEach(idx => {
    if (!top3[idx]) return;
    const p = top3[idx];
    const place = document.createElement('div');
    place.className = `podium-place ${placeClasses[idx]}`;
    place.innerHTML = `
      <div class="podium-name">${escapeHtml(p.name)}</div>
      <div class="podium-score">${p.score} очок</div>
      <div class="podium-block">${idx + 1}</div>
    `;
    podium.appendChild(place);
  });
  const myRank = (data.mode === 'team' || data.mode === 'flag')
    ? (data.teams || []).findIndex(t => t.members && t.members.includes(myNickname)) + 1
    : data.players.findIndex(p => p.nickname === myNickname) + 1;
  const myPlayer = data.players.find(p => p.nickname === myNickname);
  document.getElementById('final-score').textContent = myPlayer ? `Твій результат: ${myPlayer.score} очок` : '';
  document.getElementById('final-rank').textContent = myRank ? `Твоє місце: ${myRank} з ${entries.length}` : '';
  confetti();
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

document.getElementById('join-btn').addEventListener('click', () => {
  const pin = document.getElementById('pin-input').value.trim();
  const nickname = document.getElementById('nickname-input').value.trim();
  document.getElementById('error-msg').textContent = '';
  if (!pin || !nickname) {
    document.getElementById('error-msg').textContent = 'Введіть PIN та нікнейм';
    return;
  }
  send({ type: 'join', pin, nickname });
});

document.getElementById('nickname-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('join-btn').click();
});
document.getElementById('pin-input').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') document.getElementById('nickname-input').focus();
});

const urlParams = new URLSearchParams(location.search);
const pinParam = urlParams.get('pin');
if (pinParam) {
  document.getElementById('pin-input').value = pinParam;
  const nick = document.getElementById('nickname-input');
  if (nick) nick.focus();
}

if (proMode) {
  const explainButton = document.getElementById('pro-explain-btn');
  if (explainButton) explainButton.addEventListener('click', explainProMistakes);
}

connect();