<?php
/**
 * API di Lavagna B8 — tutto su file JSON, nessun database.
 *
 * GET  api.php?a=me                       stato della sessione + token CSRF
 * POST api.php?a=login     {username,password}
 * POST api.php?a=logout
 * POST api.php?a=password  {old,new}
 * GET  api.php?a=list                     elenco lavagne dell'utente
 * GET  api.php?a=my_library               libreria personale (items: null se mai salvata)
 * POST api.php?a=my_library_save {items}  la sostituisce
 * GET  api.php?a=lib_catalog              catalogo di libraries.excalidraw.com
 * POST api.php?a=lib_fetch {source}       oggetti di una libreria del catalogo (non la installa)
 * GET  api.php?a=load&id=ID
 * POST api.php?a=save      {id?, board}   crea o aggiorna
 * POST api.php?a=delete    {id}
 * POST api.php?a=share     {id}           crea link in sola lettura
 * POST api.php?a=unshare   {id}
 * GET  api.php?a=shared&t=TOKEN           lavagna condivisa (pubblica, sola lettura)
 * Solo amministratori:
 * GET  api.php?a=users
 * POST api.php?a=user_create {username,password,admin,quota_mb}
 * POST api.php?a=user_update {username,password?,admin?,quota_mb?,disabled?}
 * POST api.php?a=user_delete {username}
 * POST api.php?a=lib_install {source}     installa dal catalogo
 * POST api.php?a=lib_upload  {name, content}  installa un file .excalidrawlib
 * POST api.php?a=lib_remove  {id}
 * Pubbliche:
 * GET  api.php?a=libraries                elenco delle librerie installate
 * GET  api.php?a=library_items            tutti i loro oggetti, per la Libreria di Excalidraw
 *
 * Le richieste POST richiedono l'intestazione X-CSRF con il token ricevuto da "me".
 */
declare(strict_types=1);

$config = require __DIR__ . '/config.php';
require __DIR__ . '/lib/store.php';
require __DIR__ . '/lib/libraries.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out($data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function fail(string $msg, int $code = 400): void
{
    out(['error' => $msg], $code);
}

function now(): string
{
    return date('c');
}

// ---------- sessione ----------
$cookiePath = rtrim(dirname($_SERVER['SCRIPT_NAME'] ?? '/'), '/') . '/';
session_name($config['session_name']);
session_set_cookie_params([
    'lifetime' => 0,
    'path'     => $cookiePath,
    'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    'httponly' => true,
    'samesite' => 'Lax',
]);
ini_set('session.use_strict_mode', '1');
session_start();
if (empty($_SESSION['csrf'])) {
    $_SESSION['csrf'] = bin2hex(random_bytes(16));
}

try {
    $store = new Store($config['data_dir']);
} catch (Throwable $e) {
    fail('Archivio non disponibile: controlla i permessi della cartella dati', 500);
}

$action = (string) ($_GET['a'] ?? '');
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$maxBytes = (int) ($config['max_board_mb'] * 1024 * 1024);

if ($method === 'POST') {
    $hdr = $_SERVER['HTTP_X_CSRF'] ?? '';
    if (!is_string($hdr) || !hash_equals($_SESSION['csrf'], $hdr)) {
        fail('Sessione scaduta: ricarica la pagina', 403);
    }
    $len = (int) ($_SERVER['CONTENT_LENGTH'] ?? 0);
    if ($len > $maxBytes + 65536) {
        fail('La lavagna supera il limite di ' . $config['max_board_mb'] . ' MB: riduci o togli qualche immagine', 413);
    }
    $raw = file_get_contents('php://input');
    $body = json_decode($raw === false ? '' : $raw, true);
    if (!is_array($body)) {
        $body = [];
    }
} else {
    $body = [];
}

