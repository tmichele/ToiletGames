# 🚽 ToiletGames

Suite di giochi single player che gira in una pagina HTML. Nessun server,
nessuna dipendenza, nessun build: apri `index.html` (anche con doppio click,
da `file://`) e giochi.

## Cosa c'è dentro

| Gioco | Idea | Come cresce la difficoltà |
| --- | --- | --- |
| 🐍 **Serpente** | Snake a griglia | Più velocità, più bocconi richiesti, bordi mortali e ostacoli dal livello 3 |
| 🏓 **Pong CPU** | Uno contro uno con avversario simulato | La CPU è più rapida e sbaglia meno la mira, pallina più veloce, racchetta più corta. Durante il set **entrambe** le racchette si accorciano |
| 🧠 **Memoria** | Ripeti la sequenza luminosa | Da 4 a 9 riquadri, sequenze più lunghe, riproduzione più rapida, tempo limite per tocco |
| 🧱 **Mattoni** | Breakout con combo e mattoni speciali | Più file, mattoni turbo dal 2° livello, impazziti dal 3°, corazzati dal 5°, un fantasma (uno solo) dal 12°; le vite valgono per tutta la partita |
| 🏒 **Air Hockey** | Tavolo ad aria contro la CPU | Il portiere avversario copre meglio la porta, rientra più in fretta dopo il tiro, la sua porta si restringe |
| 🐹 **Talpe** | Whack a mole a tempo | Restano fuori sempre meno (1,5s al 1° livello, 0,4s al 9°) e sono più numerose; bombe dal 3°, grigie come le talpe e col grigio ogni tanto scambiato: conta solo la miccia |
| 🔴 **Forza 4** | Quattro di fila, vs CPU o in due | La CPU guarda sempre più mosse avanti (minimax) e smette di svarionare |
| 🔢 **Tessere** | Rompicapo scorrevole (il «quindici») | Griglia da 3×3 (livelli 1-2) a 4×4 e 5×5, mescolamento più profondo; il tempo cresce con la griglia — un paio di minuti per il 3×3, quattro per il 4×4, oltre sei per il 5×5 |
| 🧭 **Labirinto** | Prima persona, con una mappa che si dimentica | Labirinto più grande, memoria della mappa più corta (24s al 1° livello, 10s al 10°), meno alberi, vista più corta |
| 🍕 **Pizze** | Consegne a domicilio in 3D, per le strade vere di Codiverno, fra traffico e semafori | Turni più lunghi e più lontani dalla pizzeria, più pizze per giro (una fino al 2°, due fino al 4°, poi tre) e un margine di calore che si stringe: dal +54% sul tempo di un buon guidatore al primo turno al +5% del decimo |
| 🐕 **Gregge** | Cane da pastore in pixel art sulle Alpi: le pecore non si comandano, si spingono | Più pecore (da 4 a 14), pascolo più largo (fino a 1,74×), boschi che spaccano il gruppo, dirupi dal 3° livello, pecore nere che si fanno avvicinare di più. Il tempo è il lavoro che il livello chiede — quattro secondi e due a pecora più la strada — per un margine che si stringe, dal +61% del primo livello al +25% del decimo |
| 🧩 **Mosaico** | Un quadro da ricomporre a tocchi, senza orologio: l'unico gioco della suite che non si può perdere | I pezzi crescono piano e si fermano a 6×7; a crescere davvero è il quadro — da 7 elementi in scena al primo livello a 20 al decimo, fra nuvole, creste di monti, lago, boschi, case con le finestre accese e stormi |
| 👾 **Orda** | Sparatutto dall'alto in un dungeon di camere e corridoi: i mostri dormono finché non ti vedono | Ondate più numerose, mostri più veloci e con la vista più lunga (quindi se ne sveglia di più tutti insieme), tipi nuovi che si aggiungono ai vecchi — scattanti dal 2°, corazzati dal 3°, tiratori dal 4°, gemelli che si sdoppiano dal 7° — e un boss ogni cinque livelli |

Il **Labirinto** si gioca in prima persona con il joystick. La pianta non è mai
data: si disegna da sé in alto a destra con quello che i tuoi occhi hanno
davvero visto — un ventaglio di raggi marca le celle in vista — e **sbiadisce
col tempo**, finché quello che hai visto troppo fa non lo ricordi più. Gli altri
riferimenti sono il **numero di zona** dipinto sulle pareti (il labirinto è
diviso in nove settori, ognuno con la sua tinta), la bussola che indica dove sta
l'uscita ma non come arrivarci, e gli alberi che spuntano oltre i muri, fermi e
diversi uno dall'altro per tinta e sagoma. L'**arrivo** si vede da lontano: una
colonna di luce verde che supera i muri, e sotto la statua di pietra di un
bestione rosa addormentato — la si raggiunge per chiudere il livello. La scena è disegnata in raycasting
sul canvas 2D, senza WebGL, a 60 fps.

In **Gregge** si conduce un gregge, e condurre non è comandare: il cane muove
la paura, e le pecore fanno il resto. Ognuna somma quattro spinte — via dal
cane, verso le compagne che ha intorno, via da quelle addosso, via dagli
ostacoli — che è il modello di Strömbom per la conduzione del gregge. Da quelle
quattro righe viene gratis tutto il mestiere: **stare dietro al gruppo rispetto
al recinto lo fa avanzare, stare di fianco lo fa girare, arrivargli addosso in
mezzo lo spacca in due.** Non c'è una regola che lo dica, è geometria.

