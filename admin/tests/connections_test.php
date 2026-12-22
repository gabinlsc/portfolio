<?php
/** Tests des intégrations de gst : boîte mail, Instagram, contacts à trier et accès des agents (fausse boîte et faux Instagram locaux) :  php admin/tests/connections_test.php */
declare(strict_types=1);

$root = sys_get_temp_dir() . '/glsc-connections-test-' . bin2hex(random_bytes(4));
mkdir("$root/gst/app", 0777, true);
putenv("GLSC_ADMIN_VAR=$root/admin");
putenv("GLSC_ADMIN_ETC=$root/admin-etc");
putenv("GLSC_GST_VAR=$root/gst");
putenv("GLSC_GST_ETC=$root/gst-etc");
putenv('GLSC_ADMIN_INSTANCE=gst');
$fake = proc_open(['python3', __DIR__ . '/fake_sources.py', $root], [2 => ['file', "$root/fake.err", 'w']], $_p);
register_shutdown_function(fn () => proc_terminate($fake));
for ($i = 0; $i < 100 && !is_file("$root/ports.json"); $i++) usleep(100_000);
$ports = json_decode((string) file_get_contents("$root/ports.json"), true);
putenv('GLSC_IMAP_HOST=localhost');
putenv("GLSC_IMAP_PORT={$ports['imap']}");
putenv("GLSC_IMAP_CA=$root/cert.pem");
putenv("GLSC_IG_API=http://127.0.0.1:{$ports['ig']}");
ini_set('error_log', "$root/php.log");
require __DIR__ . '/../lib/router.php';
api_routes();

$ok = 0;
function check(bool $cond, string $what): void { global $ok; if (!$cond) { fwrite(STDERR, "✗ $what\n"); exit(1); } $ok++; echo "✓ $what\n"; }
function fails(callable $fn, int $status, string $what): void
{
    try { $fn(); } catch (HttpError $e) { check($e->status === $status, $what . ' (' . $e->getMessage() . ')'); return; }
    check(false, "$what : aucune erreur levée");
}
$now = time();

// ---- boîte mail
prospect_save(['name' => 'Client Connu', 'email' => 'connu@exemple.fr'], $now);
fails(fn () => mail_connect('pro@glsc.fr', 'mauvais'), 422, 'mauvais mot de passe : refusé, rien n’est enregistré');
check(src_read() === [], 'aucun identifiant gardé après un refus');
mail_connect('pro@glsc.fr', 'bon mot de passe');
check((fileperms(src_file()) & 0777) === 0600, 'identifiants dans un fichier lisible par gst seulement');
check(!str_contains(json_encode(src_status()), 'bon mot de passe'), 'le mot de passe ne ressort jamais');
$r = src_sync($now, 40);
$l = array_column(lead_list(), null, 'address');
check($r['new'] === 3 && array_keys($l) !== [] && !array_diff(array_keys($l), ['paul@exemple.fr', 'lea@fleurs-exemple.fr', 'contact@bellevue-exemple.fr']), 'trois personnes proposées : ni newsletter, ni robot, ni réponse automatique, ni toi, ni un contact connu');
check($l['lea@fleurs-exemple.fr']['name'] === 'Léa Fleurs' && $l['lea@fleurs-exemple.fr']['subject'] === 'Devis pour un site à Lyon' && $l['lea@fleurs-exemple.fr']['excerpt'] === "Bonjour,\n\nJe cherche un site pour ma boutique.", 'accents décodés, texte cité retiré');
check($l['contact@bellevue-exemple.fr']['excerpt'] === "Bonjour,\nUn site pour mon hôtel ?", 'message HTML : texte seul (' . json_encode($l['contact@bellevue-exemple.fr']['excerpt']) . ')');
check($l['paul@exemple.fr']['subject'] === 'Deuxième message', 'une personne, une ligne : son dernier message');
$log = (string) file_get_contents("$root/imap.log");
check(str_contains($log, 'EXAMINE') && !preg_match('/\b(SELECT|STORE|COPY|MOVE|EXPUNGE|APPEND|BODY\[)/', $log), 'boîte ouverte en lecture seule, aucun message marqué comme lu');
check(src_sync($now, 40)['new'] === 0 && count(lead_list()) === 3, 'relire : rien en double');
touch("$root/extra");
check(src_sync($now, 40)['new'] === 1, 'un nouveau message arrive : un contact de plus');

