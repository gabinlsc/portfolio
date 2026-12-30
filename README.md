# glsc.fr

Sites statiques de [glsc.fr](https://glsc.fr), dans un style néo-brutaliste cartoon (sauf l'accueil, un quartier vu du ciel, le CV et les Projets, qui sont des bâtiments de ce quartier).

| Dossier du dépôt | Site | Racine sur le VPS |
|---|---|---|
| `index.html` | [glsc.fr](https://glsc.fr) — le Hub | `/var/www/html/index.php` |
| `cv/` | [cv.glsc.fr](https://cv.glsc.fr) — CV (version A4 avec Ctrl + P) | `/var/www/html/cv/index.php` |
| `projets/` | [share.glsc.fr](https://share.glsc.fr) — Projets | `/var/www/share.glsc.fr/` |
| `games/` | [games.glsc.fr](https://games.glsc.fr) — Salle de jeux | `/var/www/games.glsc.fr/` |
| `old/` | [old.glsc.fr](https://old.glsc.fr) — Archives | `/var/www/old.glsc.fr/` |
| `3d/` | [3d.glsc.fr](https://3d.glsc.fr) — le quartier en 3D, où l'on se promène | `/var/www/3d.glsc.fr/` |
| `status/` | [status.glsc.fr](https://status.glsc.fr) — Statut des services | `/var/www/status.glsc.fr/` |
| `deploy/games/` | [plus4](https://plus4.glsc.fr), [president](https://president.glsc.fr), [petitbac](https://petitbac.glsc.fr), [vortex](https://vortex.glsc.fr).glsc.fr — jeux en ligne (uno.glsc.fr redirige vers plus4) | `/opt/glsc-games/` (Docker) |
| `admin/` | [admin.glsc.fr](https://admin.glsc.fr) — espace privé (le lien « Espace pro » en bas du Hub mène à [pro.glsc.fr](https://pro.glsc.fr), le portail du dépôt `gabinlsc/pro`), [click.glsc.fr](https://click.glsc.fr) — liens courts, et [gst.glsc.fr](https://gst.glsc.fr) — admin pro (StudioGLSC) (devis, factures, compta, demandes clients ; identifiants à part) | `/var/www/admin.glsc.fr/`, `/opt/glsc-admin/` |

Fichiers communs copiés dans chaque racine : `assets/_glsc/` (polices, icônes, CSS et JS des pages), `errors/404.html`, `seo/<site>/robots.txt` et `sitemap.xml`.

La page 404 (`errors/404.html`) sert à tous les sites : copiée dans chaque racine statique, et dans `/var/www/glsc-errors/` pour les jeux, l'admin et les liens courts (`deploy/nginx/glsc-404.inc`). C'est une affiche « page perdue » : les languettes à arracher sont les liens, le chat invente des excuses. Elle s'adapte au site et à l'adresse demandée, et cache quelques secrets (code Konami, terminal avec « : »). `errors/panne.html` s'affiche quand un jeu redémarre (`deploy/nginx/glsc-panne.inc`), et `errors/gst.glsc.fr.html` est la 404 propre à gst.glsc.fr. Après une modification, `npm run build:404` recalcule les empreintes de leur CSP.
Aucune ressource externe : tout est servi depuis le VPS.

La page Projets affiche l'activité GitHub de chaque dépôt (dernier commit, langages, commits sur 30 jours) : la sonde de l'admin écrit `/var/www/share.glsc.fr/github.json` toutes les 15 minutes, sans jeton, en ne redemandant le détail d'un dépôt qu'après un nouveau push.

## Déployer

En root sur le VPS (deploy5 inclut deploy4, qui inclut deploy3, qui inclut deploy2) :

```bash
curl -fsSL https://raw.githubusercontent.com/gabinlsc/portfolio/main/deploy/deploy5.sh | bash
```

Pour mettre à jour seulement l'admin (plus rapide) : `curl -fsSL …/deploy5.sh | GLSC_ONLY_ADMIN=1 bash`.

Les scripts sauvegardent tout ce qu'il remplace dans `/root/glsc-backups/<date>/`, restaure la config nginx si `nginx -t` échoue, et vérifie chaque site à la fin.

### Déploiement automatique

Une fois deploy5 lancé une première fois, chaque push sur `main` met le serveur à jour tout seul :

| Dépôt | Ce qui est relancé |
| --- | --- |
| `portfolio` | deploy3 puis deploy5 `GLSC_ONLY_ADMIN=1` (sites, status, admin) ; deploy5 complet si `deploy/games/`, `deploy/deploy4.sh` ou un modèle nginx de jeu change |
| `plus4`, `president`, `petitbac`, `vortex-fps` | deploy4 `GLSC_ONLY_GAME=<jeu>` : seul ce jeu est reconstruit et relancé |
| `compta` | `deploy/deploy-compta.sh` : télécharge `gabinlsc/compta@main` et lance son `deploy.sh` (sauvegarde, échange atomique, vérification, retour arrière automatique ; code 3 si l'ancienne version est remise). Domaine : `GLSC_COMPTA_DOMAIN` (défaut `compta.glsc.fr`). Premier lancement : voir `docs/deploiement.md` du dépôt compta |
| `pro` | `deploy/deploy-pro.sh` : télécharge `gabinlsc/pro@main` et lance son `deploy.sh` (même mécanisme que `compta`). Domaine : `GLSC_PRO_DOMAIN` (défaut `pro.glsc.fr`) |

- GitHub appelle `https://admin.glsc.fr/hooks/github` (webhook signé par HMAC-SHA256, secret dans `/etc/glsc-admin/github-webhook.secret`). PHP vérifie la signature et ne fait que déposer une demande dans `/var/lib/glsc-admin/deploy/`.
- `glsc-deploy.path` réveille `glsc-deploy.service` (root), qui demande à git le numéro du dernier commit, télécharge **cette** version (l'archive de `main` peut être en retard juste après un push), la passe à tous les scripts (`GLSC_SRC`) et lance uniquement les scripts prévus pour la cible (liste blanche). Plusieurs pushes rapprochés sur un même dépôt ne donnent qu'un déploiement.
- Historique, journaux complets, bouton « Déployer maintenant » et marche à suivre pour créer les webhooks : admin → GitHub & déploiements. Résultat sur Discord (alerte « déploiement »).
- **Retour arrière automatique** : deploy4 garde l'image du jeu en service (`glsc/<jeu>:previous`) et la remet si le nouveau jeu ne répond pas dans les 40 s. Pour le portfolio, la sonde vérifie glsc.fr, admin.glsc.fr et status.glsc.fr après le déploiement ; en cas d'échec elle relance les scripts avec la dernière version qui avait réussi. Le déploiement apparaît « annulé, ancienne version remise » dans l'admin, et une alerte orange part sur Discord.
- Journal système : `journalctl -u glsc-deploy -n 50`.

### Classements des jeux

- +4, Président, Petit Bac et Vortex écrivent chaque partie (ou manche) terminée dans `/var/lib/glsc-games/<jeu>/results.jsonl` (variable `RESULTS_FILE`, seul dossier modifiable des conteneurs). Seuls les humains encore à la table sont comptés.
- La sonde de l'admin lit ces fichiers chaque minute et publie `/var/www/games.glsc.fr/leaderboard.json` : top 10 par jeu, sur 7 jours et depuis toujours (victoires ; places de président et « abonné au trou du cul » ; éliminations pour Vortex).
- **Succès** (16, dont « Première victoire », « Série de 3 », « Président ! », « Manche parfaite » à Vortex, « Touche-à-tout »…) : la sonde rejoue l'historique des parties et publie, dans `leaderboard.json`, qui a débloqué quoi. Les emojis apparaissent à côté des pseudos du classement, et la liste des succès de chaque jeu s'affiche dessous (nombre de joueurs, dernier à l'avoir obtenu). Liste et conditions : `ACHIEVEMENTS` dans `admin/collector/glsc_admin_collect.py`.
- **Saisons** : onglet « Ce mois-ci » (mois civil, heure de Paris) dans chaque classement, et **hall des champions** : à chaque fin de mois, le meilleur joueur de chaque jeu (au moins 3 parties et une victoire ou une élimination) est inscrit au hall ; un profil garde un titre permanent « Champion +4 · septembre 2026 » sur sa fiche.
- **Défi du jour** : un défi par jour, le même pour tous (« Gagne une partie de +4 », « Joue 3 manches du Président »…, tiré selon la date parmi `CHALLENGES`). Connecté, on voit sa progression, sa série de jours consécutifs et son record ; deux succès (« Défi relevé », « Assidu » à 7 jours d'affilée).
- **Historique** : les 20 dernières parties de chaque profil (jeu, rang, nombre de joueurs, autres joueurs ayant un profil) sur la page de profil.
- Pseudos par défaut (« Joueur 2 »…) et injurieux filtrés automatiquement ; n'importe quel pseudo peut être masqué depuis l'admin (Jeux en direct → Classements).

### Profils des joueurs

- Page [games.glsc.fr/profil](https://games.glsc.fr/profil/) : un profil réserve un pseudo (personne d'autre ne peut le prendre, même avec une autre casse ou des accents) et regroupe les parties, stats et succès de tous les jeux. Pas d'e-mail, pas de mot de passe : un **code de récupération** (120 bits, affiché une seule fois) sert à se reconnecter ailleurs.
- Service `profiles` (conteneur durci, `deploy/games/profiles/server.mjs`, aucune dépendance) : le serveur ne garde que l'**empreinte SHA-256** du code et de chaque cookie de session. Cookie `glsc_sid` : aléatoire (256 bits), `HttpOnly`, `Secure`, `SameSite=Lax`, valable sur `*.glsc.fr` pour suivre le joueur d'un jeu à l'autre ; 10 sessions par profil, déconnexion « partout », nouveau code, renommage (1 par semaine), suppression (les parties du profil disparaissent des classements).
- Écritures acceptées uniquement depuis nos pages (en-tête `Origin`), JSON de 2 Ko maximum, limitation de débit par adresse (création, récupération, lecture), comparaison en temps constant, aucun secret dans les journaux. Pseudos : lettres latines seulement (pas d'homoglyphes cyrilliques), mêmes filtres que les classements.
- Deux écoutes : publique (`https://games.glsc.fr/api/profile/…`, via nginx) et interne (`http://profiles:3301/identify`, réseau Docker), que les serveurs de jeu appellent à chaque connexion avec le cookie : profil reconnu → pseudo imposé et identifiant `pid` ajouté au résultat de la partie ; invité → son pseudo ne doit pas être celui d'un profil.
- **Études de cas** (share.glsc.fr/etudes/…) : quatre pages (salle de jeux, +4, Président, Petit Bac) qui racontent les choix, les difficultés et ce que je ferais autrement. Le contenu est dans `tools/build-etudes.mjs` (données + gabarit) : `node tools/build-etudes.mjs` régénère `projets/etudes/*/index.html`. Chaque affirmation doit se vérifier dans le code du dépôt cité.
- **Rivalités** : sur les parties jouées ensemble entre profils publics (au moins 3 duels), la sonde publie dans `players.json` le « meilleur ennemi » (celui qui te bat le plus) et la « victime favorite » de chaque profil ; ils s'affichent sur la page de profil.
- **Cartes de profil** : la sonde dessine (Pillow, `python3-pil`, installé par `deploy5.sh`) une image 1200×630 par profil public (`/cartes/<pid>.png`, Onest en TTF dans `deploy/games/cards/fonts` et une borne par jeu dans `deploy/games/cards/fonds`, tirées de `games/index.html` par `npm run build:cartes`) et une page de partage `/j/<pid>/` avec aperçu Open Graph (Discord, WhatsApp). Elles ne sont redessinées que si les chiffres changent, ou `DESIGN` dans `glsc_cards.py` (40 par minute au plus) et disparaissent avec le profil ou s'il est masqué. Le lien se copie depuis la page de profil. Sans Pillow, l'étape est ignorée.
- **Bot Discord** : commandes `/classement [jeu] [période]`, `/profil <pseudo>` et `/defi`, servies par le service de profils (`deploy/games/profiles/discord.mjs`, sans dépendance). Discord appelle `https://games.glsc.fr/api/profile/discord` ; chaque requête est signée en Ed25519 et vérifiée avec la clé **publique** de l'application avant tout (sans clé configurée, tout est refusé). Les réponses ne reprennent que des données déjà publiques (`leaderboard.json`, `players.json`), sans mention ni Markdown venant des pseudos. Installation : (1) Developer Portal → New Application ; (2) copier la *Public Key* dans `/opt/glsc-games/.env` (`DISCORD_PUBLIC_KEY=…`) puis `cd /opt/glsc-games && docker compose up -d profiles` ; (3) *Interactions Endpoint URL* = `https://games.glsc.fr/api/profile/discord` (Discord la teste tout de suite) ; (4) inviter l'application avec le scope `applications.commands` ; (5) enregistrer les commandes avec `deploy/discord/register-commands.sh` (le jeton du bot ne sert qu'à ça, depuis ton PC).
- **Logo et icônes** : `branding/glsc-logo.svg` est le logo de GLSC.fr et `branding/favicon.svg` sa version carrée, le frère de celui de StudioGLSC. `npm run build:logo` en tire les PNG et l'ICO, copiés dans `assets/_glsc/` et servis sur chaque site (`/_glsc/favicon.svg`, `/favicon.ico`, `/apple-touch-icon.png`, installés par `deploy2.sh`/`deploy3.sh`) et sur l'admin. Les jeux ont la même icône d'onglet, copiée dans leur dépôt. Si elle change, augmenter le `?v=` des liens. gst, pro, compta et studio gardent le logo StudioGLSC. `npm run build:og` refait l'image de partage `og.png` et la bannière `branding/banniere-1500x500.png` à partir du quartier.
- **StudioGLSC (demandes, projets, visites)** : le service `deploy/studio/server.mjs` (conteneur `studio`, sans dépendance, ports locaux 3302 public et 3303 admin) reçoit les demandes de devis du formulaire de studio.glsc.fr (`POST /api/contact`, derrière nginx) et gère les **projets clients** : un lien secret par client (128 bits dans le fragment de l'adresse, jamais journalisé ; seule l'empreinte est stockée) pour suivre l'avancement, écrire et déposer des fichiers (8 Mo, types reconnus par leur contenu, jamais servis par la porte publique). L'admin (page « StudioGLSC ») parle au port 3303 avec le jeton `/etc/glsc-admin/studio-token` (créé par `deploy4.sh`, monté en lecture seule dans le conteneur). Aucune adresse IP n'est enregistrée ; demandes et projets terminés sont supprimés après 365 jours (`STUDIO_RETENTION_DAYS`). La sonde envoie une alerte Discord **sans donnée personnelle** (type de demande seulement) et calcule les **visites** de studio.glsc.fr à partir des journaux nginx, sans cookie ni script de suivi. Nginx doit relayer `https://studio.glsc.fr/api/` vers `127.0.0.1:3302` : bloc fourni dans le dépôt `glsc-studio` (`deploy/studio-security.conf`).
- La sonde regroupe les classements par profil (renommer ne perd rien ; l'historique joué sous un pseudo avant de le réserver est rattaché à son profil) et publie `players.json` (fiches publiques : stats et succès). Si le service est coupé, tout continue comme avant, par pseudo.
- **Équipes** : un profil crée une équipe (jusqu'à 5 par profil, 20 membres), partage son code `EQ-XXXX-XXXX` (40 bits, essais limités) et voit le classement privé de ses membres (victoires du mois et au total, calculées à partir de `players.json` que le service lit en lecture seule dans `/site`). Le créateur peut retirer un membre, changer le code, supprimer l'équipe ; s'il part, le plus ancien membre prend la suite ; supprimer son profil fait quitter ses équipes. Un non-membre ne peut pas savoir si une équipe existe (404 identique).
- **Signalements de bugs** : le bouton « 🐞 Un bug ? » des jeux envoie un message (3 à 600 caractères, connecté ou non) à `POST /api/profile/report`, avec le jeu, le code du salon, la phase et le navigateur, **jamais l'adresse IP** (5 par 10 min et par adresse). Le service les écrit dans `reports.jsonl` ; la sonde les relaie sur Discord (alerte « Un joueur signale un bug », désactivable ; texte neutralisé : pas de mention, pas de blocs de code cassés) et garde les 60 derniers pour l'admin.
- Test : `node --test deploy/games/profiles/server.test.mjs`. Données : `/var/lib/glsc-games/profiles/profiles.json` (incluses dans les sauvegardes chiffrées).

### Journal des nouveautés

[games.glsc.fr/nouveautes](https://games.glsc.fr/nouveautes/) liste les pull requests fusionnées des dépôts `portfolio`, `plus4`, `president`, `petitbac` et `vortex-fps` (titre, jeu, date, lien), avec un filtre par jeu et un flux Atom (`/nouveautes.xml`). La sonde interroge GitHub toutes les 40 minutes (5 appels, sans jeton) et écrit `changelog.json` et le flux ; un dépôt injoignable est ignoré. Les titres des PR servent d'annonces : on les écrit pour les joueurs.

### Récap Discord

- Chaque lundi à 9 h, la sonde envoie sur Discord le récap de la semaine écoulée : visites (et évolution), sources, CV et projets cliqués, parties et champions des jeux, commits et déploiements, incidents, tentatives SSH, disque et certificats. Désactivable dans l'admin (Réglages → « Récap de la semaine »).
- À la demande, en root sur le serveur : `glsc-recap` (7 derniers jours), `glsc-recap --semaine` (semaine dernière complète), `glsc-recap --apercu` (affiche sans envoyer). Ou depuis l'admin : Réglages → « Récap des 7 derniers jours ».

### SSH

`glsc-ssh-harden` (en root, installé par deploy5) coupe la connexion par mot de passe et met fail2ban au régime sévère (sshd : 4 essais → 1 h ; récidivistes : 3 bans en un jour → 1 semaine). Il refuse de s'appliquer sans clé valide dans `/root/.ssh/authorized_keys`, demande de confirmer qu'une connexion par clé a été testée dans un autre terminal, valide la config (`sshd -t`), recharge sans couper les sessions ouvertes et revient en arrière si le résultat n'est pas celui attendu. `--status` montre l'état, `--undo` remet le mot de passe, `--fail2ban` ne touche que fail2ban. Installer une clé (depuis ton PC) : `ssh-keygen -t ed25519`, puis `ssh-copy-id root@87.106.8.177` (sous Windows PowerShell : `type $env:USERPROFILE\.ssh\id_ed25519.pub | ssh root@87.106.8.177 "mkdir -p ~/.ssh && cat >> ~/.ssh/authorized_keys"`).

### Sauvegardes chiffrées

- Chaque nuit vers 3 h 30 (`glsc-backup.timer`), la sonde archive la base de l'admin (copie SQLite cohérente), les classements des jeux, les identifiants et secrets de `/etc/glsc-admin`, la config nginx, les certificats Let's Encrypt et les unités systemd, puis chiffre le tout avec [age](https://age-encryption.org) et une clé **publique** (`/etc/glsc-backup/recipient`). Le serveur ne peut donc pas relire ses propres sauvegardes : la clé privée n'y reste jamais.
- Mise en route, une seule fois, en root : `glsc-backup-setup` (affiche la clé privée une fois, à ranger dans ton gestionnaire de mots de passe) ou `glsc-backup-setup --recipient age1…` avec une clé générée chez toi.
- Copie hors du serveur : `glsc-backup-setup --rclone mon-stockage:glsc` (tout stockage géré par rclone : S3, IONOS Object Storage, SFTP, Drive…) ou `--discord` (archives de 8 Mo maximum, sur le salon des alertes). 14 archives sont gardées sur le serveur (`/var/backups/glsc`), 60 jours chez rclone.
- État, bouton « Sauvegarder maintenant » et alerte Discord en cas d'échec : admin → Réglages. En ligne de commande : `glsc-backup-setup --status`, `journalctl -u glsc-backup -n 30`.
- Restaurer, sur n'importe quelle machine : `age -d -i cle.txt glsc-AAAAMMJJ-HHMMSS.tar.gz.age | tar -xz -C /tmp/restauration`, puis recopier ce qu'il faut (la base de l'admin est dans `bases/`).

## Modifier les pages

- L’état du serveur : `status/index.html`, `assets/_glsc/status.css` et `assets/_glsc/status.js` (augmenter leur `?v=` quand ils changent). Les disjoncteurs viennent de `status.json` : ajouter un service dans `status/targets.json` suffit.
- La salle de jeux : une borne par jeu dans `games/index.html` (`data-jeu` = la clé du jeu dans `leaderboard.json`), images d’écran dans `assets/_glsc/salle/` et `assets/_glsc/quartier/` (344 × 280). Les styles communs à l’accueil, au profil et aux nouveautés sont dans `assets/_glsc/salle.css` (augmenter son `?v=` dans les trois pages quand il change).
- Les Archives : tout est dans `old/index.html`, un `<li>` par objet du grenier. Un projet en panne est un `<div class="piece drap">` sans lien, avec un objet sous un drap ; un projet réparé redevient un `<a class="piece">`. Le chat est dans `assets/_glsc/old.js` (augmenter son `?v=` quand il change).
- Le Hub : textes et liens dans `index.html`, styles dans `assets/_glsc/hub.css` (écrits à la main). Quand un de ces fichiers change, augmenter le `?v=` dans `index.html` pour passer outre le cache des navigateurs.
- Le dessin du quartier est généré : modifier `tools/build-quartier.py` (Python 3, sans dépendance), puis `npm run build:quartier`. Le logo vient de `branding/studioglsc-logo.svg`, à ne pas retoucher.
- L'image de partage `og.png` reprend ce dessin : `npm run build:og` (demande Playwright et son Chromium).
- Le CV contient deux versions dans `cv/index.html` : l'immeuble à l'écran, et la feuille A4 (`.feuille`) à l'impression. Une nouvelle expérience se note dans les deux.
- La page Projets est un atelier : une caisse et sa fiche par projet dans `projets/index.html`, l'objet qui dépasse étant un `<symbol>` en haut du fichier. Garder un multiple de 6 cases pour que les étagères soient pleines.
- Les études de cas : textes et gabarit dans `tools/build-etudes.mjs`, puis `node tools/build-etudes.mjs`. deploy2 installe tout ce qui se trouve dans `projets/etudes/`.
- Après avoir ajouté une icône (`<i data-lucide="nom">`), lancer `npm run build:icons`.
- `npm run build` redessine le quartier, puis refait les icônes et la 404.

## 3d.glsc.fr

- Le quartier de l'accueil, en 3D (three.js) : on marche, on saute, le chat suit après une caresse, chaque porte mène à son site, et sept sardines sont cachées.
- Sources dans `3d/src/` : `ville.js` (le décor, aux coordonnées du plan), `salle.js` (l'intérieur de la salle de jeux), `etres.js` (visiteur, chat, voitures, pigeons, ballon), `main.js` (commandes, caméra, portes). Après une modification : `npm install`, puis `npm run build:3d`, qui refait `3d/monde.js`.
- `3d/table/` ([3d.glsc.fr/table](https://3d.glsc.fr/table/)) : la maquette à poser chez soi en réalité augmentée. `quartier.usdz` pour l'iPhone (Quick Look), `quartier.glb` pour Android (Scene Viewer) et pour l'aperçu de la page. `npm run build:table` les refait depuis `3d/src/ville.js` ; avec `pip install usd-core pillow`, le fichier iPhone est compressé et contrôlé. `qr.svg` peut s'imprimer.
- `deploy/deploy-3d.sh` pose le site, lancé par deploy3. Il faut un enregistrement DNS A pour 3d.glsc.fr ; tant qu'il manque, seul ce site est en attente.
- L'accueil y mène par une loupe accrochée à Gabin (`loupe()` dans `tools/build-quartier.py`). Ses deux images viennent du monde 3D : `npm run build:loupe` les reprend après un changement de décor. Au clic, le plan se place comme la première image de la 3D (`hub.js`) : si la vue d'arrivée change dans `main.js`, ajuster les deux nombres dans `hub.js`.
- Les autres bâtiments s'ouvrent par leur porte : elle grandit sur l'accueil (`hub.js`), puis le site s'ouvre derrière (`portes.js` et `portes.css`, communs aux cinq pages). La place des portes sur le dessin est dans `SEUILS` (`tools/build-quartier.py`).
- Sur l'accueil, le bouton rond à l'horloge ouvre le curseur « Remonter le temps », qui joue sur `data-des` (étape où chaque élément arrive, posée par `tools/build-quartier.py`) ; les dates et les textes sont dans `ETAPES` (`hub.js`). Nouveau projet : ajouter une étape, et l'arrivée de sa caisse dans `ARRIVEES`.
- « Sous le quartier » montre l'état réel du serveur : `hub.js` lit `status.glsc.fr/status.json`, que nginx ouvre à `https://glsc.fr` seulement. Nouveau service surveillé : lui donner une machine dans `MACHINES`.
- Dans la salle de jeux, on plonge dans l'écran de la borne (`borne.js`), qui finit sur la couleur de fond du jeu : si un jeu change de fond, mettre à jour `FONDS`. Rien à changer dans les dépôts des jeux.
- `https://3d.glsc.fr/#essai` expose `window.quartier` dans la console, pour les vérifications.

## status.glsc.fr

- `status/collector/glsc_status.py` : sonde sans dépendance (Python 3.8+), lancée chaque minute par `glsc-status.timer`.
  Elle teste les cibles de `status/targets.json` (HTTP ou port TCP, même format que Serv-Pulse), garde 24 h de mesures
  minute par minute et 90 jours d'agrégats dans `/var/lib/glsc-status/state.json`, puis écrit `status.json` pour la page.
- Un incident s'ouvre après 2 échecs d'affilée. Alertes Discord : mettre l'URL du webhook dans `/etc/glsc-status/discord-webhook`.
- Ajouter un service : une ligne dans `status/targets.json`, puis relancer deploy3.
- Logs de la sonde : `journalctl -u glsc-status -n 50`.

## Jeux en ligne

- Un conteneur Docker par jeu (`deploy/games/compose.yml`), construit depuis les dépôts GitHub `plus4`, `president`, `petitbac` et `vortex-fps`. Le service de +4 garde l'identifiant interne `uno` (conteneur `glsc-games-uno-1`, résultats, `GLSC_ONLY_GAME=uno`) pour ne pas perdre l'historique.
- Conteneurs durcis : lecture seule, aucun privilège, utilisateur non-root, mémoire limitée, ports ouverts uniquement sur `127.0.0.1`.
- nginx relaie HTTPS et WebSocket ; limitation de débit par IP (`deploy/nginx/glsc-games.conf`).
- Vortex tourne en mode serveur ouvert (joueurs anonymes, 16 max) ; son client statique est servi par nginx.
- Mettre les jeux à jour : relancer deploy4 (il récupère la dernière version de chaque dépôt).
- Logs : `docker logs -f glsc-games-uno-1` (ou `president-1`, `vortex-1`).

## admin.glsc.fr

Espace privé (voir `admin/README.md`) : kanban, notes et liens, alternance, trafic de tous les sites, stats du CV et des projets,
liens courts, santé du serveur, sécurité, jeux en direct, GitHub et déploiements, partage de fichiers, coffre chiffré, mini-outils.

- Connexion : mot de passe + code 2FA (ou code de secours). Identifiants : `glsc-admin-setup` sur le serveur.
- Une sonde root (`glsc-admin-collect.timer`, chaque minute) lit les logs et l'état du serveur ; le site PHP ne fait que lire ses résultats.
- Prérequis DNS : enregistrements A `admin.glsc.fr`, `click.glsc.fr` et `gst.glsc.fr` vers le VPS.
- `gst.glsc.fr` : admin pro (StudioGLSC) dédié (devis, factures, compta, demandes et projets clients), mêmes mécanismes de connexion mais mot de passe et 2FA à part (`glsc-admin-setup --gst`) et habillage « pro ». Mise en service et import : voir `admin/README.md`.
