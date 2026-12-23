/* Test di fumo della suite: apre index.html da file:// con Chromium headless
   e verifica elenco, partite, classifiche e avanzamento di livello.

   Uso:  npx playwright@1 install chromium   (una volta sola)
         node test/smoke.js
   Con un Chromium già presente:  CHROMIUM_PATH=/percorso/chrome node test/smoke.js */
const { chromium } = require('playwright');
const path = require('path');
const { creaPilota } = require('./orda-bot');

/* La pagina si apre con ?classifica=off: da quando la classifica globale è
   configurata per davvero, aprire index.html significa chiedere un nome e
   scrivere nel database vero. Il test deve provare la suite, non sporcare la
   classifica di chi gioca — e la parte in rete ha già il suo blocco più sotto,
   con un Firebase finto. L'interruttore è anche una cosa utile di suo: serve a
   chiunque voglia aprire il sito senza entrare in gara. */
const URL = 'file://' + path.resolve(__dirname, '..', 'index.html') + '?classifica=off';
const URL_VERO = 'file://' + path.resolve(__dirname, '..', 'index.html');
const errors = [];
let failures = 0;

function check(name, cond, extra) {
  console.log((cond ? '  ok   ' : '  FAIL ') + name + (extra ? ' — ' + extra : ''));
  if (!cond) failures++;
}

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