// ---- tri
$p = prospect(lead_add($l['lea@fleurs-exemple.fr']['id'], [], $now));
check($p['name'] === 'Léa Fleurs' && $p['email'] === 'lea@fleurs-exemple.fr' && $p['source'] === 'email' && $p['need'] === 'Devis pour un site à Lyon' && str_contains($p['note'], 'boutique'), 'ajouter : prospect créé avec l’adresse, le besoin et l’extrait');
fails(fn () => lead_add($l['lea@fleurs-exemple.fr']['id'], [], $now), 404, 'déjà trié');
lead_ignore($l['paul@exemple.fr']['id']);
$row = db()->query("SELECT * FROM leads WHERE ext_id = 'paul@exemple.fr'")->fetch();
check($row['excerpt'] === '' && $row['name'] === '' && $row['status'] === 'ignored', 'ignorer : le texte et le nom sont effacés');
mail_connect('pro@glsc.fr', 'bon mot de passe'); // rebranchée : tout est relu
check(src_sync($now, 40)['new'] === 0, 'boîte relue en entier : ni les ignorés ni les ajoutés ne reviennent');
prospect_save(['name' => 'Bellevue', 'email' => 'contact@bellevue-exemple.fr'], $now);
check(!in_array('contact@bellevue-exemple.fr', array_column(lead_list(), 'address'), true), 'devenu prospect autrement : plus à trier');
check(lead_ingest('email', [['id' => 'vieux@exemple.fr', 'name' => 'V', 'at' => $now - 200 * 86400]], $now) === 1 && !in_array('vieux@exemple.fr', array_column(lead_list(), 'address'), true), 'un contact de plus de 180 jours n’est pas gardé');

// ---- Instagram
prospect_save(['name' => 'Déjà', 'handle' => 'Deja.Prospect', 'source' => 'instagram'], $now);
fails(fn () => ig_connect('JETON_perime_1234567890', $now), 422, 'jeton Instagram refusé');
ig_connect('JETON_valide_1234567890', $now);
$before = count(lead_list());
check(src_sync($now, 3)['new'] === 2 && src_status()['instagram']['account'] === 'studio.glsc', 'Instagram : trois conversations par passage au plus, celle qui est illisible n’arrête pas les autres');
$ig = array_column(array_filter(lead_list(), fn ($x) => $x['source'] === 'instagram'), null, 'address');
check($ig['cafe.central']['excerpt'] === 'Salut, tu fais des sites ?' && $ig['roux.paysage']['excerpt'] === 'Toi : Je t’envoie ça demain', 'message reçu ou envoyé : c’est l’autre personne qui est proposée');
check(src_sync($now, 40)['new'] === 0, 'troisième conversation : déjà prospect, pas proposée');
file_put_contents("$root/ig.log", '');
src_sync($now, 40);
check(trim((string) file_get_contents("$root/ig.log")) === '/v27.0/me/conversations', 'rien n’a bougé : un seul appel');
src_sync($now + 8 * 86400, 40);
check(src_read()['instagram']['token'] === 'JETON_prolonge_1234567890', 'jeton prolongé chaque semaine');
src_write(['instagram' => ['token' => 'JETON_perime_1234567890'] + src_read()['instagram']] + src_read());
$r = src_sync($now, 40);
check(str_contains((string) $r['sources']['instagram']['error'], 'expiré') && $r['sources']['email']['error'] === null, 'panne d’Instagram : signalée, la boîte mail continue');
check(!str_contains((string) @file_get_contents("$root/php.log"), 'JETON_') && !str_contains((string) @file_get_contents("$root/php.log"), 'bon mot de passe'), 'aucun secret dans le journal du serveur');
$types = array_column(gst_home(date('Y-m-d'))['actions'], 'type');
check(in_array('leads', $types, true) && in_array('source', $types, true), 'accueil : contacts à trier et intégration à vérifier');
src_remove('instagram');
check(src_status()['instagram'] === null && src_status()['email'] !== null, 'débrancher une source ne touche pas à l’autre');

