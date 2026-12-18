# QG des membres ESM

Site interne des membres d'ESSEC Student Media. Page statique hébergée sur GitHub Pages, données dans Firebase (Firestore + connexion Google).

- `index.html` : le site.
- `qg.js` : connexion Google, code d'accès et accès à la base.
- `config.js` : configuration Firebase (valeurs publiques).
- `firestore.rules` : modèle des règles de sécurité. Le vrai code d'accès est seulement dans la console Firebase.
- `import.html` : import unique des données de départ, réservé au bureau.
- `vendor/` : SDK Firebase 13.5.1 (compat).
