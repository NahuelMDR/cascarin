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
  const USEFUL_KINDS = ['regar', 'snack', 'ordenar', 'jugar'];
  // B1.1: regalos de verdad y ayudas. Listas cerradas espejo de data.js.
  const GIFT_KINDS = ['decor', 'semilla', 'comida'];
  const GIFT_PHRASE_IDS = ['frase-carino', 'frase-suerte', 'frase-gracias',
    'frase-alegria', 'frase-pensando', 'frase-sin-motivo'];
  // RPC reales de B1.1 en supabase/schema.sql (contrato cliente↔servidor):
  //   enviar_regalo(destinatario uuid, tipo text, item_id text,
  //     cantidad integer, frase_id text, comprado boolean) -> jsonb
  //     tipo: decoracion|semilla|comida; cantidad siempre 1. El servidor
  //     descuenta del inventario o cobra las monedas sobre la partida
  //     GUARDADA y devuelve {ok, motivo, mensaje, regalo_id,
  //     precio_pagado, enviados_hoy, restantes_hoy, partida,
  //     version_partida}. Topes: 3/día y 1 por amigo/día, con bloqueos.
  //   aceptar_regalo(regalo_id bigint) -> jsonb: suma al inventario en
  //     servidor una sola vez y devuelve {ok, motivo, mensaje, tipo,
  //     item_id, frase_id, partida, version_partida}.
  //   bandeja_regalos() -> jsonb [{regalo_id, remitente_id,
  //     apodo_remitente, tipo, item_id, cantidad, frase_id, comprado,
  //     dia, creado_en}]
  //   ayudar_en_visita(anfitrion uuid, accion text) -> jsonb
  //     accion: regar_huerto|snack|ordenar_rincon|jugar. Aplica el efecto
  //     al anfitrión y suma las 8 monedas AL VISITANTE en servidor solo
  //     en las 3 primeras ayudas del día; devuelve {ok, mensaje, accion,
  //     toca_recompensa, recompensa_monedas, rewarded, ayudas_hoy,
  //     efecto, partida, version_partida} (partida y versión solo si
  //     tocó recompensa; si no, vienen a null).
  // Clave del contrato: hay que sincronizar (push) ANTES de
  // enviar/aceptar/ayudar, porque el servidor opera sobre la partida
  // guardada, y después adoptar {partida, version_partida} antes de
  // seguir guardando, porque la RPC sube la versión. Con sesión remota
  // el cliente NO descuenta, cobra ni suma localmente: lo hace el
  // servidor. app.js sigue ese orden; esta capa solo traduce.
  const RPC = {
    sendRealGift: 'enviar_regalo',
    giftInbox: 'bandeja_regalos',
    acceptGift: 'aceptar_regalo',
    helpVisit: 'ayudar_en_visita'
  };
  // El cliente llama «decor» a la decoración y «regar»/«ordenar» a dos
  // ayudas; el servidor usa los nombres canónicos de la derecha.
  const GIFT_KIND_TO_SERVER = { decor: 'decoracion', semilla: 'semilla', comida: 'comida' };
  const GIFT_KIND_FROM_SERVER = { decoracion: 'decor', decor: 'decor', semilla: 'semilla', comida: 'comida' };
  const HELP_TO_SERVER = { regar: 'regar_huerto', snack: 'snack', ordenar: 'ordenar_rincon', jugar: 'jugar' };
  const REPORT_REASONS = ['apodo', 'comportamiento', 'otro'];
  // Topes diarios (Europe/Madrid), espejo de los del servidor.
  const LIMITS = { giftsPerDay: 5, realGiftsPerDay: 3, caressesPerDay: 10, rewardedUsefulPerDay: 3 };
  const REASON_MESSAGES = {
    'sin-sesion': 'Entra con Google para hacerlo de verdad.',
    'uno-mismo': 'No puedes hacerlo contigo mismo.',
    'no-disponible': 'Ese cascarín no recibe visitas ahora mismo.',
    'no-permitido': 'Ese gesto no está permitido.',
    'ya-hoy': 'Ya lo has hecho hoy con este cascarín. Vuelve mañana.',
    'tope-dia': 'Ya has llegado al tope de hoy. Vuelve mañana.',
    'cantidad-no-valida': 'Solo se puede regalar una cosa cada vez.',
    'no-se-puede-comprar': 'Eso no se puede comprar para regalar; sale de tu inventario.',
    'sin-inventario': 'No tienes eso en tu inventario.',
    'sin-monedas': 'No tienes monedas suficientes para comprarlo.',
    'sin-partida': 'Primero sincroniza tu partida y vuelve a intentarlo.',
    'no-encontrado': 'Ese regalo ya no está en tu bandeja.',
    'ya-aceptado': 'Ese regalo ya lo habías aceptado.',
    'inventario-lleno': 'Tu inventario está llenísimo de eso.',
    'bloqueado': 'Has bloqueado a este cascarín.',
    'formato': 'Ese código no tiene el formato CAS-XXXX.',
    'rpc': 'No se pudo hacer. Inténtalo otra vez en un rato.'
  };
  const cfg = root.CASCARIN_CONFIG || {};
  const configured = /^https:\/\/.+\.supabase\.co$/.test(cfg.SUPABASE_URL || '') &&
    cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.startsWith('PON_AQUI');
  let client = null, user = null, remoteVersion = 0, syncState = configured ? 'sin-sesion' : 'local';
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(status()); } catch (e) {} });
  const logic = () => root.TamaLogic || {};
  function status() {
    return { configured, user, syncState, remoteVersion,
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
    return error ? { ok: false, msg: 'No se pudo entrar con Google. Inténtalo otra vez.' } : { ok: true };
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
  // Adopta la versión que devuelve una RPC B1.1 (version_partida) para
  // que el siguiente guardado no choque ni pise lo que hizo el servidor.
  // Solo mueve el contador: la partida la adopta app.js con normalize().
  function adoptRemoteVersion(version) {
    const n = Number(version);
    if (!Number.isInteger(n) || n < 0) return false;
    remoteVersion = n;
    syncState = 'sincronizado';
    emit();
    return true;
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
    if (error) return { ok: false, msg: 'No se pudo actualizar tu perfil público.' };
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
      plantThirsty: !!snap.plantThirsty,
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
    if (error) return { ok: false, reason: 'rpc', msg: REASON_MESSAGES.rpc };
    if (!data) return { ok: false, reason: 'no-encontrado', msg: 'No se ha encontrado ningún cascarín con ese código.' };
    return { ok: true, neighbor: mapNeighbor(data), data };
  }
  async function visit(targetId) {
    if (!client || !user) return { ok: false, msg: 'Entra con Google para visitar de verdad.' };
    const { data, error } = await client.rpc('visit_pet', { target: targetId });
    if (error) return { ok: false, reason: 'rpc', msg: REASON_MESSAGES.rpc };
    return { ok: true, data };
  }
  // Traduce la respuesta de una RPC social a un resultado uniforme.
  // Entiende el contrato B1 ({ok, reason, rewarded}) y el B1.1
  // ({ok, motivo, mensaje, toca_recompensa, partida, version_partida…}):
  // el mensaje en castellano del servidor manda si viene; si no, se
  // traduce el motivo. Expone partida/versionPartida para que app.js
  // adopte el estado que dejó el servidor antes de seguir guardando.
  function rpcResult(data, error, okMsg) {
    if (error) return { ok: false, reason: 'rpc', rewarded: false, msg: REASON_MESSAGES.rpc };
    const out = (data && typeof data === 'object' && !Array.isArray(data)) ? data : { ok: true };
    const reason = out.motivo || out.reason || null;
    const rewarded = !!(out.toca_recompensa != null ? out.toca_recompensa : out.rewarded);
    const base = {
      ok: !!out.ok,
      reason: out.ok ? null : reason,
      rewarded: out.ok ? rewarded : false,
      tocaRecompensa: out.ok ? rewarded : false,
      recompensaMonedas: Number(out.recompensa_monedas) || 0,
      partida: out.partida || null,
      versionPartida: out.version_partida != null ? out.version_partida : null,
      regaloId: out.regalo_id != null ? String(out.regalo_id) : null,
      precioPagado: out.precio_pagado != null ? out.precio_pagado : null,
      enviadosHoy: out.enviados_hoy != null ? out.enviados_hoy : null,
      restantesHoy: out.restantes_hoy != null ? out.restantes_hoy : null,
      ayudasHoy: out.ayudas_hoy != null ? out.ayudas_hoy : null,
      accion: out.accion || null,
      efecto: out.efecto || null,
      kind: GIFT_KIND_FROM_SERVER[out.tipo] || null,
      itemId: out.item_id || null,
      phraseId: out.frase_id || null,
      data: out
    };
    if (out.ok) {
      // La RPC subió la versión de la partida guardada: se adopta ya,
      // antes de que cualquier guardado pendiente pueda pisarla.
      if (base.versionPartida != null) adoptRemoteVersion(base.versionPartida);
      return Object.assign(base, { msg: out.mensaje || okMsg });
    }
    return Object.assign(base, {
      msg: out.mensaje || REASON_MESSAGES[reason] ||
        'No se pudo hacer. Inténtalo otra vez.'
    });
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
    if (action === 'useful' || action === 'help') {
      return helpRemote(targetId, item);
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
    if (error) return { ok: false, reason: 'rpc', msg: 'No se pudo mirar tu libro de visitas.', items: [] };
    return { ok: true, items: Array.isArray(data) ? data : [] };
  }
  // ── B1.1: regalos de verdad y ayudas (RPC reales de arriba) ─────────────
  // El servidor aplica topes (3 regalos/día, 1 por amigo, 1 ayuda por
  // anfitrión y recompensa solo en las 3 primeras) y bloqueos, y es
  // quien descuenta/cobra/suma sobre la partida guardada. Aquí solo se
  // valida la lista cerrada y se traducen nombres y respuesta; el orden
  // sincronizar-antes / adoptar-después lo lleva app.js.
  async function sendRealGiftRemote(targetId, gift) {
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    const g = gift || {};
    if (!GIFT_KINDS.includes(g.kind) || !g.itemId || !GIFT_PHRASE_IDS.includes(g.phraseId)) {
      return { ok: false, reason: 'no-permitido', msg: REASON_MESSAGES['no-permitido'] };
    }
    const { data, error } = await client.rpc(RPC.sendRealGift, {
      destinatario: targetId,
      tipo: GIFT_KIND_TO_SERVER[g.kind],
      item_id: g.itemId,
      cantidad: 1,
      frase_id: g.phraseId,
      comprado: !!g.buy
    });
    if (error) return { ok: false, reason: 'rpc', msg: 'No se pudo enviar el regalo. Inténtalo otra vez en un rato.' };
    return rpcResult(data, null, 'Regalo enviado. ¡Qué detalle!');
  }
  // Bandeja propia mapeada al formato del cliente: regalo_id -> id
  // (texto, para el DOM y la lógica), apodo_remitente -> fromName,
  // tipo decoracion -> kind decor, creado_en -> at.
  async function giftInboxRemote() {
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'], items: [] };
    const { data, error } = await client.rpc(RPC.giftInbox);
    if (error) return { ok: false, reason: 'rpc', msg: 'No se pudo mirar tu bandeja de regalos.', items: [] };
    const rows = Array.isArray(data) ? data : [];
    const items = rows.map(r => {
      const at = r.creado_en ? new Date(r.creado_en).getTime() : NaN;
      return {
        id: r.regalo_id != null ? String(r.regalo_id) : '',
        fromId: r.remitente_id || '',
        fromName: r.apodo_remitente || 'Un vecino',
        kind: GIFT_KIND_FROM_SERVER[r.tipo] || null,
        itemId: r.item_id || null,
        cantidad: Number(r.cantidad) || 1,
        phraseId: GIFT_PHRASE_IDS.includes(r.frase_id) ? r.frase_id : GIFT_PHRASE_IDS[0],
        comprado: !!r.comprado,
        dia: r.dia || null,
        at: Number.isFinite(at) ? at : Date.now()
      };
    }).filter(r => r.id && GIFT_KINDS.includes(r.kind) && r.itemId);
    return { ok: true, items };
  }
  async function acceptGiftRemote(giftId) {
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    // regalo_id es bigint en el servidor: los ids locales de ejemplo
    // («ejemplo-…») no existen allí y no deben llegar a la RPC.
    const id = Number(giftId);
    if (!Number.isInteger(id) || id <= 0) {
      return { ok: false, reason: 'no-encontrado', msg: REASON_MESSAGES['no-encontrado'] };
    }
    const { data, error } = await client.rpc(RPC.acceptGift, { regalo_id: id });
    if (error) return { ok: false, reason: 'rpc', msg: 'No se pudo aceptar el regalo. Inténtalo otra vez en un rato.' };
    return rpcResult(data, null, 'Regalo guardado en tu inventario.');
  }
  const HELP_MESSAGES = {
    regar: 'Has regado su huerto. ¡Gracias por la ayuda!',
    snack: 'Le has dejado un snack. ¡Qué rico!',
    ordenar: 'Has ordenado su rincón. ¡Queda reluciente!',
    jugar: 'Habéis jugado un rato. ¡Qué bien lo ha pasado!'
  };
  async function helpRemote(targetId, kind) {
    if (!client || !user) return { ok: false, reason: 'sin-sesion', msg: REASON_MESSAGES['sin-sesion'] };
    if (!USEFUL_KINDS.includes(kind)) return { ok: false, reason: 'no-permitido', msg: REASON_MESSAGES['no-permitido'] };
    const { data, error } = await client.rpc(RPC.helpVisit, {
      anfitrion: targetId, accion: HELP_TO_SERVER[kind]
    });
    if (error) return { ok: false, reason: 'rpc', msg: 'No se pudo echar una mano. Inténtalo otra vez en un rato.' };
    return rpcResult(data, null, HELP_MESSAGES[kind]);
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
      return done(true, HELP_MESSAGES[item] + ' (ejemplo local)', { rewarded });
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
    pullRemote, pushRemote, pushProfile, adoptRemoteVersion,
    listNeighbors, findByCode, visit, caress,
    socialRemote, blockRemote, unblockRemote, reportRemote, guestbookRemote,
    sendRealGiftRemote, giftInboxRemote, acceptGiftRemote, helpRemote, RPC,
    GIFT_KIND_TO_SERVER, GIFT_KIND_FROM_SERVER, HELP_TO_SERVER,
    localGesture, localCaress, normalizeFriendCode,
    STICKER_IDS, GIFT_IDS, USEFUL_KINDS, GIFT_KINDS, GIFT_PHRASE_IDS, REPORT_REASONS, LIMITS,
    onStatus: fn => listeners.push(fn) };
})(typeof self !== 'undefined' ? self : this);
