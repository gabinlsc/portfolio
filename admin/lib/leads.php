<?php
/**
 * Contacts à trier : les personnes qui ont écrit à pro@glsc.fr ou sur Instagram et qui ne sont pas encore connues de gst.
 * Une ligne par personne (adresse e-mail ou compte Instagram), avec son dernier message. Ajouter crée un prospect ; ignorer efface le texte
 * et retient seulement l'adresse, pour ne plus la proposer. Fonctions sans HTTP : tests dans admin/tests/connections_test.php.
 */
declare(strict_types=1);

const LEAD_KEEP_DAYS = 180; // un contact jamais trié ne reste pas indéfiniment
const LEAD_EXCERPT = 600;

function lead_text(string $s, int $max): string
{
    $s = mb_scrub($s);
    $s = preg_replace('/[^\P{C}\n]+/u', '', str_replace(["\r\n", "\r"], "\n", $s)) ?? '';
    $s = trim(preg_replace(['/[ \t]+/u', '/\n{3,}/'], [' ', "\n\n"], $s) ?? '');
    return mb_strlen($s) > $max ? rtrim(mb_substr($s, 0, $max - 1)) . '…' : $s;
}

/** Adresses et comptes déjà connus : prospects et clients. @return array<string, true> */
function lead_known(string $source): array
{
    $sql = $source === 'instagram' ? "SELECT handle FROM prospects WHERE handle <> ''"
        : "SELECT email FROM prospects WHERE email <> '' UNION SELECT email FROM bill_clients WHERE email <> ''";
    return array_fill_keys(array_map('mb_strtolower', db()->query($sql)->fetchAll(PDO::FETCH_COLUMN)), true);
}

/**
 * Range les messages reçus : [{id (adresse ou compte), name, subject, text, at}]. Renvoie le nombre de nouveaux contacts.
 * Déjà prospect, client, ajouté ou ignoré : rien. Déjà en attente : son message le plus récent remplace le précédent.
 */
function lead_ingest(string $source, array $items, int $now): int
{
    $known = lead_known($source);
    $find = db()->prepare('SELECT id, status, at FROM leads WHERE source = ? AND ext_id = ?');
    $new = 0;
    foreach ($items as $m) {
        $ext = mb_strtolower(trim((string) ($m['id'] ?? '')));
        $valid = $source === 'instagram' ? preg_match('/^[a-z0-9._]{1,30}$/', $ext) : (strlen($ext) <= 120 && filter_var($ext, FILTER_VALIDATE_EMAIL));
        if (!$valid || isset($known[$ext])) continue;
        $row = [lead_text((string) ($m['name'] ?? ''), 120), lead_text((string) ($m['subject'] ?? ''), 200), lead_text((string) ($m['text'] ?? ''), LEAD_EXCERPT), min($now, (int) ($m['at'] ?? $now))];
        $find->execute([$source, $ext]);
        $old = $find->fetch();
        if (!$old) {
            db()->prepare('INSERT INTO leads(name, subject, excerpt, at, source, ext_id, created) VALUES(?, ?, ?, ?, ?, ?, ?)')->execute([...$row, $source, $ext, $now]);
            $new++;
        } elseif ($old['status'] === 'new' && $row[3] >= (int) $old['at']) {
            db()->prepare('UPDATE leads SET name = ?, subject = ?, excerpt = ?, at = ? WHERE id = ?')->execute([...$row, $old['id']]);
        }
    }
    db()->prepare("DELETE FROM leads WHERE status = 'new' AND at < ?")->execute([$now - LEAD_KEEP_DAYS * 86400]);
    return $new;
}

/** Contacts en attente ; quelqu'un devenu prospect ou client entre-temps n'y figure plus. */
function lead_list(): array
{
    $known = ['email' => lead_known('email'), 'instagram' => lead_known('instagram')];
    $rows = db()->query("SELECT * FROM leads WHERE status = 'new' ORDER BY at DESC, id DESC")->fetchAll();
    return array_map(fn ($l) => ['id' => (int) $l['id'], 'source' => $l['source'], 'address' => $l['ext_id'], 'name' => $l['name'] !== '' ? $l['name'] : $l['ext_id'],
        'subject' => $l['subject'], 'excerpt' => $l['excerpt'], 'at' => (int) $l['at']],
        array_values(array_filter($rows, fn ($l) => !isset($known[$l['source']][$l['ext_id']]))));
}

function lead_get(int $id): array
{
    $st = db()->prepare("SELECT * FROM leads WHERE id = ? AND status = 'new'");
    $st->execute([$id]);
    return $st->fetch() ?: fail(404, 'Contact introuvable ou déjà trié.');
}

/** Crée le prospect ; $extra peut préciser name, need, amount, stage, follow_up, note… Renvoie son identifiant. */
function lead_add(int $id, array $extra, int $now): int
{
    $l = lead_get($id);
    $base = ['name' => $l['name'] !== '' ? $l['name'] : $l['ext_id'], 'source' => $l['source'], $l['source'] === 'instagram' ? 'handle' : 'email' => $l['ext_id'],
        'need' => $l['source'] === 'email' ? $l['subject'] : '', 'note' => $l['excerpt']];
    unset($extra['id'], $extra['source']);
    $pdo = db();
    $pdo->beginTransaction();
    try {
        $prospect = prospect_save(array_filter($extra, fn ($v) => $v !== null && $v !== '') + $base, $now);
        $pdo->prepare("UPDATE leads SET status = 'added', prospect_id = ?, subject = '', excerpt = '' WHERE id = ?")->execute([$prospect, $id]);
        $pdo->commit();
    } catch (Throwable $e) {
        $pdo->rollBack();
        throw $e;
    }
    return $prospect;
}

function lead_ignore(int $id): void
{
    lead_get($id);
    db()->prepare("UPDATE leads SET status = 'ignored', name = '', subject = '', excerpt = '' WHERE id = ?")->execute([$id]);
}
