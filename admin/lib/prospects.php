<?php
/**
 * Prospects de gst.glsc.fr : les contacts qui ne sont pas encore clients, d'où qu'ils viennent (e-mail, Instagram, bouche à oreille…).
 * Fonctions sans HTTP : testables avec admin/tests/prospects_test.php. Montants en centimes.
 * Les demandes reçues par le formulaire de studio.glsc.fr restent dans le service studio ; l'interface les affiche sur le même tableau.
 */
declare(strict_types=1);

const PROSPECT_STAGES = ['todo', 'contacted', 'quote', 'won', 'lost'];
const PROSPECT_SOURCES = ['email', 'instagram', 'site', 'bouche', 'autre'];
const PROSPECT_IMPORT_MAX = 200;

function prospect_row(array $b): array
{
    $email = str_in($b, 'email', 120);
    if ($email !== '' && !filter_var($email, FILTER_VALIDATE_EMAIL)) fail(422, 'E-mail du prospect invalide.');
    $amount = int_in($b, 'amount', 0, 0, 10_000_000_00) ?? 0;
    $follow = str_in($b, 'follow_up', 10);
    if ($follow !== '' && (!preg_match('/^(\d{4})-(\d{2})-(\d{2})$/', $follow, $m) || !checkdate((int) $m[2], (int) $m[3], (int) $m[1]))) fail(422, 'Date de rappel invalide.');
    $handle = ltrim(str_in($b, 'handle', 60), '@');
    if ($handle !== '' && !preg_match('/^[A-Za-z0-9._]{1,30}$/', $handle)) fail(422, 'Compte Instagram invalide (lettres, chiffres, point et tiret bas).');
    return [
        'name' => str_in($b, 'name', 120, true), 'need' => str_in($b, 'need', 200), 'amount' => $amount,
        'stage' => enum_in($b, 'stage', PROSPECT_STAGES, 'todo'), 'source' => enum_in($b, 'source', PROSPECT_SOURCES, 'autre'),
        'contact' => str_in($b, 'contact', 80), 'email' => $email, 'phone' => str_in($b, 'phone', 30), 'handle' => $handle,
        'follow_up' => $follow === '' ? null : $follow, 'note' => str_in($b, 'note', 2000),
    ];
}

function prospect(int $id): array
{
    $st = db()->prepare('SELECT * FROM prospects WHERE id = ?');
    $st->execute([$id]);
    $p = $st->fetch();
    if (!$p) fail(404, 'Prospect introuvable.');
    return prospect_out($p);
}

function prospect_out(array $p): array
{
    foreach (['id', 'amount', 'stage_at', 'created', 'updated'] as $k) $p[$k] = (int) $p[$k];
    $p['client_id'] = $p['client_id'] === null ? null : (int) $p['client_id'];
    return $p;
}

function prospect_list(): array
{
    return array_map('prospect_out', db()->query('SELECT * FROM prospects ORDER BY updated DESC, id DESC')->fetchAll());
}

/** Crée ou modifie un prospect ; renvoie son identifiant. */
function prospect_save(array $b, int $now): int
{
    $row = prospect_row($b);
    $id = int_in($b, 'id', 0, 0) ?? 0;
    if ($id) {
        $old = prospect($id);
        $set = implode(', ', array_map(fn ($k) => "$k = :$k", array_keys($row)));
        db()->prepare("UPDATE prospects SET $set, stage_at = :stage_at, updated = :updated WHERE id = :id")
            ->execute($row + ['stage_at' => $old['stage'] === $row['stage'] ? $old['stage_at'] : $now, 'updated' => $now, 'id' => $id]);
        return $id;
    }
    $row += ['stage_at' => $now, 'created' => $now, 'updated' => $now];
    db()->prepare('INSERT INTO prospects(' . implode(', ', array_keys($row)) . ') VALUES(' . implode(', ', array_map(fn ($c) => ":$c", array_keys($row))) . ')')->execute($row);
    return (int) db()->lastInsertId();
}

function prospect_stage(int $id, string $stage, int $now): void
{
    if (!in_array($stage, PROSPECT_STAGES, true)) fail(422, 'Étape inconnue.');
    if (prospect($id)['stage'] === $stage) return;
    db()->prepare('UPDATE prospects SET stage = ?, stage_at = ?, updated = ? WHERE id = ?')->execute([$stage, $now, $now, $id]);
}

/** Ajoute une liste d'un coup (tout ou rien). Un prospect déjà présent (même nom, même e-mail ou même compte Instagram) est ignoré. */
function prospect_import(mixed $rows, int $now): array
{
    if (!is_array($rows) || !$rows) fail(422, 'Aucun prospect à ajouter.');
    if (count($rows) > PROSPECT_IMPORT_MAX) fail(422, 'Pas plus de ' . PROSPECT_IMPORT_MAX . ' prospects à la fois.');
    $key = fn (string $n) => mb_strtolower(trim($n));
    // repères d'un prospect : nom, e-mail, compte Instagram ; un seul en commun suffit
    $marks = function (array $p) use ($key): array {
        $v = fn (string $k) => is_scalar($p[$k] ?? '') ? $key((string) ($p[$k] ?? '')) : '';
        return array_filter(['n' => $v('name'), 'e' => $v('email'), 'h' => ltrim($v('handle'), '@')], fn ($x) => $x !== '');
    };
    $known = [];
    $learn = function (array $p) use (&$known, $marks): void { foreach ($marks($p) as $k => $v) $known["$k:$v"] = true; };
    foreach (prospect_list() as $p) $learn($p);
    $added = $skipped = 0;
    $pdo = db();
    $pdo->beginTransaction();
    try {
        foreach (array_values($rows) as $i => $r) {
            if (!is_array($r)) fail(422, 'Ligne ' . ($i + 1) . ' illisible.');
            foreach ($marks($r) as $k => $v) if (isset($known["$k:$v"])) { $skipped++; continue 2; }
            unset($r['id']);
            try { prospect_save($r, $now); } catch (HttpError $e) { fail($e->status, 'Ligne ' . ($i + 1) . ' : ' . $e->getMessage()); }
            $learn($r);
            $added++;
        }
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
    return ['added' => $added, 'skipped' => $skipped];
}

/** Fiche client (Devis & factures) à partir d'un prospect, créée une seule fois ; renvoie l'identifiant du client. */
function prospect_client(int $id, int $now): int
{
    $p = prospect($id);
    if ($p['client_id'] !== null) return $p['client_id'];
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $pdo->prepare('INSERT INTO bill_clients(name, contact, email, phone, test, created, updated) VALUES(?, ?, ?, ?, ?, ?, ?)')
            ->execute([$p['name'], $p['contact'], $p['email'], $p['phone'], bill_test_mode() ? 1 : 0, $now, $now]);
        $client = (int) $pdo->lastInsertId();
        $pdo->prepare('UPDATE prospects SET client_id = ?, updated = ? WHERE id = ?')->execute([$client, $now, $id]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
    return $client;
}
