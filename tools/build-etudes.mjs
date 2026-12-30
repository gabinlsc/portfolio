// Génère les études de cas : projets/etudes/<slug>/index.html (publiées sur share.glsc.fr/etudes/<slug>/).
// Le contenu est ici, en données ; le gabarit est en bas. Lancer : node tools/build-etudes.mjs
// Chaque affirmation doit pouvoir se vérifier dans le code du dépôt cité : pas de chiffre inventé.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const STUDIES = [
  {
    slug: 'salle-de-jeux',
    title: 'La salle de jeux GLSC',
    lead: 'Une petite plateforme complète autour de mes jeux : comptes, classements, déploiement automatique, sauvegardes et tableau de bord. Le tout sur un seul VPS, sans service payant.',
    stack: ['Node.js', 'Python', 'PHP', 'SQLite', 'Docker', 'Nginx', 'systemd'],
    facts: [['4', 'jeux hébergés'], ['0', 'dépendance dans le service de profils'], ['1 min', 'entre une partie et son classement']],
    links: [['Voir le code', 'https://github.com/gabinlsc/portfolio'], ['La salle de jeux', 'https://games.glsc.fr']],
    sections: [
      ['Le point de départ', [
        'J’avais des jeux qui marchaient chacun dans leur coin. Ce que je voulais, c’était que ça ressemble à un vrai service : des joueurs qui retrouvent leur pseudo, des classements, et la certitude que si je me trompe en déployant, rien ne casse pour de bon.',
        'Contrainte que je me suis donnée : un VPS modeste, des outils simples, et que je comprenne chaque pièce. Pas de base de données managée ni de plateforme clé en main.']],
      ['Les choix qui comptent', [
        ['Les jeux n’écrivent qu’une ligne par partie', 'Chaque jeu ajoute un résultat dans un fichier JSONL et c’est tout. Une sonde Python, lancée chaque minute par systemd, les range dans SQLite et calcule classements, saisons, succès et défis. Si la sonde plante, les jeux continuent ; si un jeu plante, la sonde n’y voit rien. Les deux ne se connaissent pas.'],
        ['Des profils sans mot de passe, mais sérieux', 'Un pseudo réservé, un cookie de session opaque (256 bits, HttpOnly, SameSite) dont seule l’empreinte est stockée, et un code de récupération affiché une fois. Origine vérifiée sur chaque écriture, débit limité, aucune dépendance npm : 500 lignes que je peux relire en entier. Comme les cookies sont partagés entre sous-domaines, un seul profil suit le joueur d’un jeu à l’autre.'],
        ['Déployer sans avoir peur', 'Un merge sur GitHub déclenche le déploiement : image construite, conteneur remplacé, contrôle de santé. Si le contrôle échoue, l’image précédente (étiquetée `:previous`) est remise en place toute seule. Chaque conteneur tourne en lecture seule, sans privilège noyau, avec limites de mémoire et de processus.'],
        ['Des sauvegardes que le serveur ne peut pas ouvrir', 'Les sauvegardes sont chiffrées avec age, avec la clé publique seulement : si le serveur est compromis, l’attaquant ne peut pas relire les archives. La clé privée est ailleurs, pas sur la machine.']]],
      ['Ce qui a été difficile', [
        'Les identités. Un joueur peut avoir joué sous un pseudo avant de créer un profil, puis le renommer, puis supprimer son compte. Il a fallu décider ce que devient l’historique dans chaque cas (rattaché au profil, ou effacé avec lui) et le faire de la même façon dans les classements, les fiches publiques et les cartes de partage.',
        'Tester sans prod. Beaucoup de choses (cookies de domaine, volumes Docker) ne se vérifient vraiment qu’une fois déployé. J’ai appris à isoler ce qui est testable (le service de profils a sa suite de tests) et à dire clairement ce qui ne l’est pas.']],
      ['Ce que je ferais autrement', [
        'Les salons de jeu vivent en mémoire : un redémarrage coupe les parties en cours. Pour quelques amis c’est acceptable, mais le prochain pas serait de rendre les salons reprenables.',
        'La sonde est un gros fichier Python. Elle marche et elle est testée à la main sur des jeux de données fabriqués, mais je la découperais en modules avec de vrais tests automatiques.']],
    ],
  },
  {
    slug: 'plus4',
    title: '+4, un jeu de cartes en temps réel',
    lead: 'Un jeu de défausse façon Huit américain, jouable seul contre des bots ou à six en ligne. Le défi : des règles maison que chacun peut activer, sans que le serveur devienne un tas de cas particuliers.',
    stack: ['TypeScript', 'React', 'Framer Motion', 'Socket.IO', 'Node.js', 'Vitest', 'Playwright'],
    facts: [['240', 'tests automatisés'], ['6', 'joueurs par salon'], ['0', 'règle côté client']],
    links: [['Jouer', 'https://plus4.glsc.fr'], ['Voir le code', 'https://github.com/gabinlsc/plus4']],
    sections: [
      ['Le point de départ', [
        'Je voulais un jeu où l’on peut tricher aussi peu que possible, et où changer une règle (empiler les +2 et les +4, jouer plusieurs cartes, échanger sa main avec le 7…) ne demande pas de réécrire le jeu.']],
      ['Les choix qui comptent', [
        ['Le serveur décide, le client demande', 'Le navigateur n’envoie que des intentions (« je joue cette carte »). Le serveur vérifie, applique et renvoie à chaque joueur sa propre vue : sa main en clair, les autres réduits à ce qui est public. Un client modifié ne voit pas les mains des adversaires, parce qu’elles ne lui sont jamais envoyées.'],
        ['Un moteur pur et déterministe', 'Le moteur de règles est une bibliothèque sans réseau, avec un générateur aléatoire à graine. Mêmes entrées, même partie : c’est ce qui rend les 240 tests possibles, et ce qui m’a laissé développer les règles avant d’avoir la moindre interface.'],
        ['Les règles sont des réglages, pas du code branché partout', 'Chaque variante est une option du salon, lue à un seul endroit du moteur. Ajouter une règle revient à ajouter une option et ses tests, pas à toucher dix fichiers.'],
        ['Des bots qui ont du caractère', 'Chaque niveau de difficulté est un profil de probabilités et de temps de réaction : un bot facile oublie parfois de dire « Uno » et joue une carte au hasard, un bot fort joue stratégiquement et réagit vite. Les délais de réflexion sont volontairement irréguliers pour que ça ne ressemble pas à une machine.']]],
      ['Ce qui a été difficile', [
        'Les actions hors tour : l’interception (poser une carte identique à celle du dessus hors de son tour), la contestation d’un +4, le « Uno » oublié qu’on peut faire payer. Tout se joue à la milliseconde entre deux joueurs, donc l’état du serveur doit trancher dans un ordre clair, et le client doit rester cohérent même quand sa demande arrive trop tard.',
        'L’animation sans mentir : la carte qui vole de la main au centre ne doit jamais montrer quelque chose que le serveur n’a pas décidé.']],
      ['Ce que je ferais autrement', [
        'Les salons sont gardés en mémoire (un redémarrage les perd) et je n’ai pas de mode spectateur. Les deux se feraient sans casser l’architecture, mais je ne les ai pas encore faits.']],
    ],
  },
  {
    slug: 'president',
    title: 'Le Président, une machine à états',
    lead: 'Le jeu de cartes du Président en ligne, de 2 à 8 joueurs. Ici le sujet, c’est la rigueur : un état de jeu qui ne peut pas devenir incohérent.',
    stack: ['TypeScript', 'Vue 3', 'Pinia', 'Tailwind CSS', 'Socket.IO', 'Zod', 'Playwright'],
    facts: [['88', 'tests'], ['5', 'phases d’une manche'], ['3', 'tailles d’écran testées']],
    links: [['Jouer', 'https://president.glsc.fr'], ['Voir le code', 'https://github.com/gabinlsc/president']],
    sections: [
      ['Le point de départ', [
        'Le Président a beaucoup de règles qui se croisent : qui peut jouer quoi, quand on est coupé, comment on échange ses cartes avec la manche d’avant. Je voulais que ces règles tiennent dans un seul endroit lisible, et qu’un coup interdit soit refusé avec la raison.']],
      ['Les choix qui comptent', [
        ['Un réducteur pur', 'Le moteur est une fonction `transition(état, action)` qui ne modifie jamais son entrée et renvoie soit le nouvel état avec ses événements, soit la règle violée. Ça se teste en trois lignes, et ça rend impossible l’état « à moitié modifié ».'],
        ['Un état par phase', 'Lobby, distribution, échanges, jeu, fin de manche : chaque phase a sa propre forme de données. Une action n’a de sens que dans la bonne phase, et le compilateur me le rappelle.'],
        ['Un client sans règles', 'Le client Vue affiche ce qu’il reçoit. Il ne sait pas ce qui est jouable : le serveur le lui dit. Les schémas Zod valident chaque message entrant, et le protocole est documenté dans le dépôt.'],
        ['Reprise de session', 'Recharger l’onglet restaure la partie. Pendant une absence, un bot joue à la place du joueur ; au retour, il récupère sa main telle qu’elle est. Quitter explicitement révoque la session.']]],
      ['Ce qui a été difficile', [
        'Le rythme des bots. Un bot qui joue instantanément est illisible ; un bot trop lent énerve. Le serveur cadence les coups pour que la table reste suivable.',
        'Les tests de bout en bout : deux navigateurs qui jouent en même temps, la reprise après rechargement, une manche solo complète. Ils tournent sur trois largeurs (1440, 390 et 320 px) et sauvegardent des captures, pour voir si l’interface tient réellement sur mobile.']],
      ['Ce que je ferais autrement', [
        'Les salons sont en mémoire, comme pour mes autres jeux. Et le moteur gagnerait à exposer l’historique des coups : il rendrait un rejeu de partie presque gratuit.']],
    ],
  },
  {
    slug: 'petit-bac',
    title: 'Petit Bac, des règles partagées',
    lead: 'Petit Bac multijoueur sur téléphone. Le serveur tient les phases et les chronos ; les règles de score vivent dans un paquet partagé entre le serveur et le client.',
    stack: ['TypeScript', 'React', 'Socket.IO', 'Zod', 'PWA', 'pnpm workspaces'],
    facts: [['2 à 8', 'joueurs'], ['10 / 5', 'points par réponse'], ['PB-XXXX', 'code de salon']],
    links: [['Jouer', 'https://petitbac.glsc.fr'], ['Voir le code', 'https://github.com/gabinlsc/petitbac']],
    sections: [
      ['Le point de départ', [
        'C’est le jeu que j’ai écrit en dernier, avec ce que j’avais appris sur les autres : serveur autoritaire dès le premier jour, et une interface pensée d’abord pour un téléphone tenu d’une main, autour d’une table.']],
      ['Les choix qui comptent', [
        ['Un paquet partagé', 'Les constantes, les schémas Zod, le protocole et les règles pures (valider une réponse, détecter un doublon, compter les points) vivent dans un paquet commun. Le client s’en sert pour afficher, le serveur pour décider : les deux ne peuvent pas diverger.'],
        ['Des réponses secrètes jusqu’à la relecture', 'Tant que la manche dure, le serveur n’envoie à personne les réponses des autres. On ne peut pas copier son voisin, même en ouvrant les outils du navigateur.'],
        ['Un doublon, c’est subtil', 'Pour décider si deux joueurs ont donné la même réponse, on ignore les accents, la casse, le pluriel et l’article devant (« l’éléphant » vaut « éléphant »). Une réponse unique rapporte 10 points, une réponse partagée 5.'],
        ['Les joueurs jugent', 'Pendant la relecture, tout le monde voit toutes les réponses et peut refuser les douteuses. Une réponse n’est invalidée que si plus de la moitié des autres joueurs la refusent : un seul rabat-joie ne suffit pas.']],],
      ['Ce qui a été difficile', [
        'Le chrono. Le premier qui finit crie « Bac ! » et les autres ont dix secondes : c’est le serveur qui tient l’horloge et qui clôt la manche, pas les clients. Il fallait gérer en même temps les joueurs qui se déconnectent en pleine manche et le moment où le dernier vote arrive.']],
      ['Ce que je ferais autrement', [
        'La validation des mots reste humaine (le vote). Un dictionnaire embarqué aiderait à départager, mais poserait des questions de langue et de mots familiers ; je préfère laisser la table trancher, tant que c’est amusant.']],
    ],
  },
  {
    slug: 'conquest',
    title: 'Conquest, la carte du monde en jeu',
    lead: 'Un jeu de conquête de territoire sur une vraie carte du monde : chaque ville se prend en gagnant une épreuve de 30 secondes, et tout le monde voit la carte changer en direct. Le défi : que ça reste juste et fluide avec beaucoup de joueurs, sur un seul VPS.',
    stack: ['TypeScript', 'Next.js', 'MapLibre', 'Fastify', 'Socket.IO', 'Redis', 'PostgreSQL / PostGIS', 'Docker'],
    facts: [['34 000+', 'villes à conquérir'], ['219', 'tests automatisés'], ['3', 'épreuves de 30 s']],
    links: [['Jouer', 'https://conquest.glsc.fr'], ['Voir le code', 'https://github.com/gabinlsc/conquest']],
    sections: [
      ['Le point de départ', [
        'L’idée : une carte du monde partagée où chaque ville (toutes celles de plus de 15 000 habitants, données GeoNames) appartient à une nation ou à un clan, et se conquiert par des mini-jeux. Ce qui rend le projet intéressant, ce n’est pas le mini-jeu, c’est tout ce qu’il y a autour : beaucoup de joueurs qui modifient le même monde en même temps, sans pouvoir tricher.',
        'Contrainte que je me suis donnée : un seul VPS, Docker Compose, aucun service cloud.']],
      ['Les choix qui comptent', [
        ['Le client ne donne jamais son score', 'Le serveur crée chaque partie avec une graine signée (HMAC). Le navigateur joue, puis n’envoie que ses actions brutes : clics, réponses, appuis. Le serveur rejoue la partie avec le même code et calcule lui-même le score. Pour le quiz, la clé des réponses n’existe que côté serveur : elle n’est jamais dans le code envoyé au navigateur.'],
        ['Deux attaques en même temps sur la même ville', 'L’état chaud du monde vit dans Redis, et chaque capture est un script Lua : Redis l’exécute d’un bloc, donc deux attaques simultanées sont forcément traitées l’une après l’autre. Le script est aussi idempotent : rejouer une attaque ne la compte pas deux fois. Comme la règle existe en double (Lua en production, TypeScript pour la lire et la tester), un test différentiel fait tourner les deux côte à côte sur des scénarios aléatoires.'],
        ['Ne recevoir que ce qu’on regarde', 'La carte est découpée en tuiles de 22,5° : le navigateur s’abonne aux tuiles visibles, reçoit un instantané, puis seulement des deltas. Chaque ville porte un numéro de version, pour qu’un message en retard n’écrase jamais un état plus récent. Les villes sont dessinées par MapLibre dans une seule couche colorée par faction, sans un élément HTML par ville.'],
        ['Prévoir la panne', 'Redis est recopié dans PostgreSQL en arrière-plan toutes les 2 secondes. S’il tombe, la carte reste lisible depuis PostgreSQL et les parties sont enregistrées « en attente », puis appliquées automatiquement à son retour.']]],
      ['Ce qui a été difficile', [
        'La triche. La validation rejette ce qui est impossible (une réaction en moins de 90 ms, une partie soumise plus vite que le temps réellement écoulé), mais un bon bot reste plausible. J’ai ajouté des signaux statistiques (score aberrant, rythme de métronome, même empreinte de réactions entre deux parties) qui alimentent un score de suspicion, avec une mise à l’écart discrète au-delà d’un seuil. Le plus délicat a été d’éviter les faux positifs : un bug comptait deux fois une partie rejouée après une panne, ce qui aurait pu sanctionner un joueur honnête. C’est un test d’intégration qui l’a montré.',
        'Les rafales. Le test de charge (1 000 joueurs connectés, 300 parties soumises en même temps) a montré que diffuser chaque capture à tous les clients faisait monter la latence médiane à 2,5 s. En regroupant les événements par lots de 200 ms, elle est redescendue à 60 ms.']],
      ['Ce que je ferais autrement', [
        'Tout tient dans un seul processus Node. Socket.IO et Redis permettraient d’en lancer plusieurs, mais je ne l’ai pas fait : pour l’instant, ce serait de la complexité sans besoin.',
        'La séquence de l’épreuve de mémoire est envoyée au navigateur pour être affichée : un bot peut la lire. Seuls les contrôles de rythme le freinent ; il faudrait révéler la séquence manche par manche.']],
    ],
  },
  {
    slug: 'casino',
    title: 'Casino, un casino où rien ne vaut rien',
    lead: 'Seize jeux de casino, des tables en direct et du poker entre joueurs, avec des jetons 100 % virtuels. Les jetons n’ont aucune valeur, mais je les ai traités comme de l’argent : chaque jeton est tracé, et chaque tirage peut être vérifié par le joueur.',
    stack: ['TypeScript', 'Next.js', 'Fastify', 'Socket.IO', 'PostgreSQL', 'Redis', 'Docker'],
    facts: [['16', 'jeux'], ['360+', 'tests automatisés'], ['0', 'jeton qui s’achète ou se retire']],
    links: [['Jouer', 'https://casino.glsc.fr'], ['Voir le code', 'https://github.com/gabinlsc/casino']],
    sections: [
      ['Le point de départ', [
        'Un casino est un bon exercice : des règles précises, des probabilités, de l’argent qui circule et des joueurs qui se méfient. Ici, l’argent est remplacé par des jetons sans aucune valeur : ils ne s’achètent pas, ne se retirent pas et ne se donnent pas entre joueurs. Ce n’est donc pas un jeu d’argent.',
        'Contrainte que je me suis donnée : un seul VPS, Docker Compose, et la même exigence que si les jetons valaient quelque chose.']],
      ['Les choix qui comptent', [
        ['Un grand livre en partie double', 'Aucun solde n’est modifié directement. Chaque mouvement est une transaction d’au moins deux écritures dont la somme vaut zéro, avec une clé unique qui empêche de compter deux fois une requête rejouée. Ce sont des déclencheurs PostgreSQL qui refusent, au moment du COMMIT, une transaction déséquilibrée, un solde qui ne correspond pas à sa dernière écriture, ou une écriture modifiée après coup. Un audit complet tourne toutes les heures.'],
        ['Des tirages que le joueur peut refaire', 'Avant la mise, le serveur publie l’empreinte SHA-256 de sa graine secrète. Le tirage vient d’un HMAC-SHA256 de cette graine, de la graine du joueur et d’un compteur. Quand la graine est révélée, une page du site refait le calcul dans le navigateur, sans rien demander au serveur. Les tables partagées (roulette en direct, crash, poker) publient une graine par manche.'],
        ['Le poker : le serveur décide de tout', 'Chaque joueur ne reçoit que ses propres cartes. Le serveur tient le paquet, les mises et les pots, et rejette une décision rejouée (chaque action porte son numéro dans la main). Pour limiter la collusion, deux comptes d’une même connexion ne s’assoient pas à la même table (l’adresse IP n’est jamais stockée, seulement une empreinte HMAC), et une tâche signale les pertes répétées au profit du même adversaire.'],
        ['Les résultats ne partent qu’une fois', 'Les résultats destinés à games.glsc.fr passent d’abord par une boîte d’envoi en base, écrite dans la même transaction que la partie. Un seul processus les ajoute ensuite au fichier. Au redémarrage, il relit la fin du fichier pour ne jamais écrire deux fois une partie, même après un arrêt brutal entre l’écriture et sa confirmation.']]],
      ['Ce qui a été difficile', [
        'Les règles exactes. Pour chaque jeu, j’ai écrit les règles en fonctions pures, partagées entre le serveur et le navigateur, puis testées contre des cas connus et par simulation. Au poker, 20 000 mains aux décisions aléatoires vérifient qu’aucun jeton n’est créé ni perdu, pots annexes compris.',
        'Les réponses en retard. Une réponse lente du serveur pouvait écraser l’affichage d’une partie plus récente. J’ai ajouté un numéro de génération à chaque requête, mais un cas oublié bloquait les parties d’entraînement. Ce sont les tests de bout en bout, joués dans un vrai navigateur sur ordinateur et sur téléphone, qui l’ont montré.']],
      ['Ce que je ferais autrement', [
        'Les tables en direct vivent dans un seul processus Node. Les manches sont reprises après un redémarrage (terminées ou remboursées), mais pour monter en charge il faudrait répartir les tables entre plusieurs processus.',
        'La remise à zéro mensuelle des soldes ne touche pas les jetons déjà engagés sur une table de poker : c’est voulu pour ne pas casser une main en cours, mais un joueur assis le 1er du mois garde un léger avantage.']],
    ],
  },
  {
    slug: 'stellar',
    title: 'Stellar, le jeu des réponses rares',
    lead: 'Un jeu quotidien de culture générale où une bonne réponse ne suffit pas : plus elle est rare, plus elle rapporte. Le score se lit comme une distance parcourue depuis la Terre, jusqu’à Voyager 1.',
    stack: ['TypeScript', 'Next.js', 'Fastify', 'Socket.IO', 'PostgreSQL', 'Redis', 'Docker'],
    facts: [['21', 'questions par jour'], ['200+', 'tests automatisés'], ['0', 'réponse envoyée au navigateur']],
    links: [['Jouer', 'https://stellar.glsc.fr'], ['Voir le code', 'https://github.com/gabinlsc/stellar']],
    sections: [
      ['Le point de départ', [
        'Trois manches de sept questions par jour, les mêmes pour tout le monde. Chaque question accepte au moins trente bonnes réponses : celle que tout le monde donne vaut peu, celle que personne ne donne vaut beaucoup.',
        'Tout le jeu repose donc sur une mesure : la rareté d’une réponse parmi celles de tous les joueurs du jour. Elle doit être juste, impossible à deviner à l’avance, et rejouable à l’identique.']],
      ['Les choix qui comptent', [
        ['Une rareté estimée, puis recalculée', 'Pendant la journée, la rareté mêle les réponses déjà données à une estimation de départ (l’équivalent de trente joueurs fictifs), pour qu’une réponse ne paraisse pas rarissime simplement parce qu’elle est la première. Après minuit, un recalcul complet, déterministe et idempotent, fixe les scores et le classement : le rejouer donne exactement le même résultat.'],
        ['Rien ne fuit avant l’heure', 'Le navigateur ne reçoit jamais la liste des réponses. Le serveur tient le chrono de 20 secondes, juge chaque essai, et ne sert une question que pendant sa manche. Les archives d’un jour ouvrent après minuit et ne montrent que les réponses les plus données, jamais les rares.'],
        ['Des duels où Postgres fait foi', 'En duel, l’état se déduit de la ligne en base et de l’horloge. Chaque action rattrape d’abord le temps écoulé, sous verrou : un redémarrage du serveur, une déconnexion ou deux requêtes simultanées ne changent rien au déroulé. Socket.IO ne fait que prévenir les joueurs.'],
        ['Une banque de questions traitée comme du code', 'Les questions vivent dans un dépôt privé, par lots validés en CI : schéma, au moins trente réponses, aucune collision entre variantes, anecdote sourcée qui ne cite jamais une réponse rare. Elles sont ensuite approuvées lot par lot dans l’administration.']]],
      ['Ce qui a été difficile', [
        'La tolérance aux fautes. Accents, pluriels, articles, nom de famille seul, fautes de frappe : la normalisation doit accepter « Saint-Exupéry » sans confondre deux réponses proches. Des tests par propriétés comparent la recherche rapide à une distance naïve sur des milliers de cas.',
        'Le temps. Minuit à l’heure de Paris, changements d’heure compris, et un délai de grâce pour les manches en cours : tout ce qui dépend de la date est rejoué sur plus de 400 jours simulés.']],
      ['Ce que je ferais autrement', [
        'Le palier caché « Signal Wow! » demande une rareté sous un millionième : avec quelques centaines de joueurs, il récompense en pratique une réponse juste que personne d’autre n’a donnée, pas un vrai « un sur un million ».',
        'Le temps réel suppose un seul processus serveur. Le déroulé des duels ne dépend que de Postgres, mais pour plusieurs instances il faudrait un adaptateur Redis pour Socket.IO.']],
    ],
  },
];

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const code = (s) => esc(s).replace(/`([^`]+)`/g, '<code>$1</code>');

function section([title, items]) {
  const body = items.map((it) => Array.isArray(it)
    ? `<div class="choice"><h3>${code(it[0])}</h3><p>${code(it[1])}</p></div>`
    : `<p>${code(it)}</p>`).join('\n        ');
  const wrap = items.some(Array.isArray) ? 'texte choices' : 'texte';
  return `      <section class="block">\n        <h2>${esc(title)}</h2>\n        <div class="${wrap}">\n        ${body}\n        </div>\n      </section>`;
}

// L'objet dessiné dans l'en-tête : celui de la caisse du projet, pris dans projets/index.html.
const atelier = readFileSync(join(root, 'projets', 'index.html'), 'utf8');
const SANS_CAISSE = {
  'salle-de-jeux': '<path fill="#4A3E8C" d="M14 4h52v72H14z"/><path fill="#F0B429" d="M14 4h52v12H14z"/><path fill="#16213F" d="M20 21h40v26H20z"/><path fill="#7BE08E" d="M25 27h6v6h-6zM37 34h6v6h-6zM49 27h6v6h-6z"/><path fill="#2B2350" d="M10 51h60v11H10z"/><path stroke="#C9D3E2" stroke-width="3" d="M26 57V48"/><circle cx="26" cy="47" r="4" fill="#D93A24"/><circle cx="46" cy="56" r="3" fill="#D93A24"/><circle cx="57" cy="56" r="3" fill="#7BE08E"/>',
  'petit-bac': '<path fill="#fff" d="M8 6h56v68H8z"/><path stroke="#7FB9E6" stroke-width="3" d="M14 32h44M14 44h44M14 56h30"/><path fill="none" stroke="#16213F" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" d="M17 24l6-14 6 14M19 20h8"/><path fill="#F0B429" d="M40 70l24-36 9 6-24 36-11 4z"/><path fill="#D93A24" d="M64 34l4-6 9 6-4 6z"/><path fill="#16213F" d="M39 75l1-5 4 3z"/>',
};
function objet(slug) {
  const m = atelier.match(new RegExp(`<symbol id="o-${slug}"[^>]*>([\\s\\S]*?)</symbol>`));
  const dessin = m ? m[1] : SANS_CAISSE[slug];
  if (!dessin) throw new Error(`Pas d'objet pour l'étude « ${slug} » : en ajouter un dans SANS_CAISSE`);
  return dessin;
}

function page(s) {
  const url = `https://share.glsc.fr/etudes/${s.slug}/`;
  return `<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'none'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'self'; form-action 'none'" />
  <title>${esc(s.title)} · Étude de cas</title>
  <meta name="description" content="${esc(s.lead)}" />
  <link rel="canonical" href="${url}" />
  <meta property="og:type" content="article" />
  <meta property="og:title" content="${esc(s.title)} · Étude de cas" />
  <meta property="og:description" content="${esc(s.lead)}" />
  <meta property="og:url" content="${url}" />
  <meta property="og:image" content="https://glsc.fr/og.png" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="theme-color" content="#DCE5EF" />
  <link rel="icon" href="/_glsc/favicon.svg?v=2" type="image/svg+xml" />
  <link rel="icon" href="/_glsc/favicon-32.png?v=2" sizes="32x32" type="image/png" />
  <link rel="apple-touch-icon" href="/_glsc/apple-touch-icon.png?v=2" />
  <link rel="preload" href="/_glsc/fonts/onest-latin-variable.woff2" as="font" type="font/woff2" crossorigin />
  <style>
    @font-face { font-family: 'Onest'; font-style: normal; font-weight: 100 900; font-display: swap; src: url(/_glsc/fonts/onest-latin-variable.woff2) format('woff2'); }
    :root { --ciel: #DCE5EF; --marine: #16213F; --bleu: #2447D6; --marge: clamp(20px, 4.4vw, 60px); }
    *, *::before, *::after { box-sizing: border-box; }
    html { -webkit-text-size-adjust: 100%; }
    body { margin: 0; background: var(--ciel); color: var(--marine); font: 400 18px/1.6 'Onest', system-ui, -apple-system, 'Segoe UI', sans-serif; }
    h1, h2, h3, p, ul, dl, dd { margin: 0; padding: 0; }
    ul { list-style: none; }
    a { color: inherit; text-underline-offset: .18em; }
    a:hover { color: var(--bleu); }
    :focus-visible { outline: 3px solid var(--bleu); outline-offset: 3px; border-radius: 4px; }
    .haut, .tete, main, .fin { max-width: 1120px; margin: 0 auto; padding-left: var(--marge); padding-right: var(--marge); }
    .haut { display: flex; justify-content: space-between; gap: 20px; padding-top: 14px; font-weight: 700; }
    .haut a { padding: 9px 0; }
    .tete { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 20px 48px; padding-top: 26px; }
    .objet { align-self: start; padding: 26px; background: #3A2410; border: 12px solid #D9822B; border-bottom-width: 18px; }
    .objet svg { display: block; width: 100%; height: auto; }
    h1 { font-size: clamp(2.1rem, 5vw, 3.6rem); font-weight: 800; line-height: 1.03; letter-spacing: -.04em; text-wrap: balance; }
    .lead { margin-top: 16px; font-size: 1.2rem; line-height: 1.5; }
    .stack { margin-top: 12px; font-weight: 700; }
    .facts { grid-column: 2; display: flex; flex-wrap: wrap; gap: 14px 44px; margin-top: 12px; }
    .facts div { display: flex; flex-direction: column-reverse; justify-content: flex-end; max-width: 13em; }
    .facts dd { font-size: 2.1rem; font-weight: 800; line-height: 1.1; letter-spacing: -.03em; }
    .facts dt { line-height: 1.35; }
    .block { display: grid; grid-template-columns: 220px minmax(0, 1fr); gap: 14px 48px; margin-top: 60px; }
    h2 { font-size: 1.6rem; font-weight: 800; line-height: 1.15; letter-spacing: -.03em; }
    .texte { display: grid; gap: 18px; max-width: 42rem; }
    .choices { gap: 30px; }
    h3 { font-size: 1.25rem; font-weight: 700; line-height: 1.3; margin-bottom: 6px; }
    code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: .88em; background: #FFF; border-radius: .25em; padding: .1em .35em; overflow-wrap: anywhere; }
    .fin { padding-top: 56px; padding-bottom: 36px; }
    .links { display: flex; flex-wrap: wrap; gap: 10px 14px; }
    .links a { display: inline-flex; align-items: center; min-height: 48px; padding: 0 20px; border-radius: 6px; background: var(--marine); color: #FFF; font-weight: 700; text-decoration: none; }
    .links a:hover { background: var(--bleu); }
    .more { margin-top: 44px; }
    .more ul { columns: 2; column-gap: 48px; margin-top: 8px; }
    .more li { break-inside: avoid; }
    .more a { display: block; padding: 9px 0; font-weight: 700; }
    @media (max-width: 760px) {
      body { font-size: 17px; }
      .tete, .block { grid-template-columns: minmax(0, 1fr); }
      .objet { width: 132px; padding: 14px; border-width: 8px; border-bottom-width: 12px; }
      .facts { grid-column: 1; }
      .block { margin-top: 44px; }
      .more ul { columns: 1; }
    }
  </style>
</head>
<body>
  <nav class="haut" aria-label="Liens">
    <a href="/">Retour à l’atelier</a>
    <a href="https://glsc.fr">Le quartier</a>
  </nav>
  <header class="tete">
    <div class="objet" aria-hidden="true"><svg viewBox="0 0 80 80">${objet(s.slug)}</svg></div>
    <div>
      <h1>${esc(s.title)}</h1>
      <p class="lead">${esc(s.lead)}</p>
      <p class="stack">${s.stack.map(esc).join(', ')}</p>
    </div>
    <dl class="facts">
      ${s.facts.map(([v, l]) => `<div><dt>${esc(l)}</dt><dd>${esc(v)}</dd></div>`).join('\n      ')}
    </dl>
  </header>
  <main>
${s.sections.map(section).join('\n')}
  </main>
  <div class="fin">
    <div class="links">${s.links.map(([l, h]) => `<a href="${esc(h)}">${esc(l)}</a>`).join('')}</div>
    <nav class="more" aria-labelledby="autres">
      <h2 id="autres">Les autres études de cas</h2>
      <ul>
        ${STUDIES.filter((o) => o.slug !== s.slug).map((o) => `<li><a href="/etudes/${o.slug}/">${esc(o.title)}</a></li>`).join('\n        ')}
      </ul>
    </nav>
  </div>
</body>
</html>
`;
}

for (const s of STUDIES) {
  const dir = join(root, 'projets', 'etudes', s.slug);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), page(s));
}
console.log(`${STUDIES.length} études de cas : ${STUDIES.map((s) => s.slug).join(', ')}`);
export { STUDIES };
