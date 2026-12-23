/* Mosaico — un quadro da ricomporre, senza fretta.

   È il primo gioco della suite che non si può perdere: niente orologio, niente
   vite, nessun modo di sbagliare. Si tocca un pezzo, se ne tocca un altro e i
   due si scambiano di posto; quando il quadro torna com'era il livello è
   finito. Il livello dopo ha un'immagine più ricca e qualche pezzo in più.

   Due conseguenze di quella scelta, che vale la pena scrivere perché toccano
   il resto del repository:

   - un gioco che non si perde non si può misurare col banco di prova
     (test/balance.js), che conta le partite vinte: qui si vincono tutte, e la
     colonna «fermo» non arriverebbe mai in fondo alla partita. Le sue regole
     stanno quindi in test/regole.js, dove si verifica quello che conta
     davvero — che il mosaico non parta mai già risolto, che ogni pezzo ci sia
     una volta sola, che ricomponendolo il livello si chiuda, e che non esista
     una strada per perdere;
   - il punteggio esiste lo stesso, perché il motore lo registra sempre, ma non
     è una gara: ogni pezzo che arriva al suo posto paga una volta sola, e non
     si tolgono punti a chi lo sposta di nuovo. Le mosse si contano e si
     mostrano, senza premio e senza castigo: servono a chi vuole farsi una
     gara con sé stesso, non a classificare nessuno.

   Le immagini sono disegnate dal gioco, non caricate: la suite si apre anche
   da file:// e un PNG mancante sarebbe un quadro nero. `componi()` costruisce
   la *descrizione* della scena (un elenco di elementi con le loro misure) e
   `disegnaScena()` la disegna: due cose separate perché la prima si può
   verificare nei test, dove non esiste nessuna canvas, e perché la ricchezza
   dell'immagine — che è il modo in cui questo gioco cresce — diventa una cosa
   che si conta invece che un'impressione. */
