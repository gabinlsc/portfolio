<?php
/**
 * Sources de contacts de gst : la boîte pro@glsc.fr (IMAP, IONOS) et les messages privés Instagram (API officielle de Meta).
 * Lecture seule des deux côtés. Les identifiants sont dans /var/lib/glsc-gst/app/sources.json (600, www-data) : jamais dans la base, jamais renvoyés
 * au navigateur. Synchronisation toutes les 10 minutes (glsc-gst-sync.timer) ou à la demande. Les contacts arrivent dans lib/leads.php.
 */
declare(strict_types=1);

const IMAP_HOST = 'imap.ionos.fr';
const IG_API = 'https://graph.instagram.com';
const IG_VERSION = 'v27.0';
const IG_REFRESH = 7 * 86400; // un jeton dure 60 jours : on le prolonge chaque semaine
const SRC_FIRST_DAYS = 90;    // première lecture de la boîte : les trois derniers mois

function src_file(): string { return dirname(glsc_path('app_db')) . '/sources.json'; }

function src_read(): array
{
    $f = src_file();
    return is_readable($f) ? (json_decode((string) file_get_contents($f), true) ?: []) : [];
}

function src_write(array $src): void
{
    $f = src_file();
    $tmp = $f . '.' . bin2hex(random_bytes(4));
    $old = umask(0177);
    $done = file_put_contents($tmp, json_encode($src, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)) !== false && rename($tmp, $f);
    umask($old);
    if (!$done) { @unlink($tmp); fail(500, 'Impossible d’enregistrer la connexion.'); }
}

/** Une seule opération à la fois sur les sources (minuterie et boutons de la page). */
function src_locked(callable $fn): mixed
{
    $old = umask(0177);
    $h = fopen(src_file() . '.lock', 'c');
    umask($old);
    if (!$h || !flock($h, LOCK_EX)) fail(503, 'Synchronisation déjà en cours, réessaie dans un instant.');
    try { return $fn(); } finally { flock($h, LOCK_UN); fclose($h); }
}

/** État affichable : aucun secret. */
function src_status(): array
{
    $src = src_read();
    $out = [];
    foreach (['email' => 'user', 'instagram' => 'username'] as $k => $label) {
        $s = $src[$k] ?? null;
        $out[$k] = $s ? ['account' => $s[$label], 'last' => $s['last'] ?? null, 'error' => $s['error'] ?? null] : null;
    }
    return $out;
}

function src_remove(string $source): void
{
    src_locked(function () use ($source) {
        $src = src_read();
        unset($src[$source]);
        src_write($src);
    });
}

// ---------------------------------------------------------------- boîte mail

function mail_run(array $in): array
{
    $in += ['host' => getenv('GLSC_IMAP_HOST') ?: IMAP_HOST, 'port' => (int) (getenv('GLSC_IMAP_PORT') ?: 993)];
    $p = @proc_open(['python3', __DIR__ . '/mail_fetch.py'], [['pipe', 'r'], ['pipe', 'w'], ['pipe', 'w']], $pipes);
    if (!is_resource($p)) fail(500, 'Lecture de la boîte impossible sur ce serveur (python3).');
    fwrite($pipes[0], json_encode($in)); // le mot de passe passe par l'entrée standard, pas par la ligne de commande
    fclose($pipes[0]);
    $out = json_decode((string) stream_get_contents($pipes[1]), true);
    $err = (string) stream_get_contents($pipes[2]);
    proc_close($p);
    if (!is_array($out)) { error_log('[glsc-gst] mail_fetch : ' . mb_substr($err, -400)); fail(502, 'La lecture de la boîte a échoué.'); }
    if (isset($out['error'])) {
        if (isset($out['detail'])) error_log('[glsc-gst] imap : ' . $out['detail']);
        fail($out['error'] === 'auth' ? 422 : 502, match ($out['error']) {
            'auth' => 'IONOS refuse cette adresse ou ce mot de passe.',
            'network' => 'Le serveur de messagerie ne répond pas.',
            default => 'La boîte n’a pas pu être lue.',
        });
    }
    return $out;
}

function mail_connect(string $user, string $password): void
{
    if (!filter_var($user, FILTER_VALIDATE_EMAIL)) fail(422, 'Adresse e-mail invalide.');
    if ($password === '') fail(422, 'Mot de passe manquant.');
    src_locked(function () use ($user, $password) {
        mail_run(['user' => $user, 'password' => $password, 'check' => true]);
        src_write(['email' => ['user' => $user, 'password' => $password]] + src_read());
    });
}

/** @return array{0: array, 1: int} état à garder, nouveaux contacts */
function mail_sync(array $s, int $now): array
{
    $r = mail_run(['user' => $s['user'], 'password' => $s['password'], 'last_uid' => $s['last_uid'] ?? 0, 'uidvalidity' => $s['uidvalidity'] ?? 0, 'days' => SRC_FIRST_DAYS]);
    $new = lead_ingest('email', $r['messages'], $now);
    return [['last_uid' => $r['last_uid'], 'uidvalidity' => $r['uidvalidity']] + $s, $new];
}

// ---------------------------------------------------------------- Instagram