I **dirupi** sono la difficoltà del paesaggio, e valgono in modo diverso per te
e per loro: il cane si ferma sul bordo come fa un cane vero, quindi il vuoto per
te è una sponda da usare; le pecore lo trattano da staccionata finché possono,
ma se le schiacci contro il vuoto con il muso addosso ci finiscono dentro.
Oltre il numero di perdite consentite il turno è chiuso. I **boschi** non
fermano nessuno: dividono, e un gregge diviso è due greggi da rimettere
insieme. La grafica è pixel art disegnata in questo repository, sprite per
sprite, con la montagna in fondo al pascolo e la luce che si spegne mentre il
tempo finisce.

**Mosaico** è il passatempo della suite: si tocca un pezzo, se ne tocca un
altro, i due si scambiano di posto, e quando il quadro torna com'era il livello
è finito. Non c'è un orologio, non ci sono vite, **non esiste un modo di
perdere** — le mosse si contano e si mostrano, senza premio e senza castigo. Il
modello sta sempre in alto a sinistra e toccandolo si vede grande: guardare la
soluzione è parte del gioco, non un imbroglio.

I quadri li disegna il gioco, uno diverso a ogni partita: cielo con le nuvole o
con le stelle, sole o luna, creste di monti in prospettiva aerea, un lago
all'orizzonte, colline, boschi, case con le finestre accese, stormi. La
ricchezza della scena è il modo in cui il gioco cresce — da 7 elementi al primo
livello a 20 al decimo — mentre i pezzi si fermano a 6×7: oltre, su un
telefono, ricomporre diventa un lavoro di pazienza invece che un passatempo.

Una regola che vale la pena raccontare: **il quadro è finito quando si vede
finito.** Due pezzi di cielo liscio sono lo stesso pezzo, e misurando il
generatore se ne trovavano fino a diciotto coppie indistinguibili per quadro,
qualcuna identica al pixel. Pretendere che ognuno tornasse esattamente nella
sua casella avrebbe voluto dire guardare un quadro completo e sentirsi dire di
no. Così il gioco confronta i pezzi invece delle caselle: uno vale per l'altro
quando sono indistinguibili. Le coppie ambigue sono scese da diciotto a sei per
quadro aggiungendo nuvole, stelle e ciuffi d'erba dove il quadro era a tinta
unita — perché la cura giusta, prima di accettare l'ambiguità, è non produrla.

**Forza 4** è l'unico a due modalità: si sceglie a inizio partita fra sfida alla
CPU e due giocatori sullo stesso dispositivo, a mosse alternate. In due, il
livello sale quando vince il rosso, ed è il suo risultato a finire in classifica.

In **Mattoni** i punti seguono la mira: ogni mattone rotto senza tornare sulla
racchetta vale di più (fino a ×5), mentre ogni tocco di racchetta toglie punti e
azzera il moltiplicatore. Il muro poi non è tutto uguale: i mattoni **turbo**
(»») accelerano la pallina per il resto del livello, gli **impazziti** (?) la
rimandano a un angolo qualsiasi, il **fantasma** (◌) la fa sparire a
intermittenza, i **corazzati** reggono due colpi. Valgono metà punti in più, ma
decidono che partita sarà: la velocità con cui ti ritrovi a giocare dipende da
quali mattoni hai scelto di rompere.

