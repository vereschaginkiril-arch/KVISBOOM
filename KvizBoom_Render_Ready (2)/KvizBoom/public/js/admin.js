(() => {
  // Admin panel is a PRO setting; the older archive used quizboom-pro as the gate.
  let proEnabled = false, adminEnabled = false;
  try {
    proEnabled = localStorage.getItem('quizboom-pro') === '1' &&
      localStorage.getItem('quizboom-pro-unlocked') === '1';
    adminEnabled = localStorage.getItem('quizboom-admin-enabled') === '1';
  } catch(e) {}
  if (!proEnabled || !adminEnabled) return;
  const $ = id => document.getElementById(id);
  let unlocked = false, players = [], currentQuestion = null;
  const panel = document.createElement('section');
  panel.id = 'qb-admin';
  panel.className = 'hidden';
  panel.innerHTML = `<div class="qb-admin-backdrop"></div><div class="qb-admin-dialog"><button id="qb-admin-close" class="qb-admin-close">✕</button><h2>🔒 Адмін-панель</h2><div id="qb-admin-login"><p>Введи пароль адміністратора</p><input id="qb-admin-password" type="password" placeholder="Пароль"><button id="qb-admin-enter">Увійти</button><div id="qb-admin-error"></div></div><div id="qb-admin-tools" class="hidden"><div class="qb-admin-tabs"><button data-tab="players" class="active">Учасники</button><button data-tab="answers">Питання / відповіді</button></div><div id="qb-admin-players-tab"><p>Керування учасниками гри</p><div id="qb-admin-player-list"></div><label class="qb-admin-highlight"><input type="checkbox" id="qb-admin-own-highlight"> Підсвічувати мій профіль</label></div><div id="qb-admin-answers-tab" class="hidden"><div id="qb-admin-answer-history"><div class="qb-admin-note">Очікуємо початку питання…</div></div><div id="qb-admin-edit-box" class="hidden"></div><div class="qb-admin-timer"><label>Скільки секунд залишити:</label><input id="qb-admin-time" type="number" min="1" max="240" value="20"><button id="qb-admin-set-time">Змінити час</button></div><button id="qb-admin-screamer" class="qb-admin-screamer">😱 Увімкнути скрімер для всіх</button></div></div></div>`;
  document.body.appendChild(panel);
  const style = document.createElement('style');
  style.textContent = `#qb-admin-toggle{position:fixed;right:18px;bottom:18px;z-index:9998;border:0;border-radius:50%;width:54px;height:54px;background:#202044;color:white;font-size:24px;box-shadow:0 5px 20px #0005;cursor:pointer}#qb-admin{position:fixed;inset:0;z-index:9999;display:grid;place-items:center;font-family:inherit}#qb-admin.hidden{display:none}#qb-admin .qb-admin-backdrop{position:absolute;inset:0;background:#09091acc;backdrop-filter:blur(4px)}#qb-admin .qb-admin-dialog{position:relative;width:min(92vw,480px);max-height:82vh;overflow:auto;background:#fff;color:#222;padding:26px;border-radius:20px;box-shadow:0 20px 70px #0008}#qb-admin h2{margin:0 0 18px}#qb-admin input[type=password]{width:100%;padding:13px;border:1px solid #bbb;border-radius:10px;margin:8px 0}#qb-admin button{cursor:pointer;border:0;border-radius:9px;padding:10px 14px;background:#5546d8;color:white;font-weight:700}#qb-admin .qb-admin-close{float:right;background:#eee;color:#333}#qb-admin-error{color:#c22;margin-top:8px}#qb-admin .qb-admin-tabs{display:flex;gap:8px;margin:10px 0 16px}#qb-admin .qb-admin-tabs button{background:#eee;color:#333}#qb-admin .qb-admin-tabs button.active{background:#5546d8;color:#fff}#qb-admin-answer-history{display:grid;gap:10px}#qb-admin .qb-admin-answer-card{border:1px solid #ddd;border-radius:12px;padding:12px}#qb-admin .qb-admin-answer-card h3{font-size:15px;margin:0 0 8px}#qb-admin .qb-admin-answer-card .correct-answer{background:#d8f7df;color:#155724;border-radius:8px;padding:8px;font-weight:700}#qb-admin .qb-admin-answer-card .other-answer{padding:7px;color:#666}#qb-admin-player-list{display:grid;gap:8px;margin:12px 0}#qb-admin .qb-admin-player{display:flex;align-items:center;justify-content:space-between;padding:10px;background:#f2f2f8;border-radius:10px}#qb-admin .qb-admin-player-actions{display:flex;gap:5px}#qb-admin .qb-admin-player-actions button{padding:7px 10px}#qb-admin .qb-admin-note{color:#666;padding:12px}.qb-admin-highlight{display:flex;gap:8px;align-items:center}#qb-admin-edit-box{margin-top:12px;padding:12px;border:1px solid #ddd;border-radius:12px}#qb-admin-edit-box label,#qb-admin .qb-admin-timer label{display:block;font-weight:700;margin:8px 0 4px}#qb-admin-edit-box input,#qb-admin .qb-admin-timer input{box-sizing:border-box;width:100%;padding:9px;border:1px solid #bbb;border-radius:8px;margin:3px 0}#qb-admin-edit-box .qb-correct-row{display:flex;gap:8px;align-items:center;margin:5px 0}#qb-admin .qb-admin-timer{display:grid;grid-template-columns:1fr 90px auto;gap:8px;align-items:end;margin:14px 0}#qb-admin .qb-admin-screamer{background:#b51d2a;width:100%;margin-top:8px}#qb-screamer-overlay{position:fixed;inset:0;z-index:100000;background:#000;display:none;align-items:center;justify-content:center}#qb-screamer-overlay.active{display:flex;animation:qb-flash .08s steps(2) infinite}#qb-screamer-overlay img{width:100vw;height:100vh;object-fit:contain}#qb-screamer-overlay .qb-screamer-x{position:absolute;right:12px;top:12px;background:#fff;color:#111;border:0;border-radius:50%;width:36px;height:36px;font-size:20px}@keyframes qb-flash{0%,100%{background:#000}50%{background:#160000}}`;
  document.head.appendChild(style);
  const screamImages=['/media/screamer.png','/media/screamer-skull.jpg','/media/screamer-grin.jpg','/media/screamer-doll.jpg','/media/screamer-shadow.jpg']; let lastScream=-1; const screamOverlay=document.createElement('div'); screamOverlay.id='qb-screamer-overlay'; screamOverlay.innerHTML='<img src="/media/screamer.png" alt="Скрімер"><button class="qb-screamer-x" aria-label="Закрити">✕</button>'; document.body.appendChild(screamOverlay); function showScreamer(){let n=Math.floor(Math.random()*screamImages.length);if(screamImages.length>1&&n===lastScream)n=(n+1+Math.floor(Math.random()*(screamImages.length-1)))%screamImages.length;lastScream=n;const img=screamOverlay.querySelector('img');img.src=screamImages[n];screamOverlay.classList.add('active');}
  const btn = document.createElement('button'); btn.id='qb-admin-toggle'; btn.type='button'; btn.textContent='🔒'; btn.title='Адмін-панель'; btn.setAttribute('aria-label','Адмін-панель'); document.body.appendChild(btn);
  const show = () => { panel.classList.remove('hidden'); if (!unlocked) { $('qb-admin-password').value=''; $('qb-admin-error').textContent=''; $('qb-admin-login').classList.remove('hidden'); $('qb-admin-tools').classList.add('hidden'); setTimeout(()=>$('qb-admin-password').focus(),50); } };
  const hide = () => panel.classList.add('hidden');
  btn.addEventListener('click',show); $('qb-admin-close').addEventListener('click',hide); panel.querySelector('.qb-admin-backdrop').addEventListener('click',hide);
  async function adminLogin(){const button=$('qb-admin-enter');button.disabled=true;try{const response=await fetch('/api/verify-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({purpose:'admin',password:$('qb-admin-password').value})});const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||'Неправильний пароль');unlocked=true;$('qb-admin-login').classList.add('hidden');$('qb-admin-tools').classList.remove('hidden');render();}catch(error){$('qb-admin-error').textContent=error.message;}finally{button.disabled=false;}}
  $('qb-admin-enter').addEventListener('click',adminLogin);
  $('qb-admin-password').addEventListener('keydown',e=>{if(e.key==='Enter')adminLogin();});
  function sendAdmin(data){if(typeof send==='function')send(data);}
  function esc(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  function render(){const root=$('qb-admin-player-list');if(!players.length){root.innerHTML='<div class="qb-admin-note">Поки немає учасників активної гри.</div>';return;}root.innerHTML=players.map(p=>`<div class="qb-admin-player"><span>${esc(p.nickname)} · ${Number(p.score)||0} балів · 🔥 ${Number(p.streak)||0}</span><div class="qb-admin-player-actions"><button data-act="streak" data-id="${esc(p.id)}">🔥 Серія</button><button data-act="score" data-id="${esc(p.id)}">±</button><button data-act="name" data-id="${esc(p.id)}">✎</button><button data-act="kick" data-id="${esc(p.id)}">×</button></div></div>`).join('');root.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{const p=players.find(x=>String(x.id)===b.dataset.id);if(!p)return;if(b.dataset.act==='streak'){const v=prompt('Встановити серію правильних відповідей підряд:',String(Number(p.streak)||0));if(v!==null&&/^\\d+$/.test(v.trim()))sendAdmin({type:'admin_set_streak',playerId:p.id,streak:Number(v)});else if(v!==null)alert('Введи ціле число від 0.');}if(b.dataset.act==='score'){const v=prompt('Зміна балів (+ або −):','100');if(v!==null&&Number.isFinite(Number(v)))sendAdmin({type:'admin_score',playerId:p.id,delta:Number(v)});}if(b.dataset.act==='name'){const v=prompt('Новий нікнейм:',p.nickname);if(v&&v.trim())sendAdmin({type:'admin_rename',playerId:p.id,nickname:v.trim()});}if(b.dataset.act==='kick'&&confirm(`Видалити ${p.nickname} з гри?`))sendAdmin({type:'kick_player',playerId:p.id});}));}
  panel.querySelectorAll('.qb-admin-tabs button').forEach(b=>b.addEventListener('click',()=>{panel.querySelectorAll('.qb-admin-tabs button').forEach(x=>x.classList.toggle('active',x===b));$('qb-admin-players-tab').classList.toggle('hidden',b.dataset.tab!=='players');$('qb-admin-answers-tab').classList.toggle('hidden',b.dataset.tab!=='answers');}));
  $('qb-admin-own-highlight').addEventListener('change',e=>document.body.classList.toggle('qb-own-highlight',e.target.checked));
  $('qb-admin-set-time').addEventListener('click',()=>{const n=Number($('qb-admin-time').value);if(Number.isInteger(n)&&n>=1&&n<=240)sendAdmin({type:'admin_set_timer',remaining:n});else alert('Введи час від 1 до 240 секунд.');});
  $('qb-admin-screamer').addEventListener('click',()=>{if(confirm('Показати скрімер і гучний звук на всіх пристроях у цій грі?'))sendAdmin({type:'admin_screamer'});});
  screamOverlay.querySelector('button').addEventListener('click',()=>{screamOverlay.classList.remove('active');}); window.addEventListener('qb-screamer',showScreamer);
  function renderAnswers(){
    const root=$('qb-admin-answer-history');
    if(!currentQuestion){root.innerHTML='<div class="qb-admin-note">Очікуємо початку наступного питання…</div>';return;}
    const right=(currentQuestion.correct||[]);
    if(currentQuestion.inputAnswer){root.innerHTML=`<div class="qb-admin-answer-card"><h3>Питання ${currentQuestion.number} з ${currentQuestion.total}: ${esc(currentQuestion.question||'')}</h3><div class="correct-answer">Правильне слово: ${esc((currentQuestion.acceptedAnswers||[])[0]||'')}</div></div>`;return;}
    root.innerHTML=`<div class="qb-admin-answer-card"><h3>Зараз питання ${currentQuestion.number} з ${currentQuestion.total}: ${esc(currentQuestion.question||'')}</h3><div class="qb-admin-note">Правильна відповідь для поточного питання:</div>${(currentQuestion.answers||[]).map((a,j)=>`<div class="${right.includes(j)?'correct-answer':'other-answer'}">${right.includes(j)?'✓ ПРАВИЛЬНО: ':'Варіант: '}${esc(a)}</div>`).join('')}</div>`;
  }
  function renderEditor(){
    const box=$('qb-admin-edit-box');
    if(!currentQuestion){box.classList.add('hidden');return;}
    box.classList.remove('hidden');
    box.innerHTML=`<h3>✏️ Редагувати поточне питання</h3><label>Текст питання</label><input id="qb-edit-question" maxlength="200" value="${esc(currentQuestion.question)}">${(currentQuestion.answers||[]).map((a,i)=>`<label>Відповідь ${i+1}</label><div class="qb-correct-row"><input id="qb-edit-answer-${i}" maxlength="100" value="${esc(a)}"><input type="checkbox" id="qb-edit-correct-${i}" ${currentQuestion.correct.includes(i)?'checked':''} title="Правильна"> <span>Правильна</span></div>`).join('')}<button id="qb-admin-save-edit">Зберегти зміни й перезапустити таймер</button>`;
    $('qb-admin-save-edit').addEventListener('click',()=>{
      const answers=(currentQuestion.answers||[]).map((_,i)=>$('qb-edit-answer-'+i).value.trim());
      const correct=answers.map((_,i)=>i).filter(i=>$('qb-edit-correct-'+i).checked);
      const question=$('qb-edit-question').value.trim();
      const remaining=Number($('qb-admin-time').value)||20;
      if(!question||answers.length<2||answers.some(a=>!a)||!correct.length){alert('Заповни питання, відповіді та познач правильну.');return;}
      sendAdmin({type:'admin_edit_question',question,answers,correct,remaining});
    });
  }
  function playScreamer(){
    if(window.QuizAudio && typeof QuizAudio.stopMusic==='function') QuizAudio.stopMusic();
    window.dispatchEvent(new Event('qb-screamer'));
    screamOverlay.classList.add('active');
    setTimeout(()=>screamOverlay.classList.remove('active'),2200);
    let n=Math.floor(Math.random()*screamImages.length); if(screamImages.length>1&&n===lastScream)n=(n+1)%screamImages.length; lastScream=n; screamOverlay.querySelector('img').src=screamImages[n];

    setTimeout(()=>screamOverlay.classList.remove('active'),2200);
  }
  document.addEventListener('pointerdown',()=>{window.__qbAudioUnlocked=true;},{once:true});

  const old = window.handleMessage;
  if(typeof old==='function') window.handleMessage=function(data){
    if(['joined','player_joined','player_left','player_kicked','admin_scores','admin_renamed','admin_streaks'].includes(data.type)){players=data.players||players;render();}
    if(data.type==='admin_question_update'){
      currentQuestion={number:(data.questionIndex||0)+1,total:data.totalQuestions||0,question:data.question||'',answers:data.answers||[],correct:data.correctIndices||[],time:data.time||20,inputAnswer:!!data.inputAnswer,acceptedAnswers:data.acceptedAnswers||[]};
      renderAnswers();renderEditor();$('qb-admin-time').value=currentQuestion.time||20;
    }
    if(data.type==='question_live_update'){
      currentQuestion={number:(data.questionIndex||0)+1,total:data.totalQuestions||0,question:data.question||'',answers:data.answers||[],correct:data.correctIndices||[],time:data.timeRemaining||data.time||20,inputAnswer:!!data.inputAnswer,acceptedAnswers:data.acceptedAnswers||[]};
      renderAnswers();renderEditor();$('qb-admin-time').value=currentQuestion.time;
    }
    if(data.type==='screamer')playScreamer();
    return old(data);
  };
})();
