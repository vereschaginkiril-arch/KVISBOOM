const SHAPES = ['▲', '◆', '●', '■'];
const COLORS = ['red', 'blue', 'yellow', 'green'];

let ws = null;
let questionCount = 0;
let editingId = null;

function connect() {
  const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
  ws = new WebSocket(`${proto}//${location.host}/ws`);
  ws.onmessage = (e) => handleMessage(JSON.parse(e.data));
}

function send(msg) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function handleMessage(data) {
  switch (data.type) {
    case 'quiz_saved':
      alert('Вікторину збережено! 🎉');
      location.href = '/host.html';
      break;
    case 'error':
      document.getElementById('editor-error').textContent = data.message;
      break;
  }
}

function isVideoUrl(url) {
  return /\.(mp4|webm|mov)(\?.*)?$/i.test(url || '');
}

async function uploadMedia(file) {
  const isVideo = file.type.startsWith('video/');
  const limit = isVideo ? 30 * 1024 * 1024 : 5 * 1024 * 1024;
  if (file.size > limit) {
    throw new Error(isVideo ? 'Відео завелике (максимум 30 МБ)' : 'Фото завелике (максимум 5 МБ)');
  }
  const form = new FormData();
  form.append('image', file);
  const res = await fetch('/api/upload', { method: 'POST', body: form });
  const data = await res.json();
  if (!res.ok || data.error) throw new Error(data.error || 'Не вдалося завантажити файл');
  return data.url;
}

function wireMediaUpload(container) {
  const fileInput = container.querySelector('input[type="file"]');
  const urlInput = container.querySelector('input[type="hidden"]');
  const preview = container.querySelector('.img-preview');
  const setUrl = (url) => {
    urlInput.value = url || '';
    if (!url) {
      preview.classList.add('hidden');
      return;
    }
    const old = preview.querySelector('img, video');
    let node;
    if (isVideoUrl(url)) {
      node = document.createElement('video');
      node.src = url;
      node.muted = true;
      node.controls = true;
      node.playsInline = true;
    } else {
      node = document.createElement('img');
      node.src = url;
      node.alt = 'Медіа';
    }
    old.replaceWith(node);
    preview.classList.remove('hidden');
  };
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files[0];
    if (!file) return;
    document.getElementById('editor-error').textContent = '';
    try {
      setUrl(await uploadMedia(file));
    } catch (err) {
      document.getElementById('editor-error').textContent = err.message;
    }
    fileInput.value = '';
  });
  preview.querySelector('.remove-img').addEventListener('click', () => setUrl(''));
  if (urlInput.value) setUrl(urlInput.value);
}