Il **fantasma è uno solo, e arriva dal 12° livello**. Prima era una quota del
muro — il 2,5% dal quinto livello, in crescita — e una quota non sa contare: lo
stesso 5% al nono livello produceva un muro con un fantasma e il successivo con
otto, cioè la partita più dura che il gioco sappia costruire, decisa dal
sorteggio invece che da come giochi. Adesso è un numero: zero fino all'11°, uno
da lì in su, mai nelle due file di sotto (in fondo si romperebbe spesso per
ultimo, e la pallina diventerebbe invisibile a muro quasi finito, quando
l'effetto conta meno e infastidisce di più). Sommato alla velocità resta
l'effetto più duro del gioco, ma ora è un mattone che vedi e decidi se rompere.

**Pong** e **Mattoni** si giocano solo con i due tasti sotto il campo, che si
dividono tutta la larghezza disponibile; in **Air Hockey** si trascina il dito, e
il mazzuolo resta sopra il polpastrello per non finirci sotto.

In **Orda** il campo è un **dungeon** visto dall'alto — camere aperte collegate
da corridoi — e i mostri **stanno fermi finché non ti vedono**: li vedi anche tu,
spenti e a occhi chiusi, e decidi se svegliarli. Chi si sveglia ti cerca davvero
— segue i corridoi, non attraversa i muri — e torna a dormire dopo qualche
secondo che non ti vede. Si spara da soli verso il mostro più vicino **che si ha
in vista**, quindi gli angoli contano: quello che decidi tu è dove stare.

Le **camere** sono il cuore del campo, e sono lì per una ragione precisa. Quando
era tutto corridoi larghi una cella la vista non superava mai l'angolo: i mostri
si incontravano in fila indiana, uno o due alla volta, e un'orda non si formava
proprio. Nelle camere invece ci si vede da lontano e ci si sveglia in gruppo — è
lo spazio in cui l'orda diventa un'orda, ed è quello che dà un senso alle armi ad
area. I mostri ci si **radunano apposta** quando compaiono, così ogni ondata ha
un posto dove sta succedendo qualcosa; uno su sei nasce comunque nei corridoi,
perché il resto del campo non diventi una passeggiata garantita. Le camere sono
circa un terzo del campo: i due terzi di corridoi sono il posto dove infilarsi
quando la stanza si riempie, e affrontarli uno per volta.

Anche sparare fa rumore e il rumore sveglia, muri compresi — il laser quasi
niente, i razzi mezzo dungeon — ed è la ragione per cui l'arma migliore non è
sempre quella giusta. I caricatori sono corti apposta: un'arma è un vantaggio a
tempo, non un miglioramento definitivo. Il livello si supera ripulendo il dungeon
prima che scada il tempo. Due dettagli non scontati: i corridoi hanno degli
**anelli** e ogni camera ha almeno due porte (in un labirinto perfetto ogni fuga
finirebbe in un vicolo cieco, e una camera con una porta sola è un vicolo cieco
grande), e le comparse sono annunciate da un cerchio rosso, sempre lontano da te
e fuori dalla tua vista.

In **Pizze** si consegna a domicilio a **Codiverno**, una frazione di Vigonza,
guidando in 3D con la telecamera sopra l'auto: ◀ ▶ sterzano, GAS e FRENO
stanno sotto il pollice destro. Si esce dalla pizzeria con le
pizze appena sfornate e si consegna finché sono calde: il tempo del gioco non è
un cronometro, è il **calore**, che scende da solo e non aspetta. Una pizza che
arriva fredda chiude il turno.

Il calore concesso non è deciso a occhio. È il tempo del **giro ideale** — il
percorso più breve *sulle strade*, calcolato con Dijkstra sul grafo del paese, e
percorso a una velocità che ogni curva limita, con le due passate per
accelerazione e frenata — moltiplicato per un margine che si stringe salendo di
livello. La stima piatta «distanza diviso velocità media» funzionava sul paese
inventato, tutto rettilinei, e si è rotta appena è arrivata la mappa vera: fra
le curve di Via Monte Grappa si tengono sette metri al secondo, non dodici, e
ogni pizza arrivava fredda. Al tempo teorico si aggiunge poi un terzo abbondante
(`ATTRITO_REALE`), perché il giro ideale è un'auto che non esita a un incrocio e
non fa manovra: il margine dichiarato in schermata deve valere sul tempo di chi
guida davvero, non su quello di un'auto perfetta. E il giro ideale
è quello «alla fermata più vicina», cioè l'ordine che suggerisce il navigatore
del gioco: seguendo le frecce ce la fai per costruzione. Calcolarlo sul giro
*ottimo* sembrava più elegante e faceva arrivare fuori tempo chi seguiva le
indicazioni — il gioco prometteva un margine che poi non dava. Trovare un giro
più corto di quello suggerito resta possibile, e il calore che avanza diventa
punti: dal 5° livello si esce con tre pizze insieme, e allora conta soprattutto
**in che ordine** le consegni.

Il paese è vivo: **qualche auto gira** e ai cinque incroci grossi c'è il
**semaforo**. Non sono decorazione. Il rosso costa secondi e i secondi sono
calore, quindi il tempo concesso li mette in conto — sette secondi per ogni
semaforo che il percorso attraversa, che è il mezzo ciclo medio più il
rallentamento: senza, il gioco farebbe perdere il turno a chi si ferma col
rosso, cioè a chi fa la cosa giusta. Passare col rosso si può, e come nella
vita: rischi la fiancata di chi ha verde, e se ti va bene resta la **multa** —
punti in meno, non turno finito. Il traffico **tiene la destra** e si ferma ai
semafori; il grafo delle strade è la mezzeria, quindi chi ci viaggia sopra si
prende in pieno il primo che arriva in senso opposto.

Si guida con un **modello a bicicletta**: l'angolo delle ruote decide la
rotazione attraverso il passo (ω = v·tan δ / passo), e da quella riga vengono
gratis tre cose che prima andavano finte — da fermi non si gira, in retromarcia
si gira dall'altra parte, e più si va forte più il raggio si allarga a parità di
sterzo. L'aderenza laterale **satura**: le gomme reggono fino a un tetto di
forza, oltre quello si scivola, e in frenata l'avantreno morde di più. È il
motivo per cui in un tornante conviene entrare frenando e uscire di gas, e per
cui adesso arrivare in curva piano o forte non è la stessa cosa.

Le pizze si raffreddano **anche mentre sei fermo**, comprese quelle che ti
aspettano sul bancone per il giro dopo: senza questa regola chi resta immobile
dopo una consegna non perderebbe mai, ed è l'invariante che la suite misura per
prima. Per consegnare bisogna **accostare** — un faro di luce indica il civico,
le frecce sull'asfalto portano lì, ma passare sotto casa a cinquanta non vale
una consegna. Fuori strada si arranca e le case non si attraversano.

La scena è **3D disegnata sul canvas 2D**: proiezione prospettica a mano, tutto
fatto di scatole (case, auto, pali dei semafori), ordinamento del pittore,
taglio dei poligoni sul piano vicino. Le case hanno finestre e la porta sul
muro che guarda la strada — il generatore sa quale, perché è lo stesso punto da
cui si consegna — e si disegnano solo entro novanta metri: più in là non si
distinguerebbero, e sarebbero fotogrammi buttati. L'auto è fatta di telaio,
abitacolo coi vetri, quattro ruote che sterzano davvero e stop che si accendono
in frenata; le auto del traffico usano lo stesso disegno con un altro colore.
Niente WebGL, come il raycasting del Labirinto — così gira dove gira il resto
della suite, a sessanta fotogrammi al secondo con cinquecento edifici in mappa.

**La mappa è Codiverno vero.** Viene da un export di OpenStreetMap — © i
contributori di OpenStreetMap, ODbL — ritagliato attorno al nodo del paese e
ridotto a quello che serve per guidare: Via Monte Grappa, Viale Vittorio Veneto,
Via Isonzo, Via Bosco, Via Campolino e le altre, con le case dove sono davvero.
Il file di dati (`assets/js/mappe/codiverno.js`) lo scrive `tools/mappa.js` e si
rigenera con `node tools/mappa.js`; l'export sta in `dati/codiverno.osm` e non è
in repository, perché è dato altrui e pesa trentacinque volte la mappa che ne
esce. Se il file non c'è, lo strumento genera una **ricostruzione** dichiarata
come tale: serve a non lasciare il gioco senza mondo, non a fingere.

Tre cose che il ritaglio ha imposto, e che il generatore fa da sé:

- **i numeri civici sono inventati.** Nell'export di Codiverno ce ne sono due in
  tutto, e un gioco di consegne senza indirizzi non è un gioco: gli edifici
  vengono numerati lungo la via a cui affacciano, dispari da una parte e pari
  dall'altra come si fa davvero. Sono numeri finti su strade vere, e il file lo
  dichiara nel campo `civici` — che il gioco mostra sotto il conto alla
  rovescia insieme alla fonte;
- **si tiene solo la rete collegata.** Tagliare a ottocentocinquanta metri
  lascia tronconi di strada che entrano nel riquadro senza collegarsi a niente:
  invisibili sulla mappa, letali per il navigatore, che ci manda e poi non sa
  tornare. Si tiene la componente connessa più grande;
- **l'asfalto è più largo del vero.** OSM dà la carreggiata reale, che in un
  paese veneto scende a tre metri e mezzo: giusto sulla carta, impraticabile in
  gioco — con l'auto larga meno di due metri restava un metro per lato, e si
  passava metà del tempo nell'erba. Il generatore alza le strade a un minimo
  giocabile, e il gioco concede un metro e mezzo di banchina.

Gli avversari simulati seguono una regola comune (`TG.util.opponentSpeedRatio`):
al primo livello si muovono poco sotto la tua velocità, intorno al terzo la
pareggiano, poi la superano fino al 135%. Quello che cambia negli altri livelli
è come giocano — quanto leggono bene la palla, quanto mirano lontano da te,
quanto in fretta rientrano — non solo quanto corrono.

Ogni gioco ha la **sua classifica** (top 10, con livello raggiunto e nome del
giocatore) e una progressione a livelli: si parte dal livello 1 e si sale
finché non si perde. Il punteggio non si azzera fra i livelli, così la
classifica misura davvero quanto lontano sei arrivato.

## Classifica globale

Le classifiche locali bastano a giocare, non a competere: ognuno vede le
proprie. Se la classifica globale è configurata, accanto alla top 10 di questo
browser compare quella di tutti — un nome per giocatore, la riga propria
evidenziata in mezzo alle altre.

Come funziona per chi gioca:

- **il nome si prende.** Al primo avvio la suite lo chiede, prima della prima
  partita: un risultato spedito senza nome resterebbe fuori classifica, e
  sarebbe una partita buttata. I nomi sono unici — se è occupato lo dice e se ne
  scrive un altro — e nessuno può firmare col nome di un altro;
- **in classifica va il tuo meglio**, una riga per gioco. Una classifica in cui
  uno occupa dieci posizioni su dieci non mette in competizione nessuno;
- **senza rete si gioca uguale.** Il risultato locale è salvato prima di
  qualunque chiamata, quello per la globale resta in coda e parte da solo
  quando la rete torna. Il pannello distingue i tre casi — carico, non si
  raggiunge, eccola — perché un elenco vuoto direbbe con la stessa faccia «non
  ha ancora giocato nessuno» e «la rete non va».

**È accesa**, sul progetto Firebase `toiletgames-f9ec7` (Realtime Database in
`europe-west1`): i due valori stanno nel `<meta name="classifica">` di
`index.html` e non sono segreti — la chiave web di Firebase sta in chiaro in
qualunque app Firebase, identifica il progetto e non autorizza niente. A
proteggere i dati sono le regole del database, in
[`dati/regole-firebase.json`](dati/regole-firebase.json), che è l'unico posto
che il browser non può aggirare. Come è stata montata (e come montarne
un'altra) sta in [docs/CLASSIFICA_GLOBALE.md](docs/CLASSIFICA_GLOBALE.md).

Chi vuole giocare senza entrare in gara apre la pagina con **`?classifica=off`**:
per quella scheda la classifica globale non esiste, non viene chiesto nessun
nome e non parte nessuna chiamata. È anche il modo in cui il test di fumo gira
sulla pagina vera senza scrivere nella classifica di tutti.

E se qualcosa lassù non va — rete assente, progetto configurato male — il
pannello del nome offre **«Gioca senza classifica globale»**: un intoppo sul
server non può lasciare bloccata una suite che funziona benissimo da sola.

Una cosa va detta e sta scritta anche lì: **i punti li calcola il browser,
quindi si possono falsificare.** Le regole del database controllano la forma e
un tetto plausibile, non l'onestà; per quella servirebbe far girare i giochi su
un server. Fra amici il rimedio è cancellare la riga, non riscrivere
l'architettura.

**Si riprende sempre da dove sei arrivato.** Il livello più alto raggiunto in un
gioco resta segnato 🚩: dalla partita successiva puoi scegliere se ricominciare
dal livello 1 o ripartire da lì. È un modo per non rifare ogni volta i primi
livelli, ma non è un pasto gratis — i punti dei livelli saltati non li prendi, e
la classifica segna «da 7» accanto ai risultati partiti a metà strada, così i
punteggi restano confrontabili. Il segnalibro si sposta appena si mette piede nel
livello nuovo, quindi resta anche se si perde subito dopo.

## Versione

In alto, accanto al titolo, c'è sempre il numero di release: `v1`, `v2`, e così
via. Toccandolo (o passandoci sopra) compare anche la data. Non è un vezzo: la
pagina è statica e il browser la tiene volentieri in cache, quindi capita di
guardare una copia vecchia convinti di vedere l'ultima. Il numero in barra
risponde a colpo d'occhio — se è più basso di quello appena pubblicato, quella
che si sta guardando è cache, non il sito.

Il numero sta in un posto solo: il `<meta name="versione">` in cima a
`index.html`. **A ogni pubblicazione si alza di uno e si aggiorna la data**,
nello stesso commit delle modifiche che si stanno rilasciando:

```html
<meta name="versione" content="6" data-data="2026-08-20">
```

Non è solo un'etichetta. Il foglio di stile e tutti gli script vengono caricati
con `?v=<numero>` in coda — i tag degli script li scrive un ciclo in fondo a
`index.html`, leggendo il numero dal meta — quindi una versione nuova **non può
girare con un file vecchio** rimasto nella cache del browser. È successo: il
Rally era in pagina (file nuovo, mai stato in cache) ma i suoi comandi no,
perché `input.js` era ancora quello di prima e non sapeva costruirli. Da
allora la cache non è più un problema da spiegare all'utente: se il numero in
barra è quello nuovo, lo sono anche i file.

Il test di fumo controlla tre cose: che il numero sia in pagina e visibile anche
durante una partita, che ogni script e il foglio di stile portino in coda lo
stesso numero, e che quel numero sia quello in barra. Che sia stato alzato,
invece, resta un gesto da fare a mano.

## Uso

```
git clone https://github.com/tmichele/ToiletGames.git
open index.html            # oppure doppio click sul file
```

Funziona anche servito da un web server statico, ma non è necessario.

**Comandi:** frecce o WASD da tastiera, pad e leva a schermo da telefono,
volante e pedali nelle consegne, trascinamento del dito dove serve, tasti 1-9 per i
giochi a riquadri. `Esc` o il pulsante ⏸ mettono in pausa.

**Mentre giochi lo schermo è tutto campo e comandi**: niente da scorrere sotto.
La classifica 🏆 e le istruzioni ❓ del gioco aperto stanno nelle icone in alto a
destra, accanto ad audio e profilo; aprirle mette in pausa, e si chiudono con la
✕, con `Esc` o toccando fuori. In partita la barra ospita cinque bottoni più il
numero di versione: il nome della suite si riduce al 🚽 per fargli posto, così
anche su uno schermo da 320px non esce niente dal bordo. Il campo si adatta allo spazio disponibile
mantenendo le proporzioni del gioco, quindi su schermi alti o bassi cambia la
dimensione, non l'inquadratura.

I dati (classifiche, nome giocatore, audio on/off) stanno in `localStorage`:
restano sul dispositivo. Se lo storage non è disponibile (navigazione privata) i
giochi funzionano lo stesso, le classifiche durano solo per la sessione. Il
pulsante 👤 apre il pannello del nome, «Azzera» sotto la classifica cancella i
risultati locali di quel gioco. L'unica cosa che esce dal dispositivo è il
punteggio spedito alla classifica globale, quando è configurata — e solo nome,
punti, livello e data.

## Struttura

```
index.html                  guscio della pagina, versione ed elenco degli script
assets/css/style.css        interfaccia
assets/js/core/
  version.js                legge la versione dal meta e la mostra in barra
  util.js                   funzioni di appoggio (random, collisioni, disegno)
  storage.js                localStorage con fallback in memoria
  sfx.js                    effetti sonori sintetizzati (WebAudio) e il motore dell'auto
  profile.js                nome del giocatore
  nuvola.js                 classifica globale su Firebase (REST, utente anonimo)
  scores.js                 classifiche e statistiche per gioco
  registry.js               registro dei giochi + contratto
  input.js                  tastiera, swipe, puntatore, pad, leva, volante e pedali
  engine.js                 canvas, ciclo di gioco, livelli, punteggio
  ui.js                     elenco, HUD, classifica, pannelli
  app.js                    avvio e navigazione (#/g/<id>)
assets/js/games/            un file per gioco
assets/js/mappe/            mappe generate (dati, non si scrivono a mano)
tools/mappa.js              costruisce la mappa di Codiverno (da OSM o ricostruita)
dati/regole-firebase.json   regole del database della classifica globale
docs/AGGIUNGERE_UN_GIOCO.md come aggiungerne uno
docs/CLASSIFICA_GLOBALE.md  come accendere la classifica globale
test/sandbox.js             esecuzione dei giochi fuori dal browser
test/smoke.js               test di fumo con Playwright
test/balance.js             banco di prova della difficoltà
test/regole.js              meccaniche difficili da raggiungere nel browser
test/orda-bot.js            pilota simulato di Orda (naviga il dungeon)
test/pizze-bot.js           pilota simulato di Pizze (segue la rotta, accosta)
test/cane-bot.js            pastore simulato di Gregge (raduna, conduce, gira i dirupi)
test/finto-firebase.js      Firebase finto con le regole vere dentro
```

La divisione è netta: il motore gestisce canvas, ciclo, pausa, livelli,
punteggio e classifica; il singolo gioco implementa solo `start`, `update` e
`draw`. Aggiungere un gioco significa scrivere un file e aggiungere una riga di
`<script>` — vedi [docs/AGGIUNGERE_UN_GIOCO.md](docs/AGGIUNGERE_UN_GIOCO.md).

## Test

```
npx playwright@1 install chromium     # una volta sola
node test/smoke.js                    # la suite gira davvero
node test/regole.js                   # le meccaniche fanno quello che dicono
node test/balance.js                  # la difficoltà è tarata
```

`smoke.js` apre la pagina da `file://` in Chromium headless e controlla elenco
dei giochi, partite reali di tutti i titoli, classifiche, avanzamento di
livello, pausa, deep link, comandi e assenza di errori in console.

`balance.js` non usa il browser: carica i giochi in una sandbox e li fa giocare
da tre giocatori simulati (scarso, medio, bravo) per decine di partite a
livello, stampando la percentuale di vittorie. Serve a rispondere con dei numeri
a «il livello 1 è troppo difficile?», che è esattamente il tipo di domanda su
cui è facile sbagliarsi a occhio. Le partite che non finiscono vengono segnalate
come «infinite»: sono stalli, e vanno corretti.

`regole.js` usa la stessa sandbox per verificare le meccaniche che nel browser
costerebbero partite intere: che i mattoni turbo accelerino davvero la pallina
(senza sfondare il tetto di velocità), che gli impazziti la devino di un angolo
che nessun rimbalzo normale produrrebbe, che il tocco di racchetta tolga punti,
che le racchette del pong si accorcino, che il disco dell'hockey non esca dal
tavolo nemmeno se lo schiacci in uno spigolo. Per Orda controlla il dungeon e
le sue regole: che ogni cella sia raggiungibile (un mostro chiuso in una sacca
renderebbe il livello impossibile da finire), che ci siano degli anelli e non
solo vicoli ciechi, che le camere ci siano davvero, siano vuote dentro e abbiano
almeno due porte l'una, che i mostri ci si radunino (senza raduno la percentuale
crollerebbe a quel terzo di campo che le camere occupano), che chi dorme non si
muova e non si svegli da solo, che nessuno attraversi i muri, che i mostri
compaiano lontano e annunciati, e che finite le munizioni si torni alla pistola
invece di restare disarmati. Per Pizze controlla il paese e il patto del gioco:
che tutte le strade siano collegate, che ogni civico sia raggiungibile *per
strada* e che ci si accosti stando sull'asfalto (un indirizzo servibile solo
attraversando i campi sarebbe una consegna chiesta e non concessa), che lo
stesso turno abbia sempre gli stessi indirizzi, che il calore scenda anche da
fermi e anche per le pizze in attesa sul bancone, che restando fermi il turno si
perda, che passare sotto casa a tutta velocità non valga una consegna — e che
seguendo il navigatore il turno si chiuda davvero, primo e ottavo, perché è
esattamente ciò che il budget di calore promette.

