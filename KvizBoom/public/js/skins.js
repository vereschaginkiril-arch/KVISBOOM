(function () {
  'use strict';
  const STORAGE_KEY = 'quizboom-skin';
  const CUSTOM_KEY = 'quizboom-custom-skins';
  const VAR_KEYS = ['--bg-1', '--bg-2', '--bg-3', '--purple', '--purple-dark', '--purple-light',
    '--grad-angle', '--glow-soft', '--glow-strong', '--aurora-opacity', '--aurora-1', '--aurora-2',
    '--aurora-3', '--shape-opacity', '--shape-speed'];

  const PRESETS = [
    { id: 'classic', name: 'Класичний', cat: 'static', c: ['#2a0d5e', '#46178f', '#5a2dbb', '#7b3ff2'] },
    { id: 'ocean', name: 'Океан', cat: 'static', c: ['#03045e', '#023e8a', '#0096c7', '#48cae4'] },
    { id: 'sunset', name: 'Захід', cat: 'static', c: ['#2b0a12', '#8a2846', '#e07a3f', '#ffb27a'] },
    { id: 'forest', name: 'Ліс', cat: 'static', c: ['#081c15', '#1b4332', '#2d6a4f', '#52b788'] },
    { id: 'candy', name: 'Цукерка', cat: 'static', c: ['#240046', '#5a189a', '#c9184a', '#ff4d6d'] },
    { id: 'midnight', name: 'Опівночі', cat: 'static', c: ['#0b090a', '#161a1d', '#212529', '#4cc9f0'] },
    { id: 'neon', name: 'Неон', cat: 'static', c: ['#0d0221', '#1a0b3b', '#31145e', '#00f5d4'] },
    { id: 'rose', name: 'Троянда', cat: 'static', c: ['#2b0a1a', '#7a1f4b', '#c94f7c', '#ff8fab'] },
    { id: 'amber', name: 'Бурштин', cat: 'static', c: ['#2b1500', '#7a3e00', '#c97b1f', '#ffd166'] },
    { id: 'arctic', name: 'Арктика', cat: 'static', c: ['#0a1a2b', '#1f4e6b', '#4f86c6', '#a2d2ff'] },
    { id: 'lavender', name: 'Лаванда', cat: 'static', c: ['#1a0a2b', '#4b1f7a', '#7c4fc9', '#c8b6ff'] },
    { id: 'mocha', name: 'Мока', cat: 'static', c: ['#1a0f0a', '#4b2e1f', '#7c5a3f', '#ddb892'] },
    { id: 'mint', name: "М'ята", cat: 'static', c: ['#0a2b1a', '#1f7a4b', '#4fc98a', '#b9fbc0'] },
    { id: 'slate', name: 'Сланець', cat: 'static', c: ['#0f1419', '#2b3a42', '#4f646f', '#8ecae6'] },
    { id: 'aurora', name: 'Аврора', cat: 'live', c: ['#03045e', '#023e8a', '#0077b6', '#48cae4'] },
    { id: 'galaxy', name: 'Галактика', cat: 'live', c: ['#0d0221', '#240046', '#3c096c', '#c77dff'] },
    { id: 'lava', name: 'Лава', cat: 'live', c: ['#2b0a0a', '#6a040f', '#9d0208', '#ffba08'] },
    { id: 'synthwave', name: 'Синтвейв', cat: 'live', c: ['#1a0b2e', '#2d1b69', '#5a189a', '#ff006e'] },
    { id: 'rainbow', name: 'Веселка', cat: 'live', c: ['#1a0b2e', '#3c096c', '#5a189a', '#ffd60a'] },
    { id: 'cyber', name: 'Кібер', cat: 'live', c: ['#001219', '#003049', '#005f73', '#00f5d4'] },
  ];
  const PRESET_IDS = new Set(PRESETS.map(p => p.id));
  const swatchOf = c => `linear-gradient(135deg, ${c[0]}, ${c[1]} 52%, ${c[3]})`;

  /* ---------- color helpers ---------- */
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  function hexToRgb(hex) {
    hex = String(hex).replace('#', '');
    if (hex.length === 3) hex = hex.split('').map(x => x + x).join('');
    const n = parseInt(hex, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
  }
  const toHex = (r, g, b) => '#' + [r, g, b].map(v => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
  function rgba(hex, a) { const { r, g, b } = hexToRgb(hex); return `rgba(${r},${g},${b},${a})`; }
  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0; const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
      else if (max === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h /= 6;
    }
    return { h: h * 360, s, l };
  }
  function hslToHex(h, s, l) {
    h = ((h % 360) + 360) % 360 / 360;
    const hue2rgb = (p, q, t) => { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; };
    let r, g, b;
    if (s === 0) { r = g = b = l; }
    else { const q = l < 0.5 ? l * (1 + s) : l + s - l * s; const p = 2 * l - q; r = hue2rgb(p, q, h + 1 / 3); g = hue2rgb(p, q, h); b = hue2rgb(p, q, h - 1 / 3); }
    return toHex(r * 255, g * 255, b * 255);
  }
  function shiftHue(hex, deg) { const { r, g, b } = hexToRgb(hex); const { h, s, l } = rgbToHsl(r, g, b); return hslToHex(h + deg, s, l); }

  /* ---------- storage ---------- */
  function readCustoms() {
    try { const o = JSON.parse(localStorage.getItem(CUSTOM_KEY) || '{}'); return (o && typeof o === 'object') ? o : {}; }
    catch (e) { return {}; }
  }
  function writeCustoms(o) { try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(o)); } catch (e) {} }
  function readActive() {
    try {
      const id = localStorage.getItem(STORAGE_KEY);
      if (id && (PRESET_IDS.has(id) || readCustoms()[id])) return id;
    } catch (e) {}
    return 'classic';
  }

  /* ---------- background layers ---------- */
  let lastShapeCount = -1;
  function ensureAurora() {
    if (document.querySelector('.bg-aurora')) return;
    const wrap = document.createElement('div');
    wrap.className = 'bg-aurora';
    wrap.setAttribute('aria-hidden', 'true');
    ['b1', 'b2', 'b3'].forEach(b => { const s = document.createElement('span'); s.className = 'aurora-blob ' + b; wrap.appendChild(s); });
    document.body.prepend(wrap);
  }
  function renderShapes(count) {
    count = clamp(Math.round(count), 0, 24);
    if (count === lastShapeCount) return;
    lastShapeCount = count;
    let host = document.querySelector('.bg-shapes');
    if (!host) { host = document.createElement('div'); host.className = 'bg-shapes'; host.setAttribute('aria-hidden', 'true'); document.body.prepend(host); }
    host.innerHTML = '';
    const types = ['tri', 'dia', 'cir', 'sq'];
    for (let i = 0; i < count; i++) {
      const s = document.createElement('span');
      s.className = types[i % types.length];
      s.style.left = (Math.random() * 94) + '%';
      s.style.setProperty('--spd', (0.7 + Math.random() * 0.8).toFixed(2));
      s.style.animationDelay = (-Math.random() * 24).toFixed(1) + 's';
      host.appendChild(s);
    }
  }

  /* ---------- apply ---------- */
  let activeId = 'classic';
  let previewing = false;
  const root = document.documentElement;
  function clearInlineVars() { VAR_KEYS.forEach(k => root.style.removeProperty(k)); }
  function setVars(vars, count, id) {
    root.setAttribute('data-skin', id);
    if (!vars) { clearInlineVars(); renderShapes(count == null ? 6 : count); return; }
    Object.keys(vars).forEach(k => root.style.setProperty(k, vars[k]));
    renderShapes(count == null ? 6 : count);
  }
  function applySkin(id, persist) {
    const customs = readCustoms();
    if (PRESET_IDS.has(id)) { setVars(null, 6, id); }
    else if (customs[id]) { setVars(customs[id].vars, customs[id].count, id); }
    else { id = 'classic'; setVars(null, 6, id); }
    activeId = id;
    previewing = false;
    if (persist !== false) { try { localStorage.setItem(STORAGE_KEY, id); } catch (e) {} }
    markActive();
  }
  function markActive() {
    document.querySelectorAll('[data-skin-id]').forEach(el => el.classList.toggle('active', el.dataset.skinId === activeId));
  }

  /* ---------- builder model ---------- */
  const defaultDraft = () => ({ name: '', bg1: '#1a0b2e', bg2: '#46178f', bg3: '#7b3ff2', accent: '#00f5d4', angle: 160, glow: 55, speed: 18, count: 7, live: true });
  let draft = defaultDraft();
  let editingId = null;
  function buildVars(d) {
    const g = d.glow / 100;
    return {
      '--bg-1': d.bg1, '--bg-2': d.bg2, '--bg-3': d.bg3,
      '--purple': d.accent, '--purple-dark': d.bg1, '--purple-light': d.accent,
      '--grad-angle': d.angle + 'deg',
      '--glow-soft': rgba(d.accent, (0.1 + 0.3 * g).toFixed(3)),
      '--glow-strong': rgba(d.accent, (0.2 + 0.6 * g).toFixed(3)),
      '--aurora-opacity': d.live ? '0.6' : '0',
      '--aurora-1': d.accent, '--aurora-2': d.bg3, '--aurora-3': shiftHue(d.accent, 150),
      '--shape-opacity': d.live ? '0.18' : '0.12',
      '--shape-speed': d.speed + 's',
    };
  }
  function applyPreview() { previewing = true; setVars(buildVars(draft), draft.count, 'custom-preview'); }
  function stopPreview() { if (previewing) { previewing = false; applySkin(activeId, false); } }
  function randomizeDraft() {
    const h = Math.floor(Math.random() * 360);
    const ah = (h + 140 + Math.random() * 80) % 360;
    draft.bg1 = hslToHex(h, 65, 8);
    draft.bg2 = hslToHex(h, 58, 22);
    draft.bg3 = hslToHex(h + 25, 52, 40);
    draft.accent = hslToHex(ah, 90, 62);
    draft.angle = Math.floor(Math.random() * 360);
    draft.glow = 40 + Math.floor(Math.random() * 45);
    draft.speed = 10 + Math.floor(Math.random() * 22);
    draft.count = 4 + Math.floor(Math.random() * 9);
    draft.live = Math.random() < 0.75;
  }

  /* ---------- UI ---------- */
  let panel, body, fab, toastEl, toastText, toastAction, toastTimer;
  let currentTab = 'presets';
  const els = {};
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  function toast(msg, actionLabel, fn) {
    toastText.textContent = msg;
    if (actionLabel) { toastAction.textContent = actionLabel; toastAction.style.display = ''; toastAction.onclick = () => { hideToast(); if (fn) fn(); }; }
    else { toastAction.style.display = 'none'; toastAction.onclick = null; }
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, actionLabel ? 6000 : 2800);
  }
  function hideToast() { toastEl.classList.remove('show'); }

  function buildUI() {
    fab = el('button', 'skin-fab', '🎨');
    fab.id = 'skin-fab'; fab.type = 'button'; fab.title = 'Студія скінів';
    fab.setAttribute('aria-label', 'Відкрити студію скінів');
    fab.setAttribute('aria-expanded', 'false');

    panel = el('div', 'skin-panel');
    panel.id = 'skin-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', 'Студія скінів');

    const head = el('div', 'skin-head');
    head.appendChild(el('div', 'skin-head-title', '🎨 Студія скінів'));
    const close = el('button', 'skin-close', '✕'); close.type = 'button'; close.setAttribute('aria-label', 'Закрити');
    close.addEventListener('click', closePanel);
    head.appendChild(close);
    panel.appendChild(head);

    const tabs = el('div', 'skin-tabs');
    [['presets', 'Готові'], ['mine', 'Мої'], ['builder', 'Створити']].forEach(([key, label]) => {
      const b = el('button', 'skin-tab', label); b.type = 'button'; b.dataset.tab = key;
      b.addEventListener('click', () => switchTab(key));
      tabs.appendChild(b);
    });
    panel.appendChild(tabs);

    body = el('div', 'skin-body');
    panel.appendChild(body);

    toastEl = el('div', 'skin-toast'); toastEl.id = 'skin-toast';
    toastText = el('span'); toastAction = el('button'); toastAction.type = 'button';
    toastAction.style.cssText = 'margin-left:12px;border:none;background:var(--purple-light);color:#fff;font-weight:800;font-family:inherit;font-size:12px;padding:5px 12px;border-radius:999px;cursor:pointer;';
    toastEl.append(toastText, toastAction);

    document.body.append(fab, panel, toastEl);

    fab.addEventListener('click', e => {
      e.stopPropagation();
      const open = panel.classList.toggle('open');
      fab.setAttribute('aria-expanded', String(open));
      if (open) switchTab(currentTab); else stopPreview();
    });
    document.addEventListener('click', e => {
      if (panel.classList.contains('open') && !panel.contains(e.target) && e.target !== fab && !fab.contains(e.target)) closePanel();
    });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') closePanel(); });
  }
  function closePanel() { stopPreview(); panel.classList.remove('open'); fab.setAttribute('aria-expanded', 'false'); }

  function switchTab(key) {
    if (currentTab === 'builder' && key !== 'builder') stopPreview();
    currentTab = key;
    panel.querySelectorAll('.skin-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === key));
    body.innerHTML = '';
    if (key === 'presets') renderPresets();
    else if (key === 'mine') renderMine();
    else renderBuilder();
    markActive();
  }

  function renderPresets() {
    [['static', 'Класичні'], ['live', 'Живі переливи ✨']].forEach(([cat, label]) => {
      body.appendChild(el('div', 'skin-section-label', label));
      const grid = el('div', 'skin-grid');
      PRESETS.filter(p => p.cat === cat).forEach(p => {
        const card = el('button', 'skin-card'); card.type = 'button'; card.dataset.skinId = p.id;
        const sw = el('div', 'skin-card-swatch' + (p.cat === 'live' ? ' live' : ''));
        sw.style.background = swatchOf(p.c);
        const name = el('div', 'skin-card-name');
        name.appendChild(document.createTextNode(p.name));
        if (p.cat === 'live') name.appendChild(el('span', 'skin-live-badge', '✨'));
        name.appendChild(el('span', 'skin-card-check', '✓'));
        card.append(sw, name);
        card.addEventListener('click', () => { applySkin(p.id, true); toast('Скін «' + p.name + '» застосовано'); });
        grid.appendChild(card);
      });
      body.appendChild(grid);
    });
  }

  function renderMine() {
    body.innerHTML = '';
    const customs = readCustoms();
    const ids = Object.keys(customs);
    if (!ids.length) {
      const empty = el('div', 'skin-empty');
      empty.appendChild(el('div', null, 'Тут поки порожньо 🎨'));
      empty.appendChild(el('div', null, 'Створи власний скін — обери кольори, сяйво та живий фон.'));
      const b = el('button', null, '＋ Створити скін'); b.type = 'button';
      b.addEventListener('click', () => { editingId = null; draft = defaultDraft(); switchTab('builder'); });
      empty.appendChild(b);
      body.appendChild(empty);
      return;
    }
    const list = el('div', 'skin-mine');
    ids.forEach(id => {
      const s = customs[id];
      const row = el('div', 'skin-mine-row'); row.dataset.skinId = id;
      const sw = el('div', 'skin-mine-swatch');
      const c = s.state ? [s.state.bg1, s.state.bg2, s.state.bg3, s.state.accent] : ['#222', '#444', '#666', '#888'];
      sw.style.background = swatchOf(c);
      sw.title = 'Застосувати';
      const name = el('div', 'skin-mine-name', s.name || 'Мій скін'); name.title = 'Застосувати';
      const apply = () => { applySkin(id, true); toast('Скін «' + (s.name || 'Мій скін') + '» застосовано'); };
      sw.addEventListener('click', apply); name.addEventListener('click', apply);
      const edit = el('button', 'skin-mine-btn', '✏️'); edit.type = 'button'; edit.title = 'Редагувати';
      edit.addEventListener('click', () => { editingId = id; draft = Object.assign(defaultDraft(), s.state || {}); switchTab('builder'); });
      const del = el('button', 'skin-mine-btn del', '🗑'); del.type = 'button'; del.title = 'Видалити';
      del.addEventListener('click', () => deleteCustom(id));
      row.append(sw, name, edit, del);
      list.appendChild(row);
    });
    body.appendChild(list);
  }

  function deleteCustom(id) {
    const customs = readCustoms();
    const removed = customs[id];
    if (!removed) return;
    delete customs[id]; writeCustoms(customs);
    if (editingId === id) editingId = null;
    if (activeId === id) applySkin('classic', true);
    renderMine(); markActive();
    toast('Скін видалено', 'Повернути', () => {
      const c = readCustoms(); c[id] = removed; writeCustoms(c); renderMine(); markActive(); toast('Скін повернуто');
    });
  }

  function syncBuilder() {
    els.name.value = draft.name;
    els.bg1.value = draft.bg1; els.bg2.value = draft.bg2; els.bg3.value = draft.bg3; els.accent.value = draft.accent;
    els.angle.value = draft.angle; els.angleV.textContent = draft.angle + '°';
    els.glow.value = draft.glow; els.glowV.textContent = draft.glow + '%';
    els.speed.value = draft.speed; els.speedV.textContent = draft.speed + 'с';
    els.count.value = draft.count; els.countV.textContent = String(draft.count);
    els.live.classList.toggle('on', draft.live);
    els.save.textContent = editingId ? '💾 Оновити' : '💾 Зберегти';
  }

  function renderBuilder() {
    if (!editingId) { /* keep current draft if user already tweaked, else default */ }
    body.appendChild(el('div', 'skin-builder-note', 'Зміни застосовуються до сторінки одразу. Збережи скін, щоб він з’явився у вкладці «Мої».'));

    const nameField = el('div', 'skin-field');
    nameField.appendChild(el('div', 'skin-field-label', 'Назва скіна'));
    els.name = el('input', 'skin-name-input'); els.name.type = 'text'; els.name.maxLength = 30; els.name.placeholder = 'Наприклад: Мій космос';
    els.name.addEventListener('input', () => { draft.name = els.name.value; });
    nameField.appendChild(els.name);
    body.appendChild(nameField);

    body.appendChild(el('div', 'skin-section-label', 'Кольори'));
    const colors = el('div', 'skin-colors');
    [['bg1', 'Фон 1'], ['bg2', 'Фон 2'], ['bg3', 'Фон 3'], ['accent', 'Акцент']].forEach(([key, label]) => {
      const wrap = el('label', 'skin-color');
      wrap.appendChild(el('span', null, label));
      const inp = el('input'); inp.type = 'color';
      inp.addEventListener('input', () => { draft[key] = inp.value; applyPreview(); });
      els[key] = inp;
      wrap.appendChild(inp);
      colors.appendChild(wrap);
    });
    body.appendChild(colors);

    body.appendChild(el('div', 'skin-section-label', 'Ефекти'));
    const slider = (key, label, min, max, step, unit) => {
      const f = el('div', 'skin-field');
      const lab = el('div', 'skin-field-label');
      lab.appendChild(el('span', null, label));
      const val = el('span', 'skin-field-value'); lab.appendChild(val);
      f.appendChild(lab);
      const inp = el('input', 'skin-range'); inp.type = 'range'; inp.min = min; inp.max = max; inp.step = step;
      inp.addEventListener('input', () => { draft[key] = Number(inp.value); val.textContent = inp.value + unit; applyPreview(); });
      els[key] = inp; els[key + 'V'] = val;
      f.appendChild(inp);
      body.appendChild(f);
    };
    slider('angle', 'Кут градієнта', 0, 360, 1, '°');
    slider('glow', 'Сяйво', 0, 100, 1, '%');
    slider('speed', 'Швидкість фігур', 6, 40, 1, 'с');
    slider('count', 'Кількість фігур', 0, 16, 1, '');

    els.live = el('div', 'skin-toggle-row');
    els.live.appendChild(el('span', null, '✨ Живий фон (переливи)'));
    els.live.appendChild(el('div', 'skin-switch'));
    els.live.addEventListener('click', () => { draft.live = !draft.live; els.live.classList.toggle('on', draft.live); applyPreview(); });
    body.appendChild(els.live);

    const actions = el('div', 'skin-actions');
    const rand = el('button', 'skin-btn ghost', '🎲 Випадково'); rand.type = 'button';
    rand.addEventListener('click', () => { randomizeDraft(); syncBuilder(); applyPreview(); });
    const reset = el('button', 'skin-btn ghost', '↺ Скинути'); reset.type = 'button';
    reset.addEventListener('click', () => { draft = defaultDraft(); editingId = null; syncBuilder(); applyPreview(); });
    els.save = el('button', 'skin-btn save', '💾 Зберегти'); els.save.type = 'button';
    els.save.addEventListener('click', saveCustom);
    actions.append(rand, reset, els.save);
    body.appendChild(actions);

    syncBuilder();
    applyPreview();
  }

  function saveCustom() {
    const name = (draft.name || '').trim() || 'Мій скін';
    draft.name = name;
    const customs = readCustoms();
    const id = editingId || ('custom-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
    customs[id] = { name, vars: buildVars(draft), count: draft.count, state: Object.assign({}, draft) };
    writeCustoms(customs);
    editingId = id;
    applySkin(id, true);
    syncBuilder();
    toast('Скін «' + name + '» збережено ✨');
  }

  /* ---------- init ---------- */
  function init() {
    if (document.getElementById('skin-fab')) return;
    ensureAurora();
    applySkin(readActive(), false);
    buildUI();
    switchTab('presets');
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();