function ig_get(string $path, array $query): array
{
    $url = (getenv('GLSC_IG_API') ?: IG_API) . $path . '?' . http_build_query($query);
    $raw = @file_get_contents($url, false, stream_context_create(['http' => ['timeout' => 10, 'ignore_errors' => true, 'follow_location' => 0, 'header' => "Accept: application/json\r\n"]]));
    if ($raw === false) fail(502, 'Instagram ne répond pas.');
    $code = 0;
    foreach ($http_response_header ?? [] as $h) if (preg_match('#^HTTP/\S+ (\d{3})#', $h, $m)) $code = (int) $m[1];
    $d = json_decode($raw, true);
    if ($code >= 400 || !is_array($d) || isset($d['error'])) {
        $e = is_array($d['error'] ?? null) ? $d['error'] : [];
        error_log('[glsc-gst] instagram ' . $code . ' ' . preg_replace('/access_token=[^&\s"]+/', 'access_token=…', mb_substr((string) ($e['message'] ?? ''), 0, 200)));
        if ((int) ($e['code'] ?? 0) === 190 || $code === 401) fail(422, 'Le jeton Instagram est refusé ou expiré : crée-en un nouveau.');
        fail(502, 'Instagram a refusé la lecture (' . ($code ?: 'réponse illisible') . ').');
    }
    return $d;
}

function ig_connect(string $token, int $now): void
{
    if (!preg_match('/^[A-Za-z0-9_\-.|]{20,1000}$/', $token)) fail(422, 'Ce jeton n’a pas la bonne forme : colle-le en entier, sans espace.');
    src_locked(function () use ($token, $now) {
        $me = ig_get('/' . IG_VERSION . '/me', ['fields' => 'user_id,username', 'access_token' => $token]);
        $me = $me['data'][0] ?? $me; // la documentation montre les deux formes
        if (empty($me['username'])) fail(502, 'Instagram n’a pas indiqué le compte.');
        ig_get('/' . IG_VERSION . '/me/conversations', ['platform' => 'instagram', 'access_token' => $token]); // droit de lire les messages
        src_write(['instagram' => ['token' => $token, 'username' => (string) $me['username'], 'refreshed' => $now, 'seen' => []]] + src_read());
    });
}

/** Prolonge le jeton chaque semaine ; s'il n'est pas prolongé en 60 jours, Meta l'éteint. Un échec passager ne bloque pas la lecture. */
function ig_refresh(array $s, int $now): array
{
    if ($now - (int) ($s['refreshed'] ?? 0) <= IG_REFRESH) return $s;
    try {
        $r = ig_get('/refresh_access_token', ['grant_type' => 'ig_refresh_token', 'access_token' => $s['token']]);
    } catch (HttpError) {
        return $s;
    }
    return empty($r['access_token']) ? $s : ['token' => (string) $r['access_token'], 'refreshed' => $now] + $s;
}

/**
 * Dernier message de chaque conversation qui a bougé depuis la fois précédente (2 appels chacune, 2 par seconde au plus chez Meta).
 * @return array{0: array, 1: int}
 */
function ig_sync(array $s, int $now, int $max, int $pauseUs = 500_000): array
{
    $auth = ['access_token' => $s['token']];
    $list = ig_get('/' . IG_VERSION . '/me/conversations', ['platform' => 'instagram', 'fields' => 'id,updated_time', 'limit' => 50] + $auth)['data'] ?? [];
    $seen = (array) ($s['seen'] ?? []);
    $items = $still = [];
    $failed = 0;
    foreach ($list as $c) {
        $id = (string) ($c['id'] ?? '');
        $stamp = (string) ($c['updated_time'] ?? '');
        if ($id === '') continue;
        if (($seen[$id] ?? null) === $stamp) { $still[$id] = $stamp; continue; }
        if ($max-- <= 0) continue; // le reste au prochain passage
        $still[$id] = $stamp;
        try {
            usleep($pauseUs);
            $msg = ig_get('/' . IG_VERSION . '/' . rawurlencode($id), ['fields' => 'messages'] + $auth)['messages']['data'][0]['id'] ?? null;
            if ($msg === null) continue;
            usleep($pauseUs);
            $m = ig_get('/' . IG_VERSION . '/' . rawurlencode((string) $msg), ['fields' => 'id,created_time,from,to,message'] + $auth);
        } catch (HttpError $e) {
            if ($e->status === 422 || ++$failed >= 3) throw $e; // jeton refusé, ou panne générale
            continue; // une conversation illisible n'arrête pas les autres
        }
        $from = (string) ($m['from']['username'] ?? '');
        $mine = strcasecmp($from, $s['username']) === 0;
        $who = $mine ? (string) ($m['to']['data'][0]['username'] ?? $m['to']['username'] ?? '') : $from;
        $text = (string) ($m['message'] ?? '');
        $items[] = ['id' => $who, 'name' => $who, 'text' => ($mine ? 'Toi : ' : '') . ($text !== '' ? $text : '(photo, vidéo ou partage)'), 'at' => strtotime((string) ($m['created_time'] ?? '')) ?: $now];
    }
    return [['seen' => $still] + $s, lead_ingest('instagram', $items, $now)];
}

// ---------------------------------------------------------------- synchronisation

/** Lit chaque source branchée. Une panne de l'une n'empêche pas l'autre ; l'erreur reste affichée jusqu'à la prochaine réussite. */
function src_sync(int $now, int $igMax): array
{
    return src_locked(function () use ($now, $igMax) {
        $new = 0;
        foreach (['email' => fn ($s) => mail_sync($s, $now), 'instagram' => fn ($s) => ig_sync($s, $now, $igMax)] as $k => $fn) {
            $src = src_read();
            if (!isset($src[$k])) continue;
            if ($k === 'instagram') { $src[$k] = ig_refresh($src[$k], $now); src_write($src); } // le nouveau jeton est gardé même si la suite échoue
            try {
                [$s, $n] = $fn($src[$k]);
                $new += $n;
                $src[$k] = ['last' => $now, 'error' => null] + $s;
            } catch (HttpError $e) {
                $src[$k] = ['error' => $e->getMessage()] + $src[$k];
            }
            src_write($src);
        }
        return ['new' => $new, 'sources' => src_status()];
    });
}
