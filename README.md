# CITY LIFE ITALIA

Prototipo 3D leggero, senza build obbligatoria, basato su HTML, CSS, JavaScript
ESM e Three.js via CDN. `index.html` e' il punto di ingresso per GitHub Pages.

## Avvio

Apri `index.html` tramite un server statico locale o GitHub Pages. Il browser
deve poter caricare il modulo Three.js dal CDN e supportare WebGL.

## Controlli attualmente disponibili

- **Desktop:** WASD/frecce per muoversi, Shift per correre, Spazio per saltare;
  E per provare l'interazione; clicca il mondo e trascina il mouse con il
  puntatore agganciato per ruotare la camera.
- **Touch:** joystick sinistro per muoversi, destro per ruotare la camera;
  pulsanti Salto, Corsa e Interagisci.
- **Gamepad:** levette analogiche, pulsante principale per saltare e pulsante
  inferiore per correre.

## Stato della prima micro-fase

Roma, Milano, Venezia, Napoli e Cortina d'Ampezzo hanno preset selezionabili.
Il personaggio si muove su un terreno non suddiviso in tile; i preset costieri
usano un unico piano d'acqua e sagome di terra schematiche. Coordinate, player,
obiettivo e minimappa usano la stessa conversione latitudine/longitudine ↔ metri
locali.

Le sagome non sono ancora dati cartografici ufficiali e non rappresentano
fedelmente coste, fiumi, isole o strade. GPS del dispositivo, edifici,
veicoli, combattimento, inventario, polizia, economia, ossigeno e relative
interazioni sono ancora da implementare; gli indicatori HUD sono solo
segnaposto e non simulano quei sistemi.

## Verifica manuale

Prova il selettore delle cinque città, movimento e rotazione della visuale su
desktop; poi verifica i due joystick multi-touch, il salto e la corsa su Chrome
Android. Controlla anche ridimensionamento, coordinate e minimappa.
