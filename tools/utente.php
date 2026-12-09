<?php
/**
 * Gestione degli account da riga di comando (gli account li crea solo l'amministratore).
 * Va eseguito con lo stesso utente del server web, così i file restano suoi:
 *
 *   sudo -u www-data php tools/utente.php crea  <nome> [--admin] [--spazio=200]   (la password viene chiesta)
 *   sudo -u www-data php tools/utente.php password <nome>
 *   sudo -u www-data php tools/utente.php elenco
 *   sudo -u www-data php tools/utente.php elimina <nome>
 *
 * Con --config=/percorso/config.php si usa una configurazione diversa da quella in public/.
 */
declare(strict_types=1);

if (PHP_SAPI !== 'cli') {
    exit("Solo da riga di comando\n");
}

$args = array_slice($argv, 1);
$opts = [];
$pos = [];
foreach ($args as $a) {
    if (str_starts_with($a, '--')) {
        [$k, $v] = array_pad(explode('=', substr($a, 2), 2), 2, true);
        $opts[$k] = $v;
    } else {
        $pos[] = $a;
    }
}
$configFile = is_string($opts['config'] ?? null) ? $opts['config'] : __DIR__ . '/../public/config.php';
$config = require $configFile;
require dirname($configFile) . '/lib/store.php';
$store = new Store($config['data_dir']);

function askPassword(string $prompt): string
{
    if (getenv('LAVAGNA_PASSWORD')) {
        return (string) getenv('LAVAGNA_PASSWORD');
    }
    fwrite(STDOUT, $prompt);
    @shell_exec('stty -echo');
    $p = trim((string) fgets(STDIN));
    @shell_exec('stty echo');
    fwrite(STDOUT, "\n");
    return $p;
}

$cmd = $pos[0] ?? '';
$name = strtolower($pos[1] ?? '');

switch ($cmd) {
    case 'crea':
        if (!Store::validUsername($name)) exit("Nome non valido: 3-32 caratteri tra a-z 0-9 . - _\n");
        $pw = askPassword("Password per $name (almeno 8 caratteri): ");
        if (strlen($pw) < 8) exit("Password troppo corta\n");
        $store->locked(function () use ($store, $name, $pw, $opts, $config) {
            $users = $store->users();
            if (isset($users[$name])) exit("L'utente esiste già\n");
            $users[$name] = [
                'hash' => password_hash($pw, PASSWORD_DEFAULT),
                'admin' => isset($opts['admin']),
                'created' => date('c'),
                'quota_mb' => (int) ($opts['spazio'] ?? $config['default_quota_mb']),
                'disabled' => false,
                'sv' => bin2hex(random_bytes(8)),
            ];
            $store->saveUsers($users);
        });
        echo "Creato $name" . (isset($opts['admin']) ? ' (amministratore)' : '') . "\n";
        break;
    case 'password':
        $pw = askPassword("Nuova password per $name: ");
        if (strlen($pw) < 8) exit("Password troppo corta\n");
        $store->locked(function () use ($store, $name, $pw) {
            $users = $store->users();
            if (!isset($users[$name])) exit("Utente non trovato\n");
            $users[$name]['hash'] = password_hash($pw, PASSWORD_DEFAULT);
            $users[$name]['sv'] = bin2hex(random_bytes(8)); // chiude le sessioni aperte
            $store->saveUsers($users);
        });
        echo "Password aggiornata\n";
        break;
    case 'elenco':
        foreach ($store->users() as $n => $u) {
            printf("%-24s %s%s  %d lavagne  %.1f MB\n", $n, !empty($u['admin']) ? 'admin ' : '', !empty($u['disabled']) ? 'sospeso ' : '', count($store->boardIndex($n)), $store->usedBytes($n) / 1048576);
        }
        break;
    case 'elimina':
        $store->locked(function () use ($store, $name) {
            $users = $store->users();
            if (!isset($users[$name])) exit("Utente non trovato\n");
            unset($users[$name]);
            $store->saveUsers($users);
            $store->deleteUserData($name);
        });
        echo "Eliminato $name e le sue lavagne\n";
        break;
    default:
        echo "Uso: php tools/utente.php crea|password|elenco|elimina <nome> [--admin] [--spazio=MB]\n";
}
