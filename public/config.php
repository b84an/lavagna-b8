<?php
/**
 * Configurazione di Lavagna B8.
 * Non modificare questo file: per personalizzare crea config.local.php
 * che restituisce un array con le sole chiavi da cambiare, ad esempio:
 *
 *   <?php return ['data_dir' => '/var/www/board-data', 'max_board_mb' => 40];
 */
declare(strict_types=1);

$config = [
    // Cartella dei dati (utenti, lavagne, condivisioni). Meglio fuori dalla radice web.
    'data_dir'         => __DIR__ . '/data',
    // Dimensione massima di una singola lavagna salvata (immagini comprese).
    'max_board_mb'     => 25,
    // Spazio predefinito per ogni utente.
    'default_quota_mb' => 200,
    // Tentativi di accesso falliti consentiti per IP ogni 15 minuti.
    'login_attempts'   => 8,
    // Nome del cookie di sessione.
    'session_name'     => 'lavagnab8',
];

$local = __DIR__ . '/config.local.php';
if (is_file($local)) {
    $extra = require $local;
    if (is_array($extra)) {
        $config = array_merge($config, $extra);
    }
}

return $config;
