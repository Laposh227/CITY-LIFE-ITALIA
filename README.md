# CITY LIFE ITALIA

Prototipo 3D leggero, senza build obbligatoria, basato su HTML, CSS, JavaScript
ESM e Three.js incluso localmente. `index.html` e' il punto di ingresso per GitHub Pages.

## Avvio

Apri `index.html` tramite un server statico locale o GitHub Pages. Il browser
deve supportare WebGL. Three.js 0.170.0 viene caricato da `vendor/three.module.js`,
quindi il rendering non dipende dal DNS o dalla disponibilita' di un CDN.
La licenza MIT originale e' inclusa in `vendor/THREE-LICENSE.txt`.

## Controlli attualmente disponibili

- **Desktop:** WASD/frecce per muoversi, Shift per correre, Spazio per saltare;
  E per entrare/uscire dall'auto vicino al veicolo, W/S acceleratore/freno,
  A/D sterzo e H clacson. F prova un'interazione; clicca il mondo e trascina il
  mouse con il puntatore agganciato per ruotare la camera.
- **Touch:** joystick sinistro per muoversi, destro per ruotare la camera;
  pulsanti Salto, Corsa, Interagisci, Veicolo, Gas, Freno e Clacson.
- **Gamepad:** levette analogiche, pulsante principale per saltare e pulsante
  inferiore per accelerare o correre; pulsante Veicolo entra/esce.

## Stato della quarta micro-fase

Roma, Milano, Venezia, Napoli e Cortina d'Ampezzo hanno preset selezionabili.
Il personaggio si muove su un terreno non suddiviso in tile; i preset costieri
usano un unico piano d'acqua e sagome di terra schematiche. Coordinate, player,
rotta e minimappa usano la stessa conversione latitudine/longitudine ↔ metri
locali. Tocca o clicca la minimappa per impostare una destinazione; freccia,
orientamento, direzione cardinale e distanza residua si aggiornano mentre ti
muovi. Il tema diurno/notturno cambia anche i colori della mappa.

Il pulsante GPS chiede il permesso del browser e, quando disponibile, mostra
sulla minimappa la posizione reale del dispositivo; il GPS non sposta il
personaggio. Geolocalizzazione richiede un'origine sicura (HTTPS o localhost).
Energia, salute e ossigeno sono dati di sessione: correre consuma energia,
l'ossigeno si consuma in acqua e la salute cala quando finisce. Denaro e stelle
sono collegati allo stato, ma partono da zero e non hanno ancora fonti o eventi
di gioco.

La scena usa sagome distinte per Roma, Milano, Venezia, Napoli e Cortina:
Roma ha piazze e anfiteatro schematico, Milano assi ortogonali e Duomo stilizzato,
Venezia canali, isole e ponti, Napoli lungomare e rilievo vesuviano, Cortina strade
alpine e montagne. Gli elementi sono mesh low-poly o istanze semplici, senza ombre,
texture pesanti o librerie aggiuntive.

È disponibile una sola auto guidabile, vicino al punto di partenza di ogni
preset. Quattro auto e otto pedoni per città seguono percorsi ripetuti tramite
InstancedMesh. Le collisioni con edifici, limiti terrestri, veicoli e pedoni
sono approssimate con cerchi e rettangoli; urtare traffico o pedoni aumenta le
stelle ricercato, e gli urti con i pedoni riducono la salute.

Le sagome e i percorsi non sono dati cartografici ufficiali: non rappresentano
fedelmente coste, fiumi, isole o rete stradale. Il modello di guida è arcade,
senza retromarcia, traffico adattivo, danni ai veicoli, pedoni animati o
comportamento di polizia. Combattimento, inventario e progressione economica
restano da implementare.

## Verifica manuale

Prova il selettore città, movimento, rotta cliccando la minimappa e rotazione
della visuale su Chrome desktop. Su Chrome Android verifica i joystick
multi-touch, salto, corsa e, dopo aver concesso il permesso, il marker GPS.
Controlla coordinate, distanza, cambio tema e ossigeno entrando in acqua a
Venezia o Napoli.

All'avvio verificabile di GitHub Pages, controlla inoltre che i riferimenti
schematici siano riconoscibili cambiando preset, che la DPR resti limitata,
che il frame rate resti stabile su Moto G04 e che minimappa, GPS e joystick non
vengano coperti dai nuovi elementi.

Verifica inoltre ingresso/uscita dall'auto con E e pulsante touch, accelerazione,
frenata, sterzo e clacson; controlla gli urti contro edifici e traffico e che
le stelle HUD aumentino senza bloccare i controlli o il GPS.

## Quinta micro-fase: Eventi Reali / Live News

Il feed è disattivato all'avvio e si abilita dal riquadro **Notizie attive**.
Senza endpoint configurato mostra scenari dimostrativi esplicitamente etichettati
**SIMULAZIONE**: non sono notizie reali. Gli avvisi sono distribuiti sui cinque
preset; incendi, meteo, incidenti e blocchi alpini aggiornano minimappa, traffico,
ostacoli e rotta. Non vengono mostrate rappresentazioni di vittime.

Per collegare una fonte JSON, aggiungi
`?liveEventsUrl=https%3A%2F%2Fexample.org%2Fevents.json` all'URL del gioco.
L'endpoint deve consentire CORS e restituire un array o un oggetto
`{ "events": [...] }`, con eventi di forma:

