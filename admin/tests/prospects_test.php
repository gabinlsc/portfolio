<?php
/** Tests des prospects, des relances et de l'accueil de gst (sans HTTP) :  php admin/tests/prospects_test.php */
declare(strict_types=1);

$root = sys_get_temp_dir() . '/glsc-prospects-test-' . bin2hex(random_bytes(4));
mkdir("$root/gst/app", 0777, true);
putenv("GLSC_ADMIN_VAR=$root/admin");
putenv("GLSC_ADMIN_ETC=$root/admin-etc");
putenv("GLSC_GST_VAR=$root/gst");
putenv("GLSC_GST_ETC=$root/gst-etc");
putenv('GLSC_ADMIN_INSTANCE=gst');
require __DIR__ . '/../lib/router.php';
$routes = api_routes();

$ok = 0;
function check(bool $cond, string $what): void { global $ok; if (!$cond) { fwrite(STDERR, "✗ $what\n"); exit(1); } $ok++; echo "✓ $what\n"; }
function fails(callable $fn, int $status, string $what): void
{
    try { $fn(); } catch (HttpError $e) { check($e->status === $status, $what . ' (' . $e->getMessage() . ')'); return; }
    check(false, "$what : aucune erreur levée");
}
$at = fn (string $d) => (new DateTimeImmutable($d))->getTimestamp();
$T = '2026-12-22';
$now = $at($T);

// ---- fiche
$id = prospect_save(['name' => 'Garnier Traiteur', 'need' => 'Devis en ligne', 'amount' => 280000, 'source' => 'instagram', 'handle' => '@garnier.traiteur'], $now);
$p = prospect($id);
check($p['stage'] === 'todo' && $p['handle'] === 'garnier.traiteur' && $p['amount'] === 280000, 'prospect créé, arobase retirée, montant en centimes');
fails(fn () => prospect_save(['name' => ' '], $now), 422, 'nom vide refusé');
fails(fn () => prospect_save(['name' => 'X', 'email' => 'pas-un-mail'], $now), 422, 'e-mail invalide refusé');
fails(fn () => prospect_save(['name' => 'X', 'handle' => 'a/../b'], $now), 422, 'compte Instagram invalide refusé');
fails(fn () => prospect_save(['name' => 'X', 'follow_up' => '2026-02-31'], $now), 422, 'date de rappel impossible refusée');
fails(fn () => prospect_save(['name' => 'X', 'amount' => -1], $now), 422, 'montant négatif refusé');
fails(fn () => prospect_save(['name' => 'X', 'source' => 'fax'], $now), 422, 'origine inconnue refusée');
prospect_stage($id, 'contacted', $now + 60);
check(prospect($id)['stage'] === 'contacted' && prospect($id)['stage_at'] === $now + 60, 'changement d’étape daté');
prospect_save(['id' => $id, 'name' => 'Garnier Traiteur', 'stage' => 'contacted', 'note' => 'rappeler'], $now + 90);
check(prospect($id)['stage_at'] === $now + 60 && prospect($id)['note'] === 'rappeler', 'modifier la fiche ne change pas la date d’étape');
fails(fn () => prospect_stage($id, 'signé', $now), 422, 'étape inconnue refusée');
fails(fn () => prospect_stage(999, 'won', $now), 404, 'prospect absent');

// ---- ajout groupé
check(prospect_import([['name' => 'garnier traiteur '], ['name' => 'Roux Paysage', 'source' => 'email'], ['name' => 'Roux Paysage']], $now) === ['added' => 1, 'skipped' => 2], 'ajout groupé : doublons ignorés');
fails(fn () => prospect_import([['name' => 'Bon'], ['name' => 'Mauvais', 'email' => 'x']], $now), 422, 'ajout groupé : une ligne invalide annule tout');
check(!in_array('Bon', array_column(prospect_list(), 'name'), true), 'ajout groupé : rien n’est resté');
fails(fn () => prospect_import([], $now), 422, 'ajout groupé vide refusé');

// ---- fiche client
bill_set_test_mode(false);
$c = prospect_client($id, $now);
check(bill_client($c)['name'] === 'Garnier Traiteur' && (int) bill_client($c)['test'] === 0, 'client créé depuis le prospect');
check(prospect_client($id, $now) === $c, 'une seule fiche client par prospect');

