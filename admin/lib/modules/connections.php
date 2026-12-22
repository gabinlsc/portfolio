<?php
/** Intégrations de gst : boîte mail, Instagram et clés d'accès des agents (voir lib/sources.php et lib/agent.php). */
declare(strict_types=1);

if (glsc_instance() !== 'gst') return [];

foreach (['billing', 'accounting', 'prospects', 'leads', 'sources', 'gst', 'agent'] as $f) require_once __DIR__ . "/../$f.php";

/** Première lecture juste après le branchement ; la page n'attend pas toutes les conversations Instagram. */
const SYNC_IG_WEB = 8;

return [
    'GET connections/status' => fn () => ['sources' => src_status(), 'leads' => count(lead_list()), 'keys' => agent_keys(), 'log' => agent_log(), 'scopes' => AGENT_SCOPES],
    'POST connections/mail' => function () {
        mail_connect(mb_strtolower(str_in(body(), 'email', 120, true)), (string) (body()['password'] ?? ''));
        return src_sync(time(), 0);
    },
    'POST connections/instagram' => function () {
        ig_connect(str_in(body(), 'token', 1000, true), time());
        return src_sync(time(), SYNC_IG_WEB);
    },
    'POST connections/remove' => function () {
        src_remove(enum_in(body(), 'source', ['email', 'instagram'], '') ?: fail(422, 'Source inconnue.'));
        return ['ok' => true];
    },
    'POST connections/sync' => fn () => src_sync(time(), SYNC_IG_WEB),
    'POST connections/key' => fn () => ['key' => agent_key_create(str_in(body(), 'name', 40, true), body()['scopes'] ?? null, time())],
    'POST connections/key/delete' => function () {
        db()->prepare('DELETE FROM agent_keys WHERE id = ?')->execute([int_in(body(), 'id', 0, 1)]);
        return ['ok' => true];
    },
    'POST connections/lead/add' => fn () => ['id' => lead_add(int_in(body(), 'id', 0, 1) ?? 0, array_diff_key(body(), ['id' => 1]), time())],
    'POST connections/lead/ignore' => function () {
        lead_ignore(int_in(body(), 'id', 0, 1) ?? 0);
        return ['ok' => true];
    },
];
