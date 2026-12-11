<?php
/**
 * Librerie Excalidraw condivise: le installa l'amministratore, le vede chiunque disegni.
 *
 * In data_dir:
 *   libraries/index.json      { "id": { "name", "description", "author", "source", "count", "size", "installed" } }
 *   libraries/<id>.json       [ libraryItem, ... ]  (formato v2 normalizzato, id stabili)
 *   libraries/catalog.json    copia del catalogo di libraries.excalidraw.com (rinnovata ogni giorno)
 */
declare(strict_types=1);

final class Libraries
{
    public const CATALOG_URL = 'https://libraries.excalidraw.com/libraries.json';
    public const FILE_BASE   = 'https://libraries.excalidraw.com/libraries/';
    public const MAX_BYTES   = 5 * 1024 * 1024;   // una libreria
    public const MAX_TOTAL   = 40 * 1024 * 1024;  // tutte insieme
    public const MAX_ITEMS   = 2000;

    private Store $store;

    public function __construct(Store $store)
    {
        $this->store = $store;
    }

    public function index(): array
    {
        return $this->store->readJson('libraries/index.json', []);
    }

    public function publicList(): array
    {
        $list = [];
        foreach ($this->index() as $id => $m) {
            $list[] = ['id' => $id] + $m;
        }
        usort($list, fn($a, $b) => strcasecmp((string) $a['name'], (string) $b['name']));
        return $list;
    }

    /** Tutti gli oggetti di tutte le librerie, già in JSON (si inoltrano senza decodificarli). */
    public function itemsJson(): string
    {
        $parts = [];
        foreach (array_keys($this->index()) as $id) {
            $file = $this->store->path("libraries/$id.json");
            $raw = is_file($file) ? file_get_contents($file) : false;
            if (is_string($raw)) {
                $inner = trim(substr(trim($raw), 1, -1)); // contenuto dell'array senza le parentesi
                if ($inner !== '') {
                    $parts[] = $inner;
                }
            }
        }
        return '[' . implode(',', $parts) . ']';
    }

    /**
     * Controlla un file .excalidrawlib (v1 o v2) e lo riduce a un elenco di oggetti v2
     * con id stabili. Restituisce null se il file non è una libreria valida.
     */
    public static function normalize(string $raw): ?array
    {
        $data = json_decode($raw, true);
        if (!is_array($data) || ($data['type'] ?? '') !== 'excalidrawlib') {
            return null;
        }
        $src = $data['libraryItems'] ?? $data['library'] ?? null;
        if (!is_array($src) || count($src) === 0) {
            return null;
        }
        return self::normalizeItems($src, false);
    }

    /**
     * Controlla un elenco di oggetti di libreria (v1 o v2). Con $keepStatus si conserva lo stato
     * "published"/"unpublished" scelto in Excalidraw (serve per la libreria personale).
     */
    public static function normalizeItems(array $src, bool $keepStatus): ?array
    {
        if (!array_is_list($src) || count($src) > self::MAX_ITEMS) {
            return null;
        }
        $items = [];
        foreach ($src as $it) {
            if (!is_array($it)) {
                return null;
            }
            $isList = array_is_list($it);
            $elements = $isList ? $it : ($it['elements'] ?? null);
            if (!is_array($elements) || count($elements) === 0 || !array_is_list($elements)) {
                return null;
            }
            foreach ($elements as $el) {
                if (!is_array($el) || !is_string($el['type'] ?? null) || !is_string($el['id'] ?? null)) {
                    return null;
                }
            }
            $item = [
                'id'       => (!$isList && is_string($it['id'] ?? null) && preg_match('/^[A-Za-z0-9_-]{1,64}$/', $it['id']))
                    ? $it['id'] : bin2hex(random_bytes(10)),
                'status'   => ($keepStatus && !$isList && ($it['status'] ?? '') === 'unpublished') ? 'unpublished' : 'published',
                'elements' => $elements,
                'created'  => (!$isList && is_int($it['created'] ?? null)) ? $it['created'] : (int) (microtime(true) * 1000),
            ];
            if (!$isList && is_string($it['name'] ?? null) && $it['name'] !== '') {
                $item['name'] = self::cut($it['name'], 80);
            }
            $items[] = $item;
        }
        return $items;
    }

