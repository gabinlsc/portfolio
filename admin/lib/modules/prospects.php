<?php
/** API des prospects (voir lib/prospects.php) : seulement sur gst.glsc.fr. */
declare(strict_types=1);

if (glsc_instance() !== 'gst') return [];

require_once __DIR__ . '/../billing.php';
require_once __DIR__ . '/../prospects.php';
require_once __DIR__ . '/../leads.php';

$id = fn (): int => int_in(body(), 'id', 0, 1) ?: fail(422, 'Prospect invalide.');

return [
    'GET prospects/list' => function () {
        // demandes du formulaire de studio.glsc.fr : le tableau s'affiche même si le service est absent
        try {
            $requests = array_values((array) (studio_call('GET', '/admin/overview')['requests'] ?? []));
            $down = null;
        } catch (HttpError $e) {
            $requests = [];
            $down = $e->getMessage();
        }
        return ['prospects' => prospect_list(), 'leads' => lead_list(), 'requests' => $requests, 'down' => $down, 'today' => date('Y-m-d')];
    },
    'POST prospects/save' => fn () => ['id' => prospect_save(body(), time())],
    'POST prospects/import' => fn () => prospect_import(body()['rows'] ?? null, time()),
    'POST prospects/stage' => function () use ($id) {
        prospect_stage($id(), str_in(body(), 'stage', 12, true), time());
        return ['ok' => true];
    },
    'POST prospects/client' => fn () => ['client_id' => prospect_client($id(), time())],
    'POST prospects/delete' => function () use ($id) {
        prospect($id());
        db()->prepare('DELETE FROM prospects WHERE id = ?')->execute([$id()]);
        return ['ok' => true];
    },
];
