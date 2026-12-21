(function (root) {
  'use strict';
  const LOCAL_KEY = 'cascarin-partida-v1';
  const VISITS_KEY = 'cascarin-visitas-locales-v1';
  // Gestos sociales simulados en modo local (vecinos de ejemplo), con los
  // mismos topes diarios que aplica el servidor. Clave versionada nueva.
  const SOCIAL_KEY = 'cascarin-social-local-v1';
  // Ids cerrados de gestos: deben coincidir con supabase/schema.sql y con el
  // catálogo del cliente (data.js). Sin texto libre entre jugadores.
  const STICKER_IDS = ['sello-brote', 'sello-sol', 'sello-corazon', 'sello-estrella', 'sello-flor', 'sello-luna', 'sello-arcoiris', 'sello-hoja'];
  const GIFT_IDS = ['ramito', 'galleta-casera', 'concha', 'piedra-pintada', 'tarrito-miel', 'pluma', 'semilla-sorpresa', 'postal'];
  const USEFUL_KINDS = ['regar', 'snack'];
  const REPORT_REASONS = ['apodo', 'comportamiento', 'otro'];
  // Topes diarios (Europe/Madrid), espejo de los del servidor.
  const LIMITS = { giftsPerDay: 5, caressesPerDay: 10, rewardedUsefulPerDay: 3 };
  const REASON_MESSAGES = {
    'sin-sesion': 'Entra con Google para hacerlo de verdad.',
    'uno-mismo': 'No puedes hacerlo contigo mismo.',
    'no-disponible': 'Ese cascarín no recibe visitas ahora mismo.',
    'no-permitido': 'Ese gesto no está permitido.',
    'ya-hoy': 'Ya lo has hecho hoy con este cascarín. Vuelve mañana.',
    'tope-dia': 'Ya has llegado al tope de hoy. Vuelve mañana.'
  };
  const cfg = root.CASCARIN_CONFIG || {};
  const configured = /^https:\/\/.+\.supabase\.co$/.test(cfg.SUPABASE_URL || '') &&
    cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.startsWith('PON_AQUI');
  let client = null, user = null, remoteVersion = 0, syncState = configured ? 'sin-sesion' : 'local';
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(status()); } catch (e) {} });
  const logic = () => root.TamaLogic || {};
  function status() {
    return { configured, user, syncState,
      label: !configured ? 'Modo local (sin Supabase configurado)'
        : !user ? 'Sin sesión: entra con Google para sincronizar'
        : syncState === 'sincronizado' ? 'Sincronizado con tu cuenta'
        : syncState === 'guardando' ? 'Guardando…'
        : syncState === 'conflicto' ? 'Había una partida más nueva en otro dispositivo'
        : 'Sesión iniciada' };
  }
  function loadLocal() {
    try { const raw = localStorage.getItem(LOCAL_KEY); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }
  function saveLocal(state) {
    try { localStorage.setItem(LOCAL_KEY, JSON.stringify(state)); } catch (e) {}
  }
  async function init() {
    if (!configured || !root.supabase) { syncState = 'local'; emit(); return status(); }
    client = root.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY);
    const { data } = await client.auth.getSession();
    user = data && data.session ? data.session.user : null;
    syncState = user ? 'sesion' : 'sin-sesion';
    client.auth.onAuthStateChange((_e, session) => {
      user = session ? session.user : null;
      syncState = user ? 'sesion' : 'sin-sesion'; emit();
    });
    emit(); return status();
  }
  async function signInGoogle() {
    if (!client) return { ok: false, msg: 'Supabase aún no está configurado.' };
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: location.origin + location.pathname }
    });
    return error ? { ok: false, msg: error.message } : { ok: true };
  }
  async function signOut() { if (client) await client.auth.signOut(); user = null; remoteVersion = 0; emit(); }
  // Descarga la partida remota. Devuelve {state, version} o null.
  async function pullRemote() {
    if (!client || !user) return null;
    const { data, error } = await client.from('game_saves')
      .select('state,version,updated_at').eq('user_id', user.id).maybeSingle();
    if (error || !data) return null;
    remoteVersion = data.version;
    return { state: data.state, version: data.version, updatedAt: data.updated_at };
  }
  // Sube con control de versión: si otro dispositivo guardó antes, no pisa.
  // El perfil público se sube después y su fallo NO rompe el guardado de la
  // partida: pushRemote devuelve ok:true con el resultado en `profile`
  // ({ok:false,msg} si el apodo no pasa la moderación o falla la red) y el
  // perfil se reintenta en el siguiente guardado.
  async function pushRemote(state) {
    if (!client || !user) return { ok: false, reason: 'sin-sesion' };
    syncState = 'guardando'; emit();
    if (remoteVersion === 0) {
      const { data, error } = await client.from('game_saves')
        .insert({ user_id: user.id, state, version: 1 }).select('version').single();
      if (!error) {
        remoteVersion = data.version; syncState = 'sincronizado'; emit();
        return { ok: true, profile: await pushProfileSafe(state) };
      }
      const remote = await pullRemote();
      syncState = 'conflicto'; emit();
      return { ok: false, reason: 'conflicto', remote };
    }
    const next = remoteVersion + 1;
    const { data, error } = await client.from('game_saves')
      .update({ state, version: next }).eq('user_id', user.id).eq('version', remoteVersion)
      .select('version');
    if (error || !data || data.length === 0) {
      const remote = await pullRemote();
      syncState = 'conflicto'; emit();
      return { ok: false, reason: 'conflicto', remote };
    }
    remoteVersion = next; syncState = 'sincronizado'; emit();
    return { ok: true, profile: await pushProfileSafe(state) };
  }
  async function pushProfileSafe(state) {
    try { return await pushProfile(state); }
    catch (e) { return { ok: false, msg: 'No se pudo actualizar tu perfil público.' }; }
  }
  // Normaliza un código de amigo a CAS-XXXX usando la regla de logic.js si
  // está; si no, una equivalente (acepta sin prefijo, espacios y minúsculas).
  function normalizeFriendCode(code) {
    const fn = logic().normalizeFriendCode;
    if (typeof fn === 'function') {
      const out = fn(code);
      const text = typeof out === 'string' ? out : (out && (out.code || out.friendCode)) || '';
      if (text) return String(text).trim().toUpperCase();
    }
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.startsWith('CAS') && clean.length === 7) return 'CAS-' + clean.slice(3);
    if (clean.length === 4) return 'CAS-' + clean;
    return String(code || '').trim().toUpperCase();
  }
  const FRIEND_CODE_RE = /^CAS-[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/;
  // Valida el apodo con la regla de logic.js antes de subirlo. Acepta que
  // validateNickname devuelva {ok,msg}, un booleano o un texto de error.
  function checkNickname(nickname) {
    const fn = logic().validateNickname;
    if (typeof fn !== 'function') return { ok: true };
    const out = fn(nickname);
    if (out === true || out == null || out === '') return { ok: true };
    if (out === false) return { ok: false, msg: 'Ese apodo no está permitido. Prueba con otro.' };
    if (typeof out === 'string') return { ok: false, msg: out };
    if (out.ok) return { ok: true };
    return { ok: false, msg: out.msg || out.message || 'Ese apodo no está permitido. Prueba con otro.' };
  }
  // Sube el perfil público (apodo, código de amigo y foto de la mascota con
  // casa/carcasa si el snapshot las trae). Devuelve {ok,msg?,friendCode?}:
  // friendCode es el definitivo del servidor (lo genera si falta y es
  // inmutable), para que el cliente lo adopte en state.social.friendCode.
  async function pushProfile(state) {
    const nickname = ((state.profile && state.profile.nickname) ||
      (state.pet && state.pet.name) || 'Jugador').trim().slice(0, 24);
    const check = checkNickname(nickname);
    if (!check.ok) return { ok: false, msg: check.msg };
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    const snap = logic().publicSnapshot(state);
    const row = {
      id: user.id,
      nickname,
      is_public: !!(state.profile && state.profile.isPublic),
      pet_snapshot: snap
    };
    const wanted = normalizeFriendCode(
      (state.social && state.social.friendCode) || snap.friendCode || '');
    // Solo se manda si tiene el formato válido; si no, el servidor genera uno.
    if (FRIEND_CODE_RE.test(wanted)) row.friend_code = wanted;
    let { data, error } = await client.from('profiles')
      .upsert(row).select('friend_code').single();
    if (error && row.friend_code) {
      // Base aún sin migrar (sin columna friend_code): reintenta sin código.
      delete row.friend_code;
      ({ data, error } = await client.from('profiles').upsert(row).select('id').single());
    }
    if (error) return { ok: false, msg: error.message || 'No se pudo actualizar tu perfil público.' };
    return { ok: true, friendCode: (data && data.friend_code) || wanted || null };
  }
  function mapNeighbor(p) {
    const snap = p.pet_snapshot || {};
    return {
      id: p.id, nickname: p.nickname, friendCode: p.friend_code || snap.friendCode || null,
      petName: snap.petName, color: snap.color,
      stage: snap.stage, variant: snap.variant,
      level: snap.level, accessory: snap.accessory,
      mood: snap.mood, home: snap.home || null, shell: snap.shell || null,
      favoriteSnack: snap.favoriteSnack || null,
      snapshot: snap
    };
  }
  // Vecinos públicos, sin uno mismo y sin los bloqueados (blockedIds: array o
  // Set de ids que mantiene el estado social local).
  async function listNeighbors(blockedIds) {
    if (!client) return null;
    const blocked = new Set(blockedIds || []);
    let { data, error } = await client.from('profiles')
      .select('id,nickname,friend_code,pet_snapshot,updated_at').eq('is_public', true)
      .order('updated_at', { ascending: false }).limit(30);
    if (error) {
      // Base aún sin migrar (sin columna friend_code): lista sin código.
      ({ data, error } = await client.from('profiles')
        .select('id,nickname,pet_snapshot,updated_at').eq('is_public', true)
        .order('updated_at', { ascending: false }).limit(30));
    }
    if (error || !data) return null;
    return data
      .filter(p => (!user || p.id !== user.id) && !blocked.has(p.id))
      .map(mapNeighbor);
  }
  // Busca un vecino por su código de amigo (búsqueda exacta en servidor).
  async function findByCode(code) {
    const normalized = normalizeFriendCode(code);
    if (!FRIEND_CODE_RE.test(normalized)) {
      return { ok: false, reason: 'formato', msg: 'Ese código no tiene el formato CAS-XXXX.' };
    }
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    const { data, error } = await client.rpc('find_by_code', { code: normalized });
    if (error) return { ok: false, msg: error.message };
    if (!data) return { ok: false, reason: 'no-encontrado', msg: 'No se ha encontrado ningún cascarín con ese código.' };
    return { ok: true, neighbor: mapNeighbor(data), data };
  }
  async function visit(targetId) {
    if (!client || !user) return { ok: false, msg: 'Entra con Google para visitar de verdad.' };
    const { data, error } = await client.rpc('visit_pet', { target: targetId });
    if (error) return { ok: false, msg: error.message };
    return { ok: true, data };
  }
  // Traduce la respuesta {ok,reason,rewarded?} de una RPC social a
  // {ok,reason?,msg,rewarded?,data} con mensaje en castellano.
  function rpcResult(data, error, okMsg) {
    if (error) return { ok: false, msg: error.message };
    const out = (data && typeof data === 'object') ? data : { ok: true };
    if (out.ok) {
      return { ok: true, msg: okMsg, rewarded: !!out.rewarded, data: out };
    }
    return { ok: false, reason: out.reason || null, rewarded: false,
      msg: REASON_MESSAGES[out.reason] || 'No se pudo hacer. Inténtalo otra vez.',
      data: out };
  }
  async function caress(targetId) {
    if (!client || !user) return { ok: false, msg: 'Entra con Google para dejar una caricia de verdad.' };
    const { data, error } = await client.rpc('give_caress', { target: targetId });
    return rpcResult(data, error, 'Caricia dejada 💗');
  }
  // Gestos sociales remotos: action 'sticker' | 'gift' | 'useful'; payload es
  // el id (texto) o {sticker} / {gift} / {kind}. Los topes los aplica el
  // servidor; aquí solo se valida que el id sea de la lista cerrada.
  async function socialRemote(action, targetId, payload) {
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    const item = typeof payload === 'string' ? payload
      : (payload && (payload.sticker || payload.gift || payload.kind || payload.item)) || '';
    if (action === 'sticker') {
      if (!STICKER_IDS.includes(item)) return { ok: false, reason: 'no-permitido', msg: REASON_MESSAGES['no-permitido'] };
      const { data, error } = await client.rpc('leave_sticker', { target: targetId, sticker: item });
      return rpcResult(data, error, 'Pegatina dejada en su libro de visitas.');
    }
    if (action === 'gift') {
      if (!GIFT_IDS.includes(item)) return { ok: false, reason: 'no-permitido', msg: REASON_MESSAGES['no-permitido'] };
      const { data, error } = await client.rpc('send_gift', { target: targetId, gift: item });
      return rpcResult(data, error, 'Regalo dejado. ¡Qué detalle!');
    }
    if (action === 'useful') {
      if (!USEFUL_KINDS.includes(item)) return { ok: false, reason: 'no-permitido', msg: REASON_MESSAGES['no-permitido'] };
      const { data, error } = await client.rpc('useful_visit', { target: targetId, kind: item });
      return rpcResult(data, error, item === 'regar'
        ? 'Has regado su planta. ¡Gracias por la ayuda!'
        : 'Le has dejado un snack. ¡Qué rico!');
    }
    return { ok: false, reason: 'no-permitido', msg: REASON_MESSAGES['no-permitido'] };
  }
  async function blockRemote(targetId) {
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    const { data, error } = await client.rpc('block_profile', { target: targetId });
    return rpcResult(data, error, 'Cascarín bloqueado. No podrá visitarte ni dejarte gestos.');
  }
  async function unblockRemote(targetId) {
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    const { data, error } = await client.rpc('unblock_profile', { target: targetId });
    return rpcResult(data, error, 'Cascarín desbloqueado.');
  }
  async function reportRemote(targetId, reason) {
    if (!REPORT_REASONS.includes(reason)) {
      return { ok: false, reason: 'no-permitido', msg: 'Elige un motivo de denuncia.' };
    }
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    const { data, error } = await client.rpc('report_profile', { target: targetId, reason });
    return rpcResult(data, error, 'Denuncia enviada. Gracias por cuidar el vecindario.');
  }
  // Libro de visitas propio: gestos recibidos (sin correos; visitor_id solo
  // para poder bloquear/denunciar desde el libro).
  async function guestbookRemote() {
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'], items: [] };
    const { data, error } = await client.rpc('my_guestbook');
    if (error) return { ok: false, msg: error.message, items: [] };
    return { ok: true, items: Array.isArray(data) ? data : [] };
  }
  // ── Modo local: gestos simulados con los mismos topes ─────────────────────
  function todayKey() {
    const fn = logic().dayKey;
    if (typeof fn === 'function') return fn(Date.now());
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid',
      year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  }
  function localSocial() {
    const today = todayKey();
    let saved = null;
    try { saved = JSON.parse(localStorage.getItem(SOCIAL_KEY) || 'null'); } catch (e) {}
    if (!saved || saved.day !== today) {
      // Nuevo día: se reinician los gestos; los bloqueos se conservan.
      saved = { day: today, stickers: {}, gifts: {}, giftsSent: 0,
        useful: {}, usefulDone: 0, caresses: {}, caressesSent: 0,
        reports: {}, blocked: (saved && saved.blocked) || {} };
    }
    return saved;
  }
  function saveLocalSocial(social) {
    try { localStorage.setItem(SOCIAL_KEY, JSON.stringify(social)); } catch (e) {}
  }
  // Visitas de ejemplo en modo local, con enfriamiento diario en este navegador.
  function localVisits() {
    try { return JSON.parse(localStorage.getItem(VISITS_KEY) || '{}'); } catch (e) { return {}; }
  }
  // Gesto local simulado para vecinos de ejemplo. action: 'sticker' | 'gift'
  // | 'useful' | 'caress' | 'block' | 'unblock' | 'report'; payload como en
  // socialRemote (en 'report', el motivo). Devuelve {ok,msg,reason?,rewarded?}
  // con los mismos topes que el servidor: 1 por anfitrión y día, 5 regalos,
  // 10 caricias y recompensa solo en las 3 primeras visitas útiles.
  function localGesture(action, targetId, payload) {
    const item = typeof payload === 'string' ? payload
      : (payload && (payload.sticker || payload.gift || payload.kind ||
                     payload.reason || payload.item)) || '';
    const social = localSocial();
    const done = (ok, msg, extra) => Object.assign({ ok, msg }, extra || {});
    if (action === 'block') {
      social.blocked[targetId] = true; saveLocalSocial(social);
      return done(true, 'Cascarín bloqueado. No podrá visitarte ni dejarte gestos.');
    }
    if (action === 'unblock') {
      delete social.blocked[targetId]; saveLocalSocial(social);
      return done(true, 'Cascarín desbloqueado.');
    }
    if (social.blocked[targetId]) {
      return done(false, 'Has bloqueado a este cascarín.', { reason: 'bloqueado' });
    }
    if (action === 'sticker') {
      if (!STICKER_IDS.includes(item)) return done(false, REASON_MESSAGES['no-permitido'], { reason: 'no-permitido' });
      if (social.stickers[targetId]) return done(false, 'Ya le has dejado una pegatina hoy. Vuelve mañana.', { reason: 'ya-hoy' });
      social.stickers[targetId] = item; saveLocalSocial(social);
      return done(true, 'Pegatina dejada en su libro de visitas. (ejemplo local)');
    }
    if (action === 'gift') {
      if (!GIFT_IDS.includes(item)) return done(false, REASON_MESSAGES['no-permitido'], { reason: 'no-permitido' });
      if (social.gifts[targetId]) return done(false, 'Ya le has dejado un regalo hoy. Vuelve mañana.', { reason: 'ya-hoy' });
      if (social.giftsSent >= LIMITS.giftsPerDay) return done(false, 'Ya has dejado tus 5 regalos de hoy. Vuelve mañana.', { reason: 'tope-dia' });
      social.gifts[targetId] = item; social.giftsSent += 1; saveLocalSocial(social);
      return done(true, 'Regalo dejado. ¡Qué detalle! (ejemplo local)');
    }
    if (action === 'useful') {
      if (!USEFUL_KINDS.includes(item)) return done(false, REASON_MESSAGES['no-permitido'], { reason: 'no-permitido' });
      if (social.useful[targetId]) return done(false, 'Ya le has echado una mano hoy. Vuelve mañana.', { reason: 'ya-hoy', rewarded: false });
      const rewarded = social.usefulDone < LIMITS.rewardedUsefulPerDay;
      social.useful[targetId] = item; social.usefulDone += 1; saveLocalSocial(social);
      return done(true, (item === 'regar'
        ? 'Has regado su planta. ¡Gracias por la ayuda!'
        : 'Le has dejado un snack. ¡Qué rico!') + ' (ejemplo local)', { rewarded });
    }
    if (action === 'caress' || action === 'caricia') {
      const legacy = localVisits();
      if (social.caresses[targetId] || legacy[targetId] === social.day) {
        return done(false, 'Ya le has hecho una caricia hoy. Vuelve mañana.', { reason: 'ya-hoy' });
      }
      if (social.caressesSent >= LIMITS.caressesPerDay) {
        return done(false, 'Ya has dejado tus 10 caricias de hoy. Vuelve mañana.', { reason: 'tope-dia' });
      }
      social.caresses[targetId] = true; social.caressesSent += 1;
      saveLocalSocial(social);
      legacy[targetId] = social.day;
      try { localStorage.setItem(VISITS_KEY, JSON.stringify(legacy)); } catch (e) {}
      return done(true, 'Caricia dejada 💗 (ejemplo local)');
    }
    if (action === 'report') {
      if (!REPORT_REASONS.includes(item)) return done(false, 'Elige un motivo de denuncia.', { reason: 'no-permitido' });
      if (social.reports[targetId]) return done(false, 'Ya has denunciado a este cascarín hoy.', { reason: 'ya-hoy' });
      social.reports[targetId] = item; saveLocalSocial(social);
      return done(true, 'Denuncia enviada. Gracias por cuidar el vecindario. (ejemplo local)');
    }
    return done(false, REASON_MESSAGES['no-permitido'], { reason: 'no-permitido' });
  }
  // Compatible con la app actual: caricia local con enfriamiento diario.
  function localCaress(id) {
    return localGesture('caress', id);
  }
  root.CascarinStorage = { status, init, loadLocal, saveLocal, signInGoogle, signOut,
    pullRemote, pushRemote, pushProfile, listNeighbors, findByCode, visit, caress,
    socialRemote, blockRemote, unblockRemote, reportRemote, guestbookRemote,
    localGesture, localCaress, normalizeFriendCode,
    STICKER_IDS, GIFT_IDS, USEFUL_KINDS, REPORT_REASONS, LIMITS,
    onStatus: fn => listeners.push(fn) };
})(typeof self !== 'undefined' ? self : this);
