# Sito portfolio di Guglielmo Rocco

Sito statico su GitHub Pages. `content.json` è l'unica fonte dei contenuti: le pagine HTML sono generate.

- Contenuti (testi, progetti, ordine, foto): modifica `content.json`, poi `node scripts/build.mjs`. Non modificare a mano gli HTML.
- Il pannello in `gestione/` modifica lo stesso file: fai sempre `git pull` prima di iniziare e non forzare mai un push.
- `gestione/render.js` genera le pagine, sia nel pannello sia in Node. `gestione/model.js` unisce modifiche contemporanee.
- Grafica in `theme/`: `site.css`, `site.js`, e `wall.js` che compone la parete (usato anche da `render.js`). Se li cambi, aumenta `v` in `render.js`.
- Versioni leggere di copertine e video: `node scripts/leggere.mjs` (serve ffmpeg), poi build. Rilancialo quando cambiano copertine o video: senza, il sito usa gli originali.
- Foto e video in `media/`. I `loop-*.mp4` sono spezzoni muti per la home. Non eliminare i file vecchi: servono alle versioni precedenti.
- Prove: `node --test scripts/test.mjs`. Prova locale del pannello: `node scripts/prova.mjs`, chiave `prova`.
- Modulo contatti: usa Web3Forms, si accende quando `contact.form.key` contiene il codice. Il codice è pubblico per natura.
- Mai altre chiavi o password nei file.
- Italiano: le pagine italiane sono generate in `it/` (stessi nomi, foto e grafica da `../`). La traduzione di un testo sta nello stesso oggetto di `content.json`, sotto `it`; se manca resta l'inglese. Menu, modulo, password e privacy hanno già un italiano pronto in `render.js`. Si modifica dalla sezione Italiano del pannello.
- Privacy: `privacy.html` si apre anche senza password.

Ogni testo visibile deve potersi cambiare dal pannello.

Da rispettare: grafica approvata da Guglielmo il 21 dicembre 2026 (nero, lavori subito in home, bordi smussati, menu Work / About / Contact), indirizzi esistenti, copyright a piè pagina, credito «ph by Maša Stanić» sotto il ritratto. Non riscrivere la bio e non attribuire crediti di progetto senza conferma di Guglielmo. Dominio e DNS si toccano solo su sua richiesta esplicita.