// ---- clés
fails(fn () => agent_key_create('Muse', [], $now), 422, 'clé sans droit refusée');
$k = agent_key_create('Muse', ['prospects', 'contacts', 'inconnu'], $now);
check(!str_contains(json_encode(db()->query('SELECT * FROM agent_keys')->fetchAll()), substr($k, 4)), 'la clé n’est pas gardée, seulement son empreinte');
check(agent_key_find("Bearer $k", $now)['scopes'] === ['prospects', 'contacts'] && agent_key_find('Bearer gst_' . str_repeat('0', 48), $now) === null && agent_key_find($k, $now) === null, 'clé reconnue ; clé inconnue ou mal présentée refusée');

// ---- protocole : anciens clients
$key = agent_key_find("Bearer $k", $now);
$none = ['version' => null, 'method' => null, 'name' => null];
$rpc = fn (string $m, array $p = [], array $h = [], array $as = []) => mcp_dispatch(['jsonrpc' => '2.0', 'id' => 1, 'method' => $m, 'params' => $p], $as ?: $key, $h + $none, $now);
[$c, $o] = $rpc('initialize', ['protocolVersion' => '2025-06-18', 'capabilities' => [], 'clientInfo' => ['name' => 't', 'version' => '1']]);
check($c === 200 && $o['result']['protocolVersion'] === '2025-06-18' && !isset($o['result']['resultType']), 'initialize : révision demandée acceptée');
check(mcp_dispatch(['jsonrpc' => '2.0', 'method' => 'notifications/initialized'], $key, $none, $now) === [202, null], 'notification : 202 sans corps');
check($rpc('tools/list', [], ['version' => '1900-01-01'])[0] === 400 && $rpc('nimporte')[1]['error']['code'] === -32601 && mcp_dispatch([], $key, $none, $now)[0] === 400, 'révision, méthode ou message invalides refusés');
$names = array_column($rpc('tools/list')[1]['result']['tools'], 'name');
check($names === ['prospects_list', 'prospects_add', 'prospects_update', 'contacts_list', 'contacts_sort'], 'seuls les outils permis par la clé sont proposés');
check(!preg_grep('/delete|remove|issue|send|declar|setting|key/', array_keys(agent_tools())), 'aucun outil pour supprimer, émettre, envoyer ou régler');

// ---- protocole : révision 2026-07-28
$meta = ['_meta' => ['io.modelcontextprotocol/protocolVersion' => '2026-07-28', 'io.modelcontextprotocol/clientCapabilities' => []]];
$head = fn (string $m, ?string $n = null) => ['version' => '2026-07-28', 'method' => $m, 'name' => $n];
[$c, $o] = $rpc('server/discover', $meta, $head('server/discover'));
check($c === 200 && $o['result']['resultType'] === 'complete' && in_array('2026-07-28', $o['result']['supportedVersions'], true), 'server/discover');
check($rpc('tools/list', $meta, $head('tools/call'))[1]['error']['code'] === -32020 && $rpc('tools/list', [], $head('tools/list'))[1]['error']['code'] === -32602, 'en-têtes incohérents ou _meta absent refusés');
[$c, $o] = $rpc('tools/call', $meta + ['name' => 'prospects_list', 'arguments' => []], $head('tools/call', 'prospects_list'));
check($c === 200 && $o['result']['isError'] === false && $o['result']['resultType'] === 'complete', 'appel d’outil');