function addQuestion(data) {
  questionCount++;
  const container = document.getElementById('questions-container');
  const div = document.createElement('div');
  div.className = 'question-editor';
  div.dataset.qnum = questionCount;

  const qText = data ? escapeAttr(data.question) : '';
  const answers = data ? data.answers : ['', '', '', ''];
  const answerImages = (data && data.answerImages) || [null, null, null, null];
  const correctList = data ? (Array.isArray(data.correct) ? data.correct : [data.correct]) : [0];
  const time = data ? data.time : 20;
  const qImage = (data && data.image) || '';

  div.innerHTML = `
    <div class="q-header">
      <span class="q-number">Питання ${questionCount}</span>
      <button class="btn-danger remove-q">Видалити</button>
    </div>
    <input type="text" class="q-input" placeholder="Текст питання" value="${qText}" maxlength="200">
    <div class="img-upload-row">
      <label class="upload-btn">📷 Фото / GIF / відео до питання<input type="file" accept="image/png,image/jpeg,image/gif,image/webp,video/mp4,video/webm" class="hidden"></label>
      <div class="img-preview hidden"><img alt="Медіа питання"><button type="button" class="remove-img" title="Прибрати медіа">✕</button></div>
      <input type="hidden" value="${escapeAttr(qImage)}">
    </div>
    <div class="answers-edit">
      ${answers.map((ans, i) => `
        <div class="answer-edit ${COLORS[i]}">
          <span class="shape-icon">${SHAPES[i]}</span>
          <input type="text" class="a-input" placeholder="Відповідь ${i + 1}" value="${escapeAttr(ans)}" maxlength="100">
          <label class="upload-btn" title="Фото до відповіді">📷<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" class="hidden"></label>
          <div class="img-preview hidden"><img alt="Фото відповіді"><button type="button" class="remove-img" title="Прибрати фото">✕</button></div>
          <input type="hidden" value="${escapeAttr(answerImages[i] || '')}">
          <input type="checkbox" name="correct-${questionCount}" value="${i}" ${correctList.includes(i) ? 'checked' : ''} title="Правильна відповідь">
        </div>
      `).join('')}
    </div>
    <div class="multi-hint">☝ Познач галочкою скільки завгодно правильних відповідей</div>
    <div style="margin-top:12px;display:flex;align-items:center;gap:8px;">
      <label style="margin:0;">Час:</label>
      <select class="time-select">
        ${[10, 15, 20, 30, 45, 60, 90, 120].map(t => `<option value="${t}" ${t === time ? 'selected' : ''}>${t} сек</option>`).join('')}
      </select>
    </div>
  `;

  wireMediaUpload(div.querySelector('.img-upload-row'));
  div.querySelectorAll('.answer-edit').forEach(ed => wireMediaUpload(ed));

  div.querySelector('.remove-q').addEventListener('click', () => {
    div.remove();
    renumberQuestions();
  });

  container.appendChild(div);
}

function renumberQuestions() {
  const editors = document.querySelectorAll('.question-editor');
  editors.forEach((ed, i) => {
    ed.querySelector('.q-number').textContent = `Питання ${i + 1}`;
    const boxes = ed.querySelectorAll('input[type="checkbox"]');
    boxes.forEach(r => r.name = `correct-${i + 1}`);
  });
  questionCount = editors.length;
}

function escapeAttr(text) {
  if (!text) return '';
  return text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function collectQuiz() {
  const title = document.getElementById('quiz-title').value.trim();
  const desc = document.getElementById('quiz-desc').value.trim();
  const editors = document.querySelectorAll('.question-editor');
  const questions = [];

  for (const ed of editors) {
    const qText = ed.querySelector('.q-input').value.trim();
    const qImage = ed.querySelector('.img-upload-row input[type="hidden"]').value;
    const aInputs = ed.querySelectorAll('.a-input');
    const answers = Array.from(aInputs).map(a => a.value.trim());
    const answerImages = Array.from(ed.querySelectorAll('.answer-edit input[type="hidden"]')).map(h => h.value || null);
    const checked = Array.from(ed.querySelectorAll('.answer-edit input[type="checkbox"]:checked')).map(c => parseInt(c.value));
    if (!checked.length) return { error: 'Познач хоча б одну правильну відповідь' };
    const correct = checked.length === 1 ? checked[0] : checked;
    const time = parseInt(ed.querySelector('.time-select').value);

    if (!qText && !qImage) {
      return { error: 'Заповніть текст питання або додайте фото / GIF / відео' };
    }
    if (answers.some((a, i) => !a && !answerImages[i])) {
      return { error: 'Заповніть усі 4 відповіді (текстом або фото)' };
    }
    questions.push({ question: qText, answers, correct, time, image: qImage || null, answerImages });
  }

  if (!title) return { error: 'Введіть назву вікторини' };
  if (questions.length === 0) return { error: 'Додайте хоча б одне питання' };

  return { title, description: desc, questions };
}

document.getElementById('add-question-btn').addEventListener('click', () => addQuestion());

document.getElementById('save-quiz-btn').addEventListener('click', () => {
  document.getElementById('editor-error').textContent = '';
  const quiz = collectQuiz();
  if (quiz.error) {
    document.getElementById('editor-error').textContent = quiz.error;
    return;
  }
  send({ type: 'save_quiz', quiz });
});

const urlParams = new URLSearchParams(location.search);
const editId = urlParams.get('edit');
if (editId) {
  editingId = editId;
}

connect();
addQuestion();