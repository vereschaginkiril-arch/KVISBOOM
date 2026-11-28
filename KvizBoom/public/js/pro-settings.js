(() => {
  const proKey='quizboom-pro', unlockedKey='quizboom-pro-unlocked', adminKey='quizboom-admin-enabled';
  const style=document.createElement('style');
  style.textContent=`
  #qb-settings-launch{position:fixed;left:16px;bottom:16px;z-index:12000;border:0;border-radius:15px;padding:12px 16px;background:#30205e;color:#fff;font:700 15px Montserrat,sans-serif;box-shadow:0 6px 22px #0003;cursor:pointer}
  #qb-settings-modal{position:fixed;inset:0;z-index:12001;display:none;place-items:center;background:#100824cc;padding:16px;font-family:inherit}
  #qb-settings-modal.open{display:grid}
  #qb-settings-modal .qb-settings-card{width:min(94vw,440px);max-height:85vh;overflow:auto;background:#fff;color:#242033;border-radius:20px;padding:24px;box-shadow:0 20px 60px #0005}
  #qb-settings-modal h2{margin:0 0 14px}
  #qb-settings-modal input[type=password]{box-sizing:border-box;width:100%;padding:12px;border:1px solid #ccc;border-radius:10px;margin:8px 0}
  #qb-settings-modal button{border:0;border-radius:10px;padding:11px 15px;background:#6246d8;color:white;font-weight:700;cursor:pointer}
  #qb-settings-modal .qb-settings-row{display:flex;align-items:center;gap:10px;padding:12px 0}
  #qb-settings-modal .qb-settings-error{color:#c22;min-height:20px}
  `;
  document.head.appendChild(style);
  const launch=document.createElement('button');launch.id='qb-settings-launch';launch.textContent='⚙️ Налаштування';
  const modal=document.createElement('div');modal.id='qb-settings-modal';
  modal.innerHTML=`<section class="qb-settings-card"><button id="qb-settings-close" style="float:right">✕</button><h2>⚙️ Налаштування</h2><div id="qb-settings-free"><p>Безкоштовна версія KvizBoom</p><button id="qb-open-pro">✨ Перейти до PRO</button></div><div id="qb-settings-pro" hidden><h3>✨ KvizBoom PRO</h3><p>PRO активовано на цьому браузері.</p><label class="qb-settings-row"><input id="qb-admin-switch" type="checkbox"> Увімкнути адмін-панель у грі</label><p style="font-size:13px;color:#666">Адмін-панель дозволяє керувати учасниками, балами, таймером і поточним питанням.</p><button id="qb-pro-disable" style="background:#777">Вимкнути PRO на цьому браузері</button></div><div id="qb-pro-login" hidden><p>Введи пароль PRO, отриманий у Telegram.</p><input id="qb-pro-password" type="password" placeholder="Пароль" autocomplete="current-password"><button id="qb-pro-submit">Активувати PRO</button></div><div id="qb-settings-error" class="qb-settings-error"></div></section>`;
  document.body.appendChild(launch);document.body.appendChild(modal);
  const $=id=>document.getElementById(id);
  function render(){const pro=localStorage.getItem(proKey)==='1'&&localStorage.getItem(unlockedKey)==='1';$('qb-settings-free').hidden=pro;$('qb-settings-pro').hidden=!pro;$('qb-pro-login').hidden=true;$('qb-settings-error').textContent='';$('qb-admin-switch').checked=localStorage.getItem(adminKey)==='1';}
  launch.addEventListener('click',()=>{render();modal.classList.add('open');});
  $('qb-settings-close').addEventListener('click',()=>modal.classList.remove('open'));
  modal.addEventListener('click',e=>{if(e.target===modal)modal.classList.remove('open');});
  $('qb-open-pro').addEventListener('click',()=>{$('qb-pro-login').hidden=false;$('qb-pro-password').focus();});
  async function activate(){const btn=$('qb-pro-submit');btn.disabled=true;try{const response=await fetch('/api/verify-access',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({purpose:'pro',password:$('qb-pro-password').value})});const data=await response.json();if(!response.ok||!data.ok)throw new Error(data.error||'Не вдалося перевірити пароль');localStorage.setItem(proKey,'1');localStorage.setItem(unlockedKey,'1');$('qb-pro-login').hidden=true;render();}catch(error){$('qb-settings-error').textContent=error.message;}finally{btn.disabled=false;}}
  $('qb-pro-submit').addEventListener('click',activate);
  $('qb-pro-password').addEventListener('keydown',e=>{if(e.key==='Enter')activate();});
  $('qb-admin-switch').addEventListener('change',e=>{if(localStorage.getItem(unlockedKey)!=='1'){e.target.checked=false;$('qb-settings-error').textContent='Спочатку активуй PRO.';return;}localStorage.setItem(adminKey,e.target.checked?'1':'0');});
  $('qb-pro-disable').addEventListener('click',()=>{localStorage.removeItem(proKey);localStorage.removeItem(unlockedKey);localStorage.removeItem(adminKey);render();});
})();
