<?php
/** Pages HTML : coquille de l'application, connexion, message d'erreur. */
declare(strict_types=1);

function e(string $s): string
{
    return htmlspecialchars($s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
}

function asset(string $path): string
{
    $file = ($_SERVER['DOCUMENT_ROOT'] ?? '') . $path;
    $v = is_file($file) ? substr(md5((string) filemtime($file)), 0, 8) : GLSC_VERSION;
    return e($path . '?v=' . $v);
}

function is_gst(): bool
{
    return glsc_instance() === 'gst';
}

/** Nom affiché de l'instance. */
function site_name(): string
{
    return is_gst() ? 'Admin pro' : 'Admin GLSC';
}

function page_head(string $title, bool $csrf = false): void
{
    $gst = is_gst();
    ?><!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="robots" content="noindex, nofollow" />
  <meta name="theme-color" content="<?= $gst ? '#0a0a0a' : '#DCE5EF' ?>" />
  <meta name="glsc-instance" content="<?= $gst ? 'gst' : 'admin' ?>" />
<?php if ($csrf): ?>
  <meta name="csrf-token" content="<?= e(csrf_token()) ?>" />
<?php endif; ?>
  <title><?= e($title) ?></title>
  <link rel="icon" href="/assets/<?= $gst ? 'favicon-gst.svg' : 'favicon.svg?v=2' ?>" type="image/svg+xml" />
<?php if ($gst): ?>
  <link rel="stylesheet" href="<?= asset('/assets/gst.css') ?>" />
<?php else: ?>
  <link rel="preload" href="/_glsc/fonts/onest-latin-variable.woff2" as="font" type="font/woff2" crossorigin />
  <link rel="stylesheet" href="<?= asset('/assets/admin.css') ?>" />
<?php endif; ?>
</head>
<?php
}

function page_app(): void
{
    page_head(is_gst() ? 'Admin pro · StudioGLSC' : 'Admin · GLSC', true);
    ?>
<body class="app">
  <div id="app" aria-live="polite"><p class="boot">Chargement…</p></div>
  <script type="module" src="<?= asset(is_gst() ? '/assets/gst-app.js' : '/assets/app.js') ?>"></script>
</body>
</html>
<?php
}

/** La porte de la loge, avec le chat derrière la vitre (page de connexion de l'admin). */
function loge_porte(): string
{
    return '<svg class="porte" viewBox="0 0 270 452" aria-hidden="true">'
        . '<path fill="#EEF1EC" d="M0 0h270v452H0z"/><path fill="#16213F" d="M16 16h238v436H16z"/>'
        . '<path fill="#FFE6A8" d="M40 40h190v176H40z"/><path fill="#8E3A27" d="M40 176h190v40H40z"/>'
        . '<g transform="translate(142 177) scale(.27)"><path d="M-90-30C-190-20-240-120-190-190" fill="none" stroke="#111" stroke-width="34" stroke-linecap="round"/><path fill="#111" d="M-120 0C-140-150-90-250 0-250C90-250 140-150 120 0Z M-104-320L-96-436L-34-382Z M104-320L96-436L34-382Z"/><ellipse cy="-296" rx="116" ry="98" fill="#111"/><g fill="#FFD84D"><circle cx="-48" cy="-300" r="34"/><circle cx="48" cy="-300" r="34"/></g><g fill="#111"><ellipse cx="-40" cy="-300" rx="9" ry="28"/><ellipse cx="56" cy="-300" rx="9" ry="28"/></g></g>'
        . '<path fill="#22305A" d="M40 244h190v172H40z"/><path fill="#F0B429" d="M98 268h74v12H98z"/><circle cx="222" cy="232" r="9" fill="#F0B429"/></svg>';
}

function page_login(): void
{
    $configured = auth_config() !== null;
    page_head('Connexion · ' . site_name(), true);
    $gst = is_gst();
    ?>
<?php if ($gst): ?>
<body class="login-page">
  <main class="login-card">
    <img class="logo-img" src="/assets/gst-logo-sombre.svg" alt="StudioGLSC" />
    <h1>Admin pro</h1>
<?php else: ?>
<body class="page-loge">
  <main class="loge">
    <?= loge_porte() ?>
    <div class="interphone">
    <h1>La loge</h1>
<?php endif; ?>
    <?php if (!$configured): ?>
      <p class="login-help"><?= $gst ? 'L’admin pro n’est pas encore configurée' : 'L’admin n’est pas encore configurée' ?>. Sur le serveur, lance :</p>
      <pre class="code"><?= $gst ? 'glsc-admin-setup --gst' : 'glsc-admin-setup' ?></pre>
    <?php else: ?>
      <form id="login" class="stack" autocomplete="on">
        <label class="field"><span>Mot de passe</span>
          <input class="input" type="password" name="password" autocomplete="current-password" required autofocus /></label>
        <label class="field"><span>Code 2FA</span>
          <input class="input code-input" type="text" name="code" inputmode="numeric" autocomplete="one-time-code"
                 placeholder="123456" maxlength="14" required /></label>
        <p class="hint">Code à 6 chiffres de ton appli, ou un code de secours (xxxx-xxxx-xxxx).</p>
        <p class="error" id="login-error" role="alert" hidden></p>
        <button class="btn btn-primary" type="submit">Se connecter</button>
      </form>
    <?php endif; ?>
    <p class="login-foot"><?= $gst ? '<a href="https://studio.glsc.fr">← studio.glsc.fr</a>' : '<a href="https://glsc.fr">Retour au quartier</a>' ?></p>
<?php if (!$gst): ?>
    </div>
<?php endif; ?>
  </main>
  <script src="<?= asset('/assets/login.js') ?>"></script>
</body>
</html>
<?php
}

function page_message(string $title, string $text): void
{
    page_head($title . ' · ' . site_name());
    ?>
<body class="login-page">
  <main class="login-card">
    <h1><?= e($title) ?></h1>
    <p class="login-help"><?= e($text) ?></p>
    <p class="login-foot"><a href="/">← Retour</a></p>
  </main>
</body>
</html>
<?php
}