Della classifica globale `regole.js` prova la catena intera contro
`test/finto-firebase.js`, un Firebase finto che applica **le stesse regole** del
database vero: che senza configurazione tutto resti locale e funzionante, che un
nome preso non si possa prendere due volte, che non si firmi col nome di un
altro, che in classifica resti una riga per giocatore e sia la migliore, che un
risultato fatto senza rete aspetti in coda (solo il migliore) e parta da solo
quando la rete torna, che la lettura arrivi ordinata e tagliata a dieci. Un
finto permissivo direbbe soltanto che il client sa fare una PUT; con le regole
dentro, invece, fallisce se client e server non calcolano il nome allo stesso
modo — che è il difetto tipico di questa integrazione, e si manifesta come
«accettato a schermo, rifiutato dal server» per chiunque abbia uno spazio o un
accento nel nome. Nel browser, `smoke.js` ripete il giro con lo stesso finto
iniettato in pagina: il pannello che chiede il nome prima di giocare, il nome
occupato da correggere, il punteggio spedito a fine partita, la propria riga
evidenziata fra le altre e i tre stati della parte in rete.

Per Mosaico verifica che il passatempo resti tale: che il quadro non parta mai
già risolto né quasi, che ogni pezzo ci sia una volta sola, che due tocchi
scambino due pezzi, che ricomponendolo il livello si chiuda — ma un attimo
dopo, per lasciar vedere il quadro intero — e soprattutto che **non esista una
strada per perdere**: cinque minuti fermi e cinque minuti di tocchi a caso
devono finire senza sconfitta. Verifica anche che il cielo e il primo piano
abbiano sempre di che distinguersi, perché un quadro a tinta unita non si
ricompone guardandolo ma a tentativi. Nel browser, dove c'è una canvas da
misurare, si controlla pure che due pezzi indistinguibili valgano uno per
l'altro.

