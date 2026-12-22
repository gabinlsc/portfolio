<?php
/**
 * Accueil de gst.glsc.fr (espace StudioGLSC) : ce qui demande une action, en un coup d'œil (calculs dans lib/gst.php).
 * Ne fait que résumer les modules Devis & factures, Compta, Prospects et StudioGLSC ; n'écrit rien.
 */
declare(strict_types=1);

if (glsc_instance() !== 'gst') return [];

require_once __DIR__ . '/../billing.php';
require_once __DIR__ . '/../accounting.php';
require_once __DIR__ . '/../prospects.php';
require_once __DIR__ . '/../gst.php';

return [
    'GET gst/home' => function () {
        $today = date('Y-m-d');
        $year = (int) date('Y');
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
    },
];