(function () {
  'use strict';

  var VIS_W = 360, VIS_H = 480;
  var TOP = 34;              // barra con il modello e le mosse
  var MARGINE = 10;
  var FESSURA = 1.5;         // il taglio fra un pezzo e l'altro
  var SCAMBIO = 0.18;        // s di animazione quando due pezzi si scambiano
  var SGUARDO = 1.6;         // s di modello a schermo intero quando lo tocchi
  var FESTA = 0.7;           // s di quadro intero prima del pannello di fine

  /* ---------- tavolozze ----------
     Quattro ore del giorno. La tavolozza decide il cielo, la luce e il tono di
     tutto il resto: un bosco al tramonto non è lo stesso bosco di mezzogiorno,
     e con quattro ore si ottengono quadri diversi senza disegnare quattro
     volte le stesse cose. */
  var ORE = {
    giorno: {
      cielo: ['#8fd3f4', '#dff3fb'], sole: '#ffd964', luce: '#fff3c4',
      monte: ['#9db1c4', '#7a8fa4', '#5d7184'], neve: '#f4f9ff',
      collina: ['#4e9c52', '#3f8a45', '#66b06b'],
      acqua: ['#4aa3d6', '#79c3e6'], tronco: '#5a3a22', chioma: ['#2f7a3a', '#3f9148'],
      casa: ['#e8d6b8', '#d9b48f', '#c98f6a'], tetto: '#9b4a35', finestra: '#f6e39b',
      uccello: '#3a3f4a', stella: '#ffffff'
    },
    alba: {
      cielo: ['#f7b26a', '#fde8c8'], sole: '#fff0a5', luce: '#ffe0a3',
      monte: ['#a99fb8', '#8d83a0', '#6f6686'], neve: '#ffeedd',
      collina: ['#6d9a56', '#55803f', '#86b06a'],
      acqua: ['#d98f6a', '#f0b98c'], tronco: '#4f3320', chioma: ['#3f7a44', '#55934f'],
      casa: ['#f0dcc0', '#e0bb97', '#cc9670'], tetto: '#a8503a', finestra: '#ffd37a',
      uccello: '#4a3f46', stella: '#fff6e0'
    },
    tramonto: {
      cielo: ['#e9643f', '#ffc07a'], sole: '#ffd27a', luce: '#ffb067',
      monte: ['#8d7793', '#6f5a78', '#52405c'], neve: '#f6dcd0',
      collina: ['#4d7349', '#3b5c39', '#5f8a56'],
      acqua: ['#c0553f', '#e08a62'], tronco: '#402a1b', chioma: ['#2f5e39', '#3f7544'],
      casa: ['#e3c7a6', '#cfa47f', '#b8805d'], tetto: '#8e3f30', finestra: '#ffcf6b',
      uccello: '#3a2f35', stella: '#ffe9c9'
    },
    notte: {
      cielo: ['#141c3a', '#2b3a6b'], sole: '#e8eefc', luce: '#9fb3e0',
      monte: ['#3c4668', '#303a57', '#242c45'], neve: '#cdd8f0',
      collina: ['#22402f', '#1a3326', '#2d5440'],
      acqua: ['#1b2a4a', '#2f4670'], tronco: '#2a1f18', chioma: ['#1f4330', '#2a5a3d'],
      casa: ['#4a4458', '#5d5569', '#6f6478'], tetto: '#3a2c3a', finestra: '#ffd87a',
      uccello: '#cdd8f0', stella: '#ffffff'
    }
  };

  /* ---------- livelli ----------
     Due cose crescono insieme: quanti pezzi (piano, perché un mosaico da
     cinquanta pezzi su un telefono è un lavoro, non un passatempo) e quanto è
     ricca l'immagine, che è la cosa chiesta. La ricchezza non è un aggettivo:
     è il numero di elementi che il generatore mette in scena, e si conta. */
  function config(level) {
    /* I pezzi smettono di crescere al settimo livello, a sei per lato: oltre,
       su un telefono, ricomporre un mosaico diventa un lavoro di pazienza e
       non più un passatempo — e la cosa che deve crescere, qui, è il quadro.
       Dal settimo in poi cambia solo quello, che è esattamente il patto. */
    var passo = Math.min(3 + Math.floor((level - 1) / 2), 6);
    var cols = passo;
    var righe = passo + (level % 2 === 0 ? 1 : 0);
    return {
      level: level,
      cols: cols,
      righe: righe,
      pezzi: cols * righe,
      /* Gli elementi in scena: al primo livello un quadro essenziale — cielo,
         un monte, una collina, il sole — all'ultimo un paesaggio pieno. */
      ricchezza: Math.min(4 + Math.round(level * 1.6), 22),
      punti: 4 + level
    };
  }

  /* ---------- il generatore di quadri ----------
     mulberry32: due quadri con lo stesso seme sono lo stesso quadro, ed è
     quello che permette ai test di parlare di un'immagine precisa. */
  function creaRng(seme) {
    var x = seme >>> 0;
    return function () {
      x = (x + 0x6D2B79F5) >>> 0;
      var t = Math.imul(x ^ (x >>> 15), 1 | x);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* Costruisce la descrizione della scena: un elenco di elementi in
     coordinate 0..1, indipendenti da quanto sarà grande il quadro. Chi
     disegna moltiplica; chi verifica conta.

     L'ordine dell'elenco è l'ordine di disegno, dal fondo in avanti: il cielo
     prima di tutto, poi i monti, l'acqua, le colline, e sopra gli alberi e le
     case. Un paesaggio si costruisce per strati, e per strati si legge. */
  function componi(level, seme) {
    var c = config(level);
    var rng = creaRng(seme);
    var oreDisponibili = ['giorno', 'alba', 'tramonto', 'notte'];
    var ora = oreDisponibili[Math.floor(rng() * oreDisponibili.length)];
    var notte = ora === 'notte';
    var scena = { ora: ora, seme: seme, elementi: [] };
    var metti = function (tipo, dati) {
      dati = dati || {};
      dati.tipo = tipo;
      scena.elementi.push(dati);
      return dati;
    };

    metti('cielo');
    var budget = c.ricchezza - 1;      // il cielo non conta come ricchezza

    /* L'astro: sole o luna secondo l'ora, sempre presente. È il pezzo più
       riconoscibile del quadro e dà a chi gioca un appiglio sicuro. */
    metti(notte ? 'luna' : 'sole', {
      x: 0.12 + rng() * 0.76,
      y: 0.08 + rng() * 0.18,
      r: 0.05 + rng() * 0.04
    });
    budget--;

    /* Il cielo vuoto è il nemico di questo gioco: due pezzi di azzurro liscio
       sono lo stesso pezzo, e ricomporre diventa indovinare. Di notte ci
       pensano le stelle; di giorno ci vogliono le nuvole. Non sono decorazione:
       sono la ragione per cui la metà alta del quadro si può ricostruire
       guardandola invece che per esclusione. */
    if (!notte) {
      var nuvole = [];
      var quante2 = 2 + Math.floor(rng() * 3) + Math.floor(level / 3);
      for (var nv = 0; nv < quante2; nv++) {
        var bolle = [];
        var nx = 0.05 + rng() * 0.8, ny = 0.06 + rng() * 0.3;
        var nr = 0.03 + rng() * 0.03;
        var quanteBolle = 3 + Math.floor(rng() * 3);
        for (var bb = 0; bb < quanteBolle; bb++) {
          bolle.push({
            x: nx + bb * nr * 0.75,
            y: ny + (rng() - 0.5) * nr * 0.5,
            r: nr * (0.6 + rng() * 0.6)
          });
        }
        nuvole.push({ bolle: bolle });
      }
      metti('nuvole', { gruppi: nuvole });
      budget--;
    }

    if (notte) {
      var stelle = [];
      var quante = 18 + Math.round(rng() * 22) + level * 3;
      for (var s = 0; s < quante; s++) {
        stelle.push({ x: rng(), y: rng() * 0.55, r: 0.004 + rng() * 0.006 });
      }
      metti('stelle', { punti: stelle });
      budget--;
    }

    // l'orizzonte: dove finisce il cielo e comincia la terra
    var orizzonte = 0.46 + rng() * 0.12;
    scena.orizzonte = orizzonte;

    /* I monti sono creste spezzate: una riga di vertici, non triangoli
       affiancati, perché una cresta continua è quello che si vede guardando le
       Alpi da lontano — e per chi ricompone è una linea che attraversa più
       pezzi, cioè un indizio. */
    var creste = Math.min(1 + Math.floor(rng() * 2) + Math.floor(level / 4), 3);
    for (var m = 0; m < creste && budget > 0; m++) {
      var vertici = [];
      var n = 5 + Math.floor(rng() * 5);
      /* La cresta lontana è la più alta e la più chiara, quella vicina più
         bassa e più scura: è la prospettiva aerea, ed è anche quello che
         distingue tre bande di monte da un muro solo. Ognuna riempie fino in
         fondo al quadro, perché quello che sta davanti la coprirà — riempire
         fino all'orizzonte lasciava una fessura di cielo fra i monti e le
         colline, che a schermo si vedeva eccome. */
      var cima = orizzonte - 0.2 + m * 0.055;
      for (var v = 0; v <= n; v++) {
        vertici.push({
          x: v / n,
          y: cima + (0.02 + rng() * 0.1) * (1 + m * 0.3)
        });
      }
      metti('monti', { vertici: vertici, piano: m, neve: m === 0 && rng() < 0.7 });
      budget--;
    }

    // l'acqua, qualche volta: un lago che riflette il cielo
    var lago = null;
    if (budget > 0 && rng() < 0.55) {
      /* Il lago è una fascia che tocca i due bordi del quadro, non un
         rettangolo in mezzo: un rettangolo con gli spigoli, appoggiato sopra
         ai monti, sembrava un pannello dell'interfaccia finito lì per
         sbaglio. L'acqua all'orizzonte si legge perché *attraversa*, e la
         riva di sotto la nascondono le colline. */
      lago = metti('lago', {
        y: orizzonte,
        h: 0.06 + rng() * 0.06,
        x: 0,
        w: 1
      });
      budget--;
    }

    // colline in primo piano: due o tre bande morbide
    var bande = Math.min(2 + Math.floor(rng() * 2), budget);
    for (var b = 0; b < bande; b++) {
      metti('collina', {
        y: orizzonte + 0.1 + b * (0.1 + rng() * 0.06),
        ampiezza: 0.02 + rng() * 0.05,
        onde: 1 + Math.floor(rng() * 3),
        tinta: b % 3
      });
      budget--;
    }

    /* Il prato in primo piano ha lo stesso problema del cielo, e la stessa
       cura: ciuffi, sassi e fiorellini sparsi. Senza, la fascia bassa del
       quadro era una tinta unita — a schermo si vedevano otto pezzi di verde
       identici, che non si ricompongono guardandoli ma a tentativi. */
    metti('prato', {
      segni: (function () {
        var segni = [];
        var quanti = 30 + level * 7;
        for (var k = 0; k < quanti; k++) {
          segni.push({
            x: rng(),
            y: orizzonte + 0.12 + rng() * (0.95 - orizzonte - 0.12),
            r: 0.004 + rng() * 0.008,
            tipo: rng() < 0.22 ? 'fiore' : (rng() < 0.3 ? 'sasso' : 'ciuffo')
          });
        }
        return segni;
      })()
    });
    budget--;

    /* Quello che resta del budget va in alberi, case e uccelli: sono gli
       elementi che danno dettaglio locale, cioè la cosa che rende un pezzo
       riconoscibile da un altro. Un cielo liscio è bello e inutile: due pezzi
       di cielo vuoto sono lo stesso pezzo, e il quadro diventa indovinello. */
    var cose = [];
    while (budget > 0) {
      var scelta = rng();
      if (scelta < 0.48) cose.push('albero');
      else if (scelta < 0.78) cose.push('casa');
      else cose.push('uccelli');
      budget--;
    }
    /* Gli uccelli stanno in cielo e vanno dietro a tutto il resto; alberi e
       case si ordinano per altezza sul quadro, così chi sta più in basso è
       più vicino e copre chi sta dietro. Senza, una casa lontana finiva
       davanti a un albero vicino e il paesaggio si appiattiva. */
    cose.sort(function (a, b) {
      if (a === b) return 0;
      if (a === 'uccelli') return -1;
      if (b === 'uccelli') return 1;
      return 0;
    });
    var daOrdinare = [];
    cose.forEach(function (tipo) {
      var y = orizzonte + 0.1 + rng() * (0.94 - orizzonte - 0.1);
      if (tipo === 'albero') {
        daOrdinare.push({
          tipo: 'albero',
          x: 0.04 + rng() * 0.92,
          y: y,
          h: 0.08 + rng() * 0.1,
          chioma: Math.floor(rng() * 2)
        });
      } else if (tipo === 'casa') {
        daOrdinare.push({
          tipo: 'casa',
          x: 0.06 + rng() * 0.86,
          y: y,
          w: 0.08 + rng() * 0.07,
          h: 0.06 + rng() * 0.05,
          muro: Math.floor(rng() * 3),
          /* Le finestre arrivano coi livelli: sono il dettaglio più piccolo
             del quadro, e al primo livello non servono a nessuno. */
          finestre: level >= 4 ? 1 + Math.floor(rng() * 2) : 0
        });
      } else {
        var stormo = [];
        var quanti = 2 + Math.floor(rng() * 3);
        var bx = 0.1 + rng() * 0.7, by = 0.12 + rng() * 0.25;
        for (var u = 0; u < quanti; u++) {
          stormo.push({ x: bx + u * (0.03 + rng() * 0.03), y: by + (rng() - 0.5) * 0.06 });
        }
        metti('uccelli', { punti: stormo, r: 0.012 + rng() * 0.008 });
      }
    });
    daOrdinare.sort(function (a, b) { return a.y - b.y; });
    daOrdinare.forEach(function (e) { metti(e.tipo, e); });

    if (lago) scena.lago = lago;
    return scena;
  }

  /* ---------- il gioco ---------- */

  TG.registry.register({
    id: 'mosaico',
    title: 'Mosaico',
    icon: '🧩',
    tagline: 'Un quadro da ricomporre, con calma: non si perde mai.',
    scoreLabel: 'Punti',
    controls: 'none',
    viewport: { w: VIS_W, h: VIS_H },
    howto: '<b>Comandi:</b> tocca un pezzo e poi un altro, e i due si ' +
      'scambiano di posto. Il quadro è finito quando ogni pezzo è tornato al ' +
      'suo posto. <b>Non c\'è nessun orologio e non si può perdere</b>: le ' +
      'mosse si contano soltanto per curiosità. In alto a sinistra c\'è il ' +
      '<b>modello</b>: toccandolo lo vedi grande per qualche istante, tutte ' +
      'le volte che vuoi. Salendo di livello il quadro si fa più ricco — ' +
      'alberi, case, uccelli, finestre accese — e i pezzi aumentano piano.',

    levelInfo: function (level) {
      var c = config(level);
      return 'Livello ' + level + ': ' + c.cols + '×' + c.righe + ' pezzi, ' +
        'quadro con ' + c.ricchezza + ' elementi';
    },

    create: function (api) {
      var c = config(1);
      var scena = null;
      var ordine = [];           // ordine[posto] = indice del pezzo che ci sta
      var premiati = [];         // un pezzo paga punti una volta sola
      var selezione = -1;
      var mosse = 0;
      var completo = 0;          // s di quadro intero prima del pannello
      var sguardo = 0;           // s di modello a schermo intero
      var anim = null;           // { a, b, t } scambio in corso
      var area = { x: 0, y: 0, w: 0, h: 0, cella: 0 };
      var quadro = null;         // canvas del quadro intero (solo nel browser)
      var classi = null;         // pezzi indistinguibili fra loro

      /* ---------- avvio ---------- */

      function misura() {
        var dispW = VIS_W - MARGINE * 2;
        var dispH = VIS_H - TOP - MARGINE * 2;
        var cella = Math.floor(Math.min(dispW / c.cols, dispH / c.righe));
        area.cella = cella;
        area.w = cella * c.cols;
        area.h = cella * c.righe;
        area.x = Math.round((VIS_W - area.w) / 2);
        area.y = Math.round(TOP + (VIS_H - TOP - area.h) / 2);
      }

      /* Mescolare bene vuol dire due cose: che nessuno ritrovi il quadro già
         fatto, e che non ci sia una manciata di pezzi già a posto per caso —
         il che farebbe sembrare il livello rotto invece che fortunato. Si
         rimescola finché i pezzi giusti non sono pochissimi. */
      function mescola(rng) {
        var n = c.pezzi;
        var tentativi = 0;
        do {
          ordine = [];
          for (var i = 0; i < n; i++) ordine.push(i);
          for (var j = n - 1; j > 0; j--) {
            var k = Math.floor(rng() * (j + 1));
            var t = ordine[j]; ordine[j] = ordine[k]; ordine[k] = t;
          }
          tentativi++;
        } while (tentativi < 40 && giusti() > Math.max(0, Math.floor(n * 0.08)));
      }

      /* Due pezzi di cielo liscio sono lo stesso pezzo. Misurato sul quadro
         vero: al decimo livello capita di averne fino a diciotto coppie
         indistinguibili, e qualcuna identica al pixel. Pretendere che ognuno
         torni esattamente nella sua casella vorrebbe dire guardare un quadro
         finito e sentirsi dire di no — il modo peggiore di essere difficili, e
         in un passatempo è inaccettabile.

         Quindi il gioco guarda il quadro, non la permutazione: un pezzo è a
         posto se è il suo, *oppure* se è indistinguibile da quello che ci
         andrebbe. Le classi di somiglianza si calcolano una volta sola dal
         quadro disegnato (quattro medie per pezzo, una per quadrante, che
         distinguono anche due pezzi con la stessa media ma disegno diverso).
         Fuori dal browser non c'è canvas e non c'è niente da misurare: lì vale
         la regola stretta, che è quella che i test usano. */
      function aPosto(slot) {
        if (ordine[slot] === slot) return true;
        return !!classi && classi[ordine[slot]] === classi[slot];
      }

      function giusti() {
        var n = 0;
        for (var i = 0; i < ordine.length; i++) if (aPosto(i)) n++;
        return n;
      }

      function calcolaClassi() {
        if (classi || !quadro || typeof document === 'undefined') return;
        var g = quadro.getContext('2d');
        var cella = area.cella;
        var firme = [];
        for (var p = 0; p < c.pezzi; p++) {
          var col = p % c.cols, rig = Math.floor(p / c.cols);
          var d;
          try {
            d = g.getImageData(col * cella + 1, rig * cella + 1, cella - 2, cella - 2).data;
          } catch (e) {
            classi = null;
            return;                      // niente da fare: resta la regola stretta
          }
          var lato = Math.max(1, Math.round(Math.sqrt(d.length / 4)));
          var q = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
          for (var i = 0; i < d.length; i += 4) {
            var px = (i / 4) % lato, py = Math.floor((i / 4) / lato);
            var qi = (py < lato / 2 ? 0 : 2) + (px < lato / 2 ? 0 : 1);
            q[qi][0] += d[i]; q[qi][1] += d[i + 1]; q[qi][2] += d[i + 2]; q[qi][3]++;
          }
          firme.push(q.map(function (v) {
            return [v[0] / Math.max(1, v[3]), v[1] / Math.max(1, v[3]), v[2] / Math.max(1, v[3])];
          }));
        }
        classi = [];
        for (var a = 0; a < firme.length; a++) {
          classi[a] = a;
          for (var b = 0; b < a; b++) {
            var dist = 0;
            for (var k = 0; k < 4; k++) {
              dist += Math.abs(firme[a][k][0] - firme[b][k][0]) +
                Math.abs(firme[a][k][1] - firme[b][k][1]) +
                Math.abs(firme[a][k][2] - firme[b][k][2]);
            }
            if (dist < 6) { classi[a] = classi[b]; break; }
          }
        }
      }

      function start(level) {
        c = config(level);
        var seme = (Math.random() * 4294967296) >>> 0;
        scena = componi(level, seme);
        misura();
        mescola(creaRng((seme ^ 0x5bf03635) >>> 0));
        premiati = [];
        for (var i = 0; i < c.pezzi; i++) premiati.push(false);
        selezione = -1;
        mosse = 0;
        completo = 0;
        sguardo = 0;
        anim = null;
        quadro = null;           // si ridisegna al primo fotogramma
        classi = null;
      }

      /* ---------- tocchi ---------- */

      function postoDa(x, y) {
        if (x < area.x || y < area.y || x > area.x + area.w || y > area.y + area.h) return -1;
        var col = Math.floor((x - area.x) / area.cella);
        var rig = Math.floor((y - area.y) / area.cella);
        if (col < 0 || rig < 0 || col >= c.cols || rig >= c.righe) return -1;
        return rig * c.cols + col;
      }

      function sulModello(x, y) {
        return x >= MARGINE - 2 && x <= MARGINE + 42 && y >= 3 && y <= TOP - 3;
      }

      function tocca(x, y) {
        if (completo > 0) return;
        if (sulModello(x, y)) {
          sguardo = SGUARDO;                       // un'occhiata al modello
          api.sfx.tone(660, 0.05, 'sine', 0.05);
          return;
        }
        if (sguardo > 0) { sguardo = 0; return; }  // il primo tocco chiude il modello
        var posto = postoDa(x, y);
        if (posto < 0) return;
        if (selezione < 0) {
          selezione = posto;
          api.sfx.tone(520, 0.04, 'sine', 0.06);
          return;
        }
        if (posto === selezione) {                 // ci si ripensa
          selezione = -1;
          api.sfx.tone(380, 0.04, 'sine', 0.05);
          return;
        }
        scambia(selezione, posto);
        selezione = -1;
      }

      function scambia(a, b) {
        var t = ordine[a]; ordine[a] = ordine[b]; ordine[b] = t;
        mosse++;
        anim = { a: a, b: b, t: SCAMBIO };
        api.sfx.tone(300, 0.04, 'triangle', 0.07);
        /* Ogni pezzo paga una volta sola, quando arriva a casa: non si tolgono
           punti a chi lo rimuove, perché in un passatempo il ripensamento non
           è un errore. */
        [a, b].forEach(function (p) {
          if (aPosto(p) && !premiati[p]) {
            premiati[p] = true;
            api.addScore(c.punti);
            api.sfx.tone(760, 0.07, 'sine', 0.08, 980);
          }
        });
      }

      /* ---------- ciclo ---------- */

      function update(dt) {
        var tap;
        while ((tap = api.input.takeTap())) tocca(tap.x, tap.y);

        if (anim) {
          anim.t -= dt;
          if (anim.t <= 0) anim = null;
        }
        if (sguardo > 0) sguardo -= dt;

        if (completo > 0) {
          completo -= dt;
          if (completo <= 0) {
            api.levelComplete({
              bonus: 10 * c.level,
              message: 'Quadro ricomposto in ' + mosse +
                (mosse === 1 ? ' mossa' : ' mosse') + '.'
            });
          }
          return;
        }

        if (giusti() === c.pezzi && !anim) {
          /* Un attimo di quadro intero, senza fessure, prima del pannello: è
             il momento per cui si gioca, e il motore lo coprirebbe subito. */
          completo = FESTA;
          selezione = -1;
          sguardo = 0;
        }
      }

      function state() {
        return {
          cols: c.cols,
          righe: c.righe,
          pezzi: c.pezzi,
          ordine: ordine,
          scena: scena,
          selezione: selezione,
          mosse: mosse,
          giusti: giusti(),
          completo: completo > 0,
          area: area,
          sguardo: sguardo > 0,
          /* Le classi di somiglianza: due pezzi con la stessa classe sono
             indistinguibili a occhio, e il gioco li accetta uno al posto
             dell'altro. Nulla fuori dal browser, dove non c'è un quadro
             disegnato da misurare. */
          classi: classi,
          /* Niente tempo e niente vite: non c'è un campo che manca, non
             esistono proprio. Lo dice anche a chi legge lo stato. */
          siPuoPerdere: false
        };
      }

      /* ---------- disegno ----------
         Il quadro si disegna una volta sola in una canvas grande come il
         mosaico, e poi i pezzi sono ritagli di quella: sessanta ritagli per
         fotogramma costano niente, mentre ridisegnare monti, alberi e case
         sessanta volte costerebbe tutto. La preparazione è pigra, dentro al
         primo draw(): nella sandbox dei test `document` non esiste, e i test
         non disegnano mai. */

      function disegnaScena(g, w, h, scena) {
        var t = ORE[scena.ora];
        var px = function (v) { return v * w; };
        var py = function (v) { return v * h; };

        scena.elementi.forEach(function (e) {
          if (e.tipo === 'cielo') {
            var grad = g.createLinearGradient(0, 0, 0, h);
            grad.addColorStop(0, t.cielo[0]);
            grad.addColorStop(1, t.cielo[1]);
            g.fillStyle = grad;
            g.fillRect(0, 0, w, h);

          } else if (e.tipo === 'stelle') {
            g.fillStyle = t.stella;
            e.punti.forEach(function (s) {
              g.globalAlpha = 0.5 + (s.r * 80);
              g.beginPath();
              g.arc(px(s.x), py(s.y), Math.max(0.7, px(s.r)), 0, Math.PI * 2);
              g.fill();
            });
            g.globalAlpha = 1;

          } else if (e.tipo === 'nuvole') {
            e.gruppi.forEach(function (gr) {
              g.fillStyle = 'rgba(255,255,255,0.82)';
              gr.bolle.forEach(function (b) {
                g.beginPath();
                g.arc(px(b.x), py(b.y), px(b.r), 0, Math.PI * 2);
                g.fill();
              });
              // la pancia d'ombra, che le fa nuvole e non palle di cotone
              g.fillStyle = 'rgba(255,255,255,0.5)';
              gr.bolle.forEach(function (b) {
                g.beginPath();
                g.arc(px(b.x), py(b.y + b.r * 0.45), px(b.r * 0.7), 0, Math.PI * 2);
                g.fill();
              });
            });

          } else if (e.tipo === 'sole' || e.tipo === 'luna') {
            var cx = px(e.x), cy = py(e.y), r = px(e.r);
            var alone = g.createRadialGradient(cx, cy, r * 0.6, cx, cy, r * 2.6);
            alone.addColorStop(0, t.luce);
            alone.addColorStop(1, 'rgba(255,255,255,0)');
            g.globalAlpha = 0.55;
            g.fillStyle = alone;
            g.beginPath();
            g.arc(cx, cy, r * 2.6, 0, Math.PI * 2);
            g.fill();
            g.globalAlpha = 1;
            g.fillStyle = t.sole;
            g.beginPath();
            g.arc(cx, cy, r, 0, Math.PI * 2);
            g.fill();
            if (e.tipo === 'luna') {               // il morso che la fa luna
              g.fillStyle = t.cielo[0];
              g.beginPath();
              g.arc(cx + r * 0.42, cy - r * 0.28, r * 0.92, 0, Math.PI * 2);
              g.fill();
            }

          } else if (e.tipo === 'monti') {
            g.fillStyle = t.monte[Math.min(e.piano, t.monte.length - 1)];
            g.beginPath();
            g.moveTo(0, h);
            e.vertici.forEach(function (v) { g.lineTo(px(v.x), py(v.y)); });
            g.lineTo(w, h);
            g.closePath();
            g.fill();
            if (e.neve) {
              // la neve sta sulle cime, non su tutta la cresta
              g.fillStyle = t.neve;
              e.vertici.forEach(function (v, i) {
                if (i === 0 || i === e.vertici.length - 1) return;
                var prima = e.vertici[i - 1], dopo = e.vertici[i + 1];
                if (v.y > prima.y || v.y > dopo.y) return;      // non è una cima
                g.beginPath();
                g.moveTo(px(v.x), py(v.y));
                g.lineTo(px(v.x) - px(0.028), py(v.y) + py(0.03));
                g.lineTo(px(v.x) + px(0.028), py(v.y) + py(0.03));
                g.closePath();
                g.fill();
              });
            }

          } else if (e.tipo === 'lago') {
            var acqua = g.createLinearGradient(0, py(e.y), 0, py(e.y + e.h));
            acqua.addColorStop(0, t.acqua[1]);
            acqua.addColorStop(1, t.acqua[0]);
            g.fillStyle = acqua;
            g.fillRect(px(e.x), py(e.y), px(e.w), py(e.h));
            // la riga di luce sul filo dell'acqua, e qualche increspatura corta
            g.fillStyle = 'rgba(255,255,255,0.35)';
            g.fillRect(px(e.x), py(e.y), px(e.w), 1);
            g.fillStyle = 'rgba(255,255,255,0.16)';
            for (var o = 0; o < 7; o++) {
              var oy = py(e.y + e.h * (0.25 + (o % 4) * 0.18));
              var ox = px(0.06 + ((o * 0.37) % 0.8));
              g.fillRect(ox, oy, px(0.05 + (o % 3) * 0.03), 1);
            }

          } else if (e.tipo === 'collina') {
            g.fillStyle = t.collina[e.tinta % t.collina.length];
            g.beginPath();
            g.moveTo(0, h);
            g.lineTo(0, py(e.y));
            for (var x = 0; x <= w; x += 6) {
              var q = x / w;
              g.lineTo(x, py(e.y + Math.sin(q * Math.PI * e.onde * 2) * e.ampiezza));
            }
            g.lineTo(w, h);
            g.closePath();
            g.fill();

          } else if (e.tipo === 'prato') {
            e.segni.forEach(function (sg) {
              var sx = px(sg.x), sy = py(sg.y), sr = px(sg.r);
              if (sg.tipo === 'fiore') {
                g.fillStyle = t.finestra;
                g.beginPath();
                g.arc(sx, sy, sr, 0, Math.PI * 2);
                g.fill();
              } else if (sg.tipo === 'sasso') {
                g.fillStyle = t.monte[t.monte.length - 1];
                g.beginPath();
                g.ellipse(sx, sy, sr * 1.6, sr, 0, 0, Math.PI * 2);
                g.fill();
              } else {
                g.strokeStyle = t.collina[2 % t.collina.length];
                g.lineWidth = Math.max(1, sr * 0.8);
                g.beginPath();
                g.moveTo(sx, sy);
                g.lineTo(sx - sr, sy - sr * 2.2);
                g.moveTo(sx, sy);
                g.lineTo(sx + sr * 0.9, sy - sr * 2);
                g.stroke();
              }
            });

          } else if (e.tipo === 'albero') {
            var ax = px(e.x), ay = py(e.y), ah = py(e.h);
            g.fillStyle = t.tronco;
            g.fillRect(ax - ah * 0.06, ay - ah * 0.34, ah * 0.12, ah * 0.34);
            g.fillStyle = t.chioma[e.chioma % t.chioma.length];
            if (e.chioma === 0) {                  // conifera
              g.beginPath();
              g.moveTo(ax, ay - ah);
              g.lineTo(ax - ah * 0.34, ay - ah * 0.28);
              g.lineTo(ax + ah * 0.34, ay - ah * 0.28);
              g.closePath();
              g.fill();
            } else {                               // latifoglia
              g.beginPath();
              g.arc(ax, ay - ah * 0.62, ah * 0.36, 0, Math.PI * 2);
              g.fill();
            }

          } else if (e.tipo === 'casa') {
            var hx = px(e.x), hy = py(e.y), hw = px(e.w), hh = py(e.h);
            g.fillStyle = t.casa[e.muro % t.casa.length];
            g.fillRect(hx, hy - hh, hw, hh);
            g.fillStyle = t.tetto;
            g.beginPath();
            g.moveTo(hx - hw * 0.12, hy - hh);
            g.lineTo(hx + hw / 2, hy - hh * 1.6);
            g.lineTo(hx + hw * 1.12, hy - hh);
            g.closePath();
            g.fill();
            for (var f = 0; f < e.finestre; f++) {
              g.fillStyle = t.finestra;
              g.fillRect(hx + hw * (0.18 + f * 0.42), hy - hh * 0.7, hw * 0.22, hh * 0.3);
            }

          } else if (e.tipo === 'uccelli') {
            g.strokeStyle = t.uccello;
            g.lineWidth = Math.max(1, px(0.004));
            e.punti.forEach(function (u) {
              var ux = px(u.x), uy = py(u.y), ur = px(e.r);
              g.beginPath();
              g.moveTo(ux - ur, uy);
              g.quadraticCurveTo(ux - ur * 0.5, uy - ur * 0.7, ux, uy);
              g.quadraticCurveTo(ux + ur * 0.5, uy - ur * 0.7, ux + ur, uy);
              g.stroke();
            });
          }
        });
      }

      function preparaQuadro() {
        if (quadro || typeof document === 'undefined' || !scena) return;
        var cv = document.createElement('canvas');
        cv.width = area.w;
        cv.height = area.h;
        disegnaScena(cv.getContext('2d'), cv.width, cv.height, scena);
        quadro = cv;
        calcolaClassi();
      }

      /* La posizione a schermo di un pezzo, con lo scambio in corso: i due
         pezzi che si stanno scambiando viaggiano uno verso l'altro invece di
         saltare. Un salto si legge come un difetto, un viaggio si legge come
         una mossa — ed è anche il modo in cui si capisce cosa è appena
         successo se si tocca per sbaglio. */
      function postoXY(posto) {
        var col = posto % c.cols, rig = Math.floor(posto / c.cols);
        var x = area.x + col * area.cella;
        var y = area.y + rig * area.cella;
        if (anim && (posto === anim.a || posto === anim.b)) {
          var altro = posto === anim.a ? anim.b : anim.a;
          var ac = altro % c.cols, ar = Math.floor(altro / c.cols);
          var k = Math.max(0, anim.t / SCAMBIO);          // 1 → 0
          x += (area.x + ac * area.cella - x) * k;
          y += (area.y + ar * area.cella - y) * k;
        }
        return { x: x, y: y };
      }

      function draw(ctx) {
        if (!scena) return;
        preparaQuadro();

        ctx.fillStyle = '#0d1117';
        ctx.fillRect(0, 0, VIS_W, VIS_H);

        // il telaio del mosaico, che si vede dove manca un pezzo
        ctx.fillStyle = '#161b22';
        ctx.fillRect(area.x - 3, area.y - 3, area.w + 6, area.h + 6);

        var fessura = completo > 0 ? FESSURA * Math.max(0, completo / FESTA) : FESSURA;
        var cella = area.cella;

        for (var posto = 0; posto < c.pezzi; posto++) {
          var pezzo = ordine[posto];
          var pc = pezzo % c.cols, pr = Math.floor(pezzo / c.cols);
          var dove = postoXY(posto);
          if (quadro) {
            ctx.drawImage(
              quadro,
              pc * cella, pr * cella, cella, cella,
              dove.x + fessura / 2, dove.y + fessura / 2,
              cella - fessura, cella - fessura
            );
          } else {
            ctx.fillStyle = '#243049';
            ctx.fillRect(dove.x + fessura / 2, dove.y + fessura / 2, cella - fessura, cella - fessura);
          }
        }

        // il pezzo scelto: un bordo chiaro, senza lampeggi
        if (selezione >= 0) {
          var s = postoXY(selezione);
          ctx.strokeStyle = '#f2efe4';
          ctx.lineWidth = 2;
          ctx.strokeRect(s.x + 1, s.y + 1, cella - 2, cella - 2);
        }

        disegnaBarra(ctx);

        // il modello a schermo intero, finché dura l'occhiata
        if (sguardo > 0 && quadro) {
          var op = Math.min(1, sguardo / 0.25);
          ctx.globalAlpha = 0.86 * op;
          ctx.fillStyle = '#05070c';
          ctx.fillRect(0, 0, VIS_W, VIS_H);
          ctx.globalAlpha = op;
          ctx.drawImage(quadro, area.x, area.y, area.w, area.h);
          ctx.globalAlpha = 1;
          ctx.strokeStyle = '#2a3140';
          ctx.lineWidth = 1;
          ctx.strokeRect(area.x, area.y, area.w, area.h);
        }
      }

      function disegnaBarra(ctx) {
        ctx.fillStyle = '#121620';
        ctx.fillRect(0, 0, VIS_W, TOP);
        ctx.fillStyle = '#2a3140';
        ctx.fillRect(0, TOP - 1, VIS_W, 1);

        // il modello, sempre lì: è il permesso di guardare la soluzione
        var mw = 40, mh = Math.round(mw * area.h / Math.max(1, area.w));
        if (mh > TOP - 8) { mh = TOP - 8; mw = Math.round(mh * area.w / Math.max(1, area.h)); }
        var mx = MARGINE, my = Math.round((TOP - mh) / 2);
        if (quadro) ctx.drawImage(quadro, mx, my, mw, mh);
        else { ctx.fillStyle = '#243049'; ctx.fillRect(mx, my, mw, mh); }
        ctx.strokeStyle = '#3a4252';
        ctx.lineWidth = 1;
        ctx.strokeRect(mx + 0.5, my + 0.5, mw - 1, mh - 1);

        ctx.fillStyle = '#93a1b1';
        ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
        ctx.textBaseline = 'middle';
        ctx.fillText('modello', mx + mw + 8, TOP / 2);

        var testo = giusti() + '/' + c.pezzi + ' al posto · ' + mosse +
          (mosse === 1 ? ' mossa' : ' mosse');
        ctx.textAlign = 'right';
        ctx.fillStyle = '#e6edf3';
        ctx.fillText(testo, VIS_W - MARGINE, TOP / 2);
        ctx.textAlign = 'left';
      }

      return { start: start, update: update, draw: draw, state: state };
    }
  });
})();
