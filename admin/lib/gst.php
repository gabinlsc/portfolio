<?php
/**
 * Accueil de gst.glsc.fr : ce qui demande une action aujourd'hui, et les chiffres du moment.
 * Fonctions sans HTTP, testées par admin/tests/prospects_test.php. Ne lisent que les documents réels (jamais les tests) et n'écrivent rien.
 */
declare(strict_types=1);

const GST_QUOTE_SILENCE_DAYS = 7;   // un devis sans réponse depuis ce délai est à relancer
const GST_REMINDER_PAUSE_DAYS = 7;  // après une relance notée, on laisse ce délai avant de la proposer de nouveau

function gst_days(string $from, string $to): int
{
    return (int) (new DateTimeImmutable($from))->diff(new DateTimeImmutable($to))->format('%r%a');
}

function gst_plural(int $n, string $word): string { return $n . ' ' . $word . ($n > 1 ? 's' : ''); }

/** Devis acceptés et ce qu'il reste à facturer dessus : [['doc' => ligne, 'left' => centimes, 'invoices' => n]]. */
function gst_to_invoice(): array
{
    $out = [];
    $sum = db()->prepare("SELECT COUNT(*) n, COALESCE(SUM(total), 0) s FROM bill_docs WHERE parent_id = ? AND kind = 'invoice' AND status <> 'credited'");
    foreach (db()->query("SELECT d.*, c.name AS client FROM bill_docs d JOIN bill_clients c ON c.id = d.client_id WHERE d.kind = 'quote' AND d.status = 'accepted' AND d.test = 0 ORDER BY d.issue_date, d.id")->fetchAll() as $q) {
        $sum->execute([$q['id']]);
        $r = $sum->fetch();
        $left = (int) $q['total'] - (int) $r['s'];
        if ($left > 0) $out[] = ['doc' => $q, 'left' => $left, 'invoices' => (int) $r['n']];
    }
    return $out;
}

/**
 * Actions du jour, les plus importantes d'abord. type : declaration | invoice | reply | request | quote_accepted | quote | prospect | draft | seller.
 * $studio : réponse du service studio (requests, projects), ou [] s'il est absent.
 */
