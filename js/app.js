(function () {
  'use strict';
  const D = window.TamaData, L = window.TamaLogic, S = window.CascarinStorage;
  const $ = sel => document.querySelector(sel);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let state = null, tab = 'inicio', selectedSeed = 'lechuga', neighbors = null, saveTimer = null;
  let createColor = 'menta', justHatched = false;
  const isRealSocial = () => { const st = S.status(); return st.configured && !!st.user; };
  let casaFilter = 'todo', selectedUid = null, preview = null, petPhrase = 0;
  let casaPanel = null, casaDetail = null, casaMore = false, moveMode = false;
  let casaEditing = false;
  let tiendaCat = 'hoy', tiendaDecorSlot = 'pared';
  let tutorial = null, tutorialFocus = false, suppressRoomClick = null;
  let suppressFocusSelectUntil = 0;

  function petSvg(pet, moodFace) {
    const c = D.COLORS.find(x => x.id === pet.color) || D.COLORS[0];
    const stage = D.STAGES.find(x => x.id === pet.stage) || D.STAGES[0];
    const acc = D.ACCESSORIES.find(a => a.id === pet.accessory);
    const sleeping = moodFace === 'dormido', sick = moodFace === 'malito';
    const happy = moodFace === 'feliz' || moodFace === 'bien';
    const eyes = '<g class="pet-eyes">' + (sleeping
      ? '<path d="M62 92 q8 7 16 0 M122 92 q8 7 16 0" stroke="#24352b" stroke-width="5" fill="none" stroke-linecap="round"/>'
      : '<circle cx="70" cy="90" r="8" fill="#24352b"/><circle cx="130" cy="90" r="8" fill="#24352b"/>' +
        '<circle cx="73" cy="87" r="2.6" fill="#fff"/><circle cx="133" cy="87" r="2.6" fill="#fff"/>') + '</g>';
    const mouth = sleeping ? '<ellipse cx="100" cy="112" rx="6" ry="8" fill="#8a5a6b"/>'
      : sick ? '<path d="M86 118 q14 -9 28 0" stroke="#24352b" stroke-width="5" fill="none" stroke-linecap="round"/>'
      : happy ? '<path d="M84 108 q16 14 32 0" stroke="#24352b" stroke-width="5" fill="none" stroke-linecap="round"/>'
      : '<path d="M88 112 h24" stroke="#24352b" stroke-width="5" stroke-linecap="round"/>';
    const variantMark = pet.variant === 'reflejos' ? '<text x="152" y="52" font-size="26">⭐</text>'
      : pet.variant === 'agilidad' ? '<text x="152" y="52" font-size="26">🌀</text>'
      : pet.variant === 'cuidado' ? '<text x="152" y="52" font-size="26">💚</text>'
      : pet.variant === 'expresion' ? '<text x="152" y="52" font-size="26">🎭</text>' : '';
    return '<svg class="pet-svg' + (sleeping ? ' sleeping' : '') + '" viewBox="0 0 200 190" role="img" aria-label="' + esc(pet.name || pet.petName || 'Cascarín') + '">' +
      '<g transform="translate(100 100) scale(' + stage.size + ') translate(-100 -100)">' +
      '<ellipse cx="48" cy="52" rx="17" ry="26" fill="' + c.dark + '" transform="rotate(-24 48 52)"/>' +
      '<ellipse cx="152" cy="52" rx="17" ry="26" fill="' + c.dark + '" transform="rotate(24 152 52)"/>' +
      '<ellipse cx="100" cy="104" rx="66" ry="60" fill="' + c.body + '"/>' +
      '<ellipse cx="100" cy="126" rx="38" ry="32" fill="' + c.belly + '"/>' +
      '<path d="M100 46 q2 -22 18 -28 M100 46 q-4 -20 -20 -24" stroke="#2f9e6e" stroke-width="6" fill="none" stroke-linecap="round"/>' +
      '<ellipse cx="122" cy="18" rx="13" ry="7" fill="#57c785" transform="rotate(-28 122 18)"/>' +
      '<ellipse cx="76" cy="22" rx="12" ry="7" fill="#57c785" transform="rotate(24 76 22)"/>' +
      '<circle cx="52" cy="108" r="11" fill="' + c.cheek + '" opacity=".85"/>' +
      '<circle cx="148" cy="108" r="11" fill="' + c.cheek + '" opacity=".85"/>' +
      eyes + mouth +
      (sick ? '<text x="140" y="128" font-size="30">🌡️</text>' : '') +
      (sleeping ? '<text x="146" y="60" font-size="30">💤</text>' : '') +
      variantMark +
      (acc ? '<text x="100" y="42" font-size="38" text-anchor="middle">' + acc.icon + '</text>' +
        (acc.img ? '<image href="' + acc.img + '" x="73" y="-2" width="54" height="54" preserveAspectRatio="xMidYMid meet"/>' : '') : '') +
      '</g></svg>';
  }
  // Huevo original dibujado en SVG con el color elegido. Las grietas se
  // añaden por capas según los toques guardados (0..HATCH_TAPS-1).
  function eggSvg(pet) {
    const c = D.COLORS.find(x => x.id === pet.color) || D.COLORS[0];
    const taps = Math.max(0, Math.min(L.HATCH_TAPS - 1, pet.hatchTaps || 0));
    const cracks = [
      'M100 34 l-9 14 l12 8 l-8 13',
      'M91 48 l-17 6 l7 12 M103 56 l18 -3 l-6 13',
      'M95 69 l-13 12 l15 7 l-9 14 M88 81 l-19 3 l8 11',
      'M97 88 l14 11 l-13 9 l10 13 M111 99 l19 5 l-9 11 M87 102 l-16 9 l11 8'
    ];
    return '<svg class="egg-svg" viewBox="0 0 200 210" aria-hidden="true" focusable="false">' +
      '<defs><clipPath id="egg-clip"><path d="M100 14 C128 14 158 74 158 124 C158 168 133 192 100 192 ' +
      'C67 192 42 168 42 124 C42 74 72 14 100 14 Z"/></clipPath></defs>' +
      '<ellipse cx="100" cy="196" rx="58" ry="10" fill="rgba(47,90,55,.25)"/>' +
      '<path d="M100 14 C128 14 158 74 158 124 C158 168 133 192 100 192 ' +
      'C67 192 42 168 42 124 C42 74 72 14 100 14 Z" fill="' + c.belly + '"/>' +
      '<g clip-path="url(#egg-clip)">' +
      '<ellipse cx="68" cy="88" rx="21" ry="15" fill="' + c.body + '" opacity=".75" transform="rotate(-24 68 88)"/>' +
      '<ellipse cx="134" cy="112" rx="24" ry="17" fill="' + c.body + '" opacity=".75" transform="rotate(20 134 112)"/>' +
      '<ellipse cx="88" cy="152" rx="19" ry="13" fill="' + c.body + '" opacity=".65" transform="rotate(-14 88 152)"/>' +
      '<circle cx="118" cy="58" r="10" fill="' + c.body + '" opacity=".7"/>' +
      '<circle cx="58" cy="132" r="8" fill="' + c.cheek + '" opacity=".8"/>' +
      '<ellipse cx="76" cy="62" rx="13" ry="30" fill="#ffffff" opacity=".55" transform="rotate(-16 76 62)"/>' +
      '</g>' +
      '<path d="M100 14 C128 14 158 74 158 124 C158 168 133 192 100 192 ' +
      'C67 192 42 168 42 124 C42 74 72 14 100 14 Z" fill="none" stroke="' + c.dark +
      '" stroke-width="4" stroke-linejoin="round"/>' +
      cracks.slice(0, taps).map(d => '<path class="egg-crack" d="' + d + '"/>').join('') +
      '<path d="M52 190 q48 16 96 0 M62 198 q38 10 76 0" stroke="#a9743f" stroke-width="6" ' +
      'fill="none" stroke-linecap="round"/>' +
      '</svg>';
  }
  function shellHalvesHtml(pet) {
    const c = D.COLORS.find(x => x.id === pet.color) || D.COLORS[0];
    const half = side => '<svg class="shell-half ' + side + '" viewBox="0 0 90 60" aria-hidden="true">' +
      '<path d="M6 14 L22 26 L36 13 L50 27 L64 14 L84 22 C82 44 64 56 45 56 C24 56 8 40 6 14 Z" ' +
      'fill="' + c.belly + '" stroke="' + c.dark + '" stroke-width="4" stroke-linejoin="round"/>' +
      '<ellipse cx="34" cy="38" rx="13" ry="8" fill="' + c.body + '" opacity=".7"/></svg>';
    return '<div class="shells" aria-hidden="true">' + half('left') + half('right') + '</div>';
  }
  function confettiHtml() {
    const pieces = ['🍃', '🌸', '✨', '🍃', '🌼', '✨', '🍃', '🌸'];
    return '<div class="confetti" aria-hidden="true">' + pieces.map((p, i) =>
      '<span style="--x:' + (8 + i * 12) + '%;--d:' + (i * 0.12) + 's">' + p + '</span>').join('') + '</div>';
  }
  const decorOf = id => D.DECOR.find(d => d.id === id) || D.DECOR[0];
  // Imagen PNG con reserva elegante: si el archivo falta, se ve el emoji
  // en su contenedor, sin icono roto. Alt siempre en castellano.
  function imgHtml(item, cls) {
    const icon = item ? item.icon : '';
    if (item && item.img) {
      return '<span class="img-wrap ' + (cls || '') + '"><img src="' + item.img +
        '" alt="' + esc(item.name) + '" draggable="false" loading="lazy" ' +
        'onerror="this.parentElement.classList.add(\'img-missing\')">' +
        '<span class="img-fallback" aria-hidden="true">' + icon + '</span></span>';
    }
    return '<span class="img-wrap ' + (cls || '') +
      '"><span class="img-fallback always" aria-hidden="true">' + icon + '</span></span>';
  }
  function shellFrameHtml(inner, shell) {
    const sh = shell || { visible: true, color: 'menta', pattern: 'liso', sticker: null };
    const col = D.SHELL_COLORS.find(c => c.id === sh.color) || D.SHELL_COLORS[0];
    const sticker = D.SHELL_STICKERS.find(s => s.id === sh.sticker);
    return '<div class="shell-frame' + (sh.visible === false ? ' shell-hidden' : '') +
      '" data-pattern="' + esc(sh.pattern || 'liso') + '" style="--shell-a:' + col.a +
      ';--shell-b:' + col.b + '">' + inner +
      (sticker ? '<span class="shell-sticker" aria-hidden="true">' + sticker.icon + '</span>' : '') +
      '<div class="shell-buttons" aria-hidden="true"><span>●</span><span>●</span><span>●</span></div></div>';
  }
  // Habitación: fondo por huecos (pared/suelo/ventana) y objetos libres
  // colocados donde quiso su dueño, con el cascarín anfitrión presente.
  function roomHtml(pet, moodFace, bubbleText, home, opts) {
    opts = opts || {};
    const view = L.homeView(home || {});
    const wall = decorOf(view.slots.pared), floor = decorOf(view.slots.suelo),
      win = decorOf(view.slots.ventana);
    const vars = '--wall-a:' + (wall.look.a || '#fff6dd') + ';--wall-b:' + (wall.look.b || '#ffe3c2') +
      ';--floor-a:' + (floor.look.a || '#eec39a') + ';--floor-b:' + (floor.look.b || '#d29a66') +
      ';--sky-a:' + (win.look.a || '#aee3ff') + ';--sky-b:' + (win.look.b || '#eafcff');
    const placedHtml = view.placed.map(o => {
      const d = decorOf(o.decorId);
      const style = 'left:' + o.x + '%;top:' + o.y + '%;z-index:' + (10 + o.z) +
        ';--flip:' + (o.flip ? -1 : 1);
      const cls = 'room-slot placed-item size-' + o.size + ' slot-' + d.slot +
        (opts.editable ? ' editable' : '') +
        (opts.editable && selectedUid === o.uid ? ' selected' : '');
      const inner = imgHtml(d, 'placed-img');
      return opts.editable
        ? '<button type="button" class="' + cls + '" style="' + style +
          '" data-uid="' + esc(o.uid) + '" data-decor="' + d.id +
          '" aria-label="' + esc(d.name) + '. Toca para seleccionar y arrastra para mover">' +
          inner + '</button>'
        : '<span class="' + cls + '" style="' + style + '" data-decor="' + d.id +
          '" title="' + esc(d.name) + '" aria-hidden="true">' + inner + '</span>';
    }).join('');
    const petInner = petSvg(pet, moodFace);
    return '<div class="room scene' + (opts.editable ? ' editable-room' : '') +
      (opts.editing ? ' editing-room' : '') +
      '" style="' + vars + '">' +
      '<div class="room-window slot-ventana" title="' + esc(win.name) + '" aria-hidden="true">' + win.icon + '</div>' +
      placedHtml +
      '<div class="room-pet' + (opts.newborn ? ' newborn' : '') +
      (opts.editing ? ' editing-pet' : '') + '">' +
      (bubbleText ? '<div class="bubble" aria-live="polite">' + esc(bubbleText) + '</div>' : '') +
      (opts.touchable
        ? '<button type="button" class="pet-touch" aria-label="Tocar a ' +
          esc(pet.name || pet.petName) + '">' + petInner + '</button>'
        : petInner) +
      (opts.newborn ? shellHalvesHtml(pet) : '') +
      '<div class="room-name">' + esc(pet.name || pet.petName) + '</div></div>' +
      (opts.poops ? '<div class="poops">' + '💩'.repeat(Math.min(4, opts.poops)) + '</div>' : '') +
      (opts.barHtml || '') +
      '</div>';
  }
  const PET_PHRASES = ['¡Je, je! Eso hace cosquillas 💗', 'Prrr… qué a gusto.',
    '¡Otra vez, otra vez!', 'Me encanta mi rincón 🛋️', '¿Jugamos un rato?',
    'Mmm… qué bien se está aquí.'];
  function bindPetTouch(root) {
    const btn = root.querySelector('.pet-touch');
    if (!btn) return;
    btn.addEventListener('click', () => {
      btn.classList.remove('pet-squash');
      void btn.offsetWidth; // reinicia la animación
      btn.classList.add('pet-squash');
      const bubble = root.querySelector('.bubble');
      if (bubble && state && !state.pet.sleeping) {
        bubble.textContent = PET_PHRASES[petPhrase++ % PET_PHRASES.length];
      }
    });
  }
  function sceneHtml(pet, moodFace, bubbleText, poops) {
    const hour = new Date().getHours(), night = hour < 7 || hour >= 21;
    const newborn = justHatched && pet.hatched !== false;
    return '<div class="scene ' + (night ? 'night' : 'day') + '">' +
      '<div class="sunmoon">' + (night ? '🌙' : '☀️') + '</div>' +
      (night ? '' : '<div class="rainbow">🌈</div>') +
      '<div class="tree">🌳</div><div class="hill"></div>' +
      (newborn ? confettiHtml() : '') +
      '<div class="pet-wrap' + (newborn ? ' newborn' : '') + '">' +
      (bubbleText ? '<div class="bubble">' + esc(bubbleText) + '</div>' : '') +
      petSvg(pet, moodFace) +
      (newborn ? shellHalvesHtml(pet) : '') +
      '<div class="pet-name">' + esc(pet.name || pet.petName) + '</div></div>' +
      (poops ? '<div class="poops">' + '💩'.repeat(Math.min(4, poops)) + '</div>' : '') +
      '<div class="flowers">🌼🌸🌻🌷🌼</div></div>';
  }
  function toast(msgs) {
    if (!msgs || !msgs.length) return;
    const t = $('#toast'); t.textContent = msgs.join(' · '); t.hidden = false;
    clearTimeout(t._h); t._h = setTimeout(() => { t.hidden = true; }, 3400);
  }
  // Mientras una acción social remota está en vuelo no debe salir ningún
  // guardado con debounce: podría subir el estado anterior a la RPC y
  // pisar (o chocar con) lo que el servidor acaba de descontar/sumar.
  let socialBusy = false;
  async function withSocialBusy(fn) {
    if (socialBusy) { toast(['Espera un momento…']); return false; }
    socialBusy = true;
    try { return await fn(); } finally { socialBusy = false; }
  }
  function adoptFriendCode(res) {
    if (res && res.profile && res.profile.friendCode && state &&
        state.social && res.profile.friendCode !== state.social.friendCode) {
      state.social.friendCode = res.profile.friendCode;
      S.saveLocal(state);
    }
  }
  function save() {
    if (!state) return;
    S.saveLocal(state);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      if (socialBusy) { save(); return; }
      const res = await S.pushRemote(state);
      if (!res.ok && res.reason === 'conflicto' && res.remote) {
        state = L.normalize(res.remote.state);
        S.saveLocal(state); render();
        toast(['Se cargó la partida más nueva de otro dispositivo.']);
      }
      adoptFriendCode(res);
      renderSync();
    }, 600);
  }
  // Contrato cliente↔servidor B1.1: sincronizar ANTES de enviar, aceptar
  // o ayudar (el servidor opera sobre la partida guardada) y adoptar
  // {partida, version_partida} DESPUÉS, antes de seguir guardando,
  // porque la RPC sube la versión. Con sesión remota el cliente no
  // descuenta, cobra ni suma localmente: lo hace el servidor, y aquí
  // solo se registra lo social local que no duplica (logic.js:
  // recordRemoteGiftSent / recordRemoteGiftAccepted / recordRemoteHelp).
  async function syncBeforeRemote() {
    clearTimeout(saveTimer);
    if (!isRealSocial()) return { ok: true };
    S.saveLocal(state);
    const res = await S.pushRemote(state);
    if (res.ok) {
      adoptFriendCode(res);
      // Solo se conserva el código si el perfil confirmó el definitivo;
      // la partida adoptada trae el anterior a esa confirmación.
      return { ok: true,
        friendCode: res.profile && res.profile.ok ? state.social.friendCode : null };
    }
    if (res.reason === 'conflicto' && res.remote && res.remote.state) {
      state = L.normalize(res.remote.state);
      S.saveLocal(state); render();
      toast(['Se cargó la partida más nueva de otro dispositivo. Vuelve a intentarlo.']);
    } else {
      toast(['No se pudo sincronizar tu partida. Inténtalo otra vez en un rato.']);
    }
    return { ok: false };
  }
  function adoptRemotePartida(remote, friendCode) {
    if (!remote || !remote.partida || typeof remote.partida !== 'object') return false;
    state = L.normalize(remote.partida);
    if (friendCode) state.social.friendCode = friendCode;
    if (remote.versionPartida != null) S.adoptRemoteVersion(remote.versionPartida);
    if (selectedUid && !state.home.placed.some(o => o.uid === selectedUid)) {
      selectedUid = null;
    }
    S.saveLocal(state);
    return true;
  }
  // Si una RPC con éxito no trajera partida (no debería), se descarga la
  // guardada en vez de seguir con el estado anterior a la RPC.
  async function adoptRemoteResult(remote, friendCode) {
    if (adoptRemotePartida(remote, friendCode)) return true;
    const pulled = await S.pullRemote();
    if (pulled && pulled.state) {
      state = L.normalize(pulled.state);
      if (friendCode) state.social.friendCode = friendCode;
      S.saveLocal(state);
      return true;
    }
    return false;
  }
  function act(result) { toast(result.msgs); save(); render(); }
  function shellBits(stage, amount) {
    if (!stage) return;
    for (let i = 0; i < amount; i++) {
      const bit = document.createElement('span');
      bit.className = 'shell-bit'; bit.setAttribute('aria-hidden', 'true');
      bit.style.setProperty('--dx', (Math.random() * 130 - 65) + 'px');
      bit.style.setProperty('--dy', (-30 - Math.random() * 70) + 'px');
      bit.style.setProperty('--rot', (Math.random() * 260 - 130) + 'deg');
      bit.style.left = (38 + Math.random() * 24) + '%';
      bit.style.top = (30 + Math.random() * 25) + '%';
      stage.appendChild(bit);
      setTimeout(() => bit.remove(), 950);
    }
  }
  function tapEgg() {
    const result = L.hatch(state, Date.now());
    save(); // las grietas quedan guardadas aunque recargue a mitad
    if (result.hatched) {
      justHatched = true;
      toast(result.msgs); render();
      setTimeout(() => { justHatched = false; if (tab === 'inicio') render(); }, 4200);
      return;
    }
    render();
    const btn = $('#egg');
    if (btn) {
      btn.focus({ preventScroll: true }); // seguir con Enter/Espacio sin perder el foco
      btn.classList.add('just-tapped');
      shellBits($('#egg-stage'), 4 + result.taps * 2);
    }
  }
  function renderSync() {
    $('#sync-label').textContent = S.status().label;
    $('#coins').textContent = '🪙 ' + (state ? state.coins : 0);
  }
  function statHtml(icon, label, value, color) {
    return '<div class="stat"><div class="ic">' + icon + '</div><div class="lb">' + label + '</div>' +
      '<div class="vl">' + Math.round(value) + '</div><div class="progress"><i style="width:' +
      Math.max(0, Math.min(100, value)) + '%;background:' + color + '"></i></div></div>';
  }
  function wishHtml() {
    const w = state.wish; if (!w) return '';
    let extra = '';
    if (w.expiresAt) {
      const mins = Math.max(0, Math.round((w.expiresAt - Date.now()) / 60000));
      extra = ' · quedan ' + (mins >= 60 ? Math.floor(mins / 60) + ' h ' + (mins % 60) + ' min' : mins + ' min') + ' · recompensa 15 🪙';
    }
    return '<div class="wish" data-tutorial="inicio-deseo"><span class="ic">💭</span><div><strong>Deseo:</strong> ' +
      esc(w.text) + '<div class="muted">' + extra + '</div></div></div>';
  }
  function renderInicio(el) {
    if (!state) { renderCreate(el); return; }
    const pet = state.pet, mood = L.mood(state), st = pet.stats;
    if (!pet.hatched) {
      const taps = Math.max(0, Math.min(L.HATCH_TAPS - 1, pet.hatchTaps || 0));
      const reactions = ['Toc, toc… toca el huevo para que nazca ' + pet.name,
        'Toc, toc… ¡algo se mueve dentro!', '¡Se mueve! Otra vez…',
        '¡Se oye un pío!', '¡Ya casi sale! Un toque más…'];
      el.innerHTML = shellFrameHtml(
        '<div class="scene day"><div class="sunmoon">☀️</div><div class="rainbow">🌈</div>' +
        '<div class="tree">🌳</div><div class="hill"></div>' +
        '<div class="pet-wrap egg-wrap"><div class="bubble" aria-live="polite">' + esc(reactions[taps]) + '</div>' +
        '<button type="button" class="egg-btn shake-' + taps + '" id="egg" ' +
        'aria-label="Tocar el huevo de ' + esc(pet.name) + '. Progreso: ' + taps + ' de ' + L.HATCH_TAPS + ' toques">' +
        '<span class="egg-stage" id="egg-stage">' + eggSvg(pet) + '</span></button>' +
        '<div class="pet-name">' + esc(pet.name) + '</div></div>' +
        '<div class="flowers">🌼🌸🌻🌷🌼</div></div>', state.shell);
      $('#egg').addEventListener('click', tapEgg);
      return;
    }
    const stage = D.STAGES.find(x => x.id === pet.stage);
    const nextXp = L.xpForLevel(pet.level + 1), curXp = L.xpForLevel(pet.level);
    const pct = Math.min(100, Math.round((pet.xp - curXp) / Math.max(1, nextXp - curXp) * 100));
    const bonus = state.bonus && state.bonus.until > Date.now()
      ? '<span class="badge">✨ Bonus de ' + esc(state.bonus.type) + ' activo</span>' : '';
    // La guía de Inicio espera a que pase la celebración de la eclosión:
    // nunca se pone encima de crear ni de tocar el huevo.
    if (!justHatched) maybeStartTutorial('inicio');
    el.innerHTML = '<div class="help-wrap" data-tutorial="inicio-mascota">' +
      shellFrameHtml(roomHtml(pet, mood.face,
        justHatched ? '¡Hola! Soy ' + pet.name + ' 🐣' : mood.text,
        state.home, { touchable: true, poops: pet.poops, newborn: justHatched }),
        state.shell) + helpBtnHtml('inicio') + '</div>' + wishHtml() +
      '<div class="card"><div class="spread"><strong>' + esc(pet.name) + '</strong>' +
      '<span class="badge">' + stage.name + ' ' + D.VARIANTS[pet.variant].name + ' · Nivel ' + pet.level + '</span></div>' +
      '<div class="progress" style="margin-top:8px"><i style="width:' + pct + '%"></i></div>' +
      '<div class="muted">Experiencia: ' + pet.xp + ' · siguiente nivel a los ' + nextXp + ' ' + bonus + '</div></div>' +
      '<div class="stats" data-tutorial="inicio-barras">' +
      statHtml('🍙', 'Hambre', st.hunger, '#f2a541') + statHtml('😊', 'Alegría', st.joy, '#ff8fab') +
      statHtml('⚡', 'Energía', st.energy, '#ffd166') + statHtml('🫧', 'Higiene', st.hygiene, '#6ec6ff') +
      statHtml('💚', 'Salud', st.health, '#57c785') + '</div>' +
      '<div class="care-grid" data-tutorial="inicio-cuidados">' +
      careBtn('food', '🍙', 'Comer', state.inventory.food) +
      careBtn('sweet', '🍬', 'Dulce', state.inventory.sweet) +
      careBtn('caress', '💗', 'Caricia', '') +
      careBtn('bath', '🛁', 'Baño', '') +
      careBtn('clean', '🧹', 'Limpiar', pet.poops || '') +
      careBtn('sleep', pet.sleeping ? '☀️' : '💤', pet.sleeping ? 'Despertar' : 'Dormir', '') +
      careBtn('medicine', '💊', 'Medicina', state.inventory.medicine) +
      '<button class="care-btn" data-go="huerto"><span>🌱</span>Huerto<small>cultivar</small></button>' +
      '</div>' + tutorialHtml();
    el.querySelectorAll('[data-care]').forEach(b =>
      b.addEventListener('click', () => act(L.care(state, b.dataset.care, Date.now()))));
    el.querySelectorAll('[data-go]').forEach(b =>
      b.addEventListener('click', () => setTab(b.dataset.go)));
    bindPetTouch(el);
    bindTutorial(el);
  }
  function careBtn(action, icon, label, count) {
    return '<button class="care-btn" data-care="' + action + '"><span>' + icon + '</span>' +
      label + '<small>' + (count === '' ? '&nbsp;' : '× ' + count) + '</small></button>';
  }
  function renderCreate(el) {
    el.innerHTML = '<div class="card"><h2>🥚 Tu cascarín está en camino</h2>' +
      '<p class="muted">Elige nombre y color. Nacerá de su huevo con su brote, y crecerá contigo: ' +
      'cuídalo, juega, cultiva, cocina y visita a otros cascarines.</p>' +
      '<label><strong>Nombre</strong><input type="text" id="create-name" maxlength="18" value="Pipo"></label>' +
      '<h3>Color</h3><div class="create-colors">' +
      D.COLORS.map(c => '<button class="color-dot' + (c.id === createColor ? ' selected' : '') +
        '" data-color="' + c.id + '" title="' + c.name + '" aria-label="' + c.name +
        '" style="background:' + c.body + '"></button>').join('') + '</div>' +
      '<p style="margin-top:16px"><button class="btn primary" id="create-btn">Crear mi cascarín</button></p>' +
      '<p class="muted">' + esc(S.status().label) + '. Si ya tienes partida en otro dispositivo, entra con Google desde «Cuenta» antes de crear una nueva.</p></div>';
    el.querySelectorAll('[data-color]').forEach(b => b.addEventListener('click', () => {
      createColor = b.dataset.color; render();
    }));
    $('#create-btn').addEventListener('click', () => {
      const name = ($('#create-name').value || 'Pipo').trim() || 'Pipo';
      state = L.createState(name, createColor, Date.now());
      save(); render(); toast(['¡Un huevo ha llegado! Tócalo para que nazca.']);
    });
  }
  function needPet(el) {
    if (state && state.pet.hatched) return false;
    el.innerHTML = '<div class="card"><h2>Primero, tu cascarín 🥚</h2>' +
      '<p class="muted">Crea tu criatura en Inicio y vuelve por aquí.</p></div>';
    return true;
  }

  // ── Casa simplificada ──────────────────────────────────────────────────
  // La habitación manda: debajo solo hay 4 botones (Inventario, Temas,
  // Ambientes, Carcasa) y cada uno abre su hoja inferior; abrir uno
  // cierra el anterior. Comprar decoración vive en Tienda → Decoración
  // y lo comprado llega al Inventario. El objeto seleccionado muestra
  // una mini-barra pegada a él. Guía paso a paso: docs/TUTORIALES.md.
  function decorSwatch(d) {
    if (d.look && d.look.a) {
      return '<span class="decor-ic decor-swatch" style="background:linear-gradient(160deg,' +
        d.look.a + ',' + d.look.b + ')" aria-hidden="true"></span>';
    }
    return imgHtml(d, 'decor-img');
  }
  const SLOT_POS = { alfombra: { x: 50, y: 83, size: 'grande' }, cuadro: { x: 84, y: 24, size: 'mediano' },
    luz: { x: 50, y: 15, size: 'mediano' }, planta: { x: 14, y: 74, size: 'mediano' },
    mueble: { x: 84, y: 76, size: 'grande' } };
  const CASA_PANELS = [['inventario', '🎒', 'Inventario'], ['temas', '🎨', 'Temas'],
    ['ambientes', '💾', 'Ambientes'], ['carcasa', '🧸', 'Carcasa']];
  const FILTERS = [['todo', 'Todo'], ['fondo', 'Fondo'], ['mueble', 'Muebles'],
    ['luz', 'Luz'], ['planta', 'Plantas'], ['cuadro', 'Cuadros'], ['alfombra', 'Alfombras']];
  function selectedPlaced() {
    return state.home.placed.find(o => o.uid === selectedUid) || null;
  }
  // Mini-barra flotante pegada al objeto seleccionado: lo imprescindible
  // delante (Mover, Tamaño, Girar, Guardar) y el resto en «Más».
  function placedBarHtml() {
    const o = selectedPlaced();
    if (!o || preview || !casaEditing) return '';
    const d = decorOf(o.decorId);
    const sizeBtn = (size, label) => '<button type="button" class="placed-bar-btn' +
      (o.size === size ? ' active' : '') + '" data-placed-size="' + size + '">' + label + '</button>';
    return '<div class="placed-bar' + (o.y < 32 ? ' below' : '') + '" role="toolbar" ' +
      'aria-label="Controles de ' + esc(d.name) + '" style="left:clamp(' +
      'calc(var(--bar-w) / 2 + 5px),' + o.x +
      '%,calc(100% - var(--bar-w) / 2 - 5px));top:' + o.y + '%">' +
      '<div class="placed-bar-row">' +
      '<button type="button" class="placed-bar-btn' + (moveMode ? ' active' : '') +
      '" data-placed-action="move"><span aria-hidden="true">✋</span>Mover</button>' +
      '<button type="button" class="placed-bar-btn" data-placed-action="size">' +
      '<span aria-hidden="true">⤢</span>Tamaño</button>' +
      '<button type="button" class="placed-bar-btn" data-placed-action="flip">' +
      '<span aria-hidden="true">🔄</span>Girar</button>' +
      '<button type="button" class="placed-bar-btn" data-placed-action="remove">' +
      '<span aria-hidden="true">📦</span>Guardar</button>' +
      '<button type="button" class="placed-bar-btn" data-placed-action="more" aria-expanded="' +
      casaMore + '"><span aria-hidden="true">⋯</span>Más</button>' +
      '<button type="button" class="placed-bar-btn placed-bar-close" ' +
      'data-placed-action="deselect" aria-label="Deseleccionar ' + esc(d.name) + '">' +
      '<span aria-hidden="true">✕</span></button></div>' +
      (casaMore
        ? '<div class="placed-bar-row placed-bar-more"><span class="placed-bar-name">' +
          esc(d.name) + '</span>' +
          '<button type="button" class="placed-bar-btn" data-placed-action="front">Frente</button>' +
          '<button type="button" class="placed-bar-btn" data-placed-action="back">Atrás</button>' +
          sizeBtn('pequeno', 'Peq.') + sizeBtn('mediano', 'Med.') + sizeBtn('grande', 'Grande') +
          '</div>'
        : '') +
      '</div>';
  }
  function inventoryEntries() {
    return Object.entries(state.home.inventory).filter(([, qty]) => qty > 0)
      .map(([id, qty]) => ({ d: decorOf(id), qty }))
      .filter(({ d }) => casaFilter === 'todo' ||
        (casaFilter === 'fondo' ? L.BACKGROUND_SLOTS.includes(d.slot) : d.slot === casaFilter))
      .sort((a, b) => a.d.name.localeCompare(b.d.name, 'es'));
  }
  function inventorySheetHtml() {
    if (casaDetail && L.inventoryCount(state, casaDetail) < 1) casaDetail = null;
    if (casaDetail) {
      const d = decorOf(casaDetail), qty = L.inventoryCount(state, d.id);
      const placed = L.placedCount(state, d.id);
      return '<button type="button" class="btn small ghost sheet-back" data-casa-detail-back>' +
        '← Inventario</button>' +
        '<div class="sheet-detail">' + decorSwatch(d) +
        '<div class="sheet-detail-info"><strong>' + esc(d.name) + '</strong>' +
        '<div class="muted">Tienes × ' + qty + ' en el inventario' +
        (placed ? ' · ' + placed + ' puestas' : '') +
        (L.BACKGROUND_SLOTS.includes(d.slot)
          ? (state.home.slots[d.slot] === d.id ? ' · fondo puesto' : ' · es del fondo')
          : '') + '</div></div></div>' +
        '<div class="sheet-actions">' +
        '<button type="button" class="btn primary" data-place-decor="' + d.id + '">Poner</button>' +
        '<button type="button" class="btn" data-preview-decor="' + d.id + '">Vista previa</button>' +
        (d.price > 0
          ? '<button type="button" class="btn" data-sell-decor="' + d.id + '">Vender · 🪙 ' +
            d.sell + '</button>'
          : '<span class="badge">Pieza inicial</span>') +
        '</div>';
    }
    const entries = inventoryEntries();
    const firstFree = entries.find(({ d }) => !L.BACKGROUND_SLOTS.includes(d.slot));
    let html = '<div class="slot-tabs" role="tablist" aria-label="Filtrar inventario">' +
      FILTERS.map(([id, label]) => '<button type="button" class="slot-tab' +
        (casaFilter === id ? ' active' : '') + '" data-filter="' + id + '" role="tab" ' +
        'aria-selected="' + (casaFilter === id) + '">' + label + '</button>').join('') + '</div>';
    html += entries.length
      ? '<div class="inventory-grid">' + entries.map(({ d, qty }) =>
          '<div class="inventory-card" data-inventory="' + d.id + '" data-inventory-detail="' +
          d.id + '" role="button" tabindex="0" aria-label="Ver detalle de ' + esc(d.name) + '">' +
          decorSwatch(d) +
          '<div class="decor-name">' + esc(d.name) + '</div>' +
          '<div class="decor-meta">× ' + qty + '</div>' +
          '<button type="button" class="btn small primary" data-place-decor="' + d.id + '"' +
          (firstFree && firstFree.d.id === d.id ? ' data-tutorial="poner"' : '') +
          '>Poner</button></div>').join('') + '</div>'
      : '<p class="muted">Aquí no hay nada de este tipo todavía.</p>' +
        '<button type="button" class="btn primary" data-go-shop-decor>Ir a la tienda</button>';
    return html;
  }
  function themePreviewHtml(th) {
    const wall = decorOf(th.slots.pared), floor = decorOf(th.slots.suelo);
    const icons = L.FREE_SLOTS.map(slot => decorOf(th.slots[slot]).icon).join(' ');
    return '<span class="theme-preview" aria-hidden="true" style="background:linear-gradient(180deg,' +
      (wall.look.a || '#fff6dd') + ' 0 68%,' + (floor.look.a || '#eec39a') + ' 68% 100%)">' +
      '<span>' + icons + '</span></span>';
  }
  function temasSheetHtml() {
    const home = state.home;
    return '<div class="sheet-cards">' + D.THEMES.map(th => {
      const missing = L.themeMissing(state, th.id);
      const price = L.themePrice(state, th.id);
      const applied = L.BACKGROUND_SLOTS.every(slot => home.slots[slot] === th.slots[slot]) &&
        L.FREE_SLOTS.every(slot => L.placedCount(state, th.slots[slot]) === 1) &&
        home.placed.length === L.FREE_SLOTS.length;
      return '<div class="theme-card' + (applied ? ' selected' : '') + '" data-theme="' + th.id + '">' +
        themePreviewHtml(th) +
        '<div class="decor-name">' + th.icon + ' ' + esc(th.name) + '</div>' +
        '<div class="decor-meta">' + (applied ? 'Puesto ahora'
          : missing.length ? 'Te faltan ' + missing.length + ' piezas · lote 🪙 ' + price
          : 'Ya tienes todas las piezas') + '</div>' +
        '<div class="row">' +
        '<button type="button" class="btn small" data-preview-theme="' + th.id +
        '" aria-label="Vista previa de ' + esc(th.name) + '">👁 Ver</button>' +
        (applied ? '<span class="badge">Puesto</span>'
          : '<button type="button" class="btn small primary" data-apply-theme="' + th.id + '">' +
            (missing.length ? 'Comprar y colocar · 🪙 ' + price : 'Colocar el conjunto') +
            '</button>') +
        '</div>' +
        (missing.length && !applied
          ? '<button type="button" class="sheet-link" data-buy-theme="' + th.id +
            '">Solo comprar el lote · 🪙 ' + price + '</button>'
          : '') +
        '</div>';
    }).join('') + '</div>';
  }
  function ambientesSheetHtml() {
    const home = state.home, pet = state.pet;
    let html = [0, 1, 2].map(i => {
      const amb = home.ambients[i];
      const active = home.activeAmbient === i;
      const wall = amb ? decorOf(amb.slots.pared) : null;
      const floor = amb ? decorOf(amb.slots.suelo) : null;
      const icons = amb ? (amb.placed || []).map(o => decorOf(o.decorId).icon).join(' ') : '';
      return '<div class="ambient-card' + (active ? ' selected' : '') + '">' +
        '<span class="theme-preview" aria-hidden="true"' +
        (amb ? ' style="background:linear-gradient(180deg,' + (wall.look.a || '#fff6dd') +
          ' 0 68%,' + (floor.look.a || '#eec39a') + ' 68% 100%)"' : '') +
        '><span>' + (amb ? icons : '· · ·') + '</span></span>' +
        '<div class="ambient-info"><strong>Ambiente ' + (i + 1) + '</strong>' +
        (active ? ' <span class="badge">Actual</span>' : '') +
        '<div class="muted">' + (amb ? 'Guardado' : 'Vacío') + '</div></div>' +
        '<div class="ambient-actions">' +
        '<button type="button" class="btn small" data-save-ambient="' + (i + 1) + '">Guardar</button>' +
        '<button type="button" class="btn small primary" data-load-ambient="' + (i + 1) + '"' +
        (amb ? '' : ' disabled') + '>Cargar</button></div></div>';
    }).join('');
    html += '<h3>💌 Postal de mi rincón</h3>' +
      '<div class="postal-row"><span class="muted">Comparte la habitación activa («' +
      esc(L.activeRoom(state) ? L.activeRoom(state).name : 'Salón') +
      '») y tu código ' +
      '<strong>' + esc(state.social.friendCode) + '</strong></span>' +
      '<div class="row"><button type="button" class="btn small primary" id="postal-download">' +
      'Descargar postal</button>' +
      '<button type="button" class="btn small" id="postal-copy">Copiar código</button></div></div>' +
      '<p class="muted sheet-note">Al cargar un ambiente, lo puesto vuelve a tu inventario: ' +
      'nada se pierde. ' + esc(pet.name) + ' se queda tan a gusto.</p>';
    return html;
  }
  function carcasaSheetHtml() {
    const sh = state.shell;
    const sample = (pattern, label, price, owned, selected, attr) =>
      '<button type="button" class="shell-sample' + (selected ? ' selected' : '') +
      '" data-pattern="' + pattern + '" ' + attr + ' aria-pressed="' + selected +
      '" aria-label="Dibujo ' + esc(label) + (owned ? '' : ', cuesta ' + price + ' monedas') + '">' +
      '<span class="shell-sample-name">' + esc(label) + '</span>' +
      (owned ? '' : '<span class="shell-sample-price">🪙 ' + price + '</span>') + '</button>';
    return '<h3>Color</h3><div class="create-colors shell-colors">' +
      D.SHELL_COLORS.map(c => '<button type="button" class="color-dot' +
        (sh.color === c.id ? ' selected' : '') + '" data-shell-color="' + c.id +
        '" title="' + c.name + '" aria-label="Carcasa ' + c.name + '" aria-pressed="' +
        (sh.color === c.id) + '" style="background:linear-gradient(150deg,' + c.a + ',' +
        c.b + ')"></button>').join('') + '</div>' +
      '<h3>Dibujo</h3><div class="shell-samples">' +
      D.SHELL_PATTERNS.map(pt => sample(pt.id, pt.name, pt.price,
        sh.ownedPatterns.includes(pt.id), sh.pattern === pt.id,
        'data-shell-pattern="' + pt.id + '"')).join('') + '</div>' +
      '<h3>Pegatina</h3><div class="shell-stickers">' +
      '<button type="button" class="shell-sticker-btn' + (!sh.sticker ? ' selected' : '') +
      '" data-shell-sticker="" aria-pressed="' + !sh.sticker + '">Sin pegatina</button>' +
      D.SHELL_STICKERS.map(st => {
        const owned = sh.ownedStickers.includes(st.id);
        return '<button type="button" class="shell-sticker-btn' +
          (sh.sticker === st.id ? ' selected' : '') + '" data-shell-sticker="' + st.id +
          '" aria-pressed="' + (sh.sticker === st.id) + '" aria-label="Pegatina ' + esc(st.name) +
          (owned ? '' : ', cuesta ' + st.price + ' monedas') + '">' +
          '<span aria-hidden="true">' + st.icon + '</span>' +
          (owned ? '' : '<small>🪙 ' + st.price + '</small>') + '</button>';
      }).join('') + '</div>' +
      '<p><label class="switch"><input type="checkbox" id="shell-visible"' +
      (sh.visible !== false ? ' checked' : '') + '> Mostrar la carcasa</label></p>';
  }
  function casaSheetHtml() {
    if (!casaPanel) return '';
    const panel = CASA_PANELS.find(([id]) => id === casaPanel);
    const body = casaPanel === 'inventario' ? inventorySheetHtml()
      : casaPanel === 'temas' ? temasSheetHtml()
      : casaPanel === 'ambientes' ? ambientesSheetHtml()
      : carcasaSheetHtml();
    return '<section class="casa-sheet" role="dialog" aria-label="' + panel[2] + '">' +
      '<div class="casa-sheet-head"><h2>' + panel[1] + ' ' + panel[2] + '</h2>' +
      '<button type="button" class="btn small ghost" data-casa-close aria-label="Cerrar ' +
      panel[2] + '">✕ Cerrar</button></div>' +
      '<nav class="casa-sheet-nav" aria-label="Cambiar de panel">' +
      CASA_PANELS.map(([id, icon, label]) =>
        '<button type="button" class="casa-sheet-tab' + (casaPanel === id ? ' active' : '') +
        '" data-casa-panel="' + id + '" aria-pressed="' + (casaPanel === id) + '">' +
        '<span aria-hidden="true">' + icon + '</span>' + label + '</button>').join('') +
      '</nav>' +
      '<div class="casa-sheet-body">' + body + '</div></section>';
  }
  // ── Ayuda guiada de todas las pestañas ─────────────────────────────────
  // Motor reutilizable (docs/TUTORIALES.md): cada pestaña tiene su guía
  // corta de pasos {target, text}; la primera entrada la arranca sola,
  // se puede saltar siempre, no reaparece sola y se repite desde el
  // botón discreto «?» de su pestaña. Solo una guía activa cada vez y
  // nunca se encadenan: terminar una no lanza la siguiente. Si la
  // pestaña aún está bloqueada (sin mascota o sin eclosionar) la guía
  // espera, porque maybeStartTutorial solo se llama con la pantalla
  // ya disponible. La de Casa conserva su pieza de práctica única.
  const TUTORIAL_LABELS = { inicio: 'Inicio', casa: 'la habitación',
    jugar: 'Jugar', tienda: 'la Tienda', huerto: 'el Huerto',
    ficha: 'la Ficha', visitas: 'Visitas' };
  function helpBtnHtml(id) {
    return '<button type="button" class="casa-help tab-help" data-tutorial-help="' +
      id + '"' + (id === 'casa' ? ' data-casa-help' : '') +
      ' aria-label="Ayuda: ver el tutorial de ' + TUTORIAL_LABELS[id] + '">?</button>';
  }
  function tutorialSteps() {
    if (!tutorial) return [];
    const name = state.pet.name;
    if (tutorial.id === 'inicio') return [
      { target: '[data-tutorial="inicio-barras"]',
        text: 'Estas barras dicen cómo está ' + name + ': hambre, alegría, energía, higiene y salud.' },
      { target: '[data-tutorial="inicio-cuidados"]',
        text: 'Con estos botones lo cuidas: comer, caricias, baño, dormir y más.' },
      { target: '[data-tutorial="inicio-mascota"]',
        text: 'Toca a ' + name + ' para saludarlo: le encantan las cosquillas.' },
      { target: state.wish ? '[data-tutorial="inicio-deseo"]'
          : '[data-tutorial="inicio-cuidados"]',
        text: 'De vez en cuando pedirá un deseo: si lo cumples a tiempo, ganas monedas.' }
    ];
    if (tutorial.id === 'jugar') return [
      { target: '[data-tutorial="jugar-lista"]',
        text: 'Aquí están los minijuegos: elige uno y a jugar a pantalla completa.' },
      { target: '[data-tutorial="jugar-estrellas"]',
        text: 'Cada juego sube una habilidad distinta y guarda tu récord.' },
      { target: '[data-tutorial="jugar-recompensas"]',
        text: 'Jugar da monedas, pero cansa un poco: cuesta energía y hambre.' }
    ];
    if (tutorial.id === 'tienda') return [
      { target: '[data-tutorial="tienda-categorias"]',
        text: 'La tienda se ordena por botones: comida, semillas, cocina, decoración y accesorios.' },
      { target: '[data-tienda-cat="hoy"]',
        text: 'En «Hoy» están el plato especial y la oferta del día, con descuento.' },
      { target: '[data-tutorial="tienda-productos"]',
        text: 'Toca una tarjeta para ver el detalle, o compra directamente con su botón.' },
      { target: '[data-tienda-cat="decoracion"]',
        text: 'Lo comprado no se pierde: la decoración va a tu inventario de Casa y el resto, a tu mochila.' }
    ];
    if (tutorial.id === 'huerto') return [
      { target: '[data-tutorial="huerto-semillas"]',
        text: 'Elige una semilla de las que tienes; si te faltan, en la Tienda hay cada día.' },
      { target: '[data-tutorial="huerto-bancales"]',
        text: 'Toca «Plantar» en un bancal libre y la semilla empezará a crecer.' },
      { target: '[data-tutorial="huerto-bancal"]',
        text: 'Regar acelera el crecimiento y, cuando esté listo, aparecerá «Cosechar». Si te olvidas, no se muere nada.' },
      { target: '[data-tutorial="huerto-cocina"]',
        text: 'Con la cosecha cocinas platos que llenan más y dejan un bonus. Las recetas con «?» se descubren jugando.' }
    ];
    if (tutorial.id === 'ficha') return [
      { target: '[data-tutorial="ficha-favorito"]',
        text: 'Aquí se apunta su favorito: si sale «?», prueba a darle cosas ricas hasta descubrirlo.' },
      { target: '[data-tutorial="ficha-misiones"]',
        text: 'Cada día hay misiones nuevas: al completarlas, reclama sus monedas.' },
      { target: '[data-tutorial="ficha-habilidades"]',
        text: 'Las habilidades suben jugando y cuidando; la dominante decide su forma al crecer.' },
      { target: '[data-tutorial="ficha-rasgos"]',
        text: 'Su personalidad se descubre poco a poco: los rasgos con «?» aún son un misterio.' },
      { target: '[data-tutorial="ficha-logros"]',
        text: 'Y aquí quedan tus logros, para presumir de todo lo conseguido.' }
    ];
    if (tutorial.id === 'visitas') return [
      { target: '[data-tutorial="visitas-codigo"]',
        text: 'Este es tu código de amigo: compártelo para que otros te encuentren. Tu correo nunca se muestra.' },
      { target: '[data-tutorial="visitas-buscar"]',
        text: 'Si te dan un código, escríbelo aquí para encontrar a ese cascarín.' },
      { target: '[data-tutorial="visitas-lista"]',
        text: 'Con «Visitar» entras en su habitación a ver cómo la tiene decorada.' },
      { target: '[data-tutorial="visitas-lista"]',
        text: 'Solo estando de visita puedes regalarle algo, además de dejar caricias, pegatinas y ayuda cada día.' },
      { target: '[data-tutorial="visitas-bandeja"]',
        text: 'Los regalos que te envíen llegan a esta bandeja: acéptalos y serán tuyos.' }
    ];
    // Casa: la guía original, con su pieza de práctica.
    const hasFree = Object.entries(state.home.inventory)
      .some(([id, qty]) => qty > 0 && !L.BACKGROUND_SLOTS.includes(decorOf(id).slot));
    const gift = tutorial.giftedName
      ? ' Te he dejado ' + tutorial.giftedName + ' para practicar.' : '';
    return [
      { target: '[data-tutorial="habitacion"]',
        text: 'Esta es la habitación de ' + name + '. Tócalo para saludarlo y cambia de habitación con los nombres de arriba.' },
      { target: '[data-casa-edit]',
        text: 'Para mover los objetos pulsa «Editar»: ' + name + ' se aparta y deja de taparlos.' },
      { target: '[data-casa-panel="inventario"]',
        text: 'Lo que compras en la Tienda llega a tu Inventario.' + gift },
      hasFree
        ? { target: '[data-tutorial="poner"]',
            text: 'Con «Poner» el objeto aparece en la habitación, ya en modo Editar.' }
        : { target: '[data-casa-panel="inventario"]', action: 'tienda',
            text: 'Tu inventario está vacío: compra una pieza en la Tienda y vendrá aquí.' },
      { target: '[data-tutorial="en-esta-habitacion"]',
        text: 'En «En esta habitación» eliges cualquier objeto, también la alfombra aunque quede detrás. Arrastra el elegido donde quieras.' },
      { target: '.placed-bar',
        text: 'Con su mini-barra cambias el tamaño, lo giras o lo guardas. Pulsa «Terminar» para volver a mirar la habitación.' },
      { target: '[data-casa-panel="temas"]',
        text: 'En Temas y Ambientes cambias el aspecto y guardas tus rincones. Y con «+ Habitación» estrenas otra estancia.' }
    ];
  }
  // Prepara la pantalla para el paso actual (solo Casa necesita abrir
  // hojas o seleccionar; el resto resalta lo que ya se ve).
  function applyTutorialStep() {
    if (!tutorial) return;
    if (tutorial.id === 'casa') {
      const step = tutorial.step;
      casaDetail = null; casaMore = false; moveMode = false;
      if (step === 2 || step === 3) {
        casaEditing = false;
        casaPanel = 'inventario'; casaFilter = 'todo'; selectedUid = null;
      } else if (step === 4 || step === 5) {
        casaEditing = true;
        casaPanel = null;
        const placed = state.home.placed.find(o => decorOf(o.decorId).slot === 'alfombra') ||
          state.home.placed[0];
        selectedUid = placed ? placed.uid : null;
      } else {
        casaEditing = false;
        casaPanel = null; selectedUid = null;
      }
    }
    tutorialFocus = true;
  }
  function startTutorial(id) {
    if (!state || !state.pet.hatched || tutorial) return false;
    if (id === 'casa') { preview = null; casaEditing = false; }
    const gift = id === 'casa' ? L.startCasaTutorial(state) : null;
    tutorial = { id, step: 0,
      giftedName: gift && gift.gifted
        ? 'un ' + decorOf(gift.itemId).name.toLowerCase() : null };
    applyTutorialStep();
    save();
    return true;
  }
  // Primera entrada en la pestaña: arranca sola una única vez. No sale
  // si ya hay otra guía, si hay un modal abierto o en vista previa.
  function maybeStartTutorial(id) {
    if (tutorial || !state || !state.pet.hatched) return;
    if (!state.tutorials || state.tutorials[id]) return;
    if (id === 'casa' && preview) return;
    const modal = $('#modal-root');
    if (modal && modal.children.length) return;
    startTutorial(id);
  }
  function endTutorial(message, opts) {
    if (!tutorial) return;
    const id = tutorial.id;
    L.finishTutorial(state, id);
    tutorial = null;
    if (id === 'casa') {
      casaEditing = false;
      casaPanel = null; casaDetail = null;
      selectedUid = null; casaMore = false; moveMode = false;
    }
    save();
    if (!opts || opts.render !== false) render();
    if (message) toast([message]);
    if (!opts || opts.focus !== false) {
      const help = document.querySelector('[data-tutorial-help="' + id + '"]');
      if (help) help.focus({ preventScroll: true });
    }
  }
  function tutorialHtml() {
    if (!tutorial || tutorial.id !== tab) return '';
    const steps = tutorialSteps();
    const step = steps[Math.min(tutorial.step, steps.length - 1)];
    const last = tutorial.step >= steps.length - 1;
    return '<div class="tutorial" role="dialog" aria-modal="true" data-tutorial-id="' +
      tutorial.id + '" aria-label="Tutorial de ' + TUTORIAL_LABELS[tutorial.id] + '">' +
      '<div class="tutorial-hole" aria-hidden="true" hidden></div>' +
      '<div class="tutorial-card">' +
      '<div class="tutorial-count">Paso ' + (tutorial.step + 1) + ' de ' + steps.length + '</div>' +
      '<p aria-live="polite">' + esc(step.text) + '</p>' +
      '<div class="tutorial-actions">' +
      (step.action === 'tienda'
        ? '<button type="button" class="btn" data-tutorial-shop>Ir a la tienda</button>' : '') +
      '<button type="button" class="btn ghost" data-tutorial-skip>Saltar</button>' +
      '<button type="button" class="btn primary" data-tutorial-next>' +
      (last ? 'Terminar' : 'Siguiente') + '</button>' +
      '</div></div></div>';
  }
  // Coloca el foco luminoso sobre el elemento del paso y el bocadillo en
  // el lado contrario para no taparlo, siempre dentro de la pantalla
  // (también a 320 px). Al cambiar de paso acerca el elemento si quedó
  // fuera de la vista y pone el foco en «Siguiente».
  function positionTutorial(el) {
    if (!tutorial || !el) return;
    const steps = tutorialSteps();
    const step = steps[Math.min(tutorial.step, steps.length - 1)];
    const overlay = el.querySelector('.tutorial');
    if (!overlay) return;
    const hole = overlay.querySelector('.tutorial-hole');
    const card = overlay.querySelector('.tutorial-card');
    const target = el.querySelector(step.target);
    let rect = target && target.getBoundingClientRect
      ? target.getBoundingClientRect() : null;
    if (tutorialFocus && target && target.scrollIntoView && rect &&
        (rect.bottom < 0 || rect.top > window.innerHeight)) {
      const reducido = window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      target.scrollIntoView({ block: 'center', behavior: reducido ? 'auto' : 'smooth' });
      rect = target.getBoundingClientRect();
    }
    if (rect && rect.width > 0 && rect.height > 0) {
      const pad = 6;
      const left = Math.max(2, Math.min(rect.left - pad, window.innerWidth - 6));
      const top = Math.max(2, Math.min(rect.top - pad, window.innerHeight - 6));
      hole.hidden = false;
      hole.style.left = left + 'px';
      hole.style.top = top + 'px';
      hole.style.width = Math.max(4, Math.min(rect.width + pad * 2,
        window.innerWidth - left - 2)) + 'px';
      hole.style.height = Math.max(4, Math.min(rect.height + pad * 2,
        window.innerHeight - top - 2)) + 'px';
      card.classList.toggle('tutorial-card-top',
        rect.top + rect.height / 2 > window.innerHeight * 0.52);
    } else {
      hole.hidden = true;
      card.classList.remove('tutorial-card-top');
    }
    // Foco en «Siguiente» al abrir o cambiar de paso, y también si un
    // repintado lo dejó fuera del bocadillo (diálogo modal).
    if (tutorialFocus || !card.contains(document.activeElement)) {
      tutorialFocus = false;
      const next = overlay.querySelector('[data-tutorial-next]');
      if (next) next.focus({ preventScroll: true });
    }
  }
  // Botones de la guía y «?» de repetición, igual en todas las pestañas.
  function bindTutorial(el) {
    positionTutorial(el);
    el.querySelectorAll('[data-tutorial-help]').forEach(b =>
      b.addEventListener('click', () => {
        if (startTutorial(b.dataset.tutorialHelp)) render();
      }));
    const tNext = el.querySelector('[data-tutorial-next]');
    if (tNext) tNext.addEventListener('click', () => {
      if (!tutorial) return;
      if (tutorial.step >= tutorialSteps().length - 1) {
        endTutorial(tutorial.id === 'casa'
          ? '¡Ya está! Tu habitación, a tu manera 🛋️' : '¡Ya está! A disfrutar 🌱');
      } else {
        tutorial.step++; applyTutorialStep(); render();
      }
    });
    const tSkip = el.querySelector('[data-tutorial-skip]');
    if (tSkip) tSkip.addEventListener('click', () => endTutorial(null));
    const tShop = el.querySelector('[data-tutorial-shop]');
    if (tShop) tShop.addEventListener('click', () => {
      endTutorial(null, { render: false, focus: false });
      tiendaCat = 'decoracion'; setTab('tienda');
    });
    const tCard = el.querySelector('.tutorial-card');
    if (tCard) tCard.addEventListener('keydown', e => {
      if (e.key !== 'Tab') return;
      const buttons = Array.from(tCard.querySelectorAll('button'));
      if (!buttons.length) return;
      const first = buttons[0], lastBtn = buttons[buttons.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault(); lastBtn.focus();
      } else if (!e.shiftKey && document.activeElement === lastBtn) {
        e.preventDefault(); first.focus();
      }
    });
  }
  // ── Habitaciones de Casa ───────────────────────────────────────────────
  // Selector simple arriba de la habitación: un chip por estancia, el
  // botón de comprar otra con su precio y un lápiz discreto para
  // renombrar la activa. El inventario es compartido y cada habitación
  // guarda su fondo, sus objetos y sus ambientes (lógica en logic.js).
  function roomsBarHtml() {
    const rooms = state.home.rooms || [];
    const price = L.roomPrice(state);
    return '<nav class="room-chips" aria-label="Habitaciones de tu casa" ' +
      'data-tutorial="habitaciones">' +
      rooms.map(r => '<button type="button" class="room-chip' +
        (r.id === state.home.activeRoomId ? ' active' : '') +
        '" data-room-id="' + esc(r.id) + '" aria-pressed="' +
        (r.id === state.home.activeRoomId) + '">' + esc(r.name) + '</button>').join('') +
      '<button type="button" class="room-chip room-rename" data-room-rename ' +
      'aria-label="Renombrar la habitación activa" title="Renombrar">✎</button>' +
      (price === null
        ? '<button type="button" class="room-chip room-buy" data-room-buy disabled>' +
          'Máximo</button>'
        : '<button type="button" class="room-chip room-buy" data-room-buy>' +
          '+ Habitación · 🪙 ' + price + '</button>') +
      '</nav>';
  }
  function clearCasaSelection() {
    selectedUid = null; casaPanel = null; casaDetail = null;
    casaMore = false; moveMode = false;
  }
  // Modo Editar: fuera de edición la habitación solo se mira y la
  // mascota responde al toque; dentro, la mascota se aparta y todos
  // los objetos se pueden elegir, también desde esta lista compacta
  // aunque estén tapados por otros o detrás de la mascota.
  function casaEditHtml() {
    if (preview) return '';
    if (!casaEditing) {
      return '<div class="casa-edit-row">' +
        '<button type="button" class="btn primary casa-edit-btn" data-casa-edit ' +
        'aria-pressed="false"><span aria-hidden="true">✏️</span> Editar habitación</button></div>';
    }
    const placed = state.home.placed.slice().sort((a, b) => b.z - a.z);
    const counts = {};
    const list = placed.length
      ? '<div class="placed-list" role="listbox" aria-label="Objetos en esta habitación">' +
        placed.map(o => {
          const d = decorOf(o.decorId);
          counts[d.id] = (counts[d.id] || 0) + 1;
          const repeated = placed.filter(x => x.decorId === d.id).length > 1;
          const label = d.name + (repeated ? ' ' + counts[d.id] : '');
          return '<button type="button" class="placed-list-item' +
            (selectedUid === o.uid ? ' active' : '') + '" data-select-placed="' +
            esc(o.uid) + '" role="option" aria-selected="' + (selectedUid === o.uid) +
            '" aria-label="Seleccionar ' + esc(label) + '">' +
            decorSwatch(d) + '<span>' + esc(label) + '</span></button>';
        }).join('') + '</div>'
      : '<p class="placed-list-empty">Todavía no hay objetos puestos. ' +
        'Abre el Inventario y pulsa «Poner».</p>';
    return '<section class="casa-editing" data-tutorial="en-esta-habitacion" ' +
      'aria-label="Modo Editar">' +
      '<div class="casa-editing-head"><strong>✏️ Editando</strong>' +
      '<span>Elige un objeto o tócalo en la habitación.</span>' +
      '<button type="button" class="btn small primary" data-casa-edit ' +
      'aria-pressed="true">Terminar</button></div>' +
      '<h3>En esta habitación</h3>' + list + '</section>';
  }
  // Comprar o renombrar: nombre de la lista o escrito, validado con la
  // lógica. Comprar pide confirmación con el precio claro antes de
  // cobrar; si faltan monedas se dice cuánto, sin cerrar el modal.
  function openRoomModal(mode) {
    const root = $('#modal-root');
    const active = L.activeRoom(state);
    const price = L.roomPrice(state);
    if (mode === 'buy' && price === null) {
      toast(['Ya tienes ' + D.MAX_ROOMS + ' habitaciones, el máximo. ¡Tu casa ya es grande!']);
      return;
    }
    const used = new Set((state.home.rooms || []).map(r => r.name));
    const freeNames = D.ROOM_NAMES.filter(n => !used.has(n));
    const chosen = mode === 'buy'
      ? (freeNames[0] || D.ROOM_NAMES[0]) : (active ? active.name : '');
    const missing = mode === 'buy' ? Math.max(0, price - state.coins) : 0;
    root.innerHTML = '<div class="modal-back"><div class="modal room-modal" role="dialog" ' +
      'aria-label="' + (mode === 'buy' ? 'Comprar una habitación' : 'Renombrar la habitación') + '">' +
      '<div class="spread"><h2>' + (mode === 'buy' ? '🚪 Habitación nueva' : '✎ Renombrar') +
      '</h2><button type="button" class="btn small ghost" data-room-close>Cerrar</button></div>' +
      (mode === 'buy'
        ? '<p>Una estancia nueva para decorar desde tu inventario compartido. ' +
          'Quedará como habitación activa para estrenarla.</p>' +
          '<p class="room-price">Precio: <strong>🪙 ' + price + '</strong> · ' +
          'tienes 🪙 ' + state.coins + '</p>' +
          (missing
            ? '<p class="room-missing" aria-live="polite">Te faltan 🪙 ' + missing +
              '. Sin prisa: misiones, deseos y minijuegos van sumando.</p>'
            : '')
        : '<p class="muted">El nombre se verá también en las visitas.</p>') +
      '<h3>Elige un nombre</h3><div class="room-names">' +
      D.ROOM_NAMES.map(n => {
        const taken = mode === 'buy' && used.has(n);
        return '<button type="button" class="room-name-chip' +
          (n === chosen ? ' active' : '') + '" data-room-name="' + esc(n) + '"' +
          ' aria-pressed="' + (n === chosen) + '"' + (taken ? ' disabled' : '') + '>' +
          esc(n) + '</button>';
      }).join('') + '</div>' +
      '<label><strong>O escribe el tuyo</strong>' +
      '<input type="text" id="room-name-input" maxlength="24" value="' +
      (mode === 'rename' ? esc(chosen) : '') +
      '" placeholder="Nombre de la habitación"></label>' +
      '<p class="room-error" data-room-error aria-live="polite" hidden></p>' +
      '<div class="sheet-actions">' +
      '<button type="button" class="btn" data-room-close>Cancelar</button>' +
      '<button type="button" class="btn primary" data-room-confirm>' +
      (mode === 'buy' ? 'Comprar · 🪙 ' + price : 'Guardar nombre') +
      '</button></div></div></div>';
    let picked = chosen;
    const close = () => { root.innerHTML = ''; };
    const error = root.querySelector('[data-room-error]');
    const showError = msgs => {
      error.textContent = (msgs || []).join(' ');
      error.hidden = !error.textContent;
    };
    root.querySelectorAll('[data-room-close]').forEach(b =>
      b.addEventListener('click', close));
    root.querySelector('.modal-back').addEventListener('click',
      e => { if (e.target === e.currentTarget) close(); });
    root.querySelector('.room-modal').addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
    });
    root.querySelectorAll('[data-room-name]').forEach(b =>
      b.addEventListener('click', () => {
        picked = b.dataset.roomName;
        root.querySelector('#room-name-input').value = '';
        root.querySelectorAll('[data-room-name]').forEach(x => {
          x.classList.toggle('active', x === b);
          x.setAttribute('aria-pressed', String(x === b));
        });
        showError([]);
      }));
    root.querySelector('[data-room-confirm]').addEventListener('click', () => {
      const written = root.querySelector('#room-name-input').value.trim();
      const name = written || picked;
      const valid = L.validateRoomName(name);
      if (!valid.ok) { showError([valid.msg]); return; }
      const result = mode === 'buy'
        ? L.buyRoom(state, name, Date.now())
        : L.renameRoom(state, state.home.activeRoomId, name);
      if (!result.ok) { showError(result.msgs); return; }
      close();
      clearCasaSelection(); preview = null;
      save(); render(); toast(result.msgs);
      const chip = document.querySelector(
        '[data-room-id="' + state.home.activeRoomId + '"]');
      if (chip) chip.focus({ preventScroll: true });
    });
    const input = root.querySelector('#room-name-input');
    if (input) input.focus({ preventScroll: true });
  }
  function renderCasa(el) {
    if (needPet(el)) return;
    const pet = state.pet, home = state.home;
    if (selectedUid && !selectedPlaced()) selectedUid = null;
    // Primera entrada: guía automática una sola vez (saltable).
    maybeStartTutorial('casa');
    const roomHome = preview ? preview.home : home;
    let html = roomsBarHtml() +
      '<div class="casa-room-wrap help-wrap" data-tutorial="habitacion">' +
      shellFrameHtml(roomHtml(pet, L.mood(state).face,
        preview ? 'Así quedaría: ' + preview.label
          : casaEditing ? null : '¡Este es mi rincón!',
        roomHome, { touchable: !preview && !casaEditing,
          editable: casaEditing && !preview,
          editing: casaEditing && !preview, barHtml: placedBarHtml() }),
        state.shell) + helpBtnHtml('casa') + '</div>';
    if (preview) {
      html += '<div class="preview-bar row"><strong>Vista previa:</strong> ' + esc(preview.label) +
        ' <button type="button" class="btn small primary" id="preview-apply">' +
        esc(preview.applyLabel) + '</button>' +
        ' <button type="button" class="btn small" id="preview-cancel">Cancelar</button></div>';
    }
    html += casaEditHtml();
    html += '<nav class="casa-actions" aria-label="Decorar la habitación">' +
      CASA_PANELS.map(([id, icon, label]) =>
        '<button type="button" class="casa-action' + (casaPanel === id ? ' active' : '') +
        '" data-casa-panel="' + id + '" aria-pressed="' + (casaPanel === id) + '">' +
        '<span aria-hidden="true">' + icon + '</span>' + label + '</button>').join('') +
      '</nav>';
    if (moveMode && selectedPlaced()) {
      html += '<p class="casa-hint" aria-live="polite">Toca el sitio donde soltarlo, ' +
        'o arrástralo con el dedo.</p>';
    }
    html += casaSheetHtml() + tutorialHtml();
    el.innerHTML = html;
    bindPetTouch(el);
    bindRoomDrag(el);
    bindTutorial(el);
    // Habitaciones: cambiar deselecciona y cierra las hojas.
    el.querySelectorAll('[data-room-id]').forEach(b => b.addEventListener('click', () => {
      if (b.dataset.roomId === state.home.activeRoomId) return;
      const result = L.setActiveRoom(state, b.dataset.roomId);
      if (!result.ok) { toast(result.msgs); return; }
      clearCasaSelection(); preview = null;
      save(); render();
    }));
    const roomBuy = el.querySelector('[data-room-buy]');
    if (roomBuy) roomBuy.addEventListener('click', () => openRoomModal('buy'));
    const roomRename = el.querySelector('[data-room-rename]');
    if (roomRename) roomRename.addEventListener('click', () => openRoomModal('rename'));
    const editBtn = el.querySelector('[data-casa-edit]');
    if (editBtn) editBtn.addEventListener('click', () => {
      casaEditing = !casaEditing;
      casaPanel = null; casaDetail = null; casaMore = false; moveMode = false;
      if (!casaEditing) selectedUid = null;
      render();
      const next = document.querySelector('[data-casa-edit]');
      if (next) next.focus({ preventScroll: true });
    });
    el.querySelectorAll('[data-select-placed]').forEach(b =>
      b.addEventListener('click', () => {
        if (!casaEditing) return;
        selectedUid = b.dataset.selectPlaced;
        casaMore = false; moveMode = false;
        render();
        const activo = document.querySelector('.placed-list-item.active');
        if (activo) {
          activo.scrollIntoView({ block: 'nearest', inline: 'nearest' });
          activo.focus({ preventScroll: true });
        }
      }));
    // Botones principales y hojas
    el.querySelectorAll('[data-casa-panel]').forEach(b => b.addEventListener('click', () => {
      casaPanel = casaPanel === b.dataset.casaPanel ? null : b.dataset.casaPanel;
      casaDetail = null;
      render();
      const close = document.querySelector('[data-casa-close]');
      if (close) close.focus({ preventScroll: true });
    }));
    const closeBtn = el.querySelector('[data-casa-close]');
    if (closeBtn) closeBtn.addEventListener('click', () => {
      casaPanel = null; casaDetail = null; render();
    });
    const goShop = el.querySelector('[data-go-shop-decor]');
    if (goShop) goShop.addEventListener('click', () => {
      casaPanel = null; tiendaCat = 'decoracion'; setTab('tienda');
    });
    el.querySelectorAll('[data-filter]').forEach(b => b.addEventListener('click', () => {
      casaFilter = b.dataset.filter; render();
    }));
    el.querySelectorAll('[data-inventory-detail]').forEach(card => {
      const open = () => { casaDetail = card.dataset.inventoryDetail; render(); };
      card.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        open();
      });
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    });
    const backBtn = el.querySelector('[data-casa-detail-back]');
    if (backBtn) backBtn.addEventListener('click', () => { casaDetail = null; render(); });
    el.querySelectorAll('[data-place-decor]').forEach(b => b.addEventListener('click', () => {
      const d = decorOf(b.dataset.placeDecor);
      const result = L.BACKGROUND_SLOTS.includes(d.slot)
        ? L.applyDecor(state, d.slot, d.id, Date.now())
        : L.placeDecor(state, d.id, Date.now());
      if (result.ok) {
        casaPanel = null; casaDetail = null; casaMore = false; moveMode = false;
        if (result.placed) casaEditing = true;
        selectedUid = result.placed ? result.placed.uid : null;
      }
      act(result);
      if (result.ok && result.placed) {
        const item = document.querySelector('.placed-item[data-uid="' + result.placed.uid + '"]');
        if (item) item.focus({ preventScroll: true });
      }
    }));
    el.querySelectorAll('[data-sell-decor]').forEach(b => b.addEventListener('click', () =>
      act(L.sell(state, 'decor', b.dataset.sellDecor, Date.now()))));
    el.querySelectorAll('[data-preview-decor]').forEach(b => b.addEventListener('click', () => {
      const d = decorOf(b.dataset.previewDecor);
      const isBackground = L.BACKGROUND_SLOTS.includes(d.slot);
      const previewHome = isBackground
        ? { slots: { ...home.slots, [d.slot]: d.id }, placed: home.placed }
        : { slots: home.slots, placed: home.placed.concat([{
            uid: 'vista-previa', decorId: d.id, z: 99, flip: false, ...SLOT_POS[d.slot] }]) };
      preview = { home: previewHome, label: d.name, decorId: d.id,
        applyLabel: L.inventoryCount(state, d.id) > 0 ? 'Ponerlo'
          : 'Comprar y poner · 🪙 ' + d.price,
        run: () => {
          let buyMsgs = [];
          if (L.inventoryCount(state, d.id) < 1) {
            const buy = L.buy(state, 'decor', d.id, Date.now());
            if (!buy.ok) return buy;
            buyMsgs = buy.msgs;
          }
          const result = isBackground
            ? L.applyDecor(state, d.slot, d.id, Date.now())
            : L.placeDecor(state, d.id, Date.now());
          if (result.ok && result.placed) selectedUid = result.placed.uid;
          return { ...result, msgs: buyMsgs.concat(result.msgs) };
        } };
      casaEditing = false;
      casaPanel = null; casaDetail = null; selectedUid = null;
      render(); window.scrollTo(0, 0);
    }));
    el.querySelectorAll('[data-preview-theme]').forEach(b => b.addEventListener('click', () => {
      const th = D.THEMES.find(x => x.id === b.dataset.previewTheme);
      const price = L.themePrice(state, th.id);
      preview = { label: 'tema ' + th.name,
        home: { slots: Object.fromEntries(L.BACKGROUND_SLOTS.map(slot => [slot, th.slots[slot]])),
          placed: L.FREE_SLOTS.map((slot, i) => ({ uid: 'vista-' + slot,
            decorId: th.slots[slot], z: i + 1, flip: false, ...SLOT_POS[slot] })) },
        applyLabel: price ? 'Comprar lote y colocar · 🪙 ' + price : 'Colocar el conjunto',
        run: () => placeThemeFlow(th.id) };
      casaEditing = false;
      casaPanel = null; selectedUid = null;
      render(); window.scrollTo(0, 0);
    }));
    el.querySelectorAll('[data-buy-theme]').forEach(b => b.addEventListener('click', () =>
      act(L.buyTheme(state, b.dataset.buyTheme, Date.now()))));
    el.querySelectorAll('[data-apply-theme]').forEach(b => b.addEventListener('click', () => {
      preview = null; casaPanel = null;
      const result = placeThemeFlow(b.dataset.applyTheme);
      if (result.ok) casaEditing = true;
      act(result);
    }));
    const pa = $('#preview-apply'), pc = $('#preview-cancel');
    if (pa) pa.addEventListener('click', () => {
      const run = preview && preview.run;
      const wasTheme = !!(preview && !preview.decorId);
      preview = null;
      if (run) {
        const result = run();
        if (result.ok && (result.placed || selectedUid || wasTheme)) {
          casaEditing = true;
        }
        act(result);
      } else render();
    });
    if (pc) pc.addEventListener('click', () => { preview = null; render(); });
    el.querySelectorAll('[data-save-ambient]').forEach(b => b.addEventListener('click', () =>
      act(L.saveAmbient(state, +b.dataset.saveAmbient - 1, Date.now()))));
    el.querySelectorAll('[data-load-ambient]').forEach(b => b.addEventListener('click', () => {
      preview = null; selectedUid = null; casaPanel = null;
      act(L.loadAmbient(state, +b.dataset.loadAmbient - 1, Date.now()));
    }));
    el.querySelectorAll('[data-placed-action]').forEach(b => b.addEventListener('click', e => {
      // El clic del gesto que seleccionó puede recaer en la mini-barra
      // recién aparecida (p. ej. en el «✕»): ese no cuenta.
      if (suppressRoomClick && Date.now() < suppressRoomClick.until &&
          Math.hypot(e.clientX - suppressRoomClick.x,
            e.clientY - suppressRoomClick.y) < 14) return;
      if (!selectedUid) return;
      const action = b.dataset.placedAction;
      if (action === 'deselect') {
        selectedUid = null; casaMore = false; moveMode = false; render();
        return;
      }
      if (action === 'move') {
        moveMode = !moveMode; render();
        if (moveMode) {
          const item = document.querySelector('.placed-item[data-uid="' + selectedUid + '"]');
          if (item) item.focus({ preventScroll: true });
        }
        return;
      }
      if (action === 'more') { casaMore = !casaMore; render(); return; }
      if (action === 'size') {
        const order = ['pequeno', 'mediano', 'grande'];
        const current = selectedPlaced();
        const next = order[(order.indexOf(current.size) + 1) % order.length];
        act(L.resizePlaced(state, selectedUid, next));
        return;
      }
      const result = action === 'front' ? L.bringToFront(state, selectedUid)
        : action === 'back' ? L.sendToBack(state, selectedUid)
        : action === 'flip' ? L.flipPlaced(state, selectedUid)
        : L.removePlaced(state, selectedUid, Date.now());
      if (action === 'remove' && result.ok) {
        selectedUid = null; casaMore = false; moveMode = false;
      }
      act(result);
    }));
    el.querySelectorAll('[data-placed-size]').forEach(b => b.addEventListener('click', () => {
      if (selectedUid) act(L.resizePlaced(state, selectedUid, b.dataset.placedSize));
    }));
    el.querySelectorAll('[data-shell-color]').forEach(b => b.addEventListener('click', () =>
      act(L.setShell(state, { color: b.dataset.shellColor }, Date.now()))));
    el.querySelectorAll('[data-shell-pattern]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.shellPattern;
      if (!state.shell.ownedPatterns.includes(id)) {
        const buy = L.buy(state, 'shell-pattern', id, Date.now());
        if (!buy.ok) { toast(buy.msgs); return; }
        toast(buy.msgs);
      }
      act(L.setShell(state, { pattern: id }, Date.now()));
    }));
    el.querySelectorAll('[data-shell-sticker]').forEach(b => b.addEventListener('click', () => {
      const id = b.dataset.shellSticker || null;
      if (id && !state.shell.ownedStickers.includes(id)) {
        const buy = L.buy(state, 'shell-sticker', id, Date.now());
        if (!buy.ok) { toast(buy.msgs); return; }
        toast(buy.msgs);
      }
      act(L.setShell(state, { sticker: id }, Date.now()));
    }));
    const shellVisible = $('#shell-visible');
    if (shellVisible) shellVisible.addEventListener('change', e =>
      act(L.setShell(state, { visible: e.target.checked }, Date.now())));
    const postalCopy = $('#postal-copy'), postalDownload = $('#postal-download');
    if (postalCopy) postalCopy.addEventListener('click', () => copyText(
      '¡Ven a visitar a ' + pet.name + ' en Cascarín! Mi código de amigo es ' +
      state.social.friendCode, 'Código copiado: ' + state.social.friendCode));
    if (postalDownload) postalDownload.addEventListener('click', downloadPostal);
  }
  // Colocar un tema comprando antes el lote si falta, con confirmación si
  // había objetos puestos (vuelven al inventario, no se pierde nada).
  function placeThemeFlow(themeId) {
    if (L.themeMissing(state, themeId).length) {
      const bought = L.buyTheme(state, themeId, Date.now());
      if (!bought.ok) return bought;
      const placed = placeThemeFlow(themeId);
      return { ...placed, msgs: bought.msgs.concat(placed.msgs) };
    }
    let result = L.placeTheme(state, themeId, Date.now());
    if (!result.ok && result.needsConfirm) {
      if (!confirm('Colocar el conjunto retirará lo que tienes puesto a tu inventario. ' +
        'No perderás ningún objeto. ¿Seguimos?')) {
        return { ok: false, msgs: ['Vale, tu habitación se queda como está.'] };
      }
      result = L.placeTheme(state, themeId, Date.now(), { confirmReplace: true });
    }
    if (result.ok) selectedUid = null;
    return result;
  }
  // Arrastrar objetos con dedo o ratón (Pointer Events, sin que la página
  // se mueva) y alternativa tocar objeto + tocar sitio para soltarlo.
  // Deseleccionar: tocar otra vez el objeto seleccionado, tocar el
  // fondo vacío, el «✕» de la mini-barra o Escape. Antes no había
  // forma de soltar la selección tocando el objeto: el pointerup lo
  // reseleccionaba siempre (selectedUid = uid) y el clic posterior
  // caía en .placed-item, que el handler del fondo excluía; y el fondo
  // solo contaba dentro de la habitación, no el marco de la carcasa.
  function bindRoomDrag(el) {
    const room = el.querySelector('.editable-room');
    if (!room) return;
    const deselect = () => {
      selectedUid = null; casaMore = false; moveMode = false; render();
    };
    const toPercent = e => {
      const rect = room.getBoundingClientRect();
      if (!rect.width || !rect.height) return null;
      return { x: (e.clientX - rect.left) / rect.width * 100,
        y: (e.clientY - rect.top) / rect.height * 100 };
    };
    room.querySelectorAll('.placed-item.editable').forEach(item => {
      item.addEventListener('pointerdown', e => {
        const start = toPercent(e);
        if (!start) return;
        const uid = item.dataset.uid;
        const placed = state.home.placed.find(o => o.uid === uid);
        if (!placed) return;
        const wasSelected = selectedUid === uid;
        const offset = { x: placed.x - start.x, y: placed.y - start.y };
        let moved = false;
        try { item.setPointerCapture(e.pointerId); } catch (err) { /* sin captura */ }
        const onMove = ev => {
          const pos = toPercent(ev);
          if (!pos) return;
          if (Math.abs(pos.x - start.x) + Math.abs(pos.y - start.y) > 2.2) moved = true;
          if (!moved) return;
          ev.preventDefault();
          const clamped = L.clampPlaced(pos.x + offset.x, pos.y + offset.y, placed.size,
            decorOf(placed.decorId).slot);
          item.style.left = clamped.x + '%';
          item.style.top = clamped.y + '%';
          item.dataset.dragX = clamped.x;
          item.dataset.dragY = clamped.y;
        };
        const onUp = ev => {
          item.removeEventListener('pointermove', onMove);
          item.removeEventListener('pointerup', onUp);
          item.removeEventListener('pointercancel', onUp);
          // El clic que sigue a este gesto puede recaer en el fondo al
          // recrearse el objeto: se ignora solo ese, en el mismo punto
          // y al instante; un toque rápido en otro sitio sí deselecciona.
          suppressRoomClick = { until: Date.now() + 400,
            x: ev.clientX, y: ev.clientY };
          if (ev.type === 'pointercancel') { render(); return; }
          if (moved) {
            // Arrastrar selecciona y mueve; nunca deselecciona.
            selectedUid = uid; casaMore = false; moveMode = false;
            if (item.dataset.dragX) {
              L.movePlaced(state, uid, +item.dataset.dragX, +item.dataset.dragY, Date.now());
              save();
            }
            render();
          } else if (wasSelected && !tutorial) {
            deselect(); // tocar otra vez el seleccionado lo suelta, sin moverlo
          } else {
            selectedUid = uid; casaMore = false; render();
          }
        };
        item.addEventListener('pointermove', onMove);
        item.addEventListener('pointerup', onUp);
        item.addEventListener('pointercancel', onUp);
        e.preventDefault();
      });
      // Teclado: Enter/Espacio sobre el objeto enfocado (ya seleccionado
      // por el foco) lo deselecciona; el clic de ratón/dedo ya lo
      // resuelve el pointerup y aquí se ignora para no alternar dos veces.
      item.addEventListener('click', e => {
        if (e.detail !== 0 || tutorial || preview) return;
        if (selectedUid === item.dataset.uid) {
          suppressFocusSelectUntil = Date.now() + 250;
          deselect();
          const again = document.querySelector(
            '.placed-item[data-uid="' + item.dataset.uid + '"]');
          if (again) again.focus({ preventScroll: true });
        } else {
          selectedUid = item.dataset.uid; casaMore = false; render();
        }
      });
      item.addEventListener('focus', () => {
        if (tutorial || selectedUid === item.dataset.uid) return;
        if (Date.now() < suppressFocusSelectUntil) return;
        selectedUid = item.dataset.uid; casaMore = false; render();
        const again = document.querySelector('.placed-item[data-uid="' + selectedUid + '"]');
        if (again) again.focus({ preventScroll: true });
      });
      item.addEventListener('keydown', e => {
        const placed = state.home.placed.find(o => o.uid === item.dataset.uid);
        if (!placed) return;
        const step = e.shiftKey ? 6 : 2;
        const delta = { ArrowLeft: [-step, 0], ArrowRight: [step, 0],
          ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
        if (!delta) return;
        e.preventDefault();
        selectedUid = placed.uid;
        L.movePlaced(state, placed.uid, placed.x + delta[0], placed.y + delta[1], Date.now());
        save(); render();
        const again = document.querySelector('.placed-item[data-uid="' + placed.uid + '"]');
        if (again) again.focus({ preventScroll: true });
      });
    });
    // Fondo vacío: dentro de la habitación y también el marco de la
    // carcasa que la rodea. Con «Mover» activado, tocar un sitio de la
    // habitación suelta ahí el objeto; tocar fuera deselecciona.
    const wrap = el.querySelector('.casa-room-wrap') || room;
    wrap.addEventListener('click', e => {
      if (!selectedUid || preview || tutorial) return;
      if (suppressRoomClick && Date.now() < suppressRoomClick.until &&
          Math.hypot(e.clientX - suppressRoomClick.x,
            e.clientY - suppressRoomClick.y) < 14) return;
      if (e.target.closest('.placed-item, .pet-touch, .bubble, .room-name, ' +
          '.placed-bar, [data-tutorial-help]')) return;
      if (moveMode && room.contains(e.target)) {
        const pos = toPercent(e);
        if (!pos) return;
        const result = L.movePlaced(state, selectedUid, pos.x, pos.y, Date.now());
        if (result.ok) { moveMode = false; save(); render(); }
        return;
      }
      deselect();
    });
  }
  function copyText(text, okMsg) {
    const done = () => toast([okMsg]);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, () => toast([text]));
    } else toast([text]);
  }
  // Postal como imagen generada en el navegador (sin correos, solo
  // apodo/código). Dibuja los PNG de los objetos colocados si cargan y
  // cae al emoji si falta el archivo.
  function loadPostalImage(src) {
    return new Promise(resolve => {
      let done = false;
      const finish = value => { if (!done) { done = true; resolve(value); } };
      try {
        const img = new Image();
        img.onload = () => finish(img);
        img.onerror = () => finish(null);
        img.src = src;
        setTimeout(() => finish(null), 600);
      } catch (err) { finish(null); }
    });
  }
  async function downloadPostal() {
    try {
      const pet = state.pet, home = state.home, slots = home.slots;
      const wall = decorOf(slots.pared), floor = decorOf(slots.suelo), win = decorOf(slots.ventana);
      const col = D.COLORS.find(c => c.id === pet.color) || D.COLORS[0];
      const placed = home.placed.slice().sort((a, b) => a.z - b.z);
      const images = await Promise.all(placed.map(o => {
        const d = decorOf(o.decorId);
        return d.img ? loadPostalImage(d.img) : Promise.resolve(null);
      }));
      const acc = D.ACCESSORIES.find(a => a.id === pet.accessory);
      const accImage = acc && acc.img ? await loadPostalImage(acc.img) : null;
      const cv = document.createElement('canvas'); cv.width = 900; cv.height = 640;
      const x = cv.getContext('2d');
      const grad = (a, b, y0, y1) => { const g = x.createLinearGradient(0, y0, 0, y1);
        g.addColorStop(0, a); g.addColorStop(1, b); return g; };
      x.fillStyle = grad(wall.look.a || '#fff6dd', wall.look.b || '#ffe3c2', 0, 460);
      x.fillRect(0, 0, 900, 460);
      x.fillStyle = grad(floor.look.a || '#eec39a', floor.look.b || '#d29a66', 460, 640);
      x.fillRect(0, 460, 900, 180);
      // Ventana con arco
      x.fillStyle = grad(win.look.a || '#aee3ff', win.look.b || '#eafcff', 60, 300);
      x.beginPath(); x.moveTo(70, 300); x.lineTo(70, 150);
      x.arc(145, 150, 75, Math.PI, 0); x.lineTo(220, 300); x.closePath(); x.fill();
      x.lineWidth = 12; x.strokeStyle = '#fff8ec'; x.stroke();
      x.font = '64px serif'; x.textAlign = 'center';
      x.fillText(win.icon, 145, 215);
      // Objetos colocados tal cual están en la habitación (tras la mascota
      // los de atrás; los del frente se dibujan después, más abajo).
      const drawPlaced = (o, img) => {
        const d = decorOf(o.decorId);
        const size = { pequeno: 96, mediano: 140, grande: 190 }[o.size] || 140;
        const w = d.slot === 'alfombra' ? size * 1.7 : size;
        const h = d.slot === 'alfombra' ? size * 0.55 : size;
        const cx = o.x / 100 * 900, cy = o.y / 100 * 600;
        x.save();
        x.translate(cx, cy);
        if (o.flip) x.scale(-1, 1);
        if (img) x.drawImage(img, -w / 2, -h / 2, w, h);
        else { x.font = Math.round(size * 0.72) + 'px serif'; x.fillText(d.icon, 0, size * 0.26); }
        x.restore();
      };
      const front = [];
      placed.forEach((o, i) => {
        if (o.z > placed.length - 2 && placed.length > 5) front.push([o, images[i]]);
        else drawPlaced(o, images[i]);
      });
      // Cascarín dibujado con formas suaves
      x.fillStyle = col.dark;
      x.beginPath(); x.ellipse(368, 330, 34, 52, -0.4, 0, 7); x.fill();
      x.beginPath(); x.ellipse(532, 330, 34, 52, 0.4, 0, 7); x.fill();
      x.fillStyle = col.body;
      x.beginPath(); x.ellipse(450, 420, 128, 116, 0, 0, 7); x.fill();
      x.fillStyle = col.belly;
      x.beginPath(); x.ellipse(450, 462, 74, 62, 0, 0, 7); x.fill();
      x.strokeStyle = '#2f9e6e'; x.lineWidth = 11; x.lineCap = 'round';
      x.beginPath(); x.moveTo(450, 308); x.quadraticCurveTo(452, 268, 484, 256); x.stroke();
      x.beginPath(); x.moveTo(450, 308); x.quadraticCurveTo(442, 272, 414, 264); x.stroke();
      x.fillStyle = '#57c785';
      x.beginPath(); x.ellipse(494, 250, 26, 14, -0.5, 0, 7); x.fill();
      x.beginPath(); x.ellipse(404, 258, 24, 13, 0.4, 0, 7); x.fill();
      x.fillStyle = col.cheek;
      x.beginPath(); x.ellipse(358, 428, 22, 22, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(542, 428, 22, 22, 0, 0, 7); x.fill();
      x.fillStyle = '#24352b';
      x.beginPath(); x.ellipse(404, 398, 15, 15, 0, 0, 7); x.fill();
      x.beginPath(); x.ellipse(496, 398, 15, 15, 0, 0, 7); x.fill();
      x.strokeStyle = '#24352b'; x.lineWidth = 9;
      x.beginPath(); x.arc(450, 428, 30, 0.15 * Math.PI, 0.85 * Math.PI); x.stroke();
      if (acc) {
        if (accImage) x.drawImage(accImage, 398, 252, 104, 104);
        else { x.font = '64px serif'; x.fillText(acc.icon, 450, 318); }
      }
      front.forEach(([o, img]) => drawPlaced(o, img));
      // Nombre y código
      x.fillStyle = 'rgba(255,255,255,.92)';
      x.beginPath();
      if (x.roundRect) x.roundRect(250, 548, 400, 64, 32); else x.rect(250, 548, 400, 64);
      x.fill();
      x.fillStyle = '#24352b'; x.font = 'bold 34px system-ui, sans-serif';
      x.fillText(pet.name + ' · ' + state.social.friendCode, 450, 592);
      x.font = 'bold 26px system-ui, sans-serif'; x.fillStyle = 'rgba(36,53,43,.75)';
      x.fillText('Cascarín', 450, 44);
      // La postal es de la habitación activa (espejos de home).
      const roomName = L.activeRoom(state) ? L.activeRoom(state).name : '';
      if (roomName) {
        x.font = 'bold 22px system-ui, sans-serif';
        x.fillText('«' + roomName + '»', 450, 76);
      }
      const saveBlob = blob => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob); a.download = 'postal-cascarin.png'; a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
        toast(['Postal descargada 💌']);
      };
      if (cv.toBlob) cv.toBlob(b => { if (b) saveBlob(b); else toast(['No se pudo crear la postal.']); });
      else {
        const a = document.createElement('a');
        a.href = cv.toDataURL('image/png'); a.download = 'postal-cascarin.png'; a.click();
        toast(['Postal descargada 💌']);
      }
    } catch (err) {
      toast(['No se pudo crear la postal en este navegador. Copia tu código y compártelo.']);
    }
  }
  function renderJugar(el) {
    if (needPet(el)) return;
    maybeStartTutorial('jugar');
    el.innerHTML = '<div class="card"><div class="card-head"><h2>🎮 Minijuegos</h2>' +
      helpBtnHtml('jugar') + '</div>' +
      '<p class="muted" data-tutorial="jugar-recompensas">Gana monedas y sube habilidades. Cuestan un poco de energía y hambre.</p>' +
      '<div class="grid" data-tutorial="jugar-lista">' +
      '<button class="item game-card" id="play-stars" data-tutorial="jugar-estrellas"><span class="ic">⭐</span><span class="info">' +
      '<span class="name">Atrapar estrellas</span><div class="desc">Toca las estrellas que caen durante 30 segundos. Sube Reflejos.</div>' +
      '<div class="desc">Récord: ' + state.records.stars + '</div></span></button>' +
      '<button class="item game-card" id="play-snake"><span class="ic">🐍</span><span class="info">' +
      '<span class="name">La serpiente</span><div class="desc">Come manzanas deslizando el dedo. En ordenador: flechas o WASD. Sube Agilidad.</div>' +
      '<div class="desc">Récord: ' + state.records.snake + ' manzanas</div></span></button>' +
      '</div></div>' + tutorialHtml();
    $('#play-stars').addEventListener('click', () =>
      window.CascarinGames.stars(score => act(L.minigameFinish(state, 'stars', score, Date.now()))));
    $('#play-snake').addEventListener('click', () =>
      window.CascarinGames.snake(score => act(L.minigameFinish(state, 'snake', score, Date.now()))));
    bindTutorial(el);
  }
  function itemHtml(icon, name, desc, right) {
    return '<div class="item"><span class="ic">' + icon + '</span><div class="info">' +
      '<div class="name">' + esc(name) + '</div><div class="desc">' + desc + '</div></div>' + right + '</div>';
  }
  // ── Tienda con botones ─────────────────────────────────────────────────
  // Categorías fijas arriba; cada producto vive en una sola categoría
  // (Hoy es solo el escaparate del especial y la oferta del día, que
  // también están en su categoría natural). La tarjeta lleva imagen,
  // nombre, «Tienes N», precio y botón principal; vender sobrantes y
  // demás detalles van en el detalle al tocar la tarjeta. Regalar
  // solo se ofrece dentro de una visita, nunca en la Tienda.
  const SHOP_CATS = [['hoy', '⭐', 'Hoy'], ['comida', '🍙', 'Comida'],
    ['semillas', '🌱', 'Semillas'], ['cocina', '🍳', 'Cocina'],
    ['decoracion', '🛋️', 'Decoración'], ['accesorios', '🎀', 'Accesorios']];
  const SHOP_NOTES = {
    hoy: 'El especial y la oferta de hoy. El resto está en sus botones.',
    comida: 'Para la barriga y los cuidados de cada día.',
    semillas: 'El stock cambia cada día; lo que no hay hoy, vuelve mañana.',
    cocina: 'Ingredientes del día y tus platos cocinados.',
    decoracion: 'Al comprar va a tu inventario de Casa, para ponerlo donde quieras.',
    accesorios: 'Para presumir, y dibujos y pegatinas para la carcasa.'
  };
  function shopInfo(kind, id) {
    const inv = state.inventory, shop = state.shop;
    const base = { kind, id, imgItem: null, offer: false, stock: null,
      buyable: false, price: null, owned: 0, sellValue: 0, sellable: false,
      giftKind: null, desc: '', meta: '' };
    if (kind === 'basic') {
      const b = D.BASICS[id]; if (!b) return null;
      const stock = id === 'fertilizer' ? (shop.stock.fertilizer || 0) : null;
      return { ...base, name: b.name, icon: b.icon, desc: b.desc,
        price: L.priceOf(state, kind, id), offer: shop.offer === id,
        stock, buyable: stock === null || stock > 0, owned: inv[id] || 0,
        sellValue: b.sell, sellable: (inv[id] || 0) > 0,
        giftKind: (id === 'food' || id === 'sweet') ? 'comida' : null };
    }
    if (kind === 'special') {
      const sp = D.SPECIALS.find(x => x.id === id); if (!sp) return null;
      const today = shop.special === id;
      return { ...base, name: sp.name, icon: sp.icon,
        desc: 'Plato especial con bonus de ' + sp.bonus + '.',
        price: L.priceOf(state, kind, id), offer: shop.offer === 'special:' + id,
        stock: today ? shop.specialStock : 0, buyable: today && shop.specialStock > 0,
        owned: inv.specials[id] || 0, sellValue: sp.sell,
        sellable: (inv.specials[id] || 0) > 0, giftKind: 'comida', today };
    }
    if (kind === 'seed') {
      const c = D.CROPS[id]; if (!c) return null;
      const stock = shop.stock['seed:' + id] || 0;
      return { ...base, name: 'Semilla de ' + c.name.toLowerCase(), icon: '🌱',
        desc: c.icon + ' Crece en ' + c.minutes + ' min y da × ' + c.yield + '.',
        price: L.priceOf(state, kind, id), offer: shop.offer === 'seed:' + id,
        stock, buyable: stock > 0, owned: inv.seeds[id] || 0,
        sellValue: Math.max(1, Math.floor(c.seedPrice / 2)),
        sellable: (inv.seeds[id] || 0) > 0, giftKind: 'semilla' };
    }
    if (kind === 'ingredient') {
      const c = D.CROPS[id]; if (!c) return null;
      const stock = shop.stock['ing:' + id] || 0;
      return { ...base, name: c.name, icon: c.icon,
        desc: 'Ingrediente para cocinar (o cosecha el tuyo en el Huerto).',
        price: L.priceOf(state, kind, id), stock, buyable: stock > 0,
        owned: inv.ingredients[id] || 0, sellValue: c.sell,
        sellable: (inv.ingredients[id] || 0) > 0 };
    }
    if (kind === 'decor') {
      const d = decorOf(id);
      const inInventory = L.inventoryCount(state, id), placed = L.placedCount(state, id);
      const slot = D.HOME_SLOTS.find(s => s.id === d.slot);
      return { ...base, name: d.name, icon: d.icon, imgItem: d,
        desc: (slot ? slot.name : 'Decoración') +
          (L.BACKGROUND_SLOTS.includes(d.slot)
            ? (state.home.slots[d.slot] === id ? ' · fondo puesto ahora' : ' · para el fondo')
            : placed ? ' · ' + placed + ' puestas en tu habitación' : ' · se pone donde quieras'),
        price: d.price, buyable: d.price > 0, owned: inInventory + placed,
        inInventory, placed, sellValue: d.sell,
        sellable: inInventory > 0 && d.sell > 0, giftKind: 'decor' };
    }
    if (kind === 'accessory') {
      const a = D.ACCESSORIES.find(x => x.id === id); if (!a) return null;
      const owned = inv.accessories.includes(id), worn = state.pet.accessory === id;
      return { ...base, name: a.name, icon: a.icon, imgItem: a,
        desc: worn ? 'Lo lleva puesto.' : owned ? 'En tu mochila.' : 'Para presumir.',
        price: a.price, buyable: !owned, owned: owned ? 1 : 0, worn,
        sellValue: a.sell, sellable: owned && !worn };
    }
    if (kind === 'shell-pattern' || kind === 'shell-sticker') {
      const list = kind === 'shell-pattern' ? D.SHELL_PATTERNS : D.SHELL_STICKERS;
      const item = list.find(x => x.id === id); if (!item) return null;
      const ownedList = kind === 'shell-pattern'
        ? state.shell.ownedPatterns : state.shell.ownedStickers;
      const owned = ownedList.includes(id);
      const current = kind === 'shell-pattern'
        ? state.shell.pattern === id : state.shell.sticker === id;
      return { ...base,
        name: (kind === 'shell-pattern' ? 'Dibujo ' : 'Pegatina ') + item.name.toLowerCase(),
        icon: item.icon || '🎨', desc: 'Para la carcasa de tu escena.',
        price: item.price, buyable: !owned && item.price > 0,
        owned: owned ? 1 : 0, current, sellValue: item.sell,
        sellable: owned && item.sell > 0 };
    }
    if (kind === 'dish') {
      const r = D.RECIPES.find(x => x.id === id); if (!r) return null;
      return { ...base, name: r.name, icon: r.icon,
        desc: 'Plato cocinado con bonus de ' + r.bonus + '.',
        owned: inv.dishes[id] || 0, sellValue: r.sell,
        sellable: (inv.dishes[id] || 0) > 0, giftKind: 'comida' };
    }
    return null;
  }
  function shopCardHtml(info, badges) {
    if (!info) return '';
    const key = info.kind + ':' + info.id;
    let main;
    if (info.kind === 'accessory' && info.owned) {
      main = '<button type="button" class="btn small primary shop-main" data-equip="' +
        info.id + '">' + (info.worn ? 'Quitar' : 'Poner') + '</button>';
    } else if ((info.kind === 'shell-pattern' || info.kind === 'shell-sticker') && info.owned) {
      main = info.current
        ? '<button type="button" class="btn small shop-main" disabled>Puesto</button>'
        : '<button type="button" class="btn small primary shop-main" data-shell-use="' +
          key + '">Usar</button>';
    } else if (info.buyable) {
      main = '<button type="button" class="btn small primary shop-main" data-buy="' + key +
        '">Comprar · 🪙 ' + info.price + '</button>';
    } else if (info.price === 0) {
      main = '<span class="badge shop-main-badge">Inicial</span>';
    } else {
      const label = info.kind === 'special' && !info.today ? 'Otro día'
        : info.kind === 'dish' ? 'En la cocina'
        : 'Agotado hoy';
      main = '<button type="button" class="btn small shop-main" disabled>' + label + '</button>';
    }
    const meta = ['Tienes ' + info.owned];
    if (info.stock !== null && info.stock !== undefined) {
      meta.push(info.stock > 0 ? 'quedan ' + info.stock : 'sin stock hoy');
    }
    return '<div class="shop-card" data-shop-detail="' + key + '" role="button" tabindex="0" ' +
      'aria-label="Ver detalle de ' + esc(info.name) + '">' +
      '<div class="shop-card-badges">' + (badges || '') +
      (info.offer ? '<span class="badge offer">Oferta −30%</span>' : '') + '</div>' +
      '<div class="shop-card-img">' +
      (info.imgItem ? decorSwatch(info.imgItem)
        : '<span class="shop-card-icon" aria-hidden="true">' + info.icon + '</span>') +
      '</div><div class="decor-name">' + esc(info.name) + '</div>' +
      '<div class="decor-meta">' + meta.join(' · ') + '</div>' + main + '</div>';
  }
  function shopGridHtml(infos) {
    return '<div class="shop-grid" data-tutorial="tienda-productos">' + infos.map(i => shopCardHtml(i)).join('') + '</div>';
  }
  function offerInfo() {
    const offer = state.shop.offer;
    if (!offer) return null;
    if (offer === 'fertilizer') return shopInfo('basic', 'fertilizer');
    if (offer.startsWith('seed:')) return shopInfo('seed', offer.slice(5));
    if (offer.startsWith('special:')) return shopInfo('special', offer.slice(8));
    return shopInfo('basic', offer);
  }
  function tiendaBodyHtml() {
    if (tiendaCat === 'hoy') {
      const special = shopInfo('special', state.shop.special);
      const offer = offerInfo();
      let html = '<div class="shop-grid" data-tutorial="tienda-productos">' +
        shopCardHtml(special, '<span class="badge">⭐ Especial de hoy</span>');
      if (offer && !(offer.kind === 'special' && offer.id === special.id)) {
        html += shopCardHtml(offer, '<span class="badge">Oferta del día</span>');
      }
      return html + '</div>' +
        '<p class="muted">Semillas e ingredientes de hoy están en sus botones, ' +
        'con su stock. Mañana habrá especial y oferta nuevos.</p>';
    }
    if (tiendaCat === 'comida') {
      return shopGridHtml(['food', 'sweet', 'medicine'].map(id => shopInfo('basic', id))) +
        '<h3>⭐ Platos especiales</h3>' +
        shopGridHtml(D.SPECIALS.map(sp => shopInfo('special', sp.id)));
    }
    if (tiendaCat === 'semillas') {
      return shopGridHtml(Object.keys(D.CROPS).map(id => shopInfo('seed', id))
        .concat([shopInfo('basic', 'fertilizer')]));
    }
    if (tiendaCat === 'cocina') {
      let html = '<h3>🧺 Ingredientes de hoy</h3>' +
        shopGridHtml(Object.keys(D.CROPS).map(id => shopInfo('ingredient', id)));
      html += '<h3>🍳 Tus platos cocinados</h3><div class="shop-grid">' +
        D.RECIPES.map(r => {
          const known = state.recipesSeen.includes(r.id) || L.canCook(state, r) ||
            (state.inventory.dishes[r.id] || 0) > 0;
          return known ? shopCardHtml(shopInfo('dish', r.id))
            : '<div class="shop-card shop-card-locked" aria-label="Receta por descubrir">' +
              '<div class="shop-card-badges"></div>' +
              '<div class="shop-card-img"><span class="shop-card-icon" aria-hidden="true">❓</span></div>' +
              '<div class="decor-name">Receta por descubrir</div>' +
              '<div class="decor-meta">Sigue cultivando…</div>' +
              '<span class="badge shop-main-badge">?</span></div>';
        }).join('') + '</div>';
      return html;
    }
    if (tiendaCat === 'decoracion') {
      return '<div class="slot-tabs" role="tablist" aria-label="Tipos de decoración">' +
        D.HOME_SLOTS.map(s => '<button type="button" class="slot-tab' +
          (tiendaDecorSlot === s.id ? ' active' : '') + '" data-tienda-slot="' + s.id +
          '" role="tab" aria-selected="' + (tiendaDecorSlot === s.id) + '">' +
          s.icon + ' ' + s.name + '</button>').join('') + '</div>' +
        shopGridHtml(D.DECOR.filter(d => d.slot === tiendaDecorSlot)
          .map(d => shopInfo('decor', d.id)));
    }
    // accesorios
    return '<h3>🎀 Para tu cascarín</h3>' +
      shopGridHtml(D.ACCESSORIES.map(a => shopInfo('accessory', a.id))) +
      '<h3>🧸 Para la carcasa</h3>' +
      shopGridHtml(D.SHELL_PATTERNS.filter(pt => pt.price > 0)
        .map(pt => shopInfo('shell-pattern', pt.id))
        .concat(D.SHELL_STICKERS.filter(st => st.price > 0)
          .map(st => shopInfo('shell-sticker', st.id))));
  }
  // Detalle de un producto: aquí viven vender sobrantes, dar, poner
  // en casa y la vista previa, para que la tarjeta quede limpia.
  function openShopDetail(kind, id) {
    const info = shopInfo(kind, id);
    if (!info) return;
    const root = $('#modal-root');
    const actions = [];
    if (info.buyable) {
      actions.push('<button type="button" class="btn primary" data-detail-buy>Comprar · 🪙 ' +
        info.price + '</button>');
    }
    if (kind === 'accessory' && info.owned) {
      actions.push('<button type="button" class="btn" data-detail-equip>' +
        (info.worn ? 'Quitar' : 'Poner') + '</button>');
    }
    if ((kind === 'shell-pattern' || kind === 'shell-sticker') && info.owned && !info.current) {
      actions.push('<button type="button" class="btn" data-detail-shell-use>Usar en la carcasa</button>');
    }
    if ((kind === 'dish' || kind === 'special') && info.owned > 0) {
      actions.push('<button type="button" class="btn" data-detail-feed>Dar a ' +
        esc(state.pet.name) + '</button>');
    }
    if (kind === 'decor') {
      if (info.inInventory > 0) {
        actions.push('<button type="button" class="btn" data-detail-place>Poner en casa</button>');
      }
      actions.push('<button type="button" class="btn" data-detail-preview>Vista previa</button>');
    }
    if (info.sellable) {
      actions.push('<button type="button" class="btn" data-detail-sell>Vender uno · 🪙 ' +
        info.sellValue + '</button>');
    }
    const lines = ['Tienes ' + info.owned +
      (kind === 'decor' && info.owned
        ? ' (' + info.inInventory + ' en inventario' +
          (info.placed ? ', ' + info.placed + ' puestas' : '') + ')' : '')];
    if (info.stock !== null && info.stock !== undefined) {
      lines.push(info.stock > 0 ? 'Quedan ' + info.stock + ' hoy' : 'Sin stock hoy');
    }
    if (info.offer) lines.push('Oferta de hoy: −30%');
    root.innerHTML = '<div class="modal-back"><div class="modal shop-detail" role="dialog" ' +
      'aria-label="Detalle de ' + esc(info.name) + '">' +
      '<div class="spread"><h2>' + esc(info.name) + '</h2>' +
      '<button type="button" class="btn small ghost" data-detail-close>Cerrar</button></div>' +
      '<div class="sheet-detail">' +
      (info.imgItem ? decorSwatch(info.imgItem)
        : '<span class="shop-detail-icon" aria-hidden="true">' + info.icon + '</span>') +
      '<div class="sheet-detail-info"><div>' + esc(info.desc) + '</div>' +
      '<div class="muted">' + lines.join(' · ') + '</div></div></div>' +
      '<div class="sheet-actions">' + actions.join('') + '</div></div></div>';
    const close = () => { root.innerHTML = ''; };
    root.querySelector('[data-detail-close]').focus({ preventScroll: true });
    const refresh = result => {
      toast(result.msgs);
      if (result.ok) { save(); render(); openShopDetail(kind, id); }
    };
    root.querySelector('[data-detail-close]').addEventListener('click', close);
    root.querySelector('.modal-back').addEventListener('click',
      e => { if (e.target === e.currentTarget) close(); });
    const on = (sel, fn) => {
      const btn = root.querySelector(sel);
      if (btn) btn.addEventListener('click', fn);
    };
    on('[data-detail-buy]', () => refresh(L.buy(state, kind, id, Date.now())));
    on('[data-detail-sell]', () => refresh(L.sell(state, kind, id, Date.now())));
    on('[data-detail-equip]', () => refresh(L.equip(state, id)));
    on('[data-detail-shell-use]', () => refresh(L.setShell(state,
      kind === 'shell-pattern' ? { pattern: id } : { sticker: id }, Date.now())));
    on('[data-detail-feed]', () => refresh(L.feedDish(state, kind, id, Date.now())));
    on('[data-detail-place]', () => {
      const d = decorOf(id);
      const result = L.BACKGROUND_SLOTS.includes(d.slot)
        ? L.applyDecor(state, d.slot, d.id, Date.now())
        : L.placeDecor(state, d.id, Date.now());
      toast(result.msgs);
      if (!result.ok) return;
      casaPanel = null; casaDetail = null;
      if (result.placed) casaEditing = true;
      selectedUid = result.placed ? result.placed.uid : null;
      close(); save(); setTab('casa');
    });
    on('[data-detail-preview]', () => {
      const d = decorOf(id);
      const isBackground = L.BACKGROUND_SLOTS.includes(d.slot);
      preview = { label: d.name, decorId: d.id,
        home: isBackground
          ? { slots: { ...state.home.slots, [d.slot]: d.id }, placed: state.home.placed }
          : { slots: state.home.slots, placed: state.home.placed.concat([{
              uid: 'vista-previa', decorId: d.id, z: 99, flip: false, ...SLOT_POS[d.slot] }]) },
        applyLabel: L.inventoryCount(state, d.id) > 0 ? 'Ponerlo'
          : 'Comprar y poner · 🪙 ' + d.price,
        run: () => {
          let buyMsgs = [];
          if (L.inventoryCount(state, d.id) < 1) {
            const buy = L.buy(state, 'decor', d.id, Date.now());
            if (!buy.ok) return buy;
            buyMsgs = buy.msgs;
          }
          const result = isBackground
            ? L.applyDecor(state, d.slot, d.id, Date.now())
            : L.placeDecor(state, d.id, Date.now());
          if (result.ok && result.placed) selectedUid = result.placed.uid;
          return { ...result, msgs: buyMsgs.concat(result.msgs) };
        } };
      casaEditing = false;
      casaPanel = null; selectedUid = null;
      close(); setTab('casa');
    });
  }
  function renderTienda(el) {
    if (needPet(el)) return;
    maybeStartTutorial('tienda');
    el.innerHTML = '<div class="card shop-card-wrap"><div class="spread">' +
      '<h2>🛒 Tienda</h2><span class="row"><span class="badge">🪙 ' + state.coins +
      '</span>' + helpBtnHtml('tienda') + '</span></div>' +
      '<nav class="shop-cats" aria-label="Categorías de la tienda" data-tutorial="tienda-categorias">' +
      SHOP_CATS.map(([id, icon, label]) =>
        '<button type="button" class="shop-cat' + (tiendaCat === id ? ' active' : '') +
        '" data-tienda-cat="' + id + '" aria-pressed="' + (tiendaCat === id) + '">' +
        '<span aria-hidden="true">' + icon + '</span>' + label + '</button>').join('') +
      '</nav><p class="muted shop-note">' + SHOP_NOTES[tiendaCat] + '</p>' +
      tiendaBodyHtml() + '</div>' + tutorialHtml();
    el.querySelectorAll('[data-tienda-cat]').forEach(b => b.addEventListener('click', () => {
      tiendaCat = b.dataset.tiendaCat; render();
    }));
    el.querySelectorAll('[data-tienda-slot]').forEach(b => b.addEventListener('click', () => {
      tiendaDecorSlot = b.dataset.tiendaSlot; render();
    }));
    el.querySelectorAll('[data-shop-detail]').forEach(card => {
      const open = () => {
        const [kind, id] = card.dataset.shopDetail.split(':');
        openShopDetail(kind, id);
      };
      card.addEventListener('click', e => {
        if (e.target.closest('button')) return;
        open();
      });
      card.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
      });
    });
    el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const [kind, id] = b.dataset.buy.split(':'); act(L.buy(state, kind, id, Date.now()));
    }));
    el.querySelectorAll('[data-equip]').forEach(b => b.addEventListener('click', () =>
      act(L.equip(state, b.dataset.equip))));
    el.querySelectorAll('[data-shell-use]').forEach(b => b.addEventListener('click', () => {
      const [kind, id] = b.dataset.shellUse.split(':');
      act(L.setShell(state, kind === 'shell-pattern' ? { pattern: id } : { sticker: id },
        Date.now()));
    }));
    bindTutorial(el);
  }
  function renderHuerto(el) {
    if (needPet(el)) return;
    maybeStartTutorial('huerto');
    const inv = state.inventory, now = Date.now();
    const seedOptions = Object.values(D.CROPS).map(c =>
      '<button class="btn small' + (selectedSeed === c.id ? ' primary' : '') + '" data-seed="' + c.id + '">' +
      c.icon + ' ' + c.name + ' × ' + (inv.seeds[c.id] || 0) + '</button>').join(' ');
    let html = '<div class="card"><div class="card-head"><h2>🌱 Huerto</h2>' +
      helpBtnHtml('huerto') + '</div>' +
      '<p class="muted">Elige semilla y toca un bancal libre. Regar acelera el crecimiento; si te olvidas, no se muere nada.</p>' +
      '<div class="row" data-tutorial="huerto-semillas">' + seedOptions +
      '</div><div class="grid cols2" style="margin-top:12px" data-tutorial="huerto-bancales">';
    state.garden.forEach((p, i) => {
      if (!p.unlocked) {
        const cost = i === 4 ? 150 : 300;
        html += '<div class="plot locked"' + (i === 0 ? ' data-tutorial="huerto-bancal"' : '') + '><div class="crop">🔒</div><div class="pname">Bancal cerrado</div>' +
          '<button class="btn small primary" data-expand>Abrir · 🪙 ' + cost + '</button></div>';
        return;
      }
      if (!p.crop) {
        html += '<div class="plot"' + (i === 0 ? ' data-tutorial="huerto-bancal"' : '') + '><div class="crop">🟤</div><div class="pname">Bancal ' + (i + 1) + ' libre</div>' +
          '<div class="row"><button class="btn small primary" data-plant="' + i + '">Plantar ' +
          D.CROPS[selectedSeed].icon + '</button></div></div>';
        return;
      }
      const crop = D.CROPS[p.crop], prog = L.cropProgress(p, now), ready = prog >= 1;
      const phase = ready ? crop.icon : prog < 0.33 ? '🌱' : prog < 0.75 ? '🌿' : crop.icon;
      const mins = Math.max(0, Math.ceil((L.cropReadyAt(p) - now) / 60000));
      html += '<div class="plot"' + (i === 0 ? ' data-tutorial="huerto-bancal"' : '') + '><div class="crop">' + phase + '</div><div class="pname">' + crop.name + '</div>' +
        '<div class="progress"><i style="width:' + Math.round(prog * 100) + '%"></i></div>' +
        '<div style="text-align:center;font-size:13px">' + (ready ? '¡Listo para cosechar!' :
          'Quedan ~' + mins + ' min' + (p.wateredUntil > now ? ' · regado 💧' : '')) + '</div>' +
        '<div class="row">' + (ready
          ? '<button class="btn small primary" data-harvest="' + i + '">Cosechar</button>'
          : '<button class="btn small" data-water="' + i + '">💧 Regar</button>' +
            '<button class="btn small" data-fert="' + i + '">✨ Abono × ' + inv.fertilizer + '</button>') +
        '</div></div>';
    });
    html += '</div></div>';
    html += '<div class="card" data-tutorial="huerto-cocina"><h2>🍳 Cocina</h2><p class="muted">Los platos llenan más que la comida de tienda y dejan un bonus de 2 horas.</p><div class="grid">';
    for (const r of D.RECIPES) {
      const known = state.recipesSeen.includes(r.id) || L.canCook(state, r);
      if (!known) {
        html += itemHtml('❓', 'Receta por descubrir', 'Sigue cultivando y cocinando…', '<span class="badge">?</span>');
        continue;
      }
      const ings = Object.entries(r.ingredients).map(([id, n]) =>
        D.CROPS[id].icon + ' ' + (inv.ingredients[id] || 0) + '/' + n).join(' · ');
      html += itemHtml(r.icon, r.name, ings + ' · bonus de ' + r.bonus + ' · tienes × ' + (inv.dishes[r.id] || 0),
        '<div class="row"><button class="btn small primary" data-cook="' + r.id + '"' +
        (L.canCook(state, r) ? '' : ' disabled') + '>Cocinar</button>' +
        ((inv.dishes[r.id] || 0) > 0 ? '<button class="btn small" data-feed-dish="' + r.id + '">Dar</button>' : '') + '</div>');
    }
    const specials = Object.entries(inv.specials).filter(([, n]) => n > 0);
    if (specials.length) {
      html += '<h3>⭐ Especiales guardados</h3>' + specials.map(([id, n]) => {
        const sp = D.SPECIALS.find(x => x.id === id);
        return itemHtml(sp.icon, sp.name, 'Tienes × ' + n + ' · bonus de ' + sp.bonus,
          '<button class="btn small" data-feed-special="' + id + '">Dar</button>');
      }).join('');
    }
    const ings = Object.entries(inv.ingredients).filter(([, n]) => n > 0);
    html += '<h3>🧺 Ingredientes</h3><p class="muted">' + (ings.length
      ? ings.map(([id, n]) => D.CROPS[id].icon + ' ' + D.CROPS[id].name + ' × ' + n).join(' · ')
      : 'Aún no has cosechado nada.') + '</p></div>' + tutorialHtml();
    el.innerHTML = html;
    el.querySelectorAll('[data-seed]').forEach(b => b.addEventListener('click', () => { selectedSeed = b.dataset.seed; render(); }));
    el.querySelectorAll('[data-plant]').forEach(b => b.addEventListener('click', () => act(L.plant(state, +b.dataset.plant, selectedSeed, Date.now()))));
    el.querySelectorAll('[data-water]').forEach(b => b.addEventListener('click', () => act(L.water(state, +b.dataset.water, Date.now()))));
    el.querySelectorAll('[data-fert]').forEach(b => b.addEventListener('click', () => act(L.fertilize(state, +b.dataset.fert, Date.now()))));
    el.querySelectorAll('[data-harvest]').forEach(b => b.addEventListener('click', () => act(L.harvest(state, +b.dataset.harvest, Date.now()))));
    el.querySelectorAll('[data-expand]').forEach(b => b.addEventListener('click', () => act(L.expandGarden(state, Date.now()))));
    el.querySelectorAll('[data-cook]').forEach(b => b.addEventListener('click', () => act(L.cook(state, b.dataset.cook, Date.now()))));
    el.querySelectorAll('[data-feed-dish]').forEach(b => b.addEventListener('click', () => act(L.feedDish(state, 'dish', b.dataset.feedDish, Date.now()))));
    el.querySelectorAll('[data-feed-special]').forEach(b => b.addEventListener('click', () => act(L.feedDish(state, 'special', b.dataset.feedSpecial, Date.now()))));
    bindTutorial(el);
  }
  function renderFicha(el) {
    if (needPet(el)) return;
    maybeStartTutorial('ficha');
    const pet = state.pet;
    const favName = state.favorite.discovered
      ? (D.BASICS[state.favorite.id] ? D.BASICS[state.favorite.id].name
        : (D.RECIPES.find(r => r.id === state.favorite.id) || {}).name || state.favorite.id)
      : '?';
    let html = '<div class="card"><div class="card-head"><h2>📋 Ficha de ' +
      esc(pet.name) + '</h2>' + helpBtnHtml('ficha') + '</div>' +
      '<p class="muted" data-tutorial="ficha-favorito">Favorito: <strong>' + esc(favName) + '</strong>' +
      (state.favorite.discovered ? ' 💖' : ' (prueba a darle cosas ricas)') + '</p>' +
      '<h3 data-tutorial="ficha-misiones">🎯 Misiones de hoy</h3>' +
      state.missions.list.map((m, i) =>
        '<div class="mission"><div class="info"><strong>' + esc(m.name) + '</strong>' +
        '<div class="progress"><i style="width:' + Math.round(m.progress / m.target * 100) + '%"></i></div>' +
        '<span class="muted">' + m.progress + '/' + m.target + ' · recompensa 🪙 ' + m.reward + '</span></div>' +
        (m.claimed ? '<span class="badge">Reclamada</span>'
          : '<button class="btn small primary" data-claim="' + i + '"' +
            (m.progress >= m.target ? '' : ' disabled') + '>Reclamar</button>') + '</div>').join('') +
      '<h3 data-tutorial="ficha-habilidades">💪 Habilidades</h3>' +
      Object.entries(D.SKILLS).map(([k, sk]) => {
        const s = state.skills[k];
        return '<div class="skill-row"><div class="spread"><strong>' + sk.icon + ' ' + sk.name + '</strong>' +
          '<span class="muted">' + s.xp + ' pts · hoy ' + s.today + '/30</span></div>' +
          '<div class="progress"><i style="width:' + Math.min(100, s.xp) + '%"></i></div>' +
          '<span class="muted">' + sk.desc + ' La dominante decide su forma al evolucionar.</span></div>';
      }).join('') + '</div>';
    html += '<div class="card"><h2>🎭 Personalidad</h2><div class="trait-grid" data-tutorial="ficha-rasgos">' +
      D.TRAITS.map(t => state.traits[t.id]
        ? '<div class="trait"><strong>' + t.icon + ' ' + t.name + '</strong><div class="muted">' + t.effect + '</div></div>'
        : '<div class="trait locked"><strong>?</strong><div class="muted">Rasgo por descubrir</div></div>').join('') +
      '</div></div>';
    html += '<div class="card" data-tutorial="ficha-logros"><h2>🏆 Logros (' + state.achievements.length + '/' + D.ACHIEVEMENTS.length + ')</h2><div class="grid cols2">' +
      D.ACHIEVEMENTS.map(a => {
        const got = state.achievements.includes(a.id);
        return '<div class="trait' + (got ? '' : ' locked') + '"><strong>' + (got ? '🏆 ' : '🔒 ') +
          esc(a.name) + '</strong><div class="muted">' + esc(a.desc) + '</div></div>';
      }).join('') + '</div></div>';
    html += '<div class="card"><h2>🧬 Colección de formas (' + state.collection.length + '/20)</h2><div class="collection">' +
      D.STAGES.map(st => Object.entries(D.VARIANTS).map(([vid, v]) => {
        const got = state.collection.includes(st.id + '-' + vid);
        return '<div class="form-cell' + (got ? '' : ' locked') + '"><span class="ic">' +
          (got ? v.icon : '❓') + '</span>' + (got ? st.name + ' ' + v.name : '?') + '</div>';
      }).join('')).join('') + '</div></div>';
    html += '<div class="card"><h2>📖 Diario</h2><ul class="diary">' +
      (state.diary.length ? state.diary.slice(0, 20).map(d =>
        '<li><time>' + new Date(d.at).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) +
        '</time>' + esc(d.text) + '</li>').join('')
        : '<li class="muted">Aún no ha pasado nada.</li>') + '</ul></div>';
    el.innerHTML = html + tutorialHtml();
    el.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () =>
      act(L.claimMission(state, +b.dataset.claim, Date.now()))));
    bindTutorial(el);
  }
  function neighborCard(n, i) {
    const stage = D.STAGES.find(x => x.id === n.stage) || D.STAGES[0];
    const fav = state.social.favorites.includes(n.id);
    return '<div class="card neighbor" style="margin:0">' +
      petSvg({ name: n.petName, color: n.color, stage: n.stage, variant: n.variant, accessory: n.accessory }, 'bien') +
      '<div><strong>' + esc(n.petName) + '</strong>' + (fav ? ' ⭐' : '') + '</div>' +
      '<div class="muted">de ' + esc(n.nickname) + ' · ' + stage.name + ' · Nivel ' + n.level + '</div>' +
      (n.friendCode ? '<div class="muted">' + esc(n.friendCode) + '</div>' : '') +
      '<p><button class="btn small primary" data-visit="' + i + '">Visitar</button></p></div>';
  }
  function guestbookHtml() {
    const entries = state.social.guestbook || [];
    if (!entries.length) {
      return '<p class="muted">Aún nadie ha pasado por tu rincón. Comparte tu código de amigo y deja gestos en casa de otros: la amabilidad vuelve.</p>';
    }
    const gestureText = e => {
      const sticker = D.STICKERS.find(s => s.id === e.sticker);
      const gift = D.GIFTS.find(g => g.id === e.gift);
      if (e.gesture === 'sticker' && sticker) return 'te dejó la pegatina ' + sticker.icon + ' ' + sticker.name;
      if (e.gesture === 'gift' && gift) return 'te trajo ' + gift.icon + ' ' + gift.name.toLowerCase();
      if (e.gesture === 'gift-real') {
        const info = L.giftItemInfo(e.kind, e.itemId);
        return 'te envió un regalo' + (info ? ': ' + info.icon + ' ' + info.name : '');
      }
      const help = D.HELP_ACTIONS.find(h =>
        e.gesture === 'help-' + h.id || e.gesture === 'useful-' + h.id);
      if (help) return 'te ayudó: ' + help.name.toLowerCase() + ' ' + help.icon;
      if (e.gesture === 'caress') return 'te dejó una caricia 💗';
      return 'pasó a verte 👋';
    };
    return entries.slice(0, 15).map(e =>
      '<div class="guestbook-entry"><strong>' + esc(e.nickname) + '</strong> ' +
      esc(gestureText(e)) + '<div class="muted">' +
      new Date(e.at).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) +
      '</div></div>').join('');
  }
  function inboxHtml() {
    const inbox = state.social.inbox || [];
    let html = '<div class="card" data-tutorial="visitas-bandeja"><h2>🎁 Bandeja de regalos</h2>';
    if (!inbox.length) {
      return html + '<p class="muted">No tienes regalos pendientes. Cuando un amigo te ' +
        'regale decoración, una semilla o comida, aparecerá aquí para aceptarlo.</p></div>';
    }
    html += inbox.map(g => {
      const info = L.giftItemInfo(g.kind, g.itemId) || { name: 'Regalo', icon: '🎁', img: null };
      const phrase = D.GIFT_PHRASES.find(f => f.id === g.phraseId);
      const item = g.kind === 'decor' ? decorOf(g.itemId) : info;
      return '<div class="inbox-row">' + imgHtml(item, 'inbox-img') +
        '<div class="info"><strong>' + esc(info.name) + '</strong>' +
        '<div class="muted">De ' + esc(g.fromName) +
        (phrase ? ' · «' + esc(phrase.text) + '»' : '') + '</div></div>' +
        '<button class="btn small primary" data-accept-gift="' + esc(g.id) + '">Aceptar</button></div>';
    }).join('');
    return html + '</div>';
  }
  // Enviar un regalo de verdad a un vecino.
  // Con sesión: sincronizar -> enviar_regalo (el servidor descuenta del
  // inventario o cobra las monedas sobre la partida guardada) ->
  // adoptar {partida, version_partida} -> registrar solo lo social
  // local. Nunca se descuenta también en local: sería doble cobro.
  // Sin sesión: la lógica local aplica topes y descuento, como siempre.
  async function sendGiftTo(neighbor, kind, itemId, phraseId, buy) {
    return withSocialBusy(async () => {
      const opts = { targetId: neighbor.id, targetName: neighbor.nickname,
        kind, itemId, phraseId, buy: !!buy };
      if (isRealSocial()) {
        // Posesión, frase y bloqueo se comprueban aquí; los topes
        // diarios los manda el servidor.
        const check = L.canSendRealGift(state,
          { ...opts, skipDailyLimits: true }, Date.now());
        if (!check.ok) { toast(check.msgs); return false; }
        const sync = await syncBeforeRemote();
        if (!sync.ok) return false;
        const remote = await S.sendRealGiftRemote(neighbor.id,
          { kind, itemId, phraseId, buy: !!buy });
        if (!remote.ok) {
          toast([remote.msg || 'No se pudo enviar el regalo.']);
          return false;
        }
        await adoptRemoteResult(remote, sync.friendCode);
        const record = L.recordRemoteGiftSent(state, opts, Date.now());
        toast(record.msgs.length ? record.msgs : [remote.msg]);
        save(); renderSync();
        return true;
      }
      const check = L.canSendRealGift(state, opts, Date.now());
      if (!check.ok) { toast(check.msgs); return false; }
      const local = L.sendRealGift(state, opts, Date.now());
      if (!local.ok) { toast(local.msgs); return false; }
      toast(local.msgs);
      // El vecino de ejemplo devuelve el gesto en tu libro (una vez al día).
      const today = L.dayKey(Date.now());
      const already = state.social.guestbook.some(e =>
        e.nickname === neighbor.nickname && L.dayKey(e.at) === today);
      if (!already) {
        L.receiveGesture(state, { nickname: neighbor.nickname, gesture: 'sticker',
          sticker: 'sello-corazon' }, Date.now());
      }
      save();
      return true;
    });
  }
  async function renderVisitas(el) {
    if (needPet(el)) return;
    const st = S.status();
    let list = neighbors;
    if (list === null) {
      el.innerHTML = '<div class="card"><h2>👋 Visitas</h2><p class="muted">Buscando cascarines…</p></div>';
      list = st.configured ? await S.listNeighbors(state.social.blocked) : null;
      neighbors = list || D.DEMO_NEIGHBORS;
      if (tab !== 'visitas') return;
      list = neighbors;
      if (isRealSocial()) {
        // Libro de visitas real: trae los gestos recibidos.
        const book = await S.guestbookRemote();
        if (book && book.ok && Array.isArray(book.items)) {
          const kindMap = { pegatina: 'sticker', regalo: 'gift', regar: 'useful-regar',
            regar_huerto: 'useful-regar', snack: 'useful-snack',
            ordenar: 'useful-ordenar', ordenar_rincon: 'useful-ordenar',
            jugar: 'useful-jugar', caricia: 'caress' };
          state.social.guestbook = book.items.map(it => ({
            at: it.day ? new Date(it.day + 'T12:00:00').getTime() : Date.now(),
            nickname: it.nickname || 'Un vecino',
            sticker: it.kind === 'pegatina' ? it.item : null,
            gift: it.kind === 'regalo' ? it.item : null,
            gesture: kindMap[it.kind] || 'visit'
          })).slice(0, 30);
        }
        // Bandeja de regalos real: lo nuevo entra sin duplicar.
        const inbox = await S.giftInboxRemote();
        if (inbox && inbox.ok) {
          for (const gift of inbox.items) L.receiveRealGift(state, gift, Date.now());
        }
        S.saveLocal(state);
        if (tab !== 'visitas') return;
      } else {
        // Modo local: de vez en cuando llega un regalo de ejemplo.
        const demoGift = L.maybeDemoGift(state, Date.now());
        if (demoGift.ok) { save(); toast(demoGift.msgs); }
      }
    }
    const demo = !isRealSocial();
    const visible = list.filter(n => !state.social.blocked.includes(n.id));
    const favs = visible.filter(n => state.social.favorites.includes(n.id));
    const rest = visible.filter(n => !state.social.favorites.includes(n.id));
    const ordered = favs.concat(rest);
    maybeStartTutorial('visitas');
    el.innerHTML = '<div class="card"><div class="card-head"><h2>👋 Visitas</h2>' +
      helpBtnHtml('visitas') + '</div>' +
      '<p class="muted">' + (demo
        ? 'Estos son cascarines de ejemplo para practicar: su habitación, pegatinas, regalos y ayudas funcionan igual que con jugadores de verdad. Al conectar tu cuenta con Google verás a gente real.'
        : 'Cascarines de otros jugadores. Visita su habitación, déjale una pegatina, regálale algo de verdad o échale una mano.') + '</p>' +
      '<h3>Tu código de amigo</h3>' +
      '<div class="spread" data-tutorial="visitas-codigo"><span class="friend-code" id="friend-code">' +
      esc(state.social.friendCode) + '</span>' +
      '<button class="btn small" id="copy-code">Copiar</button></div>' +
      '<p class="muted">Compártelo para que te encuentren. Nunca se muestra tu correo.</p>' +
      '<h3>Buscar por código</h3><div class="row" data-tutorial="visitas-buscar">' +
      '<input type="text" id="find-code-input" maxlength="12" placeholder="CAS-XXXX" ' +
      'style="flex:1;min-width:130px" aria-label="Código de amigo">' +
      '<button class="btn small primary" id="find-code-btn">Buscar</button></div>' +
      '<h3>Tu perfil público</h3>' +
      '<label><strong>Apodo</strong><input type="text" id="nickname" maxlength="24" value="' +
      esc(state.profile.nickname) + '" placeholder="Cómo te verán los demás"></label>' +
      '<p><label class="switch"><input type="checkbox" id="is-public"' +
      (state.profile.isPublic ? ' checked' : '') + '> Mostrar mi cascarín y mi habitación a otros jugadores</label></p>' +
      '<p class="muted">Sin texto libre entre jugadores: solo apodo, pegatinas, frases cerradas y gestos. Si apagas el interruptor, no apareces en la lista.</p>' +
      '<button class="btn primary small" id="save-profile">Guardar perfil</button></div>' +
      inboxHtml() +
      (favs.length ? '<h3 style="margin:4px 2px">⭐ Favoritos</h3>' : '') +
      '<div class="grid cols2" data-tutorial="visitas-lista">' +
      ordered.map(n => neighborCard(n, list.indexOf(n))).join('') + '</div>' +
      (ordered.length ? '' : '<div class="card"><p class="muted">No hay cascarines que visitar ahora mismo.</p></div>') +
      '<div class="card"><h2>📖 Libro de visitas</h2>' + guestbookHtml() + '</div>' +
      (state.social.blocked.length
        ? '<div class="card"><h2>🚫 Bloqueados</h2>' +
          state.social.blocked.map(id => {
            const n = list.find(x => x.id === id);
            const label = n ? n.petName + ' (de ' + n.nickname + ')' : 'Un cascarín bloqueado';
            return '<div class="spread"><span>' + esc(label) + '</span>' +
              '<button class="btn small" data-unblock="' + esc(id) + '">Desbloquear</button></div>';
          }).join('') + '</div>'
        : '') + tutorialHtml();
    $('#copy-code').addEventListener('click', () => copyText(
      '¡Ven a visitar a ' + state.pet.name + ' en Cascarín! Mi código de amigo es ' +
      state.social.friendCode, 'Código copiado: ' + state.social.friendCode));
    $('#find-code-btn').addEventListener('click', async () => {
      const code = L.normalizeFriendCode($('#find-code-input').value);
      if (!code) { toast(['Ese código no tiene buena pinta. Es algo como CAS-7K2P.']); return; }
      if (code === state.social.friendCode) { toast(['Ese es tu propio código 😊']); return; }
      if (isRealSocial()) {
        const res = await S.findByCode(code);
        if (res && res.ok && res.neighbor) { openVisit(res.neighbor); return; }
        toast([(res && res.msg) || 'No se encontró ningún cascarín público con ese código.']);
        return;
      }
      const found = D.DEMO_NEIGHBORS.find(n => n.friendCode === code);
      if (found) openVisit(found);
      else toast(['En modo de ejemplo solo están los vecinos de la lista. Prueba con uno de sus códigos.']);
    });
    $('#save-profile').addEventListener('click', () => {
      const nickname = $('#nickname').value.trim();
      if (nickname) {
        const check = L.validateNickname(nickname);
        if (!check.ok) { toast([check.msg]); return; }
      }
      state.profile.nickname = nickname.slice(0, 24);
      state.profile.isPublic = $('#is-public').checked;
      save(); toast(['Perfil guardado.']);
    });
    el.querySelectorAll('[data-accept-gift]').forEach(b => b.addEventListener('click', () =>
      withSocialBusy(async () => {
        const giftId = b.dataset.acceptGift;
        const gift = state.social.inbox.find(g => g.id === giftId);
        // Regalo real (id numérico del servidor) con sesión: sincronizar
        // -> aceptar_regalo (suma al inventario en servidor una sola
        // vez) -> adoptar partida/versión -> registrar lo social y
        // quitarlo de la bandeja. No se suma también en local.
        if (isRealSocial() && /^\d+$/.test(giftId)) {
          const sync = await syncBeforeRemote();
          if (!sync.ok) return;
          const remote = await S.acceptGiftRemote(giftId);
          if (!remote.ok) {
            if (remote.reason === 'ya-aceptado') {
              L.recordRemoteGiftAccepted(state, gift || giftId, Date.now());
              save(); render();
            } else if (remote.reason === 'no-encontrado') {
              state.social.inbox = state.social.inbox.filter(g => g.id !== giftId);
              save(); render();
            }
            toast([remote.msg || 'No se pudo aceptar el regalo.']);
            return;
          }
          await adoptRemoteResult(remote, sync.friendCode);
          const entry = gift || { id: giftId, kind: remote.kind,
            itemId: remote.itemId, phraseId: remote.phraseId, fromName: 'Un vecino' };
          const record = L.recordRemoteGiftAccepted(state, entry, Date.now());
          toast(record.msgs.length ? record.msgs : [remote.msg]);
          save(); render();
          return;
        }
        // Sin sesión, o regalo de ejemplo guardado de antes de entrar:
        // se acepta en local y la lógica suma una sola vez.
        const local = L.acceptGift(state, giftId, Date.now());
        toast(local.msgs);
        if (local.ok) { save(); render(); }
      })));
    el.querySelectorAll('[data-visit]').forEach(b => b.addEventListener('click', () =>
      openVisit(list[+b.dataset.visit])));
    el.querySelectorAll('[data-unblock]').forEach(b => b.addEventListener('click', async () => {
      const id = b.dataset.unblock;
      if (isRealSocial()) {
        const remote = await S.unblockRemote(id);
        if (!remote.ok) { toast([remote.msg]); return; }
      }
      L.unblockProfile(state, id);
      neighbors = null;
      toast(['Desbloqueado. Podrás volver a visitarlo.']);
      save(); render();
    }));
    bindTutorial(el);
  }
  function openVisit(n, roomId, giftPhraseId) {
    const stage = D.STAGES.find(x => x.id === n.stage) || D.STAGES[0];
    const root = $('#modal-root');
    const fav = state.social.favorites.includes(n.id);
    const hostPet = { name: n.petName, petName: n.petName, color: n.color, stage: n.stage,
      variant: n.variant, accessory: n.accessory };
    const giftables = L.giftableItems(state);
    const buyableDecor = D.DECOR.filter(d => d.price > 0)
      .slice().sort((a, b) => a.price - b.price || a.name.localeCompare(b.name, 'es'));
    // Habitaciones del anfitrión en modo lectura, si su vista pública
    // las trae; el vecino de ejemplo solo trae su rincón, como antes.
    const hostView = L.homeView(n.home || {});
    const hostRooms = n.home && Array.isArray(n.home.rooms) && n.home.rooms.length
      ? hostView.rooms : null;
    const hostRoom = hostRooms
      ? (hostRooms.find(r => r.id === roomId) ||
         hostRooms.find(r => r.id === hostView.activeRoomId) || hostRooms[0])
      : null;
    const hostHome = hostRoom
      ? { slots: hostRoom.slots, placed: hostRoom.placed } : (n.home || {});
    root.innerHTML = '<div class="modal-back"><div class="modal">' +
      '<div class="spread"><h2>👋 Habitación de ' + esc(n.petName) + '</h2>' +
      '<button class="btn small ghost" id="visit-close">Cerrar</button></div>' +
      (hostRooms && hostRooms.length > 1
        ? '<nav class="room-chips" aria-label="Habitaciones de ' + esc(n.petName) + '">' +
          hostRooms.map(r => '<button type="button" class="room-chip' +
            (r.id === hostRoom.id ? ' active' : '') + '" data-visit-room="' +
            esc(r.id) + '" aria-pressed="' + (r.id === hostRoom.id) + '">' +
            esc(r.name) + '</button>').join('') + '</nav>'
        : '') +
      shellFrameHtml(roomHtml(hostPet, 'bien', '¡Hola! Soy ' + n.petName + ' 👋',
        hostHome, { touchable: true }), n.shell || state.shell) +
      '<p class="muted">Cascarín de ' + esc(n.nickname) + ' · ' + stage.name + ' ' +
      (D.VARIANTS[n.variant] ? D.VARIANTS[n.variant].name : '') + ' · Nivel ' + n.level +
      '. Estás de visita: puedes dejar gestos, pero no tocar sus cosas.</p>' +
      '<div class="visit-actions">' +
      '<button class="btn primary" id="visit-caress">💗 Caricia</button>' +
      '<button class="btn" id="visit-favorite">' + (fav ? '⭐ Favorito' : '☆ Añadir a favoritos') + '</button></div>' +
      '<h3>🤝 Echar una mano (una al día)</h3>' +
      '<div class="visit-actions">' +
      D.HELP_ACTIONS.map(h => '<button class="btn" data-useful="' + h.id + '">' +
        h.icon + ' ' + h.name +
        (h.id === 'regar' && n.plantThirsty ? ' (su huerto tiene sed)' : '') +
        (h.id === 'snack' && n.favoriteSnack ? ' (' + esc(n.favoriteSnack) + ')' : '') +
        '<small class="help-desc">' + esc(h.desc) + '</small></button>').join('') +
      '</div>' +
      '<h3>🏷️ Dejar una pegatina en su libro</h3><div class="sticker-picker">' +
      D.STICKERS.map(s => '<button class="sticker-btn" data-sticker="' + s.id +
        '" title="' + esc(s.name) + '" aria-label="Pegatina ' + esc(s.name) + '">' +
        s.icon + '<small>' + esc(s.name) + '</small></button>').join('') + '</div>' +
      '<h3>🎁 Regalarle algo</h3>' +
      '<p class="muted">Solo de visita puedes regalar: algo de tu inventario o una pieza comprada aquí mismo, con una frase. ' +
      'Máximo 3 regalos al día y 1 por amigo.</p>' +
      '<label><strong>Frase</strong><select id="visit-gift-phrase">' +
      D.GIFT_PHRASES.map(f => '<option value="' + f.id + '"' +
        (f.id === giftPhraseId ? ' selected' : '') + '>' + esc(f.text) + '</option>').join('') +
      '</select></label>' +
      '<h4>De tu inventario</h4>' +
      (giftables.length
        ? '<div class="gift-tray">' + giftables.map(i =>
            '<button class="gift-btn" data-gift="' + i.kind + ':' + i.itemId + '">' +
            imgHtml(i.kind === 'decor' ? decorOf(i.itemId) : i, 'gift-img') +
            '<small>' + esc(i.name) + ' × ' + i.qty + '</small></button>').join('') + '</div>'
        : '<p class="muted">Ahora mismo no tienes nada tuyo para regalar.</p>') +
      '<h4>Comprar una pieza para regalar</h4>' +
      '<label><strong>Pieza</strong><select id="visit-gift-buy-decor">' +
      buyableDecor.map(d => '<option value="' + d.id + '">' + esc(d.name) +
        ' · 🪙 ' + d.price + '</option>').join('') +
      '</select></label>' +
      '<p class="muted">Tienes 🪙 ' + state.coins +
      '. La pieza va directa a su bandeja, no a tu inventario.</p>' +
      '<p><button type="button" class="btn primary" data-gift-buy-visit>' +
      'Comprar y regalar</button></p>' +
      '<h3>🛡️ Seguridad</h3><div class="row">' +
      '<select id="report-reason" aria-label="Motivo de la denuncia">' +
      '<option value="apodo">Apodo ofensivo</option>' +
      '<option value="comportamiento">Comportamiento</option>' +
      '<option value="otro">Otro motivo</option></select>' +
      '<button class="btn small" id="visit-report">Denunciar</button>' +
      '<button class="btn small danger" id="visit-block">Bloquear</button></div>' +
      '<p class="muted">Bloquear lo oculta de tu lista y corta los gestos y regalos en ambos sentidos.</p>' +
      '</div></div>';
    const close = () => { root.innerHTML = ''; };
    $('#visit-close').addEventListener('click', close);
    root.querySelectorAll('[data-visit-room]').forEach(b =>
      b.addEventListener('click', () => openVisit(n, b.dataset.visitRoom,
        $('#visit-gift-phrase') ? $('#visit-gift-phrase').value : giftPhraseId)));
    root.querySelector('.modal-back').addEventListener('click', e => { if (e.target === e.currentTarget) close(); });
    bindPetTouch(root);
    const react = text => {
      const bubble = root.querySelector('.bubble');
      if (bubble) bubble.textContent = text;
      const btn = root.querySelector('.pet-touch');
      if (btn) { btn.classList.remove('pet-squash'); void btn.offsetWidth; btn.classList.add('pet-squash'); }
    };
    // Gesto social con topes diarios: en real manda el servidor; en ejemplo,
    // la lógica local aplica los mismos topes y el vecino devuelve el gesto.
    async function gesture(action, payload, reaction) {
      return withSocialBusy(async () => {
      if (state.social.blocked.includes(n.id)) {
        toast(['Has bloqueado a este cascarín.']); return;
      }
      // Ayuda con sesión: sincronizar -> ayudar_en_visita (el servidor
      // aplica el efecto al anfitrión y suma las 8 monedas al visitante
      // solo en las 3 primeras del día) -> adoptar partida/versión si
      // tocó recompensa -> registrar lo social local. Las monedas no se
      // suman aquí: ya vienen en la partida adoptada. La Expresión sí
      // se suma localmente tras el ok, porque el servidor no la toca.
      if (isRealSocial() && action === 'useful') {
        const sync = await syncBeforeRemote();
        if (!sync.ok) return;
        await S.visit(n.id);
        const remote = await S.helpRemote(n.id, payload.kind);
        if (!remote.ok) { toast([remote.msg || 'No se pudo. Vuelve mañana.']); return; }
        if (remote.partida) await adoptRemoteResult(remote, sync.friendCode);
        const record = L.recordRemoteHelp(state, n.id, payload.kind,
          remote.rewarded, Date.now());
        const msgs = record.msgs.slice();
        if (!remote.rewarded) {
          msgs.push('Hoy ya no toca recompensa por ayudar, pero tu ayuda cuenta.');
        }
        toast(msgs.length ? msgs : [remote.msg]);
        react(reaction);
        save(); renderSync();
        return;
      }
      let remote = null;
      if (isRealSocial()) {
        await S.visit(n.id);
        remote = action === 'caress' ? await S.caress(n.id)
          : await S.socialRemote(action, n.id, payload);
        if (!remote.ok) { toast([remote.msg || 'No se pudo. Vuelve mañana.']); return; }
      }
      const local = L.socialGesture(state, action, n.id, payload, Date.now());
      if (!local.ok && !remote) { toast(local.msgs); return; }
      if (local.ok) toast(local.msgs);
      else if (remote && remote.msg) toast([remote.msg]);
      react(reaction);
      if (!isRealSocial() && local.ok) {
        const today = L.dayKey(Date.now());
        const already = state.social.guestbook.some(e =>
          e.nickname === n.nickname && L.dayKey(e.at) === today);
        if (!already) {
          const back = action === 'sticker'
            ? { nickname: n.nickname, gesture: 'sticker', sticker: payload.stickerId }
            : action === 'useful'
              ? { nickname: n.nickname, gesture: 'useful-' + payload.kind }
              : { nickname: n.nickname, gesture: 'caress' };
          L.receiveGesture(state, back, Date.now());
        }
        if (action === 'useful' && payload.kind === 'regar') n.plantThirsty = false;
      }
      save();
      });
    }
    $('#visit-caress').addEventListener('click', () =>
      gesture('caress', {}, 'Prrr… ¡gracias por la caricia! 💗'));
    root.querySelectorAll('.sticker-btn').forEach(b => b.addEventListener('click', () => {
      root.querySelectorAll('.sticker-btn').forEach(x => x.classList.remove('selected'));
      b.classList.add('selected');
      const s = D.STICKERS.find(x => x.id === b.dataset.sticker);
      gesture('sticker', { stickerId: s.id }, '¡Qué pegatina tan bonita! ' + s.icon);
    }));
    root.querySelectorAll('.gift-btn').forEach(b => b.addEventListener('click', async () => {
      const [kind, itemId] = b.dataset.gift.split(':');
      const phraseId = $('#visit-gift-phrase').value;
      const sent = await sendGiftTo(n, kind, itemId, phraseId, false);
      if (sent) {
        const info = L.giftItemInfo(kind, itemId);
        openVisit(n, hostRoom ? hostRoom.id : roomId, phraseId);
        const bubble = root.querySelector('.bubble');
        if (bubble) {
          bubble.textContent = '¡Un regalo! ' + (info ? info.icon : '🎁') +
            ' Muchas gracias.';
        }
      }
    }));
    const giftBuyBtn = root.querySelector('[data-gift-buy-visit]');
    if (giftBuyBtn) giftBuyBtn.addEventListener('click', async () => {
      const itemId = $('#visit-gift-buy-decor').value;
      const phraseId = $('#visit-gift-phrase').value;
      const sent = await sendGiftTo(n, 'decor', itemId, phraseId, true);
      if (sent) {
        const info = L.giftItemInfo('decor', itemId);
        openVisit(n, hostRoom ? hostRoom.id : roomId, phraseId);
        const bubble = root.querySelector('.bubble');
        if (bubble) {
          bubble.textContent = '¡Un regalo! ' + (info ? info.icon : '🎁') +
            ' Muchas gracias.';
        }
      }
    });
    root.querySelectorAll('[data-useful]').forEach(b => b.addEventListener('click', () => {
      const help = D.HELP_ACTIONS.find(h => h.id === b.dataset.useful);
      gesture('useful', { kind: help.id }, help.reaction);
    }));
    $('#visit-favorite').addEventListener('click', e => {
      const res = L.toggleFavorite(state, n.id);
      e.currentTarget.textContent = state.social.favorites.includes(n.id)
        ? '⭐ Favorito' : '☆ Añadir a favoritos';
      toast(res.msgs); save();
    });
    $('#visit-report').addEventListener('click', async () => {
      const reason = $('#report-reason').value;
      if (isRealSocial()) {
        const remote = await S.reportRemote(n.id, reason);
        if (!remote.ok) { toast([remote.msg]); return; }
        L.reportProfile(state, n.id, reason, Date.now());
        toast(['Denuncia enviada. Gracias por cuidar la comunidad.']);
        save();
        return;
      }
      const local = L.reportProfile(state, n.id, reason, Date.now());
      toast(local.ok ? ['Denuncia enviada. Gracias por cuidar la comunidad.'] : local.msgs);
      save();
    });
    $('#visit-block').addEventListener('click', async () => {
      if (!confirm('¿Bloquear a ' + n.petName + '? No lo verás en tu lista y no podréis dejaros gestos ni regalos.')) return;
      if (isRealSocial()) {
        const remote = await S.blockRemote(n.id);
        if (!remote.ok) { toast([remote.msg]); return; }
      }
      L.blockProfile(state, n.id);
      neighbors = null;
      toast(['Bloqueado. No volverás a verlo en tu lista.']);
      save(); close(); render();
    });
  }
  function openAccount() {
    const st = S.status();
    const root = $('#modal-root');
    root.innerHTML = '<div class="modal-back"><div class="modal">' +
      '<div class="spread"><h2>👤 Cuenta y guardado</h2>' +
      '<button class="btn small ghost" id="acc-close">Cerrar</button></div>' +
      '<p class="muted">' + esc(st.label) + '</p>' +
      (!st.configured
        ? '<p class="muted">La sincronización con Google se activa al rellenar <code>js/config.js</code> con los datos de Supabase (ver README). Mientras tanto, tu partida se guarda en este navegador.</p>'
        : st.user
          ? '<p>Sesión iniciada. Tu partida se sincroniza entre navegadores.</p>' +
            '<button class="btn" id="acc-signout">Cerrar sesión</button>'
          : '<button class="btn primary" id="acc-google">Entrar con Google</button>' +
            '<p class="muted">Al entrar, tu partida se guardará en tu cuenta y podrás seguir en otro navegador.</p>') +
      '<h3>Copia de seguridad</h3><div class="row">' +
      '<button class="btn small" id="acc-export">Exportar partida</button>' +
      '<label class="btn small" for="acc-import-file">Importar partida</label>' +
      '<input type="file" id="acc-import-file" accept="application/json" hidden></div>' +
      '<h3>Empezar de cero</h3>' +
      '<button class="btn small danger" id="acc-reset">Borrar partida de este navegador</button>' +
      '</div></div>';
    const close = () => { root.innerHTML = ''; };
    $('#acc-close').addEventListener('click', close);
    root.querySelector('.modal-back').addEventListener('click', e => { if (e.target === e.currentTarget) close(); });
    const g = $('#acc-google');
    if (g) g.addEventListener('click', async () => {
      const res = await S.signInGoogle();
      if (!res.ok) toast([res.msg]);
    });
    const so = $('#acc-signout');
    if (so) so.addEventListener('click', async () => { await S.signOut(); close(); renderSync(); });
    $('#acc-export').addEventListener('click', () => {
      if (!state) return toast(['Aún no hay partida que exportar.']);
      const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'cascarin-partida.json'; a.click();
      URL.revokeObjectURL(a.href);
    });
    $('#acc-import-file').addEventListener('change', e => {
      const file = e.target.files[0]; if (!file) return;
      file.text().then(text => {
        try {
          state = L.normalize(JSON.parse(text));
          save(); close(); render(); toast(['Partida importada.']);
        } catch (err) { toast(['Ese archivo no es una partida válida.']); }
      });
    });
    $('#acc-reset').addEventListener('click', () => {
      if (!confirm('¿Seguro? Se borrará la partida guardada en este navegador.')) return;
      localStorage.removeItem('cascarin-partida-v1');
      state = null; neighbors = null; close(); setTab('inicio');
    });
  }
  function render() {
    renderSync();
    const panels = { inicio: renderInicio, casa: renderCasa, jugar: renderJugar,
      tienda: renderTienda, huerto: renderHuerto, ficha: renderFicha, visitas: renderVisitas };
    for (const [name, fn] of Object.entries(panels)) {
      const el = $('#tab-' + name);
      el.hidden = name !== tab;
      if (name === tab) fn(el);
      else el.querySelectorAll('.tutorial').forEach(n => n.remove());
    }
    document.querySelectorAll('.tabbar button').forEach(b =>
      b.classList.toggle('active', b.dataset.tab === tab));
  }
  function setTab(name) {
    // Cambiar de pestaña con una guía abierta la da por vista, para
    // que no quede huérfana en la pestaña anterior.
    if (tutorial && tutorial.id !== name) {
      endTutorial(null, { render: false, focus: false });
    }
    if (name !== 'casa' && casaEditing) {
      casaEditing = false;
      selectedUid = null; casaMore = false; moveMode = false;
    }
    tab = name; if (name === 'visitas') neighbors = null; render(); window.scrollTo(0, 0);
  }
  document.querySelectorAll('.tabbar button').forEach(b =>
    b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#account-btn').addEventListener('click', openAccount);
  // Escape: salta el tutorial de la pestaña, o cierra la hoja de Casa,
  // o deselecciona el objeto, o termina la edición.
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (tutorial) { endTutorial(null); return; }
    if (tab !== 'casa' || $('#modal-root').children.length) return;
    if (casaPanel) { casaPanel = null; casaDetail = null; render(); }
    else if (selectedUid) { selectedUid = null; casaMore = false; moveMode = false; render(); }
    else if (casaEditing) { casaEditing = false; casaMore = false; moveMode = false; render(); }
  });
  window.addEventListener('resize', () => {
    if (tutorial) positionTutorial($('#tab-' + tab));
  });
  S.onStatus(renderSync);

  (async function init() {
    await S.init();
    const remote = await S.pullRemote();
    const local = S.loadLocal();
    if (remote && remote.state) {
      state = L.normalize(remote.state);
      S.saveLocal(state);
    } else if (local) {
      state = L.normalize(local);
      if (S.status().user) save(); // primera subida de la partida local
    }
    if (state) {
      const msgs = L.applyTime(state, Date.now());
      if (msgs.length) toast(msgs);
      save();
    }
    render();
    setInterval(() => {
      if (!state) return;
      const msgs = L.applyTime(state, Date.now());
      if (msgs.length) toast(msgs);
      if (tab === 'inicio' || tab === 'huerto') render(); else renderSync();
      save();
    }, 30000);
  })();
})();