Per Gregge verifica il pascolo e il mestiere: che da dove nasce ogni pecora
esista una strada percorribile fino al recinto (il gioco rigenera i pascoli che
non lo passano, e questo è un secondo parere scritto in modo diverso), che il
cancello non sia mai ostruito, che le pecore scappino dal cane e solo da
vicino, che spaventate si stringano insieme, che **arrivandogli in mezzo il
gregge si spacchi in due** — è scritto nelle istruzioni, quindi deve essere
vero — che la pecora nera vada avvicinata di più, che una pecora dentro al
recinto non esca più nemmeno col cane addosso, che il cane si fermi sul bordo
del dirupo, che una pecora spinta da lontano corra lungo il bordo invece di
cascarci e che schiacciata contro il vuoto invece ci caschi, e che la seconda
perdita chiuda un livello che ne tollera una.

Il primo profilo, «fermo», non tocca niente: serve a verificare che stare fermi
faccia perdere. Un gioco che si vince senza giocare è rotto quanto uno
impossibile, ed è successo davvero — nel pong l'avversario sbagliava così spesso
che una racchetta immobile al centro faceva da muro. In Orda il problema è
strutturale: i mostri dormono finché non li guardi, quindi restare immobili
sarebbe la strategia perfetta. È il tempo del livello a dire di no — si vince
ripulendo il labirinto, e chi non si muove non ripulisce niente.

