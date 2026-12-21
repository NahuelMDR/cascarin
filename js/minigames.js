(function (root) {
  'use strict';
  function overlay(title) {
    const el = document.createElement('div');
    el.className = 'game-overlay';
    el.innerHTML = '<div class="game-top"><strong>' + title + '</strong>' +
      '<span class="game-score"></span>' +
      '<button class="btn small ghost" data-act="pause">Pausa</button>' +
      '<button class="btn small danger" data-act="exit">Salir</button></div>' +
      '<div class="game-stage"></div>' +
      '<div class="game-bottom"><span class="game-hint"></span>' +
      '<button class="btn primary" data-act="again" hidden>Jugar otra vez</button></div>';
    document.body.appendChild(el);
    document.body.classList.add('no-scroll');
    return el;
  }
  function close(el) { el.remove(); document.body.classList.remove('no-scroll'); }

  function stars(onFinish) {
    const el = overlay('⭐ Atrapar estrellas');
    const stage = el.querySelector('.game-stage'), scoreEl = el.querySelector('.game-score');
    const hint = el.querySelector('.game-hint'), again = el.querySelector('[data-act=again]');
    let score = 0, left = 30, paused = false, finished = false, timers = [];
    const later = (fn, ms) => timers.push(setTimeout(fn, ms));
    const every = (fn, ms) => timers.push(setInterval(fn, ms));
    function hud() { scoreEl.textContent = '⭐ ' + score + ' · ⏱ ' + left + 's'; }
    function spawn() {
      if (paused || finished) return;
      const s = document.createElement('button');
      s.className = 'falling-star'; s.textContent = Math.random() < 0.12 ? '🌟' : '⭐';
      s.style.left = (4 + Math.random() * 88) + '%';
      s.style.animationDuration = (1.6 + Math.random() * 1.4) + 's';
      s.setAttribute('aria-label', 'Estrella');
      s.addEventListener('pointerdown', e => {
        e.preventDefault();
        score += s.textContent === '🌟' ? 3 : 1; hud(); s.remove();
      });
      s.addEventListener('animationend', () => s.remove());
      stage.appendChild(s);
    }
    function finish() {
      if (finished) return; finished = true;
      timers.forEach(t => { clearTimeout(t); clearInterval(t); });
      stage.innerHTML = '<div class="game-result">⭐ ' + score + ' estrellas</div>';
      hint.textContent = 'Fin del juego'; again.hidden = false;
      onFinish(score);
    }
    function start() {
      score = 0; left = 30; finished = false; paused = false; again.hidden = true;
      stage.innerHTML = ''; hint.textContent = 'Toca las estrellas antes de que caigan. Las 🌟 valen 3.';
      hud(); every(spawn, 620); spawn();
      every(() => { if (!paused && !finished) { left--; hud(); if (left <= 0) finish(); } }, 1000);
    }
    el.addEventListener('click', e => {
      const act = e.target.dataset && e.target.dataset.act;
      if (act === 'exit') { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); close(el); }
      if (act === 'pause') { paused = !paused; e.target.textContent = paused ? 'Seguir' : 'Pausa';
        stage.classList.toggle('paused', paused); }
      if (act === 'again') { timers.forEach(t => { clearTimeout(t); clearInterval(t); }); timers = []; start(); }
    });
    start();
  }

  function snake(onFinish) {
    const el = overlay('🐍 La serpiente');
    const stage = el.querySelector('.game-stage'), scoreEl = el.querySelector('.game-score');
    const hint = el.querySelector('.game-hint'), again = el.querySelector('[data-act=again]');
    hint.textContent = 'Desliza el dedo para girar. En ordenador: flechas o WASD.';
    const canvas = document.createElement('canvas');
    canvas.className = 'snake-board'; stage.appendChild(canvas);
    const pill = document.createElement('div'); pill.className = 'dir-pill'; stage.appendChild(pill);
    const N = 18, ctx = canvas.getContext('2d');
    let cells, dir, nextDir, apple, score, speed, timer = null, paused = false, finished = false;
    function resize() {
      const size = Math.min(stage.clientWidth, stage.clientHeight) - 8;
      canvas.width = canvas.height = Math.max(240, size);
      draw();
    }
    function placeApple() {
      do { apple = { x: Math.floor(Math.random() * N), y: Math.floor(Math.random() * N) }; }
      while (cells.some(c => c.x === apple.x && c.y === apple.y));
    }
    function hud() { scoreEl.textContent = '🍎 ' + score; }
    function draw() {
      const s = canvas.width / N;
      ctx.fillStyle = '#dff5d8'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#cdeec2';
      for (let x = 0; x < N; x++) for (let y = 0; y < N; y++)
        if ((x + y) % 2 === 0) ctx.fillRect(x * s, y * s, s, s);
      ctx.font = (s * 0.95) + 'px serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🍎', apple.x * s + s / 2, apple.y * s + s / 2 + 1);
      cells.forEach((c, i) => {
        ctx.fillStyle = i === 0 ? '#2f9e6e' : '#57c785';
        const r = s * 0.42;
        ctx.beginPath(); ctx.arc(c.x * s + s / 2, c.y * s + s / 2, r, 0, Math.PI * 2); ctx.fill();
        if (i === 0) {
          ctx.fillStyle = '#fff';
          ctx.beginPath(); ctx.arc(c.x * s + s * 0.38, c.y * s + s * 0.42, s * 0.1, 0, Math.PI * 2);
          ctx.arc(c.x * s + s * 0.62, c.y * s + s * 0.42, s * 0.1, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#17301f';
          ctx.beginPath(); ctx.arc(c.x * s + s * 0.38, c.y * s + s * 0.42, s * 0.05, 0, Math.PI * 2);
          ctx.arc(c.x * s + s * 0.62, c.y * s + s * 0.42, s * 0.05, 0, Math.PI * 2); ctx.fill();
        }
      });
    }
    function finish() {
      finished = true; clearInterval(timer);
      hint.textContent = 'Fin: ' + score + ' manzanas 🍎'; again.hidden = false;
      onFinish(score);
    }
    function step() {
      if (paused || finished) return;
      dir = nextDir;
      const head = { x: cells[0].x + dir.x, y: cells[0].y + dir.y };
      if (head.x < 0 || head.y < 0 || head.x >= N || head.y >= N ||
          cells.some(c => c.x === head.x && c.y === head.y)) return finish();
      cells.unshift(head);
      if (head.x === apple.x && head.y === apple.y) {
        score++; hud(); placeApple();
        if (score % 4 === 0 && speed > 85) { speed -= 12; clearInterval(timer); timer = setInterval(step, speed); }
      } else cells.pop();
      draw();
    }
    function turn(x, y, label) {
      if (finished) return;
      if (dir.x === -x && dir.y === -y) return; // no girar 180°
      nextDir = { x, y };
      pill.textContent = label; pill.classList.add('show');
      setTimeout(() => pill.classList.remove('show'), 450);
    }
    function start() {
      cells = [{ x: 9, y: 9 }, { x: 8, y: 9 }, { x: 7, y: 9 }];
      dir = nextDir = { x: 1, y: 0 }; score = 0; speed = 170;
      paused = false; finished = false; again.hidden = true;
      hint.textContent = 'Desliza el dedo para girar. En ordenador: flechas o WASD.';
      placeApple(); hud(); resize();
      clearInterval(timer); timer = setInterval(step, speed);
    }
    // Gestos: gira al mover el dedo unos milímetros, sin esperar a levantarlo,
    // y permite encadenar dos giros en el mismo trazo.
    let touch = null;
    el.addEventListener('touchstart', e => {
      const t = e.changedTouches[0]; touch = { x: t.clientX, y: t.clientY };
    }, { passive: true });
    el.addEventListener('touchmove', e => {
      e.preventDefault();
      if (!touch) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touch.x, dy = t.clientY - touch.y;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
      if (Math.abs(dx) > Math.abs(dy)) turn(dx > 0 ? 1 : -1, 0, dx > 0 ? '→' : '←');
      else turn(0, dy > 0 ? 1 : -1, dy > 0 ? '↓' : '↑');
      touch = { x: t.clientX, y: t.clientY };
    }, { passive: false });
    function onKey(e) {
      const k = e.key.toLowerCase();
      if (k === 'arrowup' || k === 'w') turn(0, -1, '↑');
      else if (k === 'arrowdown' || k === 's') turn(0, 1, '↓');
      else if (k === 'arrowleft' || k === 'a') turn(-1, 0, '←');
      else if (k === 'arrowright' || k === 'd') turn(1, 0, '→');
      else return;
      e.preventDefault();
    }
    document.addEventListener('keydown', onKey);
    el.addEventListener('click', e => {
      const act = e.target.dataset && e.target.dataset.act;
      if (act === 'exit') { clearInterval(timer); document.removeEventListener('keydown', onKey); close(el); }
      if (act === 'pause') { paused = !paused; e.target.textContent = paused ? 'Seguir' : 'Pausa'; }
      if (act === 'again') start();
    });
    window.addEventListener('resize', resize);
    start();
  }
  root.CascarinGames = { stars, snake };
})(typeof self !== 'undefined' ? self : this);
