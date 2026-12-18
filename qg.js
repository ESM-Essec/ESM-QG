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
  #gate{position:fixed;inset:0;z-index:1000;background:#fff;color:#141414;display:grid;place-items:center;overflow-y:auto;padding:32px 20px;box-sizing:border-box;font:16px/1.5 Archivo,system-ui,sans-serif}
  #gate .gbox{max-width:400px;width:100%;text-align:center}#gate .gbox>*{margin-left:auto;margin-right:auto}#gate label{text-align:left}#gate .gbox:before{content:'';display:block;width:64px;border-top:4px solid #141414;margin:0 auto 20px}
  #gate h1{letter-spacing:0;font:400 34px/1.05 'Archivo Black',Archivo,sans-serif;text-transform:uppercase;margin:0 0 10px}
  #gate h1 span{background:#FFE600;padding:0 4px}
  #gate p{margin:0 0 14px;color:#444}
  #gate label{display:block;font-weight:700;margin:12px 0 4px}
  #gate input{width:100%;box-sizing:border-box;font:inherit;min-height:46px;padding:0 12px;border:2px solid #141414;border-radius:8px;background:#fff}
  #gate button{font:700 16px Archivo,sans-serif;min-height:48px;width:100%;margin-top:16px;border:2px solid #141414;border-radius:8px;background:#FFE600;color:#141414;cursor:pointer}
  #gate button.plain{background:#fff;font-size:14px;min-height:40px}
  #gate .err{color:#b00020;font-weight:700;margin-top:10px}#gate .err:empty{display:none}
  #qg-out{position:fixed;right:10px;bottom:10px;z-index:50;font:600 13px Archivo,sans-serif;background:#fff;border:2px solid #141414;border-radius:8px;padding:6px 10px;cursor:pointer}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  const gate = document.createElement('div'); gate.id = 'gate'; gate.innerHTML = '<div class="gbox"></div>';
  const box = gate.firstChild;
  const show = html => { box.innerHTML = html; if (!gate.isConnected) document.body.appendChild(gate); };
  const hide = () => gate.remove();
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const whenBody = f => document.body ? f() : document.addEventListener('DOMContentLoaded', f);

  const ESSEC = /@essec\.edu$/i;
  const isEssec = u => !!(u && u.email && ESSEC.test(u.email));
  const errMsg = e => ({
    'auth/invalid-email': "Cette adresse n'est pas valide.",
    'auth/email-already-in-use': 'Un compte existe déjà avec cette adresse : clique sur « Me connecter ».',
    'auth/weak-password': 'Mot de passe trop court : 6 caractères minimum.',
    'auth/invalid-credential': 'Adresse ou mot de passe incorrect. Première fois ? Clique plutôt sur « Créer mon compte ».',
    'auth/wrong-password': 'Mot de passe incorrect. Tu peux cliquer sur « Mot de passe oublié ».',
    'auth/user-not-found': "Aucun compte avec cette adresse : clique sur « Créer mon compte ».",
    'auth/too-many-requests': 'Trop d\'essais. Attends quelques minutes.',
    'auth/operation-not-allowed': "La connexion par mail n'est pas encore activée dans Firebase."
  })[e && e.code] || "La connexion n'a pas marché. Réessaie.";

  function loginScreen(msg){
    show(`<h1>QG des membres <span>ESM</span></h1><p>Le site interne de l'asso, réservé aux adresses <b>@essec.edu</b>.</p>
      <label for="g-mail">Ton mail ESSEC</label><input id="g-mail" type="email" autocomplete="username" placeholder="prenom.nom@essec.edu">
      <label for="g-pw">Mot de passe</label><input id="g-pw" type="password" autocomplete="current-password" minlength="6">
      <button type="button" id="g-login">Me connecter</button>
      <div class="err" id="g-err">${msg ? esc(msg) : ''}</div>
      <p style="margin:6px 0 0"><b>Première fois ?</b> Écris ton mail ESSEC et choisis un mot de passe (6 caractères minimum), puis :</p>
      <button type="button" class="plain" id="g-new" style="margin-top:8px">Créer mon compte</button>
      <button type="button" class="plain" id="g-reset">Mot de passe oublié</button>
      <p style="margin-top:18px">Ton compte Google utilise déjà ton adresse&nbsp;@essec.edu&nbsp;?</p>
      <button type="button" class="plain" id="g-in" style="margin-top:0">Se connecter avec Google</button>`);
    const $g = id => box.querySelector('#' + id), say = t => { $g('g-err').textContent = t; const e = $g('g-err'); if (e.scrollIntoView) e.scrollIntoView({block:'nearest'}); };
    const creds = () => { const m = $g('g-mail').value.trim().toLowerCase(), pw = $g('g-pw').value;
      if (!ESSEC.test(m)) { say('Utilise ton adresse qui finit par @essec.edu.'); return null; }
      if (pw.length < 6) { say('Mot de passe : 6 caractères minimum.'); return null; } return [m, pw]; };
    $g('g-login').onclick = async () => { const c = creds(); if (!c) return;
      try { await auth.signInWithEmailAndPassword(c[0], c[1]); } catch (e) { say(errMsg(e)); } };
    $g('g-new').onclick = async () => { const c = creds(); if (!c) return;
      try { const r = await auth.createUserWithEmailAndPassword(c[0], c[1]); await r.user.sendEmailVerification(); } catch (e) { say(errMsg(e)); } };
    $g('g-reset').onclick = async () => { const m = $g('g-mail').value.trim().toLowerCase();
      if (!ESSEC.test(m)) { say('Écris d\'abord ton adresse @essec.edu.'); return; }
      try { await auth.sendPasswordResetEmail(m); say('Mail envoyé : suis le lien pour choisir un nouveau mot de passe.'); } catch (e) { say(errMsg(e)); } };
    $g('g-in').onclick = async () => {
      const p = new firebase.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account', hd: 'essec.edu' });
      try { await auth.signInWithPopup(p); }
      catch (e) {
        if (e && (e.code === 'auth/popup-blocked' || e.code === 'auth/operation-not-supported-in-this-environment')) { try { await auth.signInWithRedirect(p); return; } catch (x) {} }
        if (e && e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') say(errMsg(e));
      }
    };
  }

  function notEssecScreen(u){
    show(`<h1>Adresse <span>ESSEC</span> requise</h1><p>Tu es connecté avec <b>${esc(u.email || 'un compte sans adresse')}</b>. Le QG est réservé aux adresses qui finissent par @essec.edu.</p>
      <button type="button" id="g-out">Changer de compte</button>`);
    box.querySelector('#g-out').onclick = () => auth.signOut();
  }

  function verifyScreen(u, msg){
    show(`<h1>Vérifie ton <span>mail</span></h1><p>On a envoyé un lien à <b>${esc(u.email)}</b>. Ouvre ce mail (regarde aussi dans les indésirables), clique sur le lien, puis reviens ici.</p>
      <button type="button" id="g-done">J'ai cliqué sur le lien</button>
      <button type="button" class="plain" id="g-again">Renvoyer le mail</button>
      <button type="button" class="plain" id="g-out">Changer de compte</button><div class="err">${msg ? esc(msg) : ''}</div>`);
    box.querySelector('#g-done').onclick = async () => {
      try { await u.reload(); } catch (e) {}
      if (auth.currentUser && auth.currentUser.emailVerified) { await auth.currentUser.getIdToken(true); route(auth.currentUser); }
      else verifyScreen(u, "Ton adresse n'est pas encore vérifiée. Clique bien sur le lien du mail.");
    };
    box.querySelector('#g-again').onclick = async () => { try { await u.sendEmailVerification(); verifyScreen(u, 'Mail renvoyé.'); } catch (e) { verifyScreen(u, errMsg(e)); } };
    box.querySelector('#g-out').onclick = () => auth.signOut();
  }

  function codeScreen(u, msg){
    const prenom = (u.displayName || '').split(' ')[0] || ((u.email || '').split('@')[0].split('.')[0] || '').replace(/^./, c => c.toUpperCase());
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
    let adminErr = '';
    try { admin = (await db.collection('admins').doc(u.uid).get({ source: 'server' })).exists; if (!admin) adminErr = 'introuvable'; } catch (e) { adminErr = (e && (e.code || e.message)) || 'erreur'; }
    hide();
    whenBody(() => {
      const b = document.createElement('button'); b.id = 'qg-out'; b.type = 'button'; b.textContent = (admin ? 'Bureau. ' : '') + 'Se déconnecter';
      b.onclick = () => auth.signOut().then(() => location.reload()); document.body.appendChild(b);
    });
    window.QG_ME = { uid: u.uid, email: u.email || '', admin, adminErr, verified: !!u.emailVerified };
    // Si le bureau ajoute ou retire cette personne pendant qu'elle est connectée, on recharge.
    try { db.collection('admins').doc(u.uid).onSnapshot(d => { if (d.exists !== admin) location.reload(); }, () => {}); } catch (e) {}
    resolveReady({ db, user: { can: async () => true, canEdit: async () => admin, id: async () => u.uid } });
  }

  whenBody(() => show('<p>Chargement…</p>'));
  async function route(u){
    if (!isEssec(u)) { notEssecScreen(u); return; }
    if (!u.emailVerified) { verifyScreen(u); return; }
    let ok = false;
    try { ok = (await db.collection('acces').doc(u.uid).get()).exists; } catch (e) {}
    if (ok) enter(u); else codeScreen(u);
  }
  auth.onAuthStateChanged(u => {
    if (entered) { if (!u) location.reload(); return; }
    whenBody(() => u ? route(u) : loginScreen());
  });
})();