Stato attuale (percentuale di livelli vinti dal profilo indicato):

| livello | 1 | 3 | 5 | 7 | 9 |
| --- | --- | --- | --- | --- | --- |
| Pong CPU · fermo | 3% | 3% | 0% | 0% | 0% |
| Pong CPU · medio | 80% | 53% | 18% | 8% | 5% |
| Pong CPU · bravo | 98% | 98% | 88% | 78% | 40% |
| Mattoni · medio | 95% | 25% | 0% | 0% | 0% |
| Mattoni · bravo | 100% | 100% | 100% | 60% | 3% |
| Air Hockey · medio | 68% | 18% | 3% | 0% | 0% |
| Air Hockey · bravo | 98% | 85% | 25% | 0% | 0% |
| Talpe · medio | 100% | 88% | 35% | 13% | 0% |
| Talpe · bravo | 100% | 83% | 33% | 8% | 3% |
| Orda · fermo | 0% | 0% | 0% | 0% | 0% |
| Orda · medio | 100% | 100% | 93% | 98% | 78% |
| Orda · bravo | 100% | 100% | 85% | 95% | 85% |
| Gregge · fermo | 0% | 0% | 0% | 0% | 0% |
| Gregge · medio | 100% | 75% | 63% | 57% | 60% |
| Gregge · bravo | 90% | 75% | 80% | 57% | 68% |
| Pizze · fermo | 0% | 0% | 0% | 0% | 0% |
| Pizze · medio | 100% | 75% | 48% | 68% | 18% |
| Pizze · bravo | 100% | 100% | 80% | 90% | 100% |