/** Utente collegato (ricontrollato su users.json a ogni richiesta). */
function currentUser(Store $store): ?array
{
    $name = $_SESSION['user'] ?? null;
    if (!is_string($name)) {
        return null;
    }
    $users = $store->users();
    $u = $users[$name] ?? null;
    // La sessione vale solo per la "versione" dell'account con cui si è entrati: cambio password,
    // reset, sospensione o ricreazione dell'utente chiudono le sessioni già aperte.
    if (!$u || !empty($u['disabled']) || !hash_equals((string) ($u['sv'] ?? ''), (string) ($_SESSION['sv'] ?? ''))) {
        unset($_SESSION['user'], $_SESSION['sv']);
        return null;
    }
    return ['name' => $name, 'admin' => !empty($u['admin']), 'quota_mb' => (int) ($u['quota_mb'] ?? 0)];
}

function requireUser(Store $store): array
{
    $u = currentUser($store);
    if (!$u) {
        fail('Accedi per usare questa funzione', 401);
    }
    return $u;
}

function requireAdmin(Store $store): array
{
    $u = requireUser($store);
    if (!$u['admin']) {
        fail('Funzione riservata all\'amministratore', 403);
    }
    return $u;
}

function str(array $b, string $k): string
{
    $v = $b[$k] ?? '';
    return is_string($v) ? trim($v) : '';
}

function publicUserList(Store $store): array
{
    $list = [];
    foreach ($store->users() as $name => $u) {
        $list[] = [
            'username' => $name,
            'admin'    => !empty($u['admin']),
            'disabled' => !empty($u['disabled']),
            'quota_mb' => (int) ($u['quota_mb'] ?? 0),
            'used'     => $store->usedBytes($name),
            'boards'   => count($store->boardIndex($name)),
            'created'  => $u['created'] ?? null,
        ];
    }
    return $list;
}

$clientIp = $_SERVER['REMOTE_ADDR'] ?? '0.0.0.0';

