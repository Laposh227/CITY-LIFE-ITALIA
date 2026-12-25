# CITY LIFE ITALIA

Prototipo 3D leggero, senza build obbligatoria, basato su HTML, CSS, JavaScript
ESM e Three.js via CDN. `index.html` e' il punto di ingresso per GitHub Pages.

## Avvio

Apri `index.html` tramite un server statico locale o GitHub Pages. Il browser
deve poter caricare il modulo Three.js dal CDN e supportare WebGL.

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