Le righe di Pizze vanno lette sapendo che la percentuale di turni vinti dice
solo metà della storia: «arrivato con il 3% di calore» e «arrivato con il 40%»
contano tutti e due come una vittoria. Il numero che descrive la difficoltà è
**quanto calore resta sulla consegna più tirata**: profilo medio 38% al 1°
turno, 13% al 5°, 25% al 10°; profilo bravo 69%, 59%, 19%.

Le righe di Gregge hanno una forma che negli altri giochi non si vede: «medio»
e «bravo» non stanno in ordine, si rincorrono. Il bravo vince *meno* del medio
al primo livello (90% contro 100%), passa avanti dal quarto all'ottavo (83%,
80%, 73% contro 78%, 63%, 53%) e **al decimo crolla al 38% contro il 63% del
medio**.

La spiegazione che il gioco suggerisce è la stessa cosa scritta nelle
istruzioni: il profilo bravo affonda la leva al massimo e decide dieci volte al
secondo, cioè **corre**, e un cane che corre dentro al gregge lo spacca invece
di spingerlo. Dove il pascolo è largo e le pecore poche la velocità paga; al
decimo livello, con dodici pecore, sei boschi e tre dirupi, spaccare il gruppo
costa più di quanto la velocità renda. Al primo livello la differenza di dieci
punti è dentro al rumore di misura e non la chiamerei un effetto; i venticinque
punti del decimo, con quaranta partite per casella, sono un'altra cosa.

Negli altri giochi la colonna «bravo» sta sopra a tutte le altezze, perché il
limite è la mano. Qui il limite è dove ti metti, e avere riflessi migliori non
basta: è l'unica riga della tabella in cui giocare più in fretta fa perdere.