switch ($action) {
    case 'me':
        $u = currentUser($store);
        if ($u) {
            $u['used'] = $store->usedBytes($u['name']);
        }
        out(['user' => $u, 'csrf' => $_SESSION['csrf'], 'max_board_mb' => $config['max_board_mb']]);

    case 'login':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $name = strtolower(str($body, 'username'));
        $pass = (string) ($body['password'] ?? '');
        // 1) Sotto lock, solo per un attimo: controllo del limite e "prenotazione" del tentativo,
        //    così richieste parallele non superano il numero di tentativi consentiti.
        $u = $store->locked(function () use ($store, $clientIp, $config, $name) {
            if ($store->tooManyAttempts($clientIp, (int) $config['login_attempts'])) {
                fail('Troppi tentativi: riprova tra 15 minuti', 429);
            }
            $store->recordFailure($clientIp);
            return $store->users()[$name] ?? null;
        });
        // 2) Fuori dal lock: la verifica bcrypt (lenta) non blocca i salvataggi degli altri utenti.
        //    Si verifica sempre un hash, anche per nomi inesistenti (hash fisso di una password
        //    casuale), così i tempi di risposta non rivelano quali nomi esistono.
        $hash = $u['hash'] ?? '$2y$12$ZF.6.1FMvTL73WezTYc/.eTw2NQj.ePE.9eFeKVFXRFeJ.Zds9sza';
        $ok = password_verify($pass, $hash);
        if (!$u || !empty($u['disabled']) || !$ok) {
            fail('Nome utente o password non corretti', 401);
        }
        // 3) Accesso riuscito: si azzerano i tentativi e si legge (o crea) la versione di sessione.
        $sv = $store->locked(function () use ($store, $clientIp, $name) {
            $store->clearFailures($clientIp);
            $users = $store->users();
            if (!isset($users[$name]) || !empty($users[$name]['disabled'])) {
                fail('Nome utente o password non corretti', 401);
            }
            if (empty($users[$name]['sv'])) {
                $users[$name]['sv'] = bin2hex(random_bytes(8));
                $store->saveUsers($users);
            }
            return $users[$name]['sv'];
        });
        session_regenerate_id(true);
        $_SESSION['user'] = $name;
        $_SESSION['sv'] = $sv;
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
        $me = currentUser($store);
        $me['used'] = $store->usedBytes($name);
        out(['user' => $me, 'csrf' => $_SESSION['csrf']]);

    case 'logout':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $_SESSION = [];
        session_regenerate_id(true);
        $_SESSION['csrf'] = bin2hex(random_bytes(16));
        out(['ok' => true, 'csrf' => $_SESSION['csrf']]);

    case 'password':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $me = requireUser($store);
        $new = (string) ($body['new'] ?? '');
        if (strlen($new) < 8) fail('La nuova password deve avere almeno 8 caratteri');
        $store->locked(function () use ($store, $me, $body, $new) {
            $users = $store->users();
            if (!password_verify((string) ($body['old'] ?? ''), $users[$me['name']]['hash'])) {
                fail('La password attuale non è corretta', 403);
            }
            $users[$me['name']]['hash'] = password_hash($new, PASSWORD_DEFAULT);
            $users[$me['name']]['sv'] = bin2hex(random_bytes(8));
            $store->saveUsers($users);
            $_SESSION['sv'] = $users[$me['name']]['sv'];
        });
        session_regenerate_id(true);
        out(['ok' => true]);

    case 'list':
        $me = requireUser($store);
        $index = $store->boardIndex($me['name']);
        $list = [];
        foreach ($index as $id => $meta) {
            $list[] = ['id' => $id] + $meta;
        }
        usort($list, fn($a, $b) => strcmp((string) ($b['updated'] ?? ''), (string) ($a['updated'] ?? '')));
        out(['boards' => $list, 'used' => $store->usedBytes($me['name']), 'quota_mb' => $me['quota_mb']]);

    case 'load':
        $me = requireUser($store);
        $id = (string) ($_GET['id'] ?? '');
        if (!Store::validId($id)) fail('Lavagna non valida');
        $file = $store->path($store->boardFile($me['name'], $id));
        if (!is_file($file)) fail('Lavagna non trovata', 404);
        $meta = $store->boardIndex($me['name'])[$id] ?? [];
        // La lavagna è già JSON: la inoltriamo senza decodificarla.
        http_response_code(200);
        echo '{"id":' . json_encode($id) . ',"share":' . json_encode($meta['share'] ?? null) . ',"board":';
        readfile($file);
        echo '}';
        exit;

    case 'save':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $me = requireUser($store);
        $board = $body['board'] ?? null;
        if (!is_array($board) || !isset($board['pages']) || !is_array($board['pages']) || count($board['pages']) === 0) {
            fail('Contenuto della lavagna non valido');
        }
        if (count($board['pages']) > 300) fail('Massimo 300 pagine per lavagna');
        $json = json_encode($board, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) fail('Contenuto della lavagna non valido');
        $size = strlen($json);
        if ($size > $maxBytes) {
            fail('La lavagna supera il limite di ' . $config['max_board_mb'] . ' MB: riduci o togli qualche immagine', 413);
        }
        // Taglio a 120 caratteri UTF-8 senza dipendere dall'estensione mbstring.
        $title = (string) preg_replace('/^(.{0,120}).*$/us', '$1', trim((string) ($board['title'] ?? ''))) ?: 'Lavagna senza titolo';
        $id = str($body, 'id');
        $result = $store->locked(function () use ($store, $me, $id, $json, $size, $title, $board) {
            $index = $store->boardIndex($me['name']);
            if ($id !== '') {
                if (!Store::validId($id) || !isset($index[$id])) fail('Lavagna non trovata', 404);
            } else {
                do {
                    $id = bin2hex(random_bytes(8));
                } while (isset($index[$id]));
            }
            $oldSize = (int) ($index[$id]['size'] ?? 0);
            $used = $store->usedBytes($me['name']) - $oldSize + $size;
            if ($me['quota_mb'] > 0 && $used > $me['quota_mb'] * 1024 * 1024) {
                fail('Spazio esaurito (' . $me['quota_mb'] . ' MB): elimina qualche lavagna o chiedi più spazio all\'amministratore', 413);
            }
            $store->writeRaw($store->boardFile($me['name'], $id), $json);
            $index[$id] = [
                'title'   => $title,
                'pages'   => count($board['pages']),
                'updated' => now(),
                'created' => $index[$id]['created'] ?? now(),
                'size'    => $size,
                'share'   => $index[$id]['share'] ?? null,
            ];
            $store->saveBoardIndex($me['name'], $index);
            return ['id' => $id, 'updated' => $index[$id]['updated'], 'used' => $used];
        });
        out($result);

    case 'delete':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $me = requireUser($store);
        $id = str($body, 'id');
        if (!Store::validId($id)) fail('Lavagna non valida');
        $store->locked(function () use ($store, $me, $id) {
            $index = $store->boardIndex($me['name']);
            if (!isset($index[$id])) fail('Lavagna non trovata', 404);
            if (!empty($index[$id]['share'])) {
                $shares = $store->readJson('shares.json', []);
                unset($shares[$index[$id]['share']]);
                $store->writeJson('shares.json', $shares);
            }
            unset($index[$id]);
            $store->saveBoardIndex($me['name'], $index);
            @unlink($store->path($store->boardFile($me['name'], $id)));
        });
        out(['ok' => true]);

    case 'share':
    case 'unshare':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $me = requireUser($store);
        $id = str($body, 'id');
        if (!Store::validId($id)) fail('Lavagna non valida');
        $token = $store->locked(function () use ($store, $me, $id, $action) {
            $index = $store->boardIndex($me['name']);
            if (!isset($index[$id])) fail('Lavagna non trovata', 404);
            $shares = $store->readJson('shares.json', []);
            $token = $index[$id]['share'] ?? null;
            if ($action === 'share') {
                if (!$token) {
                    $token = bin2hex(random_bytes(16));
                    $shares[$token] = ['user' => $me['name'], 'id' => $id, 'created' => now()];
                }
            } else {
                if ($token) unset($shares[$token]);
                $token = null;
            }
            $index[$id]['share'] = $token;
            $store->writeJson('shares.json', $shares);
            $store->saveBoardIndex($me['name'], $index);
            return $token;
        });
        out(['share' => $token]);

    case 'shared':
        $t = (string) ($_GET['t'] ?? '');
        if (!preg_match('/^[a-f0-9]{32}$/', $t)) fail('Link non valido', 404);
        $s = $store->readJson('shares.json', [])[$t] ?? null;
        if (!$s) fail('Questo link non è più attivo: chiedi un nuovo link a chi te l\'ha inviato', 404);
        $file = $store->path($store->boardFile($s['user'], $s['id']));
        if (!is_file($file)) fail('Questa lavagna è stata eliminata', 404);
        http_response_code(200);
        echo '{"owner":' . json_encode($s['user']) . ',"board":';
        readfile($file);
        echo '}';
        exit;

    // ---------- amministrazione ----------

    case 'users':
        requireAdmin($store);
        out(['users' => publicUserList($store)]);

    case 'user_create':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        requireAdmin($store);
        $name = strtolower(str($body, 'username'));
        $pass = (string) ($body['password'] ?? '');
        if (!Store::validUsername($name)) fail('Nome utente: 3-32 caratteri tra lettere minuscole, numeri, punto, trattino e trattino basso');
        if (strlen($pass) < 8) fail('La password deve avere almeno 8 caratteri');
        $store->locked(function () use ($store, $name, $pass, $body, $config) {
            $users = $store->users();
            if (isset($users[$name])) fail('Esiste già un utente con questo nome', 409);
            $users[$name] = [
                'hash'     => password_hash($pass, PASSWORD_DEFAULT),
                'admin'    => !empty($body['admin']),
                'created'  => now(),
                'quota_mb' => max(0, (int) ($body['quota_mb'] ?? $config['default_quota_mb'])),
                'disabled' => false,
                'sv'       => bin2hex(random_bytes(8)),
            ];
            $store->saveUsers($users);
        });
        out(['users' => publicUserList($store)]);

    case 'user_update':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $admin = requireAdmin($store);
        $name = strtolower(str($body, 'username'));
        $store->locked(function () use ($store, $name, $body, $admin) {
            $users = $store->users();
            if (!isset($users[$name])) fail('Utente non trovato', 404);
            if (isset($body['password']) && $body['password'] !== '') {
                if (strlen((string) $body['password']) < 8) fail('La password deve avere almeno 8 caratteri');
                $users[$name]['hash'] = password_hash((string) $body['password'], PASSWORD_DEFAULT);
                $users[$name]['sv'] = bin2hex(random_bytes(8));
            }
            if (isset($body['quota_mb'])) $users[$name]['quota_mb'] = max(0, (int) $body['quota_mb']);
            if ($name !== $admin['name']) {
                if (isset($body['admin'])) $users[$name]['admin'] = (bool) $body['admin'];
                if (isset($body['disabled'])) {
                    $users[$name]['disabled'] = (bool) $body['disabled'];
                    $users[$name]['sv'] = bin2hex(random_bytes(8));
                }
            }
            $store->saveUsers($users);
        });
        out(['users' => publicUserList($store)]);

    case 'user_delete':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $admin = requireAdmin($store);
        $name = strtolower(str($body, 'username'));
        if ($name === $admin['name']) fail('Non puoi eliminare il tuo stesso account');
        $store->locked(function () use ($store, $name) {
            $users = $store->users();
            if (!isset($users[$name])) fail('Utente non trovato', 404);
            unset($users[$name]);
            $store->saveUsers($users);
            $store->deleteUserData($name);
        });
        out(['users' => publicUserList($store)]);

    // ---------- librerie condivise ----------

    case 'libraries':
        out(['libraries' => (new Libraries($store))->publicList()]);

    case 'library_items':
        http_response_code(200);
        echo '{"items":' . (new Libraries($store))->itemsJson() . '}';
        exit;

    case 'my_library':
        $u = requireUser($store);
        http_response_code(200);
        echo '{"items":' . (new Libraries($store))->personalJson($u['name']) . '}';
        exit;

    case 'my_library_save':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        $u = requireUser($store);
        $items = $body['items'] ?? null;
        if (!is_array($items)) fail('Libreria non valida');
        $items = $items === [] ? [] : Libraries::normalizeItems($items, true);
        if ($items === null) fail('Libreria non valida');
        try {
            (new Libraries($store))->savePersonal($u['name'], $items, $u['quota_mb']);
        } catch (RuntimeException $e) {
            fail($e->getMessage(), 413);
        }
        out(['ok' => true]);

    case 'lib_fetch':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        requireUser($store);
        $source = str($body, 'source');
        if (!Libraries::validSource($source)) fail('Libreria non valida');
        try {
            [$entry, $items] = (new Libraries($store))->fetchFromCatalog($source);
        } catch (RuntimeException $e) {
            fail($e->getMessage(), 502);
        }
        out(['name' => $entry['name'], 'items' => $items]);

    case 'lib_catalog':
        requireUser($store);
        try {
            out(['catalog' => (new Libraries($store))->catalog()]);
        } catch (RuntimeException $e) {
            fail($e->getMessage(), 502);
        }

    case 'lib_install':
    case 'lib_upload':
    case 'lib_remove':
        if ($method !== 'POST') fail('Metodo non valido', 405);
        requireAdmin($store);
        $libs = new Libraries($store);
        try {
            if ($action === 'lib_install') {
                $source = str($body, 'source');
                if (!Libraries::validSource($source)) fail('Libreria non valida');
                $libs->installFromCatalog($source);
            } elseif ($action === 'lib_upload') {
                $content = $body['content'] ?? null;
                if (!is_string($content) || strlen($content) > Libraries::MAX_BYTES) {
                    fail('Il file deve essere un .excalidrawlib di al massimo ' . (Libraries::MAX_BYTES >> 20) . ' MB');
                }
                $items = Libraries::normalize($content);
                if ($items === null) fail('Questo file non è una libreria Excalidraw (.excalidrawlib)');
                $name = Libraries::cut(str($body, 'name'), 80) ?: 'Libreria caricata';
                $libs->install($items, ['name' => $name, 'description' => '', 'author' => '', 'source' => '']);
            } else {
                $id = str($body, 'id');
                if (!Store::validId($id)) fail('Libreria non valida');
                $libs->remove($id);
            }
        } catch (RuntimeException $e) {
            fail($e->getMessage(), $action === 'lib_install' ? 502 : 400);
        }
        out(['libraries' => $libs->publicList()]);

    default:
        fail('Azione sconosciuta', 404);
}
