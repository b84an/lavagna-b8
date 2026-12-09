#!/usr/bin/env bash
# Pubblica Lavagna B8 su questo server.
#   ./deploy.sh                       → /var/www/html/board, dati in /var/www/board-data
#   DEST=/percorso DATA=/percorso ./deploy.sh
set -euo pipefail
cd "$(dirname "$0")"

DEST="${DEST:-/var/www/html/board}"
DATA="${DATA:-/var/www/board-data}"
WEBUSER="${WEBUSER:-www-data}"

[ "${SKIP_CI:-}" = 1 ] || npm ci --no-audit --no-fund
npm run build

# Cartella dei dati: fuori dalla radice web, scrivibile solo dal server web.
sudo install -d -o "$WEBUSER" -g "$WEBUSER" -m 2770 "$DATA"

sudo install -d -o "$WEBUSER" -g "$WEBUSER" -m 2775 "$DEST"
# --delete toglie i vecchi file della build, ma non la configurazione locale né eventuali dati
sudo rsync -a --delete --exclude config.local.php --exclude data/ dist/ "$DEST/"
if ! sudo test -f "$DEST/config.local.php"; then
  printf "<?php\nreturn ['data_dir' => '%s'];\n" "$DATA" | sudo tee "$DEST/config.local.php" >/dev/null
fi
sudo chown -R "$WEBUSER:$WEBUSER" "$DEST"
sudo find "$DEST" -type d -exec chmod 2775 {} +
sudo find "$DEST" -type f -exec chmod 0664 {} +
sudo chmod 0640 "$DEST/config.local.php"

php -l "$DEST/api.php" >/dev/null
echo "Pubblicata in $DEST (dati in $DATA)"
echo "Primo amministratore: sudo php tools/utente.php crea <nome> --admin --config=$DEST/config.php && sudo chown -R $WEBUSER:$WEBUSER $DATA"