Il profilo «scarso» (non in tabella) scende da 53% a 40%, 30%, 15% e 0% fra il
primo e il nono livello: è la colonna che misura se il gioco perdona, e qui
perdona al primo livello e basta.

Fino a ieri qui c'era scritto che la colonna «bravo» sarebbe rimasta piatta al
100%, perché il tetto del gioco è la velocità di chi guida e il bot guida al
limite con la rotta già in mano. **Il traffico ha smentito la previsione**: con
le auto in strada e i semafori, anche il pilota che non sbaglia una curva perde
qualche turno (80% al 5°, 90% al 7°), perché una coda o un rosso preso male non
si recuperano guidando meglio. È la differenza fra un gioco di traiettorie e un
gioco di traffico, e si vede solo misurandola.

La riga «bravo» di Mattoni è salita al 7° livello — dal 20% al 60% — da quando
il fantasma non compare più sotto il 12°. È l'effetto che il bot subiva più di
chiunque: quando la pallina sparisce lui prosegue verso l'ultima posizione nota,
e ai livelli in cui il muro ne conteneva quattro o cinque quella cecità gli
costava la partita. Il numero misura la modifica, non un gioco diventato facile.

Il pilota delle Pizze segue la rotta che il gioco disegna a terra e accosta
sotto casa, perché la consegna si fa da fermi. La reazione è l'intervallo fra
due decisioni — e in un'auto a cinquanta all'ora quattro decimi di secondo sono
un incrocio intero, ed è per questo che il profilo «scarso» consegna solo al
primo turno: non è che il livello sia duro, è che quel profilo sterza quando
l'incrocio è già passato. Le colonne «medio» e «bravo» sono quelle da leggere.

**Forza 4**, **Tessere**, **Labirinto** e **Mosaico** non compaiono qui: sono
giochi di turni, di ragionamento o di orientamento, dove profili basati su
riflessi non direbbero niente. Mosaico per di più non si può perdere, quindi la
percentuale di partite vinte sarebbe 100% in ogni casella e non misurerebbe
niente: di lui conta che il quadro sia sempre ricomponibile, e quello si
verifica in `regole.js`. Le loro regole stanno in `test/regole.js`, dove un pilota
automatico risolve davvero il labirinto seguendo il percorso più corto — così si
verifica insieme che l'uscita sia raggiungibile e che il tempo concesso basti. Per Forza 4, contro un giocatore
«ragionevole» simulato (chiude se può, para se deve, altrimenti sta al centro) la
CPU perde il 63% delle mani al livello 1 e ne vince il 90% al 9°. Per Tessere il
test risolve davvero il rompicapo con una ricerca in ampiezza, così la vittoria è
verificata invece che data per buona, e controlla che ogni mescolamento sia
risolvibile: mescolare piazzando le tessere a caso renderebbe impossibile una
partita su due, senza che il giocatore possa accorgersene.

La riga di Orda va letta sapendo com'è fatto il suo bot: naviga il dungeon
calcolando le distanze in celle, quindi gira attorno all'orda con una precisione
che un pollice su un telefono non ha, e nelle camere aperte la mira automatica lo
favorisce più di quanto favorisca una persona. Il calo non è regolare perché il
5° e il 10° sono livelli col boss, più duri di quelli attorno: al 10° il profilo
medio scende al 45%. La colonna «scarso» — che decide più lentamente e affonda
meno la leva — cala prima di tutte, ed è il segno che a contare è il gioco e non
il caso.

Sui livelli col boss il rumore è alto (quaranta partite per casella, oscillazioni
di una quindicina di punti fra una misura e l'altra): le caselle del 5° e del 10°
vanno lette come ordini di grandezza, non come decimali. Il numero da guardare
resta quello della riga «fermo», che deve stare a zero ovunque, e lì il margine
non è ambiguo.

Il bot simulato insegue la palla senza anticiparla e, nell'hockey, difende la
porta molto peggio di una persona: i numeri servono a confrontare i livelli fra
loro, non a promettere un risultato. Dove il gioco nasconde qualcosa all'occhio
— la pallina invisibile dei mattoni fantasma, le bombe grigie come le talpe — il
bot legge lo stato e vedrebbe tutto, quindi la difficoltà gli viene simulata a
mano: quelle righe sono stime, non misure.

## Scelte tecniche

- **Niente moduli ES**: gli script sono classici e usano il namespace `TG`,
  così la pagina funziona aperta direttamente da disco senza CORS di mezzo.
- **Un solo canvas** ridimensionato dal motore: i giochi disegnano in
  coordinate logiche fisse (`viewport`) e non si occupano di DPI o schermi.
- **Audio sintetizzato**: nessun file da caricare, tutto offline.
- **Orda gira a passo fisso e con un seme**: il tempo avanza sempre a 1/60 e il
  caso esce da un generatore seminato, quindi la partita dipende solo dal seme e
  dai comandi. Serve a poterla rigiocare identica — è quello che servirebbe per
  una sfida in cui due persone affrontano la stessa orda e si confrontano sul
  punteggio, senza server né tempo reale. Il test in `regole.js` verifica la
  proprietà: stesso seme e stessi comandi, stessa partita.
