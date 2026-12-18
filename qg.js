// Connexion et base de données du QG ESM (Firebase).
// La page principale demande ses outils via window.claude.use('db' | 'user' | 'assets') :
// ce fichier fournit la même interface, branchée sur Firebase.
(function(){
  const cfg = window.QG_FIREBASE || {};
  const configured = cfg.apiKey && cfg.apiKey !== 'A_REMPLIR';
  let ready, resolveReady;
  ready = new Promise(r => { resolveReady = r; });
  window.claude = { use: async name => {
    const s = await ready;
    if (!s) return null;
    if (name === 'db') return s.db;
    if (name === 'user') return s.user;
    return null; // pas de dépôt de fichiers : on colle des liens Drive ou Canva
  }};
  if (!configured || !window.firebase) { resolveReady(null); return; }

  firebase.initializeApp(cfg);
  const auth = firebase.auth(), db = firebase.firestore();
  try { db.settings({ ignoreUndefinedProperties: true, merge: true }); } catch (e) {}

  const css = `
  #gate{position:fixed;inset:0;z-index:1000;background:#fff;color:#141414;display:flex;align-items:center;justify-content:center;padding:24px;font:16px/1.5 Archivo,system-ui,sans-serif}
  #gate .box{max-width:420px;width:100%;border-top:4px solid #141414;padding-top:20px}
  #gate h1{font:400 34px/1.05 'Archivo Black',Archivo,sans-serif;text-transform:uppercase;margin:0 0 10px}
  #gate h1 span{background:#FFE600;padding:0 4px}
  #gate p{margin:0 0 14px;color:#444}
  #gate label{display:block;font-weight:700;margin:12px 0 4px}
  #gate input{width:100%;box-sizing:border-box;font:inherit;min-height:46px;padding:0 12px;border:2px solid #141414;border-radius:8px;background:#fff}
  #gate button{font:700 16px Archivo,sans-serif;min-height:48px;width:100%;margin-top:16px;border:2px solid #141414;border-radius:8px;background:#FFE600;color:#141414;cursor:pointer}
  #gate button.plain{background:#fff;font-size:14px;min-height:40px}
  #gate .err{color:#b00020;font-weight:700;min-height:1.5em;margin-top:10px}
  #qg-out{position:fixed;right:10px;bottom:10px;z-index:50;font:600 13px Archivo,sans-serif;background:#fff;border:2px solid #141414;border-radius:8px;padding:6px 10px;cursor:pointer}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const gate = document.createElement('div'); gate.id = 'gate'; gate.innerHTML = '<div class="box"></div>';
  const box = gate.firstChild;
  const show = html => { box.innerHTML = html; if (!gate.isConnected) document.body.appendChild(gate); };
  const hide = () => gate.remove();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const whenBody = f => document.body ? f() : document.addEventListener('DOMContentLoaded', f);

  function loginScreen(msg){
    show(`<h1>QG des membres <span>ESM</span></h1><p>Le site interne de l'asso. Connecte-toi avec ton compte Google pour entrer.</p>
      <button type="button" id="g-in">Se connecter avec Google</button><div class="err">${msg ? esc(msg) : ''}</div>`);
    box.querySelector('#g-in').onclick = async () => {
      const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      try { await auth.signInWithPopup(p); }
      catch (e) {
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { try { await auth.signInWithRedirect(p); return; } catch (x) {} }
        if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') loginScreen("La connexion n'a pas marché. Réessaie.");
      }
    };
  }

  function codeScreen(u, msg){
    const prenom = (u.displayName || '').split(' ')[0];
    show(`<h1>Première <span>visite</span></h1><p>Entre le code d'accès donné par le bureau. Tu ne le feras qu'une fois.</p>
      <label for="g-nom">Ton prénom</label><input id="g-nom" maxlength="40" value="${esc(localStorage.getItem('esm-nom') || prenom)}">
      <label for="g-code">Code d'accès</label><input id="g-code" maxlength="60" autocomplete="off" autocapitalize="characters">
      <button type="button" id="g-ok">Entrer</button><div class="err">${msg ? esc(msg) : ''}</div>
      <button type="button" class="plain" id="g-sw">Changer de compte Google (${esc(u.email || '')})</button>`);
    box.querySelector('#g-sw').onclick = () => auth.signOut();
    box.querySelector('#g-ok').onclick = async () => {
      const nom = box.querySelector('#g-nom').value.trim(), code = box.querySelector('#g-code').value.trim();
      if (!nom || !code) { box.querySelector('.err').textContent = 'Remplis ton prénom et le code.'; return; }
      try {
        await db.collection('acces').doc(u.uid).set({ code, nom, email: u.email || '', date: new Date().toISOString() });
        try { localStorage.setItem('esm-nom', nom); } catch (e) {}
        enter(u);
      } catch (e) { codeScreen(u, "Ce code n'est pas le bon. Demande-le au bureau."); }
    };
  }

  let entered = false;
  async function enter(u){
    if (entered) return; entered = true;
    let admin = false;
    try { admin = (await db.collection('admins').doc(u.uid).get()).exists; } catch (e) {}
    hide();
    whenBody(() => {
      const b = document.createElement('button'); b.id = 'qg-out'; b.type = 'button'; b.textContent = 'Se déconnecter';
      b.onclick = () => auth.signOut().then(() => location.reload()); document.body.appendChild(b);
    });
    resolveReady({ db, user: { can: async () => true, canEdit: async () => admin, id: async () => u.uid } });
  }

  whenBody(() => show('<p>Chargement…</p>'));
  auth.onAuthStateChanged(async u => {
    if (entered) { if (!u) location.reload(); return; }
    if (!u) { whenBody(() => loginScreen()); return; }
    let ok = false;
    try { ok = (await db.collection('acces').doc(u.uid).get()).exists; } catch (e) {}
    if (ok) enter(u); else whenBody(() => codeScreen(u));
  });
})();
