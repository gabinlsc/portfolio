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
require_once __DIR__ . '/../leads.php';
require_once __DIR__ . '/../sources.php';
require_once __DIR__ . '/../gst.php';

return [
    'GET gst/home' => fn () => gst_home(date('Y-m-d')),
];