function gst_actions(string $today, array $acct, array $studio, array $sellerMissing): array
{
    $pdo = db();
    $out = [];
    $add = function (int $rank, string $type, string $title, string $text, ?int $amount = null, array $ref = []) use (&$out): void {
        $out[] = ['rank' => $rank, 'type' => $type, 'title' => $title, 'text' => $text, 'amount' => $amount, 'ref' => $ref];
    };

    // sans date de création, les trimestres vides paraîtraient tous en retard : on demande la date, une seule fois
    $undated = acct_settings()['start_date'] === '';
    $asked = false;
    foreach (array_merge($acct['carry'], $acct['periods']) as $p) {
        if (!in_array($p['status'], ['todo', 'late'], true)) continue;
        if ($undated && $p['revenue'] === 0) {
            if (!$asked) $add(5, 'start', 'Indiquer ta date de création', 'Sans elle, gst ne sait pas à partir de quand tu dois déclarer à l’URSSAF.');
            $asked = true;
            continue;
        }
        $n = gst_days($today, $p['due']);
        $add($p['status'] === 'late' ? 0 : 2, 'declaration', 'Déclarer ' . $p['label'],
            $n < 0 ? 'En retard de ' . gst_plural(-$n, 'jour') . '. À faire sur autoentrepreneur.urssaf.fr, même à 0 €.' : 'À faire avant le ' . acct_date_fr($p['due']) . ', même à 0 €.', $p['revenue'], ['period' => $p['key']]);
    }

    // une relance récente met l'action en pause
    $paused = [];
    $limit = (new DateTimeImmutable($today))->modify('-' . GST_REMINDER_PAUSE_DAYS . ' days')->getTimestamp();
    foreach ($pdo->query('SELECT doc_id, MAX(sent_at) t FROM bill_reminders GROUP BY doc_id')->fetchAll() as $r) if ((int) $r['t'] > $limit) $paused[(int) $r['doc_id']] = true;

    $docs = $pdo->query("SELECT d.*, c.name AS client FROM bill_docs d JOIN bill_clients c ON c.id = d.client_id WHERE d.test = 0 AND d.status IN ('issued', 'draft') ORDER BY d.id")->fetchAll();
    foreach ($docs as $d) {
        $ref = ['doc' => (int) $d['id']];
        if ($d['status'] === 'draft') {
            $what = ['quote' => 'le devis', 'invoice' => 'la facture', 'credit' => 'l’avoir'][$d['kind']];
            $add(6, 'draft', "Finir $what pour " . $d['client'], 'Brouillon pas encore émis' . ($d['subject'] !== '' ? ' : ' . $d['subject'] : '') . '.', (int) $d['total'], $ref);
        } elseif (isset($paused[(int) $d['id']])) {
            continue;
        } elseif ($d['kind'] === 'invoice' && $d['due_date'] && $d['due_date'] < $today) {
            $add(1, 'invoice', 'Relancer ' . $d['client'], 'La facture ' . $d['number'] . ' est en retard de ' . gst_plural(gst_days($d['due_date'], $today), 'jour') . '.', (int) $d['total'], $ref);
        } elseif ($d['kind'] === 'quote' && gst_days((string) $d['issue_date'], $today) >= GST_QUOTE_SILENCE_DAYS) {
            $expired = $d['valid_until'] && $d['valid_until'] < $today;
            $add(4, 'quote', 'Relancer ' . $d['client'], 'Devis ' . $d['number'] . ' sans réponse depuis ' . gst_plural(gst_days((string) $d['issue_date'], $today), 'jour') . ($expired ? ', il a expiré' : '') . '.', (int) $d['total'], $ref);
        }
    }
    foreach (gst_to_invoice() as $q) {
        if ($q['invoices']) continue; // acompte déjà facturé : le solde attend la livraison, il reste compté dans « À facturer »
        $add(3, 'quote_accepted', 'Facturer ' . $q['doc']['client'], 'Le devis ' . $q['doc']['number'] . ' est accepté et n’a pas encore de facture.', $q['left'], ['doc' => (int) $q['doc']['id']]);
    }

    foreach ((array) ($studio['projects'] ?? []) as $p) {
        $n = (int) ($p['unread'] ?? 0);
        if ($n) $add(2, 'reply', 'Répondre à ' . ($p['client'] ?? 'un client'), gst_plural($n, 'message') . ' non lu' . ($n > 1 ? 's' : '') . ' sur le projet ' . ($p['title'] ?? '') . '.', null, ['project' => (string) ($p['id'] ?? '')]);
    }
    foreach ((array) ($studio['requests'] ?? []) as $r) {
        if (($r['status'] ?? '') === 'new') $add(2, 'request', 'Répondre à ' . ($r['name'] ?? 'une demande'), 'Nouvelle demande sur studio.glsc.fr : ' . ($r['service'] ?? 'devis') . '.', null, ['request' => (string) ($r['id'] ?? '')]);
    }
    foreach (prospect_list() as $p) {
        if (!$p['follow_up'] || $p['follow_up'] > $today || in_array($p['stage'], ['won', 'lost'], true)) continue;
        $n = gst_days($p['follow_up'], $today);
        $add(5, 'prospect', 'Recontacter ' . $p['name'], ($n ? 'Rappel prévu il y a ' . gst_plural($n, 'jour') : 'Rappel prévu aujourd’hui') . ($p['need'] !== '' ? ' : ' . $p['need'] : '') . '.', $p['amount'] ?: null, ['prospect' => $p['id']]);
    }
    if ($n = count(lead_list())) $add(2, 'leads', $n > 1 ? "Trier $n nouveaux contacts" : 'Trier un nouveau contact', 'Reçu par e-mail ou sur Instagram, pas encore dans tes prospects.');
    foreach (src_status() as $k => $s) if ($s && $s['error']) $add(3, 'source', $k === 'email' ? 'Vérifier la boîte ' . $s['account'] : 'Vérifier Instagram', $s['error']);
    if ($sellerMissing) $add(7, 'seller', 'Compléter tes coordonnées', 'Il manque ' . implode(', ', $sellerMissing) . ' pour émettre un devis ou une facture.');

    usort($out, fn ($a, $b) => [$a['rank'], -($a['amount'] ?? 0)] <=> [$b['rank'], -($b['amount'] ?? 0)]);
    return $out;
}