// ---- outils
$call = fn (string $n, array $a = [], array $as = []) => $rpc('tools/call', ['name' => $n, 'arguments' => $a], [], $as)[1];
$r = $call('prospects_add', ['prospects' => [['name' => 'Garage Neuf', 'amount_eur' => 1200.5, 'source' => 'instagram', 'instagram' => '@garage.neuf'], ['name' => 'Autre nom', 'instagram' => 'garage.neuf'], ['name' => 'Léa', 'email' => 'LEA@fleurs-exemple.fr']]])['result'];
check($r['structuredContent'] === ['added' => 1, 'skipped' => 2], 'ajout : doublons reconnus par nom, e-mail ou compte Instagram');
$g = $call('prospects_list', ['query' => 'garage'])['result']['structuredContent']['prospects'][0];
check($g['amount_eur'] === 1200.5 && $g['instagram'] === 'garage.neuf', 'montant en euros');
$u = $call('prospects_update', ['id' => $g['id'], 'stage' => 'contacted', 'add_note' => 'Rappelé'])['result']['structuredContent']['prospect'];
check($u['stage'] === 'contacted' && $u['amount_eur'] === 1200.5 && str_ends_with($u['note'], ' : Rappelé'), 'modifier : le reste ne change pas, la note s’ajoute');
check($call('prospects_update', ['id' => $g['id'], 'client_id' => 1])['result']['isError'] && $call('prospects_update', ['id' => 9999, 'stage' => 'won'])['result']['isError'] && $call('prospects_add', ['prospects' => 'x'])['result']['isError'], 'champ inconnu, prospect absent, liste illisible : erreur rendue à l’agent');
$c = $call('contacts_list')['result']['structuredContent'];
check(str_contains($c['notice'], 'tiers') && count($c['contacts']) === count(lead_list()), 'contacts à trier, avec l’avertissement');
$x = $c['contacts'][array_search('cafe.central', array_column($c['contacts'], 'address'), true)];
check($call('contacts_sort', ['id' => $x['id'], 'action' => 'add', 'name' => 'Café Central', 'need' => 'Site'])['result']['structuredContent']['prospect']['name'] === 'Café Central', 'trier : ajouter avec un meilleur nom');
check($call('contacts_sort', ['id' => $x['id']])['result']['isError'], 'trier sans dire comment : refusé');
check($call('business_today')['error']['code'] === -32602, 'outil hors des droits de la clé : inconnu');
$compta = ['name' => 'Compta', 'scopes' => ['compta']];
$b = $call('business_today', [], $compta)['result'];
check($b['isError'] === false && isset($b['structuredContent']['todo'], $b['structuredContent']['revenue_eur']), 'résumé de l’activité');
$d = ['date' => '2026-12-01', 'supplier' => 'IONOS', 'label' => 'VPS', 'amount_eur' => 12.35, 'category' => 'hebergement'];
check($call('expense_add', $d, $compta)['result']['structuredContent']['added'] === true && $call('expense_add', $d, $compta)['result']['structuredContent']['added'] === false
    && (int) db()->query('SELECT SUM(amount) FROM bill_expenses')->fetchColumn() === 1235, 'dépense notée une seule fois, au centime');
check($call('expense_add', ['date' => '2026-02-31'] + $d, $compta)['result']['isError'], 'date impossible refusée');
check($call('documents_list', ['kind' => 'invoice'], $compta)['result']['structuredContent']['count'] === 0, 'liste des documents');
$log = agent_log();
check($log[0]['key_name'] === 'Compta' && count(array_filter($log, fn ($l) => !$l['ok'])) >= 4, 'chaque appel est noté, les refus aussi');
db()->exec('DELETE FROM agent_keys');
check(agent_key_find("Bearer $k", $now) === null, 'clé retirée : accès coupé tout de suite');

echo "\n$ok vérifications réussies\n";