```json
{
  "id": "avviso-123",
  "cityId": "cortina",
  "type": "avalanche",
  "lat": 46.54,
  "lon": 12.14,
  "title": "Strada chiusa per rischio valanghe",
  "expiresAt": "2030-01-01T12:00:00Z"
}
```

`cityId` deve essere `roma`, `milano`, `venezia`, `napoli` o `cortina`;
`type` può essere `fire`, `avalanche`, `landslide`, `weather` o `accident`.
Le coordinate devono ricadere nell'area giocabile del preset. `title` ed
`expiresAt` sono facoltativi; le scadenze sono date ISO 8601. La lettura avviene
ogni cinque minuti, non nel ciclo di rendering. Errori di rete, CORS, risposta
non valida o assenza di eventi attivano scenari sintetici (che restano indicati
come simulati). Un sito HTTPS richiede anche un endpoint HTTPS. Non sono inclusi
provider, chiavi API o garanzie di accuratezza/aggiornamento del feed.

Su Chrome desktop e Android prova il toggle, la navigazione tra avvisi e **Vai
al luogo**; verifica marker sulla minimappa, deviazione/collisione con un blocco
in Cortina, traffico rallentato e messaggi con feed online e offline. Controlla
che il riquadro notizie non copra joystick o azioni touch. La scena completa
richiede WebGL; il motore Three.js e' incluso nel repository e non richiede una
connessione esterna.

## Sesta micro-fase: fondazione del mondo vivente

È stata aggiunta una simulazione locale leggera per orario italiano, stagioni,
festività fisse, fasce di traffico e meteo deterministico. Il HUD mostra ora
italiana, stagione, festività, meteo, temperatura, vento e densità del traffico.
Il meteo modifica la nebbia e il ritmo di pedoni e veicoli; traffico reale,
maggiore negli orari di punta e ridotto di notte, ha sostituito il ritmo fisso
della città.

Il traffico instanziato include ora auto, motociclette, autobus e camion a
bassa complessità. I pedoni hanno ruoli visuali diversi e velocità variabili.
Sono disponibili profili di orario di apertura per supermercati, farmacie,
centri commerciali, negozi, bar, ristoranti, pizzerie, gelaterie, concessionari,
officine e hotel. Le modifiche al mondo possono essere salvate in `localStorage`
quando disponibile, inclusa la lista delle strade danneggiate.

Il meteo può essere impostato temporaneamente con
`?worldWeather=pioggia` (oppure `sereno`, `nuvoloso`, `nebbia`, `vento`).
Queste informazioni sono una simulazione locale, non dati meteorologici in tempo
reale. Interni fotografici autorizzati, negozi autentici, soccorritori animati,
guerre/nucleare e conseguenze permanenti richiedono micro-fasi separate; non sono
qui rappresentati come sistemi completi.

## Mappa geografica e negozi visitabili

Il controllo **Italia** nella minimappa alterna la vista cittadina a una sagoma
del territorio nazionale generata dai confini Natural Earth 1:10m, inclusi
Sicilia, Sardegna e isole minori. I marker usano gli stessi preset e coordinate
geografiche del gioco; selezionare un marker carica il relativo preset. Il dato
locale e le licenze/attribuzioni sono in `src/world/italyBoundary.js` e
`src/world/data/`.

Ogni preset ora ha un negozio con tipologia, arredi interni e collisori propri:
alimentari a Roma, elettronica a Milano, bar a Venezia, pizzeria/ristorante a
Napoli e abbigliamento a Cortina. Avvicinati all'ingresso e premi **F** o
**Interagisci** quando l'attività è aperta secondo l'ora italiana; all'interno
ci sono scaffali/banconi pertinenti, collisioni con gli arredi, un acquisto
funzionante e uscita dedicata. L'inventario e il contante sono persistiti nel
salvataggio locale.

La sagoma Natural Earth è un riferimento nazionale, non una carta catastale o
una rete viaria cittadina. Le aree giocabili e gli edifici ordinari dei preset
restano schematici; i nuovi negozi sono ricostruzioni procedurali originali, non
ambienti di una specifica catena o copie basate su fotografie commerciali.
Non sono ancora presenti gli interni di tutti gli edifici né dati stradali e
architettonici 1:1.

## Infrastrutture e servizi pubblici

Ogni preset include edifici pubblici di amministrazione, sanità, istruzione,
trasporti, emergenza, ambiente, tempo libero e storia/religione. Municipio,
ospedale, scuola o università, stazione o porto, vigili del fuoco, questura,
mercato o piazza, centro raccolta e impianti sportivi/culturali sono distinti
per Roma, Milano, Venezia, Napoli e Cortina. Gli edifici usano geometria
low-poly, collisori dedicati e ingressi riconoscibili; F/Interagisci mostra il
servizio pubblico nelle vicinanze e consente una richiesta locale di
informazioni. Tre mezzi comunali o di manutenzione seguono percorsi semplici
con InstancedMesh/mesh raggruppati senza texture pesanti.

Questa fase è una fondazione verificabile, non una ricostruzione
urbanistica 1:1. Non sono ancora presenti dati catastali e cartografici
ufficiali per ogni indirizzo, interni visitabili per tutti gli edifici,
personale con procedure animate complete, orari dinamici per ogni servizio,
sistema di biglietteria integrato o integrazione in tempo reale con reti
ferroviarie, sanitarie e comunali.