    public static function cut(string $s, int $n): string
    {
        // Taglio sui caratteri UTF-8 senza mbstring.
        return (string) preg_replace('/^(.{0,' . $n . '}).*$/us', '$1', trim($s));
    }

    /** Salva una libreria; se ne esiste già una con la stessa origine la sostituisce. */
    public function install(array $items, array $meta): void
    {
        $json = json_encode($items, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) {
            throw new RuntimeException('Libreria non valida');
        }
        $size = strlen($json);
        $this->store->locked(function () use ($json, $size, $items, $meta) {
            $index = $this->index();
            $id = null;
            $total = $size;
            foreach ($index as $k => $m) {
                if ($meta['source'] !== '' && ($m['source'] ?? '') === $meta['source']) {
                    $id = (string) $k;
                } else {
                    $total += (int) ($m['size'] ?? 0);
                }
            }
            if ($total > self::MAX_TOTAL) {
                throw new RuntimeException('Spazio per le librerie esaurito (' . (self::MAX_TOTAL >> 20) . ' MB): togline qualcuna');
            }
            $id = $id ?? bin2hex(random_bytes(8));
            $this->store->writeRaw("libraries/$id.json", $json);
            $index[$id] = [
                'name'        => $meta['name'],
                'description' => $meta['description'],
                'author'      => $meta['author'],
                'source'      => $meta['source'],
                'count'       => count($items),
                'size'        => $size,
                'installed'   => date('c'),
            ];
            $this->store->writeJson('libraries/index.json', $index);
        });
    }

    public function remove(string $id): void
    {
        $this->store->locked(function () use ($id) {
            $index = $this->index();
            if (!isset($index[$id])) {
                throw new RuntimeException('Libreria non trovata');
            }
            unset($index[$id]);
            $this->store->writeJson('libraries/index.json', $index);
            @unlink($this->store->path("libraries/$id.json"));
        });
    }

    // ---------- catalogo ufficiale ----------