// ---- accueil : actions
foreach (['name' => 'Gabin Lescoat', 'siret' => '73282932000074', 'siren' => '732829320', 'address' => '1 rue', 'postcode' => '75001', 'city' => 'Paris', 'email' => 'a@b.fr'] as $k => $v) set_setting("billing_$k", $v);
set_setting('acct_start_date', '2026-11-02');
$quote = function (string $issued, int $euros) use ($c): int {
    $q = bill_save_draft(['kind' => 'quote', 'client_id' => $c, 'subject' => 'Site', 'terms_days' => 30, 'deposit_percent' => 50, 'lines' => [['desc' => 'Site', 'qty' => 1, 'unit' => $euros * 100]]], $issued);
    bill_issue($q, $issued);
    return $q;
};
$actions = fn (string $day, array $studio = []) => gst_actions($day, acct_overview((int) substr($day, 0, 4), $day), $studio, []);
$of = fn (array $a, string $type) => array_values(array_filter($a, fn ($x) => $x['type'] === $type));
$q1 = $quote('2026-12-10', 3000);
check(count($of($actions('2026-12-16'), 'quote')) === 0 && count($of($actions('2026-12-17'), 'quote')) === 1, 'devis sans réponse : relance proposée au 7e jour');
fails(fn () => bill_add_reminder($q1, '1', $now), 409, 'niveau de relance de facture refusé sur un devis');
bill_add_reminder($q1, 'quote', $at('2026-12-18'));
check(count($of($actions('2026-12-22'), 'quote')) === 0 && count($of($actions('2026-12-26'), 'quote')) === 1, 'relance notée : silence pendant 7 jours, puis de nouveau proposée');
check(count(bill_view($q1)['reminders']) === 1, 'relance visible sur le document');

bill_set_status($q1, 'accepted', '', '');
$a = $of($actions($T), 'quote_accepted');
check(count($a) === 1 && $a[0]['amount'] === 300000, 'devis accepté sans facture : à facturer');
$dep = bill_derive_invoice($q1, 'deposit', $T);
check(count($of($actions($T), 'draft')) === 1 && $of($actions($T), 'quote_accepted') === [], 'brouillon d’acompte : à finir, et plus d’action « facturer »');
bill_issue($dep, $T);
check(gst_to_invoice()[0]['left'] === 150000, 'reste à facturer : le devis moins l’acompte');
check($of($actions('2026-12-22'), 'invoice') === [] && count($of($actions('2026-12-24'), 'invoice')) === 1, 'facture : relance seulement après l’échéance');
$cash = array_column(gst_cash($T), null, 'month');
check(array_keys($cash) === ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01'] && $cash['2026-12'] === ['month' => '2026-12', 'paid' => 0, 'due' => 150000], 'encaissements : sept mois, facture en attente au mois de l’échéance');
bill_set_status($dep, 'paid', '2026-12-23', 'virement');
check(array_column(gst_cash($T), 'paid', 'month')['2026-12'] === 150000, 'encaissements : facture payée au mois du paiement');
fails(fn () => bill_add_reminder($dep, '1', $now), 409, 'une facture payée ne se relance pas');

prospect_save(['id' => $id, 'name' => 'Garnier Traiteur', 'stage' => 'contacted', 'follow_up' => '2026-12-22'], $now);
check(count($of($actions('2026-12-21'), 'prospect')) === 0 && count($of($actions($T), 'prospect')) === 1, 'prospect : rappel à la date prévue');
prospect_stage($id, 'lost', $now);
check($of($actions($T), 'prospect') === [], 'prospect perdu : plus de rappel');
$studio = ['requests' => [['id' => 'a', 'name' => 'Léa', 'status' => 'new', 'service' => 'Site vitrine'], ['id' => 'b', 'name' => 'Max', 'status' => 'won']], 'projects' => [['id' => 'p', 'title' => 'Site', 'client' => 'Petit', 'unread' => 2]]];
$a = $actions($T, $studio);
check(count($of($a, 'request')) === 1 && $of($a, 'reply')[0]['text'] === '2 messages non lus sur le projet Site.', 'demandes nouvelles et messages non lus');
$jan = $actions('2027-02-02');
check($jan[0]['type'] === 'declaration' && $jan[0]['ref']['period'] === '2026-Q4', 'déclaration en retard : tout en haut, même après le changement d’année');

// ---- documents de test : jamais sur l'accueil
bill_set_test_mode(true);
$before = count($actions('2026-12-30'));
$quote('2026-12-10', 900);
check(count($actions('2026-12-30')) === $before, 'les documents de test n’apparaissent pas sur l’accueil');
$home = $routes['GET gst/home']();
check($home['studio_down'] !== null && is_array($home['actions']) && count($home['calendar']) === 4, 'route d’accueil : répond même sans le service studio');
bill_purge_tests('SUPPRIMER LES TESTS');
check((int) db()->query('SELECT COUNT(*) FROM bill_reminders')->fetchColumn() === 1, 'suppression des tests : les relances des vrais documents restent');

// ---- l'admin n'expose pas les prospects
set_setting('acct_start_date', '');
$types = array_count_values(array_column($actions('2026-12-30'), 'type'));
check(($types['start'] ?? 0) === 1 && empty($types['declaration']), 'sans date de création : elle est demandée une fois, aucun faux retard URSSAF');

$p = proc_open([PHP_BINARY, '-r', 'require $argv[1] . "/router.php"; echo count(array_filter(array_keys(api_routes()), fn ($k) => str_contains($k, "prospects/") || str_contains($k, "gst/")));', dirname(__DIR__) . '/lib'],
    [1 => ['pipe', 'w']], $pipes, null, ['GLSC_ADMIN_INSTANCE' => 'admin', 'PATH' => (string) getenv('PATH')]);
check(trim((string) stream_get_contents($pipes[1])) === '0', 'admin.glsc.fr : aucune route de prospects');

echo "\n$ok vérifications réussies\n";