/** Tout ce qu'affiche l'accueil. N'écrit rien. */
function gst_home(string $today): array
{
    $year = (int) substr($today, 0, 4);
    $acct = acct_overview($year, $today);
    $pdo = db();
    $quotes = $pdo->query("SELECT COUNT(*) n, COALESCE(SUM(total), 0) s FROM bill_docs WHERE kind = 'quote' AND status = 'issued' AND test = 0")->fetch();
    $late = $pdo->prepare("SELECT COALESCE(SUM(total), 0) FROM bill_docs WHERE kind = 'invoice' AND status = 'issued' AND test = 0 AND due_date < ?");
    $late->execute([$today]);
    $missing = bill_seller_missing(bill_seller());

    // service studio : s'il est absent, l'accueil s'affiche quand même
    $svc = [];
    $down = null;
    try {
        $svc = studio_call('GET', '/admin/overview');
    } catch (HttpError $e) {
        $down = $e->getMessage();
    }
    $projects = array_values(array_filter((array) ($svc['projects'] ?? []), fn ($p) => ($p['status'] ?? '') === 'active'));
    $toInvoice = gst_to_invoice();
    $calendar = array_merge(acct_calendar($year, $today), acct_calendar($year + 1, $today));

    return [
        'today' => $today, 'year' => $year, 'test_mode' => bill_test_mode(), 'seller_missing' => $missing,
        'actions' => gst_actions($today, $acct, $svc, $missing),
        'revenue' => $acct['revenue'], 'net' => $acct['net'], 'contributions' => $acct['contributions'],
        'thresholds' => $acct['thresholds'], 'to_declare' => $acct['to_declare'], 'next_declaration' => $acct['next'],
        'unpaid' => $acct['unpaid'] + ['late_total' => (int) $late->fetchColumn()],
        'to_invoice' => ['count' => count($toInvoice), 'total' => array_sum(array_column($toInvoice, 'left'))],
        'quotes_open' => ['count' => (int) $quotes['n'], 'total' => (int) $quotes['s']],
        'cash' => gst_cash($today),
        // les prochaines échéances : celles en retard d'abord, puis les plus proches
        'calendar' => array_slice(array_values(array_filter($calendar, fn ($e) => !$e['done'] && ($e['late'] || $e['date'] >= $today))), 0, 4),
        'projects' => array_map(fn ($p) => ['id' => (string) $p['id'], 'title' => (string) $p['title'], 'client' => (string) $p['client'], 'unread' => (int) ($p['unread'] ?? 0),
            'steps' => array_values((array) ($p['steps'] ?? [])), 'current' => (int) ($p['current'] ?? 0)], $projects),
        'studio_down' => $down,
    ];
}

/** Six derniers mois et le mois prochain : encaissé, et facturé pas encore payé (au mois de l'échéance). Clés AAAA-MM, centimes. */
function gst_cash(string $today): array
{
    $first = new DateTimeImmutable(substr($today, 0, 7) . '-01');
    $out = [];
    for ($i = -5; $i <= 1; $i++) $out[$first->modify("$i months")->format('Y-m')] = ['paid' => 0, 'due' => 0];
    foreach (array_unique(array_map(fn ($m) => (int) substr($m, 0, 4), array_keys($out))) as $y) {
        foreach (acct_ledger($y) as $e) if (isset($out[$m = substr($e['date'], 0, 7)])) $out[$m]['paid'] += $e['amount'];
    }
    foreach (db()->query("SELECT due_date, total FROM bill_docs WHERE kind = 'invoice' AND status = 'issued' AND test = 0 AND due_date IS NOT NULL")->fetchAll() as $d) {
        if (isset($out[$m = substr($d['due_date'], 0, 7)])) $out[$m]['due'] += (int) $d['total'];
    }
    return array_map(fn ($m, $v) => ['month' => $m] + $v, array_keys($out), $out);
}
