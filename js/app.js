(function () {
  'use strict';
  const D = window.TamaData, L = window.TamaLogic, S = window.CascarinStorage;
  const $ = sel => document.querySelector(sel);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let state = null, tab = 'inicio', selectedSeed = 'lechuga', neighbors = null, saveTimer = null;
  let createColor = 'menta', justHatched = false;

  function petSvg(pet, moodFace) {
    const c = D.COLORS.find(x => x.id === pet.color) || D.COLORS[0];
    const stage = D.STAGES.find(x => x.id === pet.stage) || D.STAGES[0];
    const acc = D.ACCESSORIES.find(a => a.id === pet.accessory);
    const sleeping = moodFace === 'dormido', sick = moodFace === 'malito';
    const happy = moodFace === 'feliz' || moodFace === 'bien';
    const eyes = sleeping
      ? '<path d="M62 92 q8 7 16 0 M122 92 q8 7 16 0" stroke="#24352b" stroke-width="5" fill="none" stroke-linecap="round"/>'
      : '<circle cx="70" cy="90" r="8" fill="#24352b"/><circle cx="130" cy="90" r="8" fill="#24352b"/>' +
        '<circle cx="73" cy="87" r="2.6" fill="#fff"/><circle cx="133" cy="87" r="2.6" fill="#fff"/>';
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
      (acc ? '<text x="100" y="42" font-size="38" text-anchor="middle">' + acc.icon + '</text>' : '') +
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
  function save() {
    if (!state) return;
    S.saveLocal(state);
    clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      const res = await S.pushRemote(state);
      if (!res.ok && res.reason === 'conflicto' && res.remote) {
        state = L.normalize(res.remote.state);
        S.saveLocal(state); render();
        toast(['Se cargó la partida más nueva de otro dispositivo.']);
      }
      renderSync();
    }, 600);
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
    return '<div class="wish"><span class="ic">💭</span><div><strong>Deseo:</strong> ' +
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
      const dots = Array.from({ length: L.HATCH_TAPS }, (_, i) =>
        '<i class="' + (i < taps ? 'on' : '') + '"></i>').join('');
      el.innerHTML = '<div class="scene day"><div class="sunmoon">☀️</div><div class="rainbow">🌈</div>' +
        '<div class="tree">🌳</div><div class="hill"></div>' +
        '<div class="pet-wrap egg-wrap"><div class="bubble" aria-live="polite">' + esc(reactions[taps]) + '</div>' +
        '<button type="button" class="egg-btn shake-' + taps + '" id="egg" ' +
        'aria-label="Tocar el huevo de ' + esc(pet.name) + '. Progreso: ' + taps + ' de ' + L.HATCH_TAPS + ' toques">' +
        '<span class="egg-stage" id="egg-stage">' + eggSvg(pet) + '</span></button>' +
        '<div class="egg-dots" aria-hidden="true">' + dots + '</div>' +
        '<div class="pet-name">' + esc(pet.name) + '</div></div>' +
        '<div class="flowers">🌼🌸🌻🌷🌼</div></div>';
      $('#egg').addEventListener('click', tapEgg);
      return;
    }
    const stage = D.STAGES.find(x => x.id === pet.stage);
    const nextXp = L.xpForLevel(pet.level + 1), curXp = L.xpForLevel(pet.level);
    const pct = Math.min(100, Math.round((pet.xp - curXp) / Math.max(1, nextXp - curXp) * 100));
    const bonus = state.bonus && state.bonus.until > Date.now()
      ? '<span class="badge">✨ Bonus de ' + esc(state.bonus.type) + ' activo</span>' : '';
    el.innerHTML = sceneHtml(pet, mood.face,
      justHatched ? '¡Hola! Soy ' + pet.name + ' 🐣' : mood.text, pet.poops) + wishHtml() +
      '<div class="card"><div class="spread"><strong>' + esc(pet.name) + '</strong>' +
      '<span class="badge">' + stage.name + ' ' + D.VARIANTS[pet.variant].name + ' · Nivel ' + pet.level + '</span></div>' +
      '<div class="progress" style="margin-top:8px"><i style="width:' + pct + '%"></i></div>' +
      '<div class="muted">Experiencia: ' + pet.xp + ' · siguiente nivel a los ' + nextXp + ' ' + bonus + '</div></div>' +
      '<div class="stats">' +
      statHtml('🍙', 'Hambre', st.hunger, '#f2a541') + statHtml('😊', 'Alegría', st.joy, '#ff8fab') +
      statHtml('⚡', 'Energía', st.energy, '#ffd166') + statHtml('🫧', 'Higiene', st.hygiene, '#6ec6ff') +
      statHtml('💚', 'Salud', st.health, '#57c785') + '</div>' +
      '<div class="care-grid">' +
      careBtn('food', '🍙', 'Comer', state.inventory.food) +
      careBtn('sweet', '🍬', 'Dulce', state.inventory.sweet) +
      careBtn('caress', '💗', 'Caricia', '') +
      careBtn('bath', '🛁', 'Baño', '') +
      careBtn('clean', '🧹', 'Limpiar', pet.poops || '') +
      careBtn('sleep', pet.sleeping ? '☀️' : '💤', pet.sleeping ? 'Despertar' : 'Dormir', '') +
      careBtn('medicine', '💊', 'Medicina', state.inventory.medicine) +
      '<button class="care-btn" data-go="huerto"><span>🌱</span>Huerto<small>cultivar</small></button>' +
      '</div>';
    el.querySelectorAll('[data-care]').forEach(b =>
      b.addEventListener('click', () => act(L.care(state, b.dataset.care, Date.now()))));
    el.querySelectorAll('[data-go]').forEach(b =>
      b.addEventListener('click', () => setTab(b.dataset.go)));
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
  function renderJugar(el) {
    if (needPet(el)) return;
    el.innerHTML = '<div class="card"><h2>🎮 Minijuegos</h2>' +
      '<p class="muted">Gana monedas y sube habilidades. Cuestan un poco de energía y hambre.</p>' +
      '<div class="grid">' +
      '<button class="item game-card" id="play-stars"><span class="ic">⭐</span><span class="info">' +
      '<span class="name">Atrapar estrellas</span><div class="desc">Toca las estrellas que caen durante 30 segundos. Sube Reflejos.</div>' +
      '<div class="desc">Récord: ' + state.records.stars + '</div></span></button>' +
      '<button class="item game-card" id="play-snake"><span class="ic">🐍</span><span class="info">' +
      '<span class="name">La serpiente</span><div class="desc">Come manzanas deslizando el dedo. En ordenador: flechas o WASD. Sube Agilidad.</div>' +
      '<div class="desc">Récord: ' + state.records.snake + ' manzanas</div></span></button>' +
      '</div></div>';
    $('#play-stars').addEventListener('click', () =>
      window.CascarinGames.stars(score => act(L.minigameFinish(state, 'stars', score, Date.now()))));
    $('#play-snake').addEventListener('click', () =>
      window.CascarinGames.snake(score => act(L.minigameFinish(state, 'snake', score, Date.now()))));
  }
  function itemHtml(icon, name, desc, right) {
    return '<div class="item"><span class="ic">' + icon + '</span><div class="info">' +
      '<div class="name">' + esc(name) + '</div><div class="desc">' + desc + '</div></div>' + right + '</div>';
  }
  function buyBtn(kind, id, price, offer, disabled) {
    return '<div style="text-align:right">' + (offer ? '<span class="badge offer">Oferta −30%</span><br>' : '') +
      '<button class="btn small primary" data-buy="' + kind + ':' + id + '"' + (disabled ? ' disabled' : '') +
      '>🪙 ' + price + '</button></div>';
  }
  function renderTienda(el) {
    if (needPet(el)) return;
    const inv = state.inventory, shop = state.shop;
    const special = D.SPECIALS.find(x => x.id === shop.special);
    let html = '<div class="card"><h2>🛒 Tienda</h2>' +
      '<p class="muted">Stock nuevo mañana. La oferta del día va al −30%. Tienes <strong>🪙 ' + state.coins + '</strong>.</p>' +
      '<h3>⭐ Especial de hoy (quedan ' + shop.specialStock + ')</h3><div class="grid">' +
      itemHtml(special.icon, special.name, 'Plato especial con bonus de ' + special.bonus + '. Tienes × ' + (inv.specials[special.id] || 0),
        buyBtn('special', special.id, L.priceOf(state, 'special', special.id),
          shop.offer === 'special:' + special.id, shop.specialStock < 1)) + '</div>' +
      '<h3>Básicos (siempre)</h3><div class="grid cols2">' +
      Object.values(D.BASICS).map(b => itemHtml(b.icon, b.name,
        b.desc + ' Tienes × ' + inv[b.id],
        buyBtn('basic', b.id, L.priceOf(state, 'basic', b.id), shop.offer === b.id,
          b.id === 'fertilizer' && (shop.stock.fertilizer || 0) < 1))).join('') + '</div>' +
      '<h3>🌱 Semillas e ingredientes de hoy</h3><div class="grid cols2">';
    for (const [key, stock] of Object.entries(shop.stock)) {
      if (key === 'fertilizer') continue;
      const [kind, id] = key.split(':'); const crop = D.CROPS[id];
      if (kind === 'seed') html += itemHtml('🌱', 'Semilla de ' + crop.name.toLowerCase(),
        crop.icon + ' Crece en ' + crop.minutes + ' min · quedan ' + stock + ' · tienes × ' + (inv.seeds[id] || 0),
        buyBtn('seed', id, L.priceOf(state, 'seed', id), shop.offer === key, stock < 1));
      else html += itemHtml(crop.icon, crop.name, 'Ingrediente · quedan ' + stock +
        ' · tienes × ' + (inv.ingredients[id] || 0),
        buyBtn('ingredient', id, L.priceOf(state, 'ingredient', id), false, stock < 1));
    }
    html += '</div><h3>🎀 Accesorios</h3><div class="grid cols2">' +
      D.ACCESSORIES.map(a => {
        const owned = inv.accessories.includes(a.id), worn = state.pet.accessory === a.id;
        const right = owned
          ? '<button class="btn small" data-equip="' + a.id + '">' + (worn ? 'Quitar' : 'Poner') + '</button>'
          : buyBtn('accessory', a.id, a.price, false, false);
        return itemHtml(a.icon, a.name, owned ? (worn ? 'Lo lleva puesto' : 'En tu mochila') : 'Para presumir', right);
      }).join('') + '</div></div>';
    html += '<div class="card"><h2>💰 Vender sobrantes</h2><div class="grid">' + sellRows() + '</div></div>';
    el.innerHTML = html;
    el.querySelectorAll('[data-buy]').forEach(b => b.addEventListener('click', () => {
      const [kind, id] = b.dataset.buy.split(':'); act(L.buy(state, kind, id, Date.now()));
    }));
    el.querySelectorAll('[data-equip]').forEach(b => b.addEventListener('click', () => act(L.equip(state, b.dataset.equip))));
    el.querySelectorAll('[data-sell]').forEach(b => b.addEventListener('click', () => {
      const [kind, id] = b.dataset.sell.split(':'); act(L.sell(state, kind, id, Date.now()));
    }));
  }
  function sellRows() {
    const inv = state.inventory, rows = [];
    const row = (icon, name, count, kind, id, value) => {
      if (count > 0) rows.push(itemHtml(icon, name, 'Tienes × ' + count,
        '<button class="btn small" data-sell="' + kind + ':' + id + '">Vender · 🪙 ' + value + '</button>'));
    };
    Object.values(D.BASICS).forEach(b => row(b.icon, b.name, inv[b.id], 'basic', b.id, b.sell));
    Object.entries(inv.seeds).forEach(([id, n]) => row('🌱', 'Semilla de ' + D.CROPS[id].name.toLowerCase(), n, 'seed', id, Math.max(1, Math.floor(D.CROPS[id].seedPrice / 2))));
    Object.entries(inv.ingredients).forEach(([id, n]) => row(D.CROPS[id].icon, D.CROPS[id].name, n, 'ingredient', id, D.CROPS[id].sell));
    Object.entries(inv.dishes).forEach(([id, n]) => { const r = D.RECIPES.find(x => x.id === id); row(r.icon, r.name, n, 'dish', id, r.sell); });
    Object.entries(inv.specials).forEach(([id, n]) => { const r = D.SPECIALS.find(x => x.id === id); row(r.icon, r.name, n, 'special', id, r.sell); });
    inv.accessories.forEach(id => { const a = D.ACCESSORIES.find(x => x.id === id);
      if (state.pet.accessory !== id) row(a.icon, a.name, 1, 'accessory', id, a.sell); });
    return rows.length ? rows.join('') : '<p class="muted">No tienes sobrantes que vender.</p>';
  }
  function renderHuerto(el) {
    if (needPet(el)) return;
    const inv = state.inventory, now = Date.now();
    const seedOptions = Object.values(D.CROPS).map(c =>
      '<button class="btn small' + (selectedSeed === c.id ? ' primary' : '') + '" data-seed="' + c.id + '">' +
      c.icon + ' ' + c.name + ' × ' + (inv.seeds[c.id] || 0) + '</button>').join(' ');
    let html = '<div class="card"><h2>🌱 Huerto</h2>' +
      '<p class="muted">Elige semilla y toca un bancal libre. Regar acelera el crecimiento; si te olvidas, no se muere nada.</p>' +
      '<div class="row">' + seedOptions + '</div><div class="grid cols2" style="margin-top:12px">';
    state.garden.forEach((p, i) => {
      if (!p.unlocked) {
        const cost = i === 4 ? 150 : 300;
        html += '<div class="plot locked"><div class="crop">🔒</div><div class="pname">Bancal cerrado</div>' +
          '<button class="btn small primary" data-expand>Abrir · 🪙 ' + cost + '</button></div>';
        return;
      }
      if (!p.crop) {
        html += '<div class="plot"><div class="crop">🟤</div><div class="pname">Bancal ' + (i + 1) + ' libre</div>' +
          '<div class="row"><button class="btn small primary" data-plant="' + i + '">Plantar ' +
          D.CROPS[selectedSeed].icon + '</button></div></div>';
        return;
      }
      const crop = D.CROPS[p.crop], prog = L.cropProgress(p, now), ready = prog >= 1;
      const phase = ready ? crop.icon : prog < 0.33 ? '🌱' : prog < 0.75 ? '🌿' : crop.icon;
      const mins = Math.max(0, Math.ceil((L.cropReadyAt(p) - now) / 60000));
      html += '<div class="plot"><div class="crop">' + phase + '</div><div class="pname">' + crop.name + '</div>' +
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
    html += '<div class="card"><h2>🍳 Cocina</h2><p class="muted">Los platos llenan más que la comida de tienda y dejan un bonus de 2 horas.</p><div class="grid">';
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
      : 'Aún no has cosechado nada.') + '</p></div>';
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
  }
  function renderFicha(el) {
    if (needPet(el)) return;
    const pet = state.pet;
    const favName = state.favorite.discovered
      ? (D.BASICS[state.favorite.id] ? D.BASICS[state.favorite.id].name
        : (D.RECIPES.find(r => r.id === state.favorite.id) || {}).name || state.favorite.id)
      : '?';
    let html = '<div class="card"><h2>📋 Ficha de ' + esc(pet.name) + '</h2>' +
      '<p class="muted">Favorito: <strong>' + esc(favName) + '</strong>' +
      (state.favorite.discovered ? ' 💖' : ' (prueba a darle cosas ricas)') + '</p>' +
      '<h3>🎯 Misiones de hoy</h3>' +
      state.missions.list.map((m, i) =>
        '<div class="mission"><div class="info"><strong>' + esc(m.name) + '</strong>' +
        '<div class="progress"><i style="width:' + Math.round(m.progress / m.target * 100) + '%"></i></div>' +
        '<span class="muted">' + m.progress + '/' + m.target + ' · recompensa 🪙 ' + m.reward + '</span></div>' +
        (m.claimed ? '<span class="badge">Reclamada</span>'
          : '<button class="btn small primary" data-claim="' + i + '"' +
            (m.progress >= m.target ? '' : ' disabled') + '>Reclamar</button>') + '</div>').join('') +
      '<h3>💪 Habilidades</h3>' +
      Object.entries(D.SKILLS).map(([k, sk]) => {
        const s = state.skills[k];
        return '<div class="skill-row"><div class="spread"><strong>' + sk.icon + ' ' + sk.name + '</strong>' +
          '<span class="muted">' + s.xp + ' pts · hoy ' + s.today + '/30</span></div>' +
          '<div class="progress"><i style="width:' + Math.min(100, s.xp) + '%"></i></div>' +
          '<span class="muted">' + sk.desc + ' La dominante decide su forma al evolucionar.</span></div>';
      }).join('') + '</div>';
    html += '<div class="card"><h2>🎭 Personalidad</h2><div class="trait-grid">' +
      D.TRAITS.map(t => state.traits[t.id]
        ? '<div class="trait"><strong>' + t.icon + ' ' + t.name + '</strong><div class="muted">' + t.effect + '</div></div>'
        : '<div class="trait locked"><strong>?</strong><div class="muted">Rasgo por descubrir</div></div>').join('') +
      '</div></div>';
    html += '<div class="card"><h2>🏆 Logros (' + state.achievements.length + '/' + D.ACHIEVEMENTS.length + ')</h2><div class="grid cols2">' +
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
    el.innerHTML = html;
    el.querySelectorAll('[data-claim]').forEach(b => b.addEventListener('click', () =>
      act(L.claimMission(state, +b.dataset.claim, Date.now()))));
  }
  async function renderVisitas(el) {
    if (needPet(el)) return;
    const st = S.status();
    let list = neighbors;
    if (list === null) {
      el.innerHTML = '<div class="card"><h2>👋 Visitas</h2><p class="muted">Buscando cascarines…</p></div>';
      list = st.configured ? await S.listNeighbors() : null;
      neighbors = list || D.DEMO_NEIGHBORS;
      if (tab !== 'visitas') return;
      list = neighbors;
    }
    const demo = !st.configured || !st.user;
    el.innerHTML = '<div class="card"><h2>👋 Visitas</h2>' +
      '<p class="muted">' + (demo
        ? 'Estos son cascarines de ejemplo. Al conectar tu cuenta con Google verás a jugadores de verdad y podrás visitarlos.'
        : 'Cascarines de otros jugadores. Visítalos y déjales una caricia al día.') + '</p>' +
      '<h3>Tu perfil público</h3>' +
      '<label><strong>Apodo</strong><input type="text" id="nickname" maxlength="24" value="' +
      esc(state.profile.nickname) + '" placeholder="Cómo te verán los demás"></label>' +
      '<p><label class="switch"><input type="checkbox" id="is-public"' +
      (state.profile.isPublic ? ' checked' : '') + '> Mostrar mi cascarín a otros jugadores</label></p>' +
      '<p class="muted">Nunca se muestra tu correo. Si apagas el interruptor, no apareces en la lista.</p>' +
      '<button class="btn primary small" id="save-profile">Guardar perfil</button></div>' +
      '<div class="grid cols2">' +
      list.map((n, i) => {
        const stage = D.STAGES.find(x => x.id === n.stage) || D.STAGES[0];
        return '<div class="card neighbor" style="margin:0">' +
          petSvg({ name: n.petName, color: n.color, stage: n.stage, variant: n.variant, accessory: n.accessory }, 'bien') +
          '<div><strong>' + esc(n.petName) + '</strong></div>' +
          '<div class="muted">de ' + esc(n.nickname) + ' · ' + stage.name + ' · Nivel ' + n.level + '</div>' +
          '<p><button class="btn small primary" data-visit="' + i + '">Visitar</button></p></div>';
      }).join('') + '</div>';
    $('#save-profile').addEventListener('click', () => {
      state.profile.nickname = $('#nickname').value.trim().slice(0, 24);
      state.profile.isPublic = $('#is-public').checked;
      save(); toast(['Perfil guardado.']);
    });
    el.querySelectorAll('[data-visit]').forEach(b => b.addEventListener('click', () =>
      openVisit(list[+b.dataset.visit])));
  }
  function openVisit(n) {
    const stage = D.STAGES.find(x => x.id === n.stage) || D.STAGES[0];
    const root = $('#modal-root');
    root.innerHTML = '<div class="modal-back"><div class="modal">' +
      '<div class="spread"><h2>👋 Casa de ' + esc(n.petName) + '</h2>' +
      '<button class="btn small ghost" id="visit-close">Cerrar</button></div>' +
      sceneHtml({ name: n.petName, color: n.color, stage: n.stage, variant: n.variant, accessory: n.accessory },
        'bien', '¡Hola! Soy ' + n.petName + ' 👋', 0) +
      '<p class="muted">Cascarín de ' + esc(n.nickname) + ' · ' + stage.name + ' ' +
      D.VARIANTS[n.variant].name + ' · Nivel ' + n.level + '. Estás de visita: no puedes tocar sus cosas.</p>' +
      '<div class="row"><button class="btn primary" id="visit-caress">💗 Dejar una caricia</button></div>' +
      '</div></div>';
    const close = () => { root.innerHTML = ''; };
    $('#visit-close').addEventListener('click', close);
    root.querySelector('.modal-back').addEventListener('click', e => { if (e.target === e.currentTarget) close(); });
    $('#visit-caress').addEventListener('click', async () => {
      const st = S.status();
      if (st.configured && st.user) {
        await S.visit(n.id);
        const res = await S.caress(n.id);
        toast([res.ok ? 'Caricia dejada 💗' : (res.msg || 'No se pudo dejar la caricia.')]);
        if (res.ok && res.data && res.data.ok === false) toast(['Ya le has hecho una caricia hoy. Vuelve mañana.']);
      } else {
        const res = S.localCaress(n.id);
        toast([res.msg]);
      }
      if (state) { L.diary(state, 'Visitó a ' + n.petName + ', el cascarín de ' + n.nickname + '.', Date.now()); save(); }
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
    const panels = { inicio: renderInicio, jugar: renderJugar, tienda: renderTienda,
      huerto: renderHuerto, ficha: renderFicha, visitas: renderVisitas };
    for (const [name, fn] of Object.entries(panels)) {
      const el = $('#tab-' + name);
      el.hidden = name !== tab;
      if (name === tab) fn(el);
    }
    document.querySelectorAll('.tabbar button').forEach(b =>
      b.classList.toggle('active', b.dataset.tab === tab));
  }
  function setTab(name) { tab = name; if (name === 'visitas') neighbors = null; render(); window.scrollTo(0, 0); }
  document.querySelectorAll('.tabbar button').forEach(b =>
    b.addEventListener('click', () => setTab(b.dataset.tab)));
  $('#account-btn').addEventListener('click', openAccount);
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
