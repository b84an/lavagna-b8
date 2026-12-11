<?php
/**
 * Archivio su file di testo (JSON) per Lavagna B8. Nessun database.
 *
 * Struttura di data_dir:
 *   users.json                    { "nome": { "hash", "admin", "created", "quota_mb", "disabled" } }
 *   shares.json                   { "token": { "user", "id", "created" } }
 *   boards/<utente>/index.json    { "id": { "title", "pages", "updated", "size", "share" } }
 *   boards/<utente>/<id>.json     la lavagna (pagine Excalidraw + file immagine)
 *   ratelimit/<hash-ip>.json      [ timestamp tentativi falliti ]
 */
declare(strict_types=1);

final class Store
{
    private string $dir;

    public function __construct(string $dir)
    {
        $this->dir = rtrim($dir, '/');
        foreach (['', '/boards', '/ratelimit'] as $sub) {
            if (!is_dir($this->dir . $sub) && !mkdir($this->dir . $sub, 0770, true) && !is_dir($this->dir . $sub)) {
                throw new RuntimeException('Impossibile creare la cartella dati');
            }
        }
        $ht = $this->dir . '/.htaccess';
        if (!is_file($ht)) {
            file_put_contents($ht, "Require all denied\n");
        }
    }

    // ---------- primitive ----------

    public function path(string $rel): string
    {
        return $this->dir . '/' . $rel;
    }

    /** Legge un JSON; restituisce $default se il file manca. */
    public function readJson(string $rel, $default = [])
    {
        $file = $this->path($rel);
        if (!is_file($file)) {
            return $default;
        }
        $raw = file_get_contents($file);
        if ($raw === false || $raw === '') {
            return $default;
        }
        $data = json_decode($raw, true);
        return is_array($data) ? $data : $default;
    }

    /** Scrittura atomica: file temporaneo + rename. */
    public function writeRaw(string $rel, string $content): void
    {
        $file = $this->path($rel);
        $dir = dirname($file);
        if (!is_dir($dir) && !mkdir($dir, 0770, true) && !is_dir($dir)) {
            throw new RuntimeException('Impossibile creare la cartella');
        }
        $tmp = $file . '.' . bin2hex(random_bytes(4)) . '.tmp';
        if (file_put_contents($tmp, $content, LOCK_EX) === false) {
            throw new RuntimeException('Scrittura non riuscita');
        }
        @chmod($tmp, 0660);
        if (!rename($tmp, $file)) {
            @unlink($tmp);
            throw new RuntimeException('Scrittura non riuscita');
        }
    }

    public function writeJson(string $rel, $data): void
    {
        $this->writeRaw($rel, json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PRETTY_PRINT));
    }

    /**
     * Esegue $fn tenendo un lock esclusivo globale: le modifiche read-modify-write
     * a users.json, shares.json e agli indici non si sovrappongono.
     */
    public function locked(callable $fn)
    {
        $h = fopen($this->path('.lock'), 'c');
        if ($h === false) {
            throw new RuntimeException('Lock non disponibile');
        }
        try {
            flock($h, LOCK_EX);
            return $fn();
        } finally {
            flock($h, LOCK_UN);
            fclose($h);
        }
    }

    // ---------- utenti ----------

    public static function validUsername(string $u): bool
    {
        return (bool) preg_match('/^[a-z0-9][a-z0-9._-]{2,31}$/', $u);
    }

    public function users(): array
    {
        return $this->readJson('users.json', []);
    }

    public function saveUsers(array $users): void
    {
        $this->writeJson('users.json', $users);
    }

    // ---------- lavagne ----------

    public static function validId(string $id): bool
    {
        return (bool) preg_match('/^[a-f0-9]{16}$/', $id);
    }

    public function boardIndex(string $user): array
    {
        return $this->readJson("boards/$user/index.json", []);
    }

    public function saveBoardIndex(string $user, array $index): void
    {
        $this->writeJson("boards/$user/index.json", $index);
    }

    public function boardFile(string $user, string $id): string
    {
        return "boards/$user/$id.json";
    }

    public function usedBytes(string $user): int
    {
        $sum = 0;
        foreach ($this->boardIndex($user) as $meta) {
            $sum += (int) ($meta['size'] ?? 0);
        }
        // anche la libreria personale occupa spazio dell'utente
        $lib = $this->path("boards/$user/library.json");
        return $sum + (is_file($lib) ? (int) filesize($lib) : 0);
    }

    public function deleteUserData(string $user): void
    {
        $dir = $this->path("boards/$user");
        if (is_dir($dir)) {
            foreach (glob($dir . '/*') ?: [] as $f) {
                @unlink($f);
            }
            @rmdir($dir);
        }
        $shares = $this->readJson('shares.json', []);
        foreach ($shares as $t => $s) {
            if (($s['user'] ?? '') === $user) {
                unset($shares[$t]);
            }
        }
        $this->writeJson('shares.json', $shares);
    }

    // ---------- limitazione tentativi ----------

    private function rlFile(string $ip): string
    {
        return 'ratelimit/' . hash('sha256', $ip) . '.json';
    }

    public function tooManyAttempts(string $ip, int $max): bool
    {
        $now = time();
        $list = array_filter($this->readJson($this->rlFile($ip), []), fn($t) => is_int($t) && $t > $now - 900);
        return count($list) >= $max;
    }

    public function recordFailure(string $ip): void
    {
        $now = time();
        $list = array_values(array_filter($this->readJson($this->rlFile($ip), []), fn($t) => is_int($t) && $t > $now - 900));
        $list[] = $now;
        $this->writeJson($this->rlFile($ip), $list);
    }

    public function clearFailures(string $ip): void
    {
        @unlink($this->path($this->rlFile($ip)));
    }
}