(async () => {
  const browser = await chromium.launch(
    process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}
  );
  const page = await browser.newPage({ viewport: { width: 420, height: 900 } });
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));

  await page.goto(URL);
  await sleep(300);

  console.log('\n[home]');
  const cards = await page.$$('.card');
  check('13 giochi in elenco', cards.length === 13, cards.length + ' trovati');
  check('titoli presenti', (await page.textContent('#game-grid')).includes('Serpente'));

  // La versione in barra è il modo per accorgersi di una pagina vecchia in
  // cache: se sparisce o resta vuota il segnale non c'è più, e nessun altro
  // test se ne accorgerebbe.
  const versione = (await page.textContent('#app-version') || '').trim();
  check('versione mostrata in alto', /^v\d+$/.test(versione), versione || 'vuota');
  check('versione visibile', await page.isVisible('#app-version'));
  /* Ogni script e il foglio di stile devono portare la versione in coda: è la
     garanzia che una pagina nuova non giri con file vecchi in cache. È
     successo — il gioco nuovo c'era, i suoi comandi no. */
  const agganci = await page.evaluate(() => {
    const v = document.querySelector('meta[name="versione"]').getAttribute('content');
    const src = [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src'));
    const css = [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href'));
    const tutti = src.concat(css);
    return { v, tutti: tutti.length, giusti: tutti.filter((u) => u.endsWith('?v=' + v)).length,
      barra: document.getElementById('app-version').textContent.trim() };
  });
  check('script e stile portano la versione in coda', agganci.tutti > 10 && agganci.giusti === agganci.tutti,
    agganci.giusti + ' su ' + agganci.tutti + ' con ?v=' + agganci.v);
  check('ed è la stessa versione scritta in barra', agganci.barra === 'v' + agganci.v,
    agganci.barra + ' contro meta ' + agganci.v);

  const canvasHash = () => page.evaluate(() => {
    const c = document.getElementById('canvas');
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let h = 0;
    for (let i = 0; i < d.length; i += 997) h = (h * 31 + d[i]) >>> 0;
    return h;
  });

  // ---- Serpente: si muove, il livello 1 è giocabile ----
  console.log('\n[serpente]');
  await page.click('.card:has-text("Serpente")');
  check('overlay iniziale visibile', await page.isVisible('#overlay'));
  await page.click('.btn:has-text("Gioca")');
  await sleep(200);
  check('overlay chiuso dopo Gioca', !(await page.isVisible('#overlay')));
  const h1 = await canvasHash();
  await page.keyboard.press('ArrowUp');
  await sleep(700);
  const h2 = await canvasHash();
  check('il campo si aggiorna', h1 !== h2);
  check('stato running', (await page.evaluate(() => TG.engine.getState())) === 'running');
  check('versione visibile anche in partita', await page.isVisible('#app-version'));
  // punteggio: forzo qualche boccone consumando food via API interne non esposte -> verifico solo che non crashi
  await sleep(1500);
  check('nessun crash dopo 2s', (await page.evaluate(() => TG.engine.getState())) !== 'idle');

  // pausa + ripresa
  await page.click('#btn-pause');
  await sleep(150);
  check('pausa mostra overlay', await page.isVisible('#overlay'));
  await page.click('.btn:has-text("Riprendi")');
  await sleep(150);
  check('ripresa', (await page.evaluate(() => TG.engine.getState())) === 'running');
  await page.click('#btn-back');
  await sleep(200);
  check('ritorno alla home', await page.isVisible('#view-home'));

  // ---- Memoria: sequenza e game over per timeout ----
  console.log('\n[memoria]');
  await page.click('.card:has-text("Memoria")');
  await page.click('.btn:has-text("Gioca")');
  await sleep(2500);
  const phase = await page.evaluate(() => document.getElementById('canvas').toDataURL().length);
  check('canvas disegnato', phase > 1000);
  await sleep(6000); // nessun tocco -> tempo scaduto
  check('game over per timeout', (await page.textContent('#overlay-title')).includes('finita'),
    await page.textContent('#overlay-title'));
  const boardText = await page.textContent('#board');
  check('risultato in classifica', /L\d/.test(boardText), boardText.trim().slice(0, 60));

  // il tap sui riquadri viene letto: o segna punti (giusto) o chiude la partita (sbagliato)
  await page.click('.btn:has-text("Rigioca")');
  await sleep(3000);
  const box = await page.$eval('#canvas', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.click(box.x + box.w * 0.25, box.y + box.h * 0.4);
  await sleep(400);
  const afterTap = await page.evaluate(() => ({ s: TG.engine.getScore(), st: TG.engine.getState() }));
  check('tap sul riquadro registrato', afterTap.s > 0 || afterTap.st === 'over', JSON.stringify(afterTap));
  await page.click('#btn-back');

  // ---- Pong: la CPU segna e chiude la partita ----
  console.log('\n[pong]');
  await page.click('.card:has-text("Pong")');
  await page.click('.btn:has-text("Gioca")');
  await sleep(1000);
  check('pong parte', (await page.evaluate(() => TG.engine.getState())) === 'running');
  /* Restare fermi deve far perdere terreno. Quanto duri l'intera partita ha
     una coda lunga (a volte oltre il minuto e mezzo), quindi qui si verifica
     l'andamento; che "fermo non vinca mai" lo misura test/balance.js su
     centinaia di partite. Intanto si controlla l'accorciamento delle racchette. */
  const w0 = await page.evaluate(() => TG.engine.inspect().game);
  let g = w0, minNpcW = w0.npc.w, minMyW = w0.player.w;
  for (let i = 0; i < 60; i++) {
    await sleep(1000);
    const cur = await page.evaluate(() => TG.engine.getState() === 'running' ? TG.engine.inspect().game : null);
    if (!cur) {
      /* La partita è finita prima dell'accorciamento (scatta ogni 9,5s al primo
         livello, e una partita da fermo può chiudersi prima): se ne comincia
         un'altra invece di dichiarare che non accorcia. Restare fermi non
         cambia il risultato, cambia solo quanto dura. */
      if (minNpcW < w0.npc.w) break;
      if (!(await page.$('.btn:has-text("Rigioca")'))) break;
      await page.click('.btn:has-text("Rigioca")');
      continue;
    }
    g = cur;
    minNpcW = Math.min(minNpcW, cur.npc.w);
    minMyW = Math.min(minMyW, cur.player.w);
    // non basta il punteggio: serve tempo perché scatti almeno un
    // accorciamento, altrimenti si misura nulla
    if (cur.cpuPts >= 3 && minNpcW < w0.npc.w && minMyW < w0.player.w) break;
  }
  /* Qui si verifica solo che la CPU giochi e segni: chiedere che sia in
     vantaggio significherebbe scommettere su una singola partita, e il
     giocatore fermo vince comunque il 3% delle volte al primo livello. Che
     "fermo non vinca quasi mai" lo misura balance.js su centinaia di partite. */
  check('la CPU segna mentre resti fermo', g.cpuPts >= 2, g.myPts + '-' + g.cpuPts);
  check('la racchetta della CPU si accorcia', minNpcW < w0.npc.w, w0.npc.w + ' -> ' + minNpcW);
  check('anche la tua si accorcia', minMyW < w0.player.w, w0.player.w + ' -> ' + minMyW);
  await page.click('#btn-back');
  await sleep(200);
  check('card mostra il record', (await page.textContent('.card:has-text("Memoria")')).includes('record'));

  // ---- Mattoni: parte da sola, si gioca a tasti ----
  console.log('\n[mattoni]');
  await page.click('.card:has-text("Mattoni")');
  await page.click('.btn:has-text("Gioca")');
  check('mattoni ha due tasti grandi',
    (await page.$$('#touch-controls .bigpad__btn')).length === 2);
  check('niente pulsante LANCIA', (await page.$$('#touch-controls .action-btn')).length === 0);
  await sleep(2000);
  check('la pallina parte da sola', await page.evaluate(() => TG.engine.inspect().game.launched));
  /* Il test gioca davvero: insegue la pallina con i tasti. Lasciando la
     racchetta ferma il risultato dipendeva dalla fortuna, e infatti ogni tanto
     la pallina non la toccava mai in venti secondi. */
  const mattoniIniziali = await page.evaluate(() => TG.engine.inspect().game.bricks);
  let rotti = 0, malus = 0, premuto = null;
  for (let i = 0; i < 240; i++) {
    const s = await page.evaluate(() => TG.engine.getState() === 'running' ? TG.engine.inspect().game : null);
    if (!s) break;
    rotti = Math.max(rotti, mattoniIniziali - s.bricks);
    malus = Math.max(malus, s.malus);
    const dx = s.ball.x - s.paddle.x;
    const vuole = dx < -6 ? 'ArrowLeft' : (dx > 6 ? 'ArrowRight' : null);
    if (vuole !== premuto) {
      if (premuto) await page.keyboard.up(premuto);
      if (vuole) await page.keyboard.down(vuole);
      premuto = vuole;
    }
    if (rotti >= 3 && malus > 0) break;
    await sleep(80);
  }
  if (premuto) await page.keyboard.up(premuto);
  check('i mattoni si rompono', rotti >= 3, rotti + ' su ' + mattoniIniziali);
  check('il tocco di racchetta toglie punti', malus > 0, malus + ' punti tolti');
  await page.click('#btn-back');

  // ---- motore: avanzamento di livello e chiusura partita, con un gioco finto ----
  console.log('\n[motore]');
  await page.evaluate(() => {
    window.__cmd = null;
    TG.registry.register({
      id: 'zzztest', title: 'Test', icon: '🧪', tagline: 'gioco di prova',
      controls: 'none', viewport: { w: 200, h: 200 },
      levelInfo: function (l) { return 'prova livello ' + l; },
      create: function (api) {
        return {
          start: function () {},
          update: function () {
            if (window.__cmd === 'win') { window.__cmd = null; api.addScore(100); api.levelComplete({ bonus: 10 }); }
            if (window.__cmd === 'lose') { window.__cmd = null; api.gameOver({ message: 'fine prova' }); }
          },
          draw: function (ctx) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 200, 200); }
        };
      }
    });
  });
  await page.evaluate(() => { location.hash = '#/g/zzztest'; });
  await sleep(300);
  check('info livello nel pannello iniziale',
    (await page.textContent('#overlay-body')).includes('prova livello 1'),
    await page.textContent('#overlay-body'));
  await page.click('.btn:has-text("Gioca")');
  await sleep(200);
  await page.evaluate(() => { window.__cmd = 'win'; });
  await sleep(400);
  check('livello superato mostra il riepilogo', (await page.textContent('#overlay-title')).includes('Livello 1 superato'));
  check('bonus sommato al punteggio', (await page.textContent('#hud-score')) === '110', await page.textContent('#hud-score'));
  await page.click('.btn:has-text("Livello 2")');
  await sleep(300);
  check('si passa al livello 2', (await page.textContent('#hud-level')) === '2');
  check('il punteggio non si azzera fra i livelli', (await page.textContent('#hud-score')) === '110');
  await page.evaluate(() => { window.__cmd = 'lose'; });
  await sleep(400);
  check('game over registrato al livello giusto', /L2/.test(await page.textContent('#board')), await page.textContent('#board'));
  check('nuovo record segnalato', (await page.textContent('#overlay-body')).includes('record'));
  await page.click('.btn:has-text("Rigioca")');
  await sleep(300);
  check('rigioca riparte dal livello 1', (await page.textContent('#hud-level')) === '1');
  check('rigioca azzera il punteggio', (await page.textContent('#hud-score')) === '0');
  await page.click('#btn-back');

  // ---- Air Hockey: la CPU segna, il disco non si incastra ----
  console.log('\n[hockey]');
  await page.goto(URL + '#/g/hockey');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  let hkGoal = false, stuck = false;
  for (let i = 0; i < 70; i++) {
    await sleep(1000);
    const s = await page.evaluate(() => TG.engine.inspect());
    if (s.game.cpuGoals > 0 || s.game.myGoals > 0) hkGoal = true;
    if (s.game.puck.x < 0 || s.game.puck.x > 360 || s.game.puck.y < -20 || s.game.puck.y > 620) stuck = true;
    if (s.state !== 'running') break;
  }
  check('il disco resta dentro il tavolo', !stuck);
  check('la partita produce gol', hkGoal);
  check('hockey senza pad a schermo', await page.evaluate(() =>
    document.getElementById('touch-controls').hidden));

  // il mazzuolo resta sopra il dito, non ci finisce sotto.
  // Si passa dalla home: rinavigare allo stesso hash non ricarica nulla.
  await page.goto(URL);
  await sleep(200);
  await page.goto(URL + '#/g/hockey');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  await sleep(300);
  const hbox = await page.$eval('#canvas', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const toLogic = (cy) => (cy - hbox.y) / hbox.h * 600;
  const touchY = hbox.y + hbox.h * 0.85;
  await page.mouse.move(hbox.x + hbox.w / 2, touchY);
  await page.mouse.down();
  await page.mouse.move(hbox.x + hbox.w / 2, touchY, { steps: 3 });
  await sleep(600);
  const my = await page.evaluate(() => TG.engine.inspect().game.me.y);
  await page.mouse.up();
  check('il mazzuolo sta sopra il punto toccato', toLogic(touchY) - my > 30,
    'dito a ' + Math.round(toLogic(touchY)) + ', mazzuolo a ' + my);

  // ---- controlli del pong: due tasti larghi, niente trascinamento ----
  console.log('\n[controlli]');
  await page.goto(URL + '#/g/pong');
  await sleep(400);
  const bigBtns = await page.$$('#touch-controls .bigpad__btn');
  check('pong ha due tasti grandi', bigBtns.length === 2, bigBtns.length + ' trovati');
  const wide = await page.$eval('#touch-controls .bigpad', el => el.getBoundingClientRect().width);
  const stageW = await page.$eval('#stage', el => el.getBoundingClientRect().width);
  check('i tasti occupano tutta la larghezza', Math.abs(wide - stageW) < 2, wide + ' vs ' + stageW);
  await page.click('.btn:has-text("Gioca")');
  await sleep(300);
  const before = await page.evaluate(() => TG.engine.inspect().game.player.x);
  const cbox = await page.$eval('#canvas', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  await page.mouse.move(cbox.x + 20, cbox.y + cbox.h - 40);
  await page.mouse.down();
  await page.mouse.move(cbox.x + 20, cbox.y + cbox.h - 40, { steps: 5 });
  await sleep(400);
  await page.mouse.up();
  const after = await page.evaluate(() => TG.engine.inspect().game.player.x);
  check('il trascinamento non muove la racchetta', Math.abs(after - before) < 3, before + ' -> ' + after);

  // ---- mattoni: combo e malus ----
  console.log('\n[combo mattoni]');
  await page.goto(URL + '#/g/mattoni');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  await sleep(200);
  await page.keyboard.press('Space');
  /* Il punteggio può solo salire (mattoni) o scendere per il malus del tocco
     di racchetta: un calo fra due campioni è la prova che il malus si applica. */
  let peak = 0;
  for (let i = 0; i < 80; i++) {
    await sleep(250);
    const s = await page.evaluate(() => TG.engine.inspect());
    peak = Math.max(peak, s.game.combo);
    if (s.state !== 'running') break;
  }
  check('la combo cresce rompendo i mattoni', peak >= 1, 'massimo ' + peak);

  // ---- Talpe: le talpe escono e si colpiscono col tocco ----
  console.log('\n[talpe]');
  await page.goto(URL + '#/g/talpe');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  const tbox = await page.$eval('#canvas', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  let colpita = false, vista = false;
  for (let i = 0; i < 40; i++) {
    const s = await page.evaluate(() => TG.engine.inspect());
    if (s.state !== 'running') break;
    const t = s.game.buche.find(b => b.tipo === 'talpa');
    if (t) {
      vista = true;
      await page.mouse.click(tbox.x + t.x / 360 * tbox.w, tbox.y + t.y / 420 * tbox.h);
      await sleep(150);
      if ((await page.evaluate(() => TG.engine.inspect().game.presi)) > 0) { colpita = true; break; }
    }
    await sleep(200);
  }
  check('le talpe escono dalle buche', vista);
  check('il tocco sulla talpa la prende', colpita);
  check('il tempo del livello scorre',
    (await page.evaluate(() => TG.engine.inspect().game.timeLeft)) < 42);

  // ---- Forza 4: scelta modalità, mossa e risposta della CPU ----
  console.log('\n[forza 4]');
  await page.goto(URL + '#/g/forza4');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  await sleep(300);
  check('si apre la scelta della modalità',
    (await page.evaluate(() => TG.engine.inspect().game.fase)) === 'menu');
  const fbox = await page.$eval('#canvas', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const toScreen = (x, y) => ({ x: fbox.x + x / 360 * fbox.w, y: fbox.y + y / 380 * fbox.h });
  // le voci del menu sono esposte con il centro: si tocca lì, come un dito
  const voce = (i) => page.evaluate((k) => TG.engine.inspect().game.menu[k], i);
  const centroCpu = await voce(0);
  const pc = toScreen(centroCpu.x, centroCpu.y);
  await page.mouse.click(pc.x, pc.y);
  await sleep(300);
  check('si sceglie la sfida contro la CPU',
    (await page.evaluate(() => TG.engine.inspect().game.modo)) === 'cpu',
    await page.evaluate(() => TG.engine.inspect().game.modo));

  const col = (await page.evaluate(() => TG.engine.inspect().game.colonne))[3];
  const pcol = toScreen(col.x, col.y);
  await page.mouse.click(pcol.x, pcol.y);
  await sleep(2000);
  const dopoMossa = await page.evaluate(() => TG.engine.inspect().game);
  const gettoni = dopoMossa.board.flat().filter(v => v !== 0).length;
  check('il gettone scende e la CPU risponde', gettoni >= 2, gettoni + ' gettoni sulla griglia');
  check('la CPU gioca con il giallo',
    dopoMossa.board.flat().filter(v => v === 2).length >= 1);

  /* 1 vs 1: toccare la seconda voce deve scegliere davvero il duo. Il tocco
     produceva anche un'azione, e l'azione confermava la voce evidenziata (la
     prima): partiva sempre la sfida contro la CPU. Si controlla la modalità e
     poi il comportamento, perché è quello che si vede giocando: dopo la mossa
     del rosso tocca a un umano, quindi la griglia deve restare ferma.
     Si ripassa dalla home: rinavigare allo stesso hash non ricarica nulla. */
  await page.goto(URL);
  await sleep(200);
  await page.goto(URL + '#/g/forza4');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  await sleep(300);
  const centroDuo = await voce(1);
  const pd = toScreen(centroDuo.x, centroDuo.y);
  await page.mouse.click(pd.x, pd.y);
  await sleep(300);
  check('si sceglie il gioco in due',
    (await page.evaluate(() => TG.engine.inspect().game.modo)) === 'duo',
    await page.evaluate(() => TG.engine.inspect().game.modo));
  const colDuo = (await page.evaluate(() => TG.engine.inspect().game.colonne))[2];
  const pcd = toScreen(colDuo.x, colDuo.y);
  await page.mouse.click(pcd.x, pcd.y);
  await sleep(2000);
  const duoDopo = await page.evaluate(() => TG.engine.inspect().game);
  check('in due il tocco cala un solo gettone',
    duoDopo.board.flat().filter(v => v !== 0).length === 1,
    duoDopo.board.flat().filter(v => v !== 0).length + ' gettoni');
  check('in due la CPU non gioca: il turno resta al secondo umano',
    duoDopo.turno === 2 && duoDopo.board.flat().filter(v => v === 2).length === 0);
  // e il secondo giocatore muove dallo stesso dispositivo
  const colDuo2 = (await page.evaluate(() => TG.engine.inspect().game.colonne))[4];
  const pcd2 = toScreen(colDuo2.x, colDuo2.y);
  await page.mouse.click(pcd2.x, pcd2.y);
  await sleep(1200);
  const duoDue = await page.evaluate(() => TG.engine.inspect().game);
  check('anche il secondo giocatore muove sullo stesso schermo',
    duoDue.board.flat().filter(v => v === 2).length === 1 && duoDue.turno === 1,
    JSON.stringify({ gialli: duoDue.board.flat().filter(v => v === 2).length, turno: duoDue.turno }));

  // ---- Tessere: il tocco fa scorrere la tessera adiacente ----
  console.log('\n[tessere]');
  await page.goto(URL + '#/g/tessere');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  await sleep(300);
  const st0 = await page.evaluate(() => TG.engine.inspect().game);
  check('il rompicapo parte mescolato', st0.giuste < st0.n * st0.n - 1,
    st0.giuste + ' tessere a posto su ' + (st0.n * st0.n - 1));
  const sbox = await page.$eval('#canvas', el => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; });
  const adiacente = st0.caselle.find(c => {
    const dr = Math.abs(Math.floor(c.i / st0.n) - Math.floor(st0.buco / st0.n));
    const dc = Math.abs((c.i % st0.n) - (st0.buco % st0.n));
    return c.valore !== 0 && dr + dc === 1;
  });
  await page.mouse.click(sbox.x + adiacente.x / 360 * sbox.w, sbox.y + adiacente.y / 430 * sbox.h);
  await sleep(300);
  const st1 = await page.evaluate(() => TG.engine.inspect().game);
  check('il tocco fa scorrere la tessera', st1.mosse === 1 && st1.buco === adiacente.i);
  await page.keyboard.press('ArrowUp');
  await sleep(200);
  const st2 = await page.evaluate(() => TG.engine.inspect().game);
  check('anche le frecce muovono le tessere', st2.mosse >= 1, st2.mosse + ' mosse');

  // ---- Labirinto: joystick, movimento, pausa ----
  console.log('\n[labirinto]');
  await page.goto(URL + '#/g/labirinto');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  await sleep(400);
  check('il labirinto ha la leva analogica', (await page.$$('#touch-controls .stick')).length === 1);
  const lab0 = await page.evaluate(() => TG.engine.inspect().game);
  check('si parte lontano dall\'uscita', lab0.distanza > 3, 'distanza ' + lab0.distanza);
  check('la mappa parte da quello che vedi', lab0.ricordate > 0 && lab0.ricordate < lab0.lato * lab0.lato,
    lab0.ricordate + ' celle su ' + (lab0.lato * lab0.lato));

  const bb = await (await page.$('.stick')).boundingBox();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height / 2);
  await page.mouse.down();
  await page.mouse.move(bb.x + bb.width / 2, bb.y + bb.height * 0.12, { steps: 4 });
  await sleep(800);
  await page.mouse.up();
  const lab1 = await page.evaluate(() => TG.engine.inspect().game);
  const spostato = Math.hypot(lab1.giocatore.x - lab0.giocatore.x, lab1.giocatore.y - lab0.giocatore.y);
  check('la leva muove il giocatore', spostato > 0.3, 'spostamento ' + spostato.toFixed(2));
  check('la leva torna a zero quando la lasci',
    (await page.evaluate(() => TG.input.stick.x === 0 && TG.input.stick.y === 0)));
  check('camminando la mappa si allarga',
    lab1.ricordate > lab0.ricordate, lab0.ricordate + ' -> ' + lab1.ricordate + ' celle');

  // la pausa ferma davvero il gioco
  await page.click('#btn-pause');
  await sleep(150);
  check('il labirinto si mette in pausa', await page.isVisible('#overlay'));
  const inPausa = await page.evaluate(() => TG.engine.inspect().game.timeLeft);
  await sleep(1200);
  check('in pausa il tempo non scorre',
    (await page.evaluate(() => TG.engine.inspect().game.timeLeft)) === inPausa);
  await page.click('.btn:has-text("Riprendi")');
  await sleep(1000);
  check('riprendendo il tempo riparte',
    (await page.evaluate(() => TG.engine.inspect().game.timeLeft)) < inPausa);

  // ---- Orda: labirinto, mostri che dormono, fuoco automatico ----
  console.log('\n[orda]');
  await page.goto(URL + '#/g/orda');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  await sleep(1500);
  check('orda ha la leva analogica', (await page.$$('#touch-controls .stick')).length === 1);
  const o0 = await page.evaluate(() => TG.engine.inspect().game);
  check('si parte con tre vite e la pistola', o0.vite === 3 && o0.arma === 'pistola' && o0.colpi === -1,
    JSON.stringify({ vite: o0.vite, arma: o0.arma, colpi: o0.colpi }));
  check('il campo è un labirinto', o0.passaggi.length === o0.griglia.righe &&
    o0.passaggi[0].length === o0.griglia.cols,
    o0.griglia.cols + '×' + o0.griglia.righe + ' celle');
  check('i mostri sono già in campo e dormono tutti',
    o0.nemici.length > 0 && o0.svegli === 0, o0.nemici.length + ' mostri, ' + o0.svegli + ' svegli');

  /* Si gioca davvero, con la leva vera: il pilota di test/orda-bot.js decide
     dove andare e qui si trascina il pomello in quella direzione. È lo stesso
     bot di balance.js, quindi quello che si verifica nel browser è la stessa
     partita che si misura fuori. */
  const stickBox = await (await page.$('.stick')).boundingBox();
  const stick = { x: 0, y: 0, attiva: false };
  const pilota = creaPilota({ spinta: 1, reazione: 0.15, errore: 0, pesoCasse: 1 });
  await page.mouse.move(stickBox.x + stickBox.width / 2, stickBox.y + stickBox.height / 2);
  await page.mouse.down();
  let svegliati = 0, abbattuti = 0, mosso = 0;
  const partenza = { x: o0.giocatore.x, y: o0.giocatore.y };
  for (let i = 0; i < 140; i++) {
    const s = await page.evaluate(() => TG.engine.getState() === 'running' ? TG.engine.inspect().game : null);
    if (!s) break;
    svegliati = Math.max(svegliati, s.svegli);
    abbattuti = Math.max(abbattuti, s.uccisi);
    mosso = Math.max(mosso, Math.hypot(s.giocatore.x - partenza.x, s.giocatore.y - partenza.y));
    if (abbattuti >= 3) break;
    pilota(s, stick, 0.15);
    await page.mouse.move(stickBox.x + stickBox.width / 2 + stick.x * stickBox.width * 0.42,
                          stickBox.y + stickBox.height / 2 + stick.y * stickBox.height * 0.42);
    await sleep(150);
  }
  await page.mouse.up();
  check('la leva porta il giocatore in giro per il labirinto', mosso > 60,
    'spostamento massimo ' + Math.round(mosso) + ' px');
  check('avvicinandosi i mostri si svegliano', svegliati > 0, svegliati + ' svegliati');
  /* Due mostri bastano: qui si verifica che il fuoco automatico funzioni nel
     browser, non quanto è bravo il pilota — il livello intero lo gioca
     balance.js, dove il tempo non è quello dell'orologio. */
  check('si spara da soli e i mostri cadono', abbattuti >= 2, abbattuti + ' abbattuti');
  check('il punteggio sale', (await page.evaluate(() => TG.engine.getScore())) > 0);

  // ---- Pizze: 3D, comandi da guida, colore, calore ----
  console.log('\n[pizze]');
  await page.goto(URL + '#/g/pizze');
  await sleep(500);
  await page.click('.btn:has-text("Gioca")');
  await sleep(400);
  const pedali = await page.$$eval('#touch-controls .guida__btn', (b) => b.map((x) => x.textContent));
  check('le pizze hanno sterzo e pedali',
    pedali.length === 4 && pedali.indexOf('GAS') >= 0 && pedali.indexOf('FRENO') >= 0 &&
    pedali.indexOf('◀') >= 0 && pedali.indexOf('▶') >= 0,
    pedali.join(' '));
  const z0 = await page.evaluate(() => TG.engine.inspect().game);
  check('si parte davanti al forno, con le pizze in mano',
    z0.stato === 'forno' && z0.carico.length >= 1 && z0.carico[0].calore === 1,
    z0.carico.map((c) => c.via + ' ' + c.civico).join(', '));
  check('la mappa è quella di Codiverno', !!z0.mappa && z0.mappa.nome === 'Codiverno' && z0.mappa.strade.length > 1,
    z0.mappa.strade.length + ' vie, fonte ' + z0.fonteMappa);

  // il colore si sceglie mentre le pizze escono dal forno, e resta
  await page.keyboard.press('ArrowRight');
  await sleep(120);
  const z1 = await page.evaluate(() => TG.engine.inspect().game);
  check('▶ al forno cambia il colore dell\'auto', z1.colore === (z0.colore + 1) % 9, z0.colore + ' -> ' + z1.colore);
  check('il colore viene salvato', (await page.evaluate(() => TG.storage.get('pizze:colore'))) === z1.colore);

  await sleep(3400);
  const z2 = await page.evaluate(() => TG.engine.inspect().game);
  check('poi si parte in consegna', z2.stato === 'giro', z2.stato);

  /* Il 3D si disegna davvero: il campo cambia mentre l'auto si muove. Un
     canvas fermo con l'auto che avanza vorrebbe dire che la scena non è
     agganciata al mondo. */
  const q0 = await canvasHash();
  await page.keyboard.down('ArrowUp');
  await sleep(2200);
  const z3 = await page.evaluate(() => TG.engine.inspect().game);
  await page.keyboard.up('ArrowUp');
  const q1 = await canvasHash();
  const fatta = Math.hypot(z3.auto.x - z2.auto.x, z3.auto.y - z2.auto.y);
  check('col gas l\'auto parte', z3.auto.velocita > 6 && fatta > 8,
    Math.round(z3.auto.velocita * 3.6) + ' km/h, ' + Math.round(fatta) + ' m');
  check('la scena 3D si aggiorna guidando', q0 !== q1);
  check('il calore scende', z3.carico[0].calore < z2.carico[0].calore,
    Math.round(z2.carico[0].calore * 100) + '% -> ' + Math.round(z3.carico[0].calore * 100) + '%');
  check('il navigatore ha una rotta verso il civico', z3.rotta.length > 1 && !!z3.obiettivo,
    z3.rotta.length + ' nodi');
  /* Il paese è vivo anche nel browser: semafori che si alternano e traffico
     che gira. In sandbox è già verificato — qui si controlla che arrivi fino
     allo schermo, perché una regola che vale solo fuori dal browser non l'ha
     mai vista nessuno. */
  check('ci sono semafori e traffico', z3.semafori.length >= 3 && z3.traffico.length >= 4,
    z3.semafori.length + ' semafori, ' + z3.traffico.length + ' auto');
  const primo = z3.traffico.map((v) => v.x + ',' + v.y).join('|');
  await sleep(1200);
  const z4 = await page.evaluate(() => TG.engine.inspect().game);
  check('il traffico si muove davvero', z4.traffico.map((v) => v.x + ',' + v.y).join('|') !== primo);

  /* Il verso dello sterzo, premuto col mouse sul tasto vero: tenendo ▶ il muso
     deve andare verso la destra di chi guida. È il bug che è passato fino a
     quando qualcuno non ha giocato — a schermo l'auto punta sempre in alto,
     quindi «gira dalla parte sbagliata» non si vede leggendo il codice. */
  const destraBtn = await page.$('#touch-controls .guida__btn[data-dir="right"]');
  const db = await destraBtn.boundingBox();
  await page.keyboard.down('ArrowUp');
  await sleep(1200);
  const hp = (await page.evaluate(() => TG.engine.inspect().game)).auto.h;
  await page.mouse.move(db.x + db.width / 2, db.y + db.height / 2);
  await page.mouse.down();
  await sleep(900);
  const hd = (await page.evaluate(() => TG.engine.inspect().game)).auto.h;
  await page.mouse.up();
  await page.keyboard.up('ArrowUp');
  const verso = Math.cos(hd) * Math.sin(hp) - Math.sin(hd) * Math.cos(hp);
  check('il tasto ▶ sterza a destra', verso > 0.15, 'componente ' + verso.toFixed(2));

  // il pedale a schermo fa lo stesso lavoro del tasto
  const gasBtn = await page.$('#touch-controls .guida__btn--gas');
  const gb = await gasBtn.boundingBox();
  await page.mouse.move(gb.x + gb.width / 2, gb.y + gb.height / 2);
  await page.mouse.down();
  await sleep(350);
  const gasPremuto = await page.evaluate(() => TG.input.isDown('up'));
  await page.mouse.up();
  check('il pedale GAS a schermo accelera', gasPremuto);

  // ---- si riparte sempre dall'ultimo livello raggiunto ----
  console.log('\n[ripartenza]');
  /* Le sezioni precedenti ricaricano la pagina, quindi il gioco finto va
     registrato di nuovo: serve un gioco che salga di livello a comando. */
  await page.goto(URL);
  await sleep(300);
  await page.evaluate(() => {
    window.__cmd = null;
    TG.scores.clear('zzztest');
    TG.registry.register({
      id: 'zzztest', title: 'Test', icon: '🧪', tagline: 'gioco di prova',
      controls: 'none', viewport: { w: 200, h: 200 },
      create: function (api) {
        return {
          start: function () {},
          update: function () {
            if (window.__cmd === 'win') { window.__cmd = null; api.addScore(50); api.levelComplete({ bonus: 10 }); }
            if (window.__cmd === 'lose') { window.__cmd = null; api.gameOver({ message: 'fine prova' }); }
          },
          draw: function (ctx) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 200, 200); }
        };
      }
    });
    location.hash = '#/g/zzztest';
  });
  await sleep(300);
  check('alla prima partita si parte e basta',
    (await page.$$('#overlay-actions .btn')).length === 1);
  await page.click('.btn:has-text("Gioca")');
  await sleep(200);

  /* Si sale al livello 3: un numero qualsiasi, non multiplo di 5. È il punto
     della faccenda — la ripartenza non è più un premio ogni cinque livelli. */
  for (let l = 1; l <= 2; l++) {
    await page.evaluate(() => { window.__cmd = 'win'; });
    await sleep(300);
    await page.click(`.btn:has-text("Livello ${l + 1}")`);
    await sleep(250);
  }
  check('arrivato al livello 3', (await page.evaluate(() => TG.engine.getLevel())) === 3);
  check('anche un livello qualsiasi vale come ripartenza',
    (await page.evaluate(() => TG.scores.checkpoint('zzztest'))) === 3);
  check('nell\'HUD il livello resta un numero e basta',
    (await page.textContent('#hud-level')) === '3', await page.textContent('#hud-level'));

  // si perde e si riprende da dove si era arrivati
  await page.evaluate(() => { window.__cmd = 'lose'; });
  await sleep(300);
  check('il game over propone di riprendere dal livello raggiunto',
    (await page.textContent('#overlay-actions')).includes('Dal livello 3'),
    await page.textContent('#overlay-actions'));
  await page.click('.btn:has-text("Dal livello 3")');
  await sleep(300);
  check('la nuova partita parte dal livello 3',
    (await page.evaluate(() => TG.engine.getLevel())) === 3);
  check('il punteggio riparte da zero', (await page.evaluate(() => TG.engine.getScore())) === 0);

  // e il segnalibro avanza appena si mette piede in un livello nuovo
  await page.evaluate(() => { window.__cmd = 'win'; });
  await sleep(300);
  await page.click('.btn:has-text("Livello 4")');
  await sleep(250);
  check('il segnalibro avanza al livello successivo',
    (await page.evaluate(() => TG.scores.checkpoint('zzztest'))) === 4);

  await page.evaluate(() => { window.__cmd = 'lose'; });
  await sleep(300);
  const boardCp = await page.textContent('#board');
  check('la classifica segnala la partenza a metà strada', boardCp.includes('da 3'),
    boardCp.replace(/\s+/g, ' ').slice(0, 80));
  /* La home lo dice prima di riaprire il gioco. Si guarda adesso: dopo un
     ricaricamento il gioco finto non è più registrato e sparirebbe dall'elenco. */
  await page.click('.btn:has-text("Altri giochi")');
  await sleep(300);
  check('la home dice da dove puoi riprendere',
    (await page.textContent('#home-stats')).includes('Puoi riprendere 🚩 da'),
    (await page.textContent('#home-stats')).replace(/\s+/g, ' ').slice(0, 140));
  check('e la card del gioco porta il segnalibro',
    (await page.textContent('.card:has-text("Test")')).includes('🚩4'),
    (await page.textContent('.card:has-text("Test")')).replace(/\s+/g, ' '));

  // ricaricando davvero la pagina il progresso deve essere ancora lì
  await page.goto(URL);
  await sleep(300);
  check('la ripartenza sopravvive al ricaricamento',
    (await page.evaluate(() => TG.scores.checkpoint('zzztest'))) === 4);

  // ---- schermo tutto al gioco, pannelli nelle icone in alto ----
  console.log('\n[schermo e pannelli]');
  await page.goto(URL + '#/g/serpente');
  await sleep(400);
  await page.click('.btn:has-text("Gioca")');
  await sleep(400);

  const misure = await page.evaluate(() => {
    const c = document.getElementById('canvas').getBoundingClientRect();
    return {
      larghezza: Math.round(c.width), altezza: Math.round(c.height),
      fondo: Math.round(c.bottom),
      scroll: document.documentElement.scrollHeight,
      finestra: window.innerHeight,
      controlli: Math.round(document.getElementById('touch-controls').getBoundingClientRect().bottom)
    };
  });
  check('la pagina non scorre mentre giochi', misure.scroll <= misure.finestra + 1,
    misure.scroll + ' vs ' + misure.finestra);
  check('il campo sta dentro allo schermo', misure.fondo <= misure.finestra,
    'fondo canvas ' + misure.fondo);
  check('anche i comandi stanno dentro', misure.controlli <= misure.finestra + 1,
    'fondo comandi ' + misure.controlli);
  check('il campo usa lo spazio disponibile', misure.altezza > 250,
    misure.larghezza + '×' + misure.altezza);

  check('classifica e istruzioni sono icone in alto',
    (await page.isVisible('#btn-board')) && (await page.isVisible('#btn-help')));
  await page.click('#btn-board');
  await sleep(250);
  check('l\'icona apre la classifica', await page.isVisible('#modal'));
  check('la classifica sa di che gioco parla',
    (await page.textContent('#modal-title')).includes('Serpente'),
    await page.textContent('#modal-title'));
  check('aprire un pannello mette in pausa',
    (await page.evaluate(() => TG.engine.getState())) === 'paused');
  await page.click('#modal-close');
  await sleep(200);
  check('si chiude', !(await page.isVisible('#modal')));

  await page.click('#btn-help');
  await sleep(250);
  check('l\'altra icona apre le istruzioni',
    (await page.textContent('#modal-title')).includes('Come si gioca'),
    await page.textContent('#modal-title'));
  check('le istruzioni sono quelle del gioco',
    (await page.textContent('#game-howto')).includes('frecce'));
  await page.keyboard.press('Escape');
  await sleep(200);
  check('anche Esc chiude il pannello', !(await page.isVisible('#modal')));

  await page.click('#btn-back');
  await sleep(300);
  check('in home le icone di gioco spariscono',
    !(await page.isVisible('#btn-board')) && !(await page.isVisible('#btn-help')));
  check('e la home torna a scorrere',
    !(await page.evaluate(() => document.body.classList.contains('is-playing'))));

  // ---- persistenza + deep link ----
  console.log('\n[persistenza]');
  await page.goto(URL + '#/g/serpente');
  await sleep(400);
  check('deep link apre il gioco', await page.isVisible('#view-game'));
  await page.goto(URL);
  await sleep(400);
  check('classifiche sopravvivono al reload', (await page.textContent('#game-grid')).includes('record'));
  check('statistiche home', (await page.textContent('#home-stats')).includes('partite giocate'));

  // ---- Gregge: la leva muove il cane, le pecore scappano, il recinto conta ----
  console.log('\n[gregge]');
  await page.goto(URL);
  await sleep(300);
  await page.click('.card:has-text("Gregge")');
  await page.click('.btn:has-text("Gioca")');
  await sleep(300);
  check('gregge parte', (await page.evaluate(() => TG.engine.getState())) === 'running');
  check('i comandi sono la leva', await page.isVisible('.stick'));

  const greggeStato = () => page.evaluate(() => {
    const s = TG.engine.inspect().game;
    return {
      cane: { x: s.cane.x, y: s.cane.y },
      pecore: s.pecore.map((p) => ({ x: p.x, y: p.y, stato: p.stato })),
      dentro: s.dentro, totale: s.totale, tempo: s.tempo, tempoTot: s.tempoTot,
      mondo: s.mondo
    };
  });

  const gr0 = await greggeStato();
  check('il pascolo è più grande dello schermo o quanto lo schermo',
    gr0.mondo.w >= 200 && gr0.mondo.h >= 260, gr0.mondo.w + '×' + gr0.mondo.h);

  /* La leva si trascina davvero col dito: è l'unico comando del gioco, e un
     test che muovesse il cane chiamando il codice direttamente non direbbe
     niente su quel passaggio. */
  const leva = await page.$eval('.stick', (el) => {
    const r = el.getBoundingClientRect();
    return { cx: r.x + r.width / 2, cy: r.y + r.height / 2, r: r.width / 2 };
  });
  await page.mouse.move(leva.cx, leva.cy);
  await page.mouse.down();
  await page.mouse.move(leva.cx + leva.r * 0.8, leva.cy, { steps: 4 });
  await sleep(600);
  const grDx = await greggeStato();
  await page.mouse.up();
  check('trascinando la leva a destra il cane va a destra',
    grDx.cane.x > gr0.cane.x + 4, Math.round(gr0.cane.x) + ' -> ' + Math.round(grDx.cane.x));

  const grMosso = await canvasHash();
  await page.keyboard.down('ArrowUp');
  await sleep(500);
  await page.keyboard.up('ArrowUp');
  const grSu = await greggeStato();
  check('e le frecce funzionano come la leva', grSu.cane.y < grDx.cane.y - 4,
    Math.round(grDx.cane.y) + ' -> ' + Math.round(grSu.cane.y));
  check('il campo si ridisegna', (await canvasHash()) !== grMosso);

  /* Le pecore scappano: il cane si mette a fianco della più vicina e quella
     deve allontanarsi. Lo stato è lo stesso oggetto che usa il gioco, quindi
     spostare il cane qui è come averlo portato lì con la leva — solo più
     rapido di una partita intera. */
  const fuga = await page.evaluate(async () => {
    const s = TG.engine.inspect().game;
    const p = s.pecore.find((q) => q.stato === 'libera');
    s.cane.x = p.x - 16; s.cane.y = p.y;
    const prima = Math.hypot(p.x - s.cane.x, p.y - s.cane.y);
    await new Promise((r) => setTimeout(r, 500));
    return { prima: prima, dopo: Math.hypot(p.x - s.cane.x, p.y - s.cane.y) };
  });
  check('la pecora scappa dal cane', fuga.dopo > fuga.prima + 2,
    Math.round(fuga.prima) + ' -> ' + Math.round(fuga.dopo) + ' px');

  /* Una pecora dentro al recinto viene contata e il livello si chiude quando
     ci sono tutte: è la catena che porta al punteggio e alla classifica, e nel
     browser conviene verificarla tutta. */
  const chiusura = await page.evaluate(async () => {
    const s = TG.engine.inspect().game;
    const d = s.recinto.dentro;
    s.pecore.forEach((p, i) => {
      p.x = d.x + 4 + (i % 3) * 5;
      p.y = d.y + 4 + Math.floor(i / 3) * 5;
      p.vx = 0; p.vy = 0;
    });
    s.cane.x = s.recinto.mira.x; s.cane.y = s.recinto.mira.y;
    await new Promise((r) => setTimeout(r, 400));
    return { dentro: TG.engine.inspect().game.dentro, stato: TG.engine.getState() };
  });
  check('le pecore nel recinto vengono contate', chiusura.dentro > 0, 'dentro ' + chiusura.dentro);
  check('e col gregge dentro il livello è superato',
    chiusura.stato === 'levelclear' || (await page.textContent('#overlay-title')).includes('superato'),
    chiusura.stato + ' / ' + (await page.textContent('#overlay-title')));
  check('il punteggio è salito', parseInt(await page.textContent('#hud-score'), 10) > 0,
    await page.textContent('#hud-score'));
  await page.click('#btn-back');
  await sleep(200);

  // ---- Mosaico: si gioca a tocchi, si ricompone, non si perde ----
  console.log('\n[mosaico]');
  await page.goto(URL);
  await sleep(300);
  await page.click('.card:has-text("Mosaico")');
  await page.click('.btn:has-text("Gioca")');
  await sleep(300);
  check('mosaico parte', (await page.evaluate(() => TG.engine.getState())) === 'running');
  check('non ha comandi a schermo: si tocca il quadro',
    !(await page.isVisible('#touch-controls')));

  const mosaicoStato = () => page.evaluate(() => {
    const s = TG.engine.inspect().game;
    return {
      cols: s.cols, righe: s.righe, pezzi: s.pezzi, ordine: s.ordine.slice(),
      giusti: s.giusti, mosse: s.mosse, area: s.area, sguardo: s.sguardo,
      classi: s.classi ? s.classi.slice() : null, elementi: s.scena.elementi.length
    };
  });

  /* I tocchi arrivano dove si tocca: il test clicca il centro di un pezzo
     usando la geometria che il gioco dichiara, non numeri inventati. */
  const riquadro = await page.$eval('#canvas', (el) => {
    const r = el.getBoundingClientRect();
    return { x: r.x, y: r.y, w: r.width, h: r.height };
  });
  const tocca = async (st, posto) => {
    const lx = st.area.x + (posto % st.cols) * st.area.cella + st.area.cella / 2;
    const ly = st.area.y + Math.floor(posto / st.cols) * st.area.cella + st.area.cella / 2;
    await page.mouse.click(riquadro.x + (lx / 360) * riquadro.w, riquadro.y + (ly / 480) * riquadro.h);
    await sleep(60);
  };

  const m0 = await mosaicoStato();
  check('il quadro è mescolato', m0.giusti < m0.pezzi, m0.giusti + '/' + m0.pezzi + ' al posto');
  await tocca(m0, 0);
  await tocca(m0, 1);
  const m1 = await mosaicoStato();
  check('toccando due pezzi si scambiano',
    m1.ordine[0] === m0.ordine[1] && m1.ordine[1] === m0.ordine[0] && m1.mosse === 1,
    'mosse ' + m1.mosse);

  // il modello: toccarlo lo mostra grande, ed è il permesso di guardare
  await page.mouse.click(riquadro.x + (24 / 360) * riquadro.w, riquadro.y + (17 / 480) * riquadro.h);
  await sleep(150);
  check('toccando il modello lo si vede grande', (await mosaicoStato()).sguardo);

  /* Il quadro accetta i pezzi indistinguibili uno al posto dell'altro: due
     pezzi di cielo liscio sono lo stesso pezzo, e pretendere la permutazione
     esatta vorrebbe dire guardare un quadro finito e sentirsi dire di no. */
  const gemelli = await page.evaluate(() => {
    const s = TG.engine.inspect().game;
    if (!s.classi) return { misurabile: false };
    const gruppi = {};
    s.classi.forEach((c, i) => { (gruppi[c] = gruppi[c] || []).push(i); });
    const coppia = Object.keys(gruppi).map((k) => gruppi[k]).filter((g) => g.length > 1)[0];
    s.ordine.forEach((_, i) => { s.ordine[i] = i; });
    if (coppia) {
      const t = s.ordine[coppia[0]];
      s.ordine[coppia[0]] = s.ordine[coppia[1]];
      s.ordine[coppia[1]] = t;
    }
    return { misurabile: true, coppia: !!coppia, pezzi: s.pezzi };
  });
  check('il gioco sa quali pezzi sono indistinguibili', gemelli.misurabile);
  await sleep(200);
  const mG = await mosaicoStato();
  if (gemelli.coppia) {
    check('e due gemelli scambiati valgono come quadro finito',
      mG.giusti === mG.pezzi, mG.giusti + '/' + mG.pezzi);
  } else {
    check('in questo quadro non ci sono gemelli: nessuno da accettare', true,
      'tutti i pezzi diversi');
  }

  await sleep(900);
  check('il quadro ricomposto supera il livello',
    (await page.textContent('#overlay-title')).includes('superato'),
    await page.textContent('#overlay-title'));
  check('e il pannello conta le mosse',
    /mosse|mossa/.test(await page.textContent('#overlay-body')),
    (await page.textContent('#overlay-body')).replace(/\s+/g, ' ').slice(0, 80));

  /* Il secondo livello si gioca davvero fino in fondo, a tocchi: è l'unica
     prova che la catena intera — tocco, scambio, quadro finito, livello
     superato — funziona nel browser come nella sandbox. */
  await page.click('.btn:has-text("Livello 2")');
  await sleep(300);
  let stato = await mosaicoStato();
  check('si passa al livello 2 con più pezzi', stato.pezzi > m0.pezzi,
    stato.cols + '×' + stato.righe);
  for (let giro = 0; giro < stato.pezzi * 2 && stato.giusti < stato.pezzi; giro++) {
    const i = stato.ordine.findIndex((v, k) => v !== k);
    if (i < 0) break;
    const j = stato.ordine.indexOf(i);
    await tocca(stato, i);
    await tocca(stato, j);
    stato = await mosaicoStato();
  }
  check('ricomponendolo a tocchi il livello si chiude',
    stato.giusti === stato.pezzi, stato.giusti + '/' + stato.pezzi + ' in ' + stato.mosse + ' mosse');
  await sleep(900);
  check('e il motore lo dichiara superato',
    (await page.textContent('#overlay-title')).includes('superato'),
    await page.textContent('#overlay-title'));
  /* La regola più particolare di questo gioco — due pezzi indistinguibili
     valgono uno per l'altro — vuole un quadro che di gemelli ne abbia. Al
     primo livello, con nove pezzi grossi, spesso sono tutti diversi; si va a
     cercarla dove i pezzi sono piccoli, provando qualche quadro. */
  const gemelliAlti = await page.evaluate(async () => {
    location.hash = '#/g/mosaico';
    for (let prova = 0; prova < 10; prova++) {
      TG.engine.load(TG.registry.get('mosaico'), 8);
      TG.engine.begin();
      TG.ui.hideOverlay();
      await new Promise((r) => setTimeout(r, 140));
      const s = TG.engine.inspect().game;
      if (!s.classi) continue;
      const gruppi = {};
      s.classi.forEach((c, i) => { (gruppi[c] = gruppi[c] || []).push(i); });
      const coppia = Object.keys(gruppi).map((k) => gruppi[k]).filter((g) => g.length > 1)[0];
      if (!coppia) continue;
      s.ordine.forEach((_, i) => { s.ordine[i] = i; });
      const t = s.ordine[coppia[0]];
      s.ordine[coppia[0]] = s.ordine[coppia[1]];
      s.ordine[coppia[1]] = t;
      await new Promise((r) => setTimeout(r, 140));
      const d = TG.engine.inspect().game;
      return { trovato: true, giusti: d.giusti, pezzi: d.pezzi, quadri: prova + 1 };
    }
    return { trovato: false };
  });
  check('due pezzi indistinguibili valgono uno per l\'altro',
    gemelliAlti.trovato && gemelliAlti.giusti === gemelliAlti.pezzi,
    gemelliAlti.trovato
      ? gemelliAlti.giusti + '/' + gemelliAlti.pezzi + ' dopo averne scambiati due (quadro ' + gemelliAlti.quadri + ')'
      : 'nessun quadro con gemelli in dieci prove');
  await sleep(900);

  await page.click('#btn-back');
  await sleep(200);

  /* ---- classifica globale, con un Firebase finto in pagina ---- */
  /* Quello che serve provare nel browser è la catena intera: il pannello che
     chiede il nome prima di giocare, il nome occupato che si può correggere, il
     punteggio che parte alla fine della partita e la riga propria evidenziata
     fra le altre. Il database vero non serve — servirebbero un progetto e una
     classifica pubblica sporcata a ogni esecuzione — e il finto applica le
     stesse regole, quindi quello che passa qui passa anche là. */
  console.log('\n[classifica globale: spenta]');
  check('con ?classifica=off non viene chiesto nessun nome',
    !(await page.isVisible('#modal-nome')) && !(await page.isVisible('#modal')));
  check('e il gioco parte senza passare da lì',
    (await page.evaluate(() => TG.nuvola.attiva())) === false);
  await page.click('.card:has-text("Serpente")');
  await page.click('.btn:has-text("Gioca")');
  await sleep(200);
  await page.click('#btn-board');
  await sleep(250);
  check('con la nuvola spenta la classifica globale non compare',
    !(await page.isVisible('#board-globale')) && (await page.textContent('#board-stato')).includes('non attiva'),
    (await page.textContent('#board-stato')).trim().slice(0, 70));
  check('e quella locale resta al suo posto', await page.isVisible('#board'));
  await page.click('#modal-close');
  await page.click('#btn-back');
  await sleep(200);

  console.log('\n[classifica globale: accesa]');
  const pagina2 = await browser.newPage({ viewport: { width: 420, height: 900 } });
  pagina2.on('pageerror', e => errors.push('pageerror(nuvola): ' + e.message));
  pagina2.on('console', m => { if (m.type() === 'error') errors.push('nuvola: ' + m.text()); });

  const fintoSrc = require('fs').readFileSync(path.join(__dirname, 'finto-firebase.js'), 'utf8');
  await pagina2.addInitScript(fintoSrc + `
    window.__finto = creaFintoFirebase({ url: 'https://finto-db.test' });
    /* Un nome già occupato da un altro giocatore: è il caso che il pannello
       deve saper raccontare, e nel database vero capiterà a chiunque scelga
       un nome comune. */
    window.__finto.dati.nomi['teo'] = 'quello-prima';
    window.__finto.dati.punteggi.zzztest = {
      'quello-prima': { nome: 'Teo', punti: 9000, livello: 9, da: 1, quando: 1, v: 1 }
    };
    window.fetch = window.__finto.fetch;
    window.TG_CLASSIFICA = { url: 'https://finto-db.test', chiave: 'chiave-finta' };
  `);
  await pagina2.goto(URL_VERO);
  await sleep(400);

  check('appena aperta chiede il nome', await pagina2.isVisible('#modal-nome'),
    await pagina2.textContent('#modal-title'));
  check('e spiega che i nomi sono unici',
    (await pagina2.textContent('#nome-intro')).includes('unici'),
    await pagina2.textContent('#nome-intro'));

  await pagina2.fill('#input-nome', 'Teo');
  await pagina2.click('#btn-nome-ok');
  await sleep(400);
  check('un nome già preso viene rifiutato, spiegando perché',
    (await pagina2.textContent('#nome-stato')).includes('già'),
    (await pagina2.textContent('#nome-stato')).trim().slice(0, 70));
  check('e il pannello resta aperto per correggere', await pagina2.isVisible('#modal-nome'));

  await pagina2.fill('#input-nome', 'Michele');
  await pagina2.click('#btn-nome-ok');
  await sleep(400);
  check('un nome libero viene preso', !(await pagina2.isVisible('#modal')),
    (await pagina2.textContent('#nome-stato')).trim().slice(0, 70));
  check('e il nome compare in home',
    (await pagina2.textContent('#home-stats')).includes('Michele'),
    (await pagina2.textContent('#home-stats')).replace(/\s+/g, ' ').slice(-90));
  check('il nome preso è finito nel database',
    await pagina2.evaluate(() => window.__finto.dati.nomi['michele'] ? true : false));

  // un gioco finto per chiudere una partita a comando, come nel blocco [motore]
  await pagina2.evaluate(() => {
    window.__cmd = null;
    TG.registry.register({
      id: 'zzztest', title: 'Test', icon: '🧪', tagline: 'gioco di prova',
      controls: 'none', viewport: { w: 200, h: 200 },
      create: function (api) {
        return {
          start: function () {},
          update: function () {
            if (window.__cmd === 'lose') {
              window.__cmd = null;
              api.addScore(window.__punti || 250);
              api.gameOver({ message: 'fine prova' });
            }
          },
          draw: function (ctx) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 200, 200); }
        };
      }
    });
    location.hash = '#/g/zzztest';
  });
  await sleep(300);
  await pagina2.click('.btn:has-text("Gioca")');
  await sleep(200);
  await pagina2.evaluate(() => { window.__cmd = 'lose'; });
  await sleep(600);
  check('la fine della partita dice che il risultato è partito',
    (await pagina2.textContent('#overlay-body')).includes('verso la classifica globale'),
    (await pagina2.textContent('#overlay-body')).replace(/\s+/g, ' ').slice(0, 120));
  const riga = await pagina2.evaluate(() => {
    const p = window.__finto.dati.punteggi.zzztest;
    const k = Object.keys(p).filter((x) => x !== 'quello-prima')[0];
    return k ? p[k] : null;
  });
  check('e nel database c\'è la riga col nome preso',
    !!riga && riga.nome === 'Michele' && riga.punti === 250, JSON.stringify(riga));

  await pagina2.click('#btn-board');
  await sleep(500);
  const globale = await pagina2.evaluate(() => ({
    visibile: !document.getElementById('board-globale').hidden,
    righe: [...document.querySelectorAll('#board-globale li')].map((li) => li.textContent.replace(/\s+/g, ' ')),
    mie: [...document.querySelectorAll('#board-globale li.is-io')].map((li) => li.textContent.replace(/\s+/g, ' ')),
    stato: document.getElementById('board-stato').textContent
  }));
  check('la classifica globale si vede, con gli altri giocatori dentro',
    globale.visibile && globale.righe.length === 2, JSON.stringify(globale.righe));
  check('ordinata: davanti chi ha più punti',
    /9000/.test(globale.righe[0] || ''), globale.righe[0]);
  check('e la propria riga è evidenziata', globale.mie.length === 1 && /Michele/.test(globale.mie[0]),
    JSON.stringify(globale.mie));
  check('lo stato dice con che nome si è in gara', globale.stato.includes('Michele'),
    globale.stato.trim().slice(0, 70));

  /* Rete giù: la partita deve finire normalmente, il risultato restare in coda
     e la classifica dire che non si raggiunge — non un elenco vuoto, che
     sembrerebbe «non ha giocato nessuno». */
  await pagina2.click('#modal-close');
  await pagina2.evaluate(() => { window.__finto.guasto(true); window.__punti = 900; });
  await pagina2.click('.btn:has-text("Rigioca")').catch(() => {});
  await sleep(200);
  await pagina2.evaluate(() => { window.__cmd = 'lose'; });
  await sleep(600);
  const dopoGuasto = await pagina2.evaluate(() => ({
    stato: TG.engine.getState(), coda: TG.nuvola.inAttesa(), punti: TG.scores.best('zzztest')
  }));
  check('con la rete giù la partita si chiude comunque e resta in locale',
    dopoGuasto.punti === 900 && dopoGuasto.stato === 'over', JSON.stringify(dopoGuasto));
  check('e il risultato aspetta in coda invece di andare perso',
    dopoGuasto.coda === 1, dopoGuasto.coda + ' in coda');
  await pagina2.click('#btn-board');
  await sleep(500);
  check('e la classifica globale dice che non si raggiunge',
    (await pagina2.textContent('#board-stato')).includes('non raggiungibile'),
    (await pagina2.textContent('#board-stato')).trim().slice(0, 80));

  /* Tornata la rete, la coda si svuota da sola: senza questo passaggio il
     risultato fatto in galleria resterebbe lì a meno di giocarne un altro. */
  await pagina2.evaluate(() => { window.__finto.guasto(false); TG.nuvola.sincronizza(); });
  await sleep(600);
  const recuperato = await pagina2.evaluate(() => {
    const p = window.__finto.dati.punteggi.zzztest;
    const k = Object.keys(p).filter((x) => x !== 'quello-prima')[0];
    return { riga: k ? p[k] : null, coda: TG.nuvola.inAttesa() };
  });
  check('tornata la rete il risultato in coda parte da solo',
    !!recuperato.riga && recuperato.riga.punti === 900 && recuperato.coda === 0,
    JSON.stringify(recuperato));
  await pagina2.close();

  console.log('\n[console]');
  check('nessun errore JS', errors.length === 0, errors.join(' | ').slice(0, 300));

  await browser.close();
  console.log(failures === 0 ? '\nTUTTO OK' : '\n' + failures + ' CONTROLLI FALLITI');
  process.exit(failures === 0 ? 0 : 1);
})();
