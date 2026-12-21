(function (root) {
  'use strict';
  const LOCAL_KEY = 'cascarin-partida-v1';
  const VISITS_KEY = 'cascarin-visitas-locales-v1';
  const cfg = root.CASCARIN_CONFIG || {};
  const configured = /^https:\/\/.+\.supabase\.co$/.test(cfg.SUPABASE_URL || '') &&
    cfg.SUPABASE_ANON_KEY && !cfg.SUPABASE_ANON_KEY.startsWith('PON_AQUI');
  let client = null, user = null, remoteVersion = 0, syncState = configured ? 'sin-sesion' : 'local';
  const listeners = [];
  const emit = () => listeners.forEach(fn => { try { fn(status()); } catch (e) {} });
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
  async function pushRemote(state) {
    if (!client || !user) return { ok: false, reason: 'sin-sesion' };
    syncState = 'guardando'; emit();
    if (remoteVersion === 0) {
      const { data, error } = await client.from('game_saves')
        .insert({ user_id: user.id, state, version: 1 }).select('version').single();
      if (!error) { remoteVersion = data.version; syncState = 'sincronizado'; emit(); await pushProfile(state); return { ok: true }; }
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
    await pushProfile(state);
    return { ok: true };
  }
  async function pushProfile(state) {
    if (!client || !user) return;
    const snap = root.TamaLogic.publicSnapshot(state);
    await client.from('profiles').upsert({
      id: user.id,
      nickname: (state.profile.nickname || state.pet.name || 'Jugador').slice(0, 24),
      is_public: !!state.profile.isPublic,
      pet_snapshot: snap
    });
  }
  async function listNeighbors() {
    if (!client) return null;
    const { data, error } = await client.from('profiles')
      .select('id,nickname,pet_snapshot,updated_at').eq('is_public', true)
      .order('updated_at', { ascending: false }).limit(30);
    if (error) return null;
    return data.filter(p => !user || p.id !== user.id).map(p => ({
      id: p.id, nickname: p.nickname,
      petName: p.pet_snapshot.petName, color: p.pet_snapshot.color,
      stage: p.pet_snapshot.stage, variant: p.pet_snapshot.variant,
      level: p.pet_snapshot.level, accessory: p.pet_snapshot.accessory,
      mood: p.pet_snapshot.mood
    }));
  }
  async function visit(targetId) {
    if (!client || !user) return { ok: false, msg: 'Entra con Google para visitar de verdad.' };
    const { data, error } = await client.rpc('visit_pet', { target: targetId });
    if (error) return { ok: false, msg: error.message };
    return { ok: true, data };
  }
  async function caress(targetId) {
    if (!client || !user) return { ok: false, msg: 'Entra con Google para dejar una caricia de verdad.' };
    const { data, error } = await client.rpc('give_caress', { target: targetId });
    if (error) return { ok: false, msg: error.message };
    return { ok: true, data };
  }
  // Visitas de ejemplo en modo local, con enfriamiento diario en este navegador.
  function localVisits() {
    try { return JSON.parse(localStorage.getItem(VISITS_KEY) || '{}'); } catch (e) { return {}; }
  }
  function localCaress(id) {
    const today = root.TamaLogic.dayKey(Date.now());
    const v = localVisits();
    if (v[id] === today) return { ok: false, msg: 'Ya le has hecho una caricia hoy. Vuelve mañana.' };
    v[id] = today;
    try { localStorage.setItem(VISITS_KEY, JSON.stringify(v)); } catch (e) {}
    return { ok: true, msg: 'Caricia dejada 💗 (ejemplo local)' };
  }
  root.CascarinStorage = { status, init, loadLocal, saveLocal, signInGoogle, signOut,
    pullRemote, pushRemote, listNeighbors, visit, caress, localCaress,
    onStatus: fn => listeners.push(fn) };
})(typeof self !== 'undefined' ? self : this);