    /** Scarica un URL https con limite di dimensione, senza seguire redirect. */
    public static function fetch(string $url, int $max): string
    {
        if (!function_exists('curl_init')) {
            throw new RuntimeException('Il server non può scaricare file (manca curl)');
        }
        $buf = '';
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_PROTOCOLS      => CURLPROTO_HTTPS,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT        => 25,
            CURLOPT_USERAGENT      => 'LavagnaB8',
            CURLOPT_WRITEFUNCTION  => function ($ch, $chunk) use (&$buf, $max) {
                $buf .= $chunk;
                return strlen($buf) > $max ? 0 : strlen($chunk);
            },
        ]);
        $ok = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_RESPONSE_CODE);
        curl_close($ch);
        if (strlen($buf) > $max) {
            throw new RuntimeException('File troppo grande');
        }
        if ($ok === false || $code !== 200) {
            throw new RuntimeException('Il catalogo delle librerie non risponde, riprova più tardi');
        }
        return $buf;
    }

    /** Catalogo ridotto ai campi utili, tenuto in copia per un giorno. */
    public function catalog(): array
    {
        $file = $this->store->path('libraries/catalog.json');
        if (is_file($file) && filemtime($file) > time() - 86400) {
            $cached = $this->store->readJson('libraries/catalog.json', null);
            if (is_array($cached)) {
                return $cached;
            }
        }
        $data = json_decode(self::fetch(self::CATALOG_URL, 8 * 1024 * 1024), true);
        if (!is_array($data)) {
            throw new RuntimeException('Catalogo delle librerie non leggibile');
        }
        $list = [];
        foreach ($data as $e) {
            $source = is_array($e) ? ($e['source'] ?? '') : '';
            if (!is_string($source) || !self::validSource($source)) {
                continue;
            }
            $preview = is_string($e['preview'] ?? null) && self::validPath($e['preview']) ? $e['preview'] : '';
            $authors = [];
            foreach ((array) ($e['authors'] ?? []) as $a) {
                if (is_array($a) && is_string($a['name'] ?? null)) {
                    $authors[] = self::cut($a['name'], 60);
                }
            }
            $list[] = [
                'name'        => self::cut(is_string($e['name'] ?? null) ? $e['name'] : $source, 80),
                'description' => self::cut(is_string($e['description'] ?? null) ? $e['description'] : '', 300),
                'author'      => implode(', ', $authors),
                'source'      => $source,
                'preview'     => $preview,
                'updated'     => is_string($e['updated'] ?? null) ? $e['updated'] : '',
            ];
        }
        usort($list, fn($a, $b) => strcmp($b['updated'], $a['updated']));
        $this->store->writeJson('libraries/catalog.json', $list);
        return $list;
    }

    public static function validPath(string $p): bool
    {
        return (bool) preg_match('#^[A-Za-z0-9_-][A-Za-z0-9_.-]*(/[A-Za-z0-9_-][A-Za-z0-9_.-]*)*$#', $p)
            && strpos($p, '..') === false;
    }

    public static function validSource(string $s): bool
    {
        return self::validPath($s) && substr($s, -14) === '.excalidrawlib';
    }

    /** Scarica una libreria del catalogo (solo origini presenti nel catalogo): [voce, oggetti]. */
    public function fetchFromCatalog(string $source): array
    {
        $entry = null;
        foreach ($this->catalog() as $e) {
            if ($e['source'] === $source) {
                $entry = $e;
                break;
            }
        }
        if (!$entry) {
            throw new RuntimeException('Libreria non presente nel catalogo');
        }
        $items = self::normalize(self::fetch(self::FILE_BASE . $source, self::MAX_BYTES));
        if ($items === null) {
            throw new RuntimeException('Il file scaricato non è una libreria Excalidraw valida');
        }
        return [$entry, $items];
    }

    /** Installa per tutti una libreria del catalogo. */
    public function installFromCatalog(string $source): void
    {
        [$entry, $items] = $this->fetchFromCatalog($source);
        $this->install($items, [
            'name'        => $entry['name'],
            'description' => $entry['description'],
            'author'      => $entry['author'],
            'source'      => $source,
        ]);
    }

    // ---------- libreria personale di un utente ----------

    public const MAX_PERSONAL = 10 * 1024 * 1024;

    private static function personalFile(string $user): string
    {
        return "boards/$user/library.json";
    }

    /** Oggetti della libreria personale in JSON, oppure "null" se l'utente non l'ha mai salvata. */
    public function personalJson(string $user): string
    {
        $file = $this->store->path(self::personalFile($user));
        $raw = is_file($file) ? file_get_contents($file) : false;
        return is_string($raw) && $raw !== '' ? $raw : 'null';
    }

    /** $quotaMb = spazio dell'utente (0 = senza limite): la libreria conta insieme alle lavagne. */
    public function savePersonal(string $user, array $items, int $quotaMb): void
    {
        $json = json_encode($items, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        if ($json === false) {
            throw new RuntimeException('Libreria non valida');
        }
        if (strlen($json) > self::MAX_PERSONAL) {
            throw new RuntimeException('La tua libreria supera ' . (self::MAX_PERSONAL >> 20) . ' MB: togli qualche oggetto');
        }
        $this->store->locked(function () use ($user, $json, $quotaMb) {
            clearstatcache();
            $file = $this->store->path(self::personalFile($user));
            $old = is_file($file) ? (int) filesize($file) : 0;
            if ($quotaMb > 0 && $this->store->usedBytes($user) - $old + strlen($json) > $quotaMb * 1024 * 1024) {
                throw new RuntimeException('Spazio esaurito (' . $quotaMb . ' MB): togli qualche oggetto dalla libreria o elimina qualche lavagna');
            }
            $this->store->writeRaw(self::personalFile($user), $json);
        });
    }
}
