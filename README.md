# Lavagna B8

Lavagna interattiva per la scuola, nel browser, ispirata a [OpenBoard](https://openboard.ch) e costruita su [Excalidraw](https://github.com/excalidraw/excalidraw).
Si usa senza installare nulla, anche alla LIM.

- **Modo anonimo**: nessun account, nulla sul server. Il lavoro resta nel browser (IndexedDB) e si può salvare come file `.lavagna`.
- **Con account**: le lavagne si salvano da sole sul server, si ritrovano da qualunque computer e si condividono con un link in sola lettura (anche come QR code). Gli account li crea solo l'amministratore.
- **Niente database**: utenti, lavagne e condivisioni sono semplici file JSON.

## Cosa sa fare

| | |
|---|---|
| **Disegno** (Excalidraw) | penne, evidenziatore, forme, frecce, testo, immagini, gomma, puntatore laser, zoom, annulla/ripeti, librerie di forme |
| **Pagine** | più pagine per lavagna, miniature, duplica, riordina; sfondi a quadretti, righe, puntini, millimetrata, pentagramma, piano cartesiano, lavagna verde e nera |
| **Geometria** | righello, squadra, goniometro e compasso veri: si trascinano, si ruotano e disegnano (linee lungo il bordo, angoli misurati, archi e cerchi di raggio preciso) |
| **Matematica** | grafici di funzione (`x^2-3; sin(x)`, virgola decimale e moltiplicazione implicita), formule LaTeX con KaTeX, frazioni da manipolare (torta e barra), retta dei numeri |
| **Il web in classe** | schede di Wikipedia con fonte, immagini libere da Wikimedia Commons con autore e licenza, video YouTube/Vimeo e siti (GeoGebra, PhET…) dentro la lavagna, mappe OpenStreetMap, QR code |
| **Geografia** (materia da accendere) | carte mute di Italia (regioni, laghi, fiumi), Europa e mondo; zone o gruppi evidenziati, colori per ripartizioni ISTAT, UE o continenti, meridiani e paralleli, scala; nomi sulla carta o in elenco mescolato da trascinare; rosa dei venti e simboli cartografici |
| **Librerie condivise** | l'amministratore installa librerie Excalidraw dal catalogo di libraries.excalidraw.com o da un file `.excalidrawlib` (Account → Librerie); compaiono nella «Libreria» di chiunque usi la lavagna, anche senza account |
| **Classe** | timer con avviso sonoro, cronometro, estrazione dei nomi senza ripetizioni, gruppi casuali, semaforo del rumore, dadi |
| **Attenzione** | tendina, riflettore, puntatore laser, presentazione a schermo intero |
| **Accessibilità** | lettura ad alta voce dei testi, dettatura vocale, carattere Atkinson Hyperlegible, pulsanti grandi per la LIM |
| **File** | importa PDF (ogni pagina diventa una pagina da annotare), immagini, file `.excalidraw`; esporta PNG e PDF di tutte le pagine |
| **ArtCraft** | apre le app di [ArtCraft](https://artcraft.ivanbertotto.it) in una finestra affiancata; i file esportati si trascinano sulla lavagna |

## Requisiti

- PHP 8.1 o successivo; l'estensione curl serve solo per installare librerie dal catalogo di Excalidraw (senza, si caricano da file), Apache con `AllowOverride All` (o regole equivalenti)
- Node.js 20+ solo per la build

## Installazione

```bash
npm ci
npm run build                 # crea dist/: è tutto ciò che va pubblicato
./deploy.sh                   # pubblica in /var/www/html/board, dati in /var/www/board-data
```

`deploy.sh` accetta `DEST`, `DATA` e `WEBUSER` come variabili d'ambiente. Crea `config.local.php` accanto ad `api.php`:

```php
<?php return ['data_dir' => '/var/www/board-data', 'max_board_mb' => 25, 'default_quota_mb' => 200];
```

Tieni la cartella dei dati **fuori dalla radice web**. Se resta dentro, il file `.htaccess` la protegge comunque.

### Account

Gli account li crea l'amministratore, dal pannello **Utenti** dell'app oppure da riga di comando:

```bash
sudo php tools/utente.php crea mario --admin --config=/var/www/html/board/config.php
sudo php tools/utente.php elenco  --config=/var/www/html/board/config.php
sudo chown -R www-data:www-data /var/www/board-data
```

## Struttura

```
src/                  interfaccia React attorno a Excalidraw
  App.jsx             pagine, salvataggio, condivisione, presentazione
  panels/             Matematica, Web, Classe, ArtCraft, Account
  tools/              geometria, strumenti della classe, tendina e riflettore
  lib/                sfondi, parser matematico, esportazione PDF/PNG, API
public/               copiato così com'è nella build
  api.php             API su file JSON (sessione, CSRF, limiti di tentativi)
  lib/store.php       archivio su file con scritture atomiche e lock
  .htaccess           protezioni e Content-Security-Policy
tools/utente.php      gestione account da riga di comando
```

## Privacy

- In modo anonimo il server non riceve nulla.
- Le ricerche su Wikipedia, Commons e OpenStreetMap partono direttamente dal browser.
- L'elenco della classe resta solo nel browser.
- Il semaforo del rumore misura il volume senza registrare nulla.
- Quando un utente esce, la copia locale viene cancellata: utile sui PC condivisi.

## Licenze

Codice sotto licenza MIT. Componenti usati:
- Excalidraw (MIT)
- KaTeX (MIT)
- pdf.js (Apache 2.0)
- qrcode-generator (MIT)
- Atkinson Hyperlegible Next e Playwrite IT Moderna (SIL OFL 1.1, vedi `src/fonts/`)
- Carte di [Natural Earth](https://www.naturalearthdata.com) (pubblico dominio), preparate con `scripts/geografia/build_maps.py`
