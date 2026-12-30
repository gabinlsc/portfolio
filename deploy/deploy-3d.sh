#!/usr/bin/env bash
# deploy-3d — le quartier en 3D (3d.glsc.fr). Lancé par deploy3, donc à chaque déploiement du portfolio.
#
# Usage seul (en root sur le VPS) :
#   curl -fsSL https://raw.githubusercontent.com/gabinlsc/portfolio/main/deploy/deploy-3d.sh | bash
#
# Tant que l'enregistrement DNS 3d.glsc.fr n'existe pas, les fichiers sont posés et le script s'arrête là, sans erreur.
# Dès qu'il existe, le déploiement suivant obtient le certificat HTTPS et met le site en ligne.

set -euo pipefail

STAMP="$(date +%Y%m%d-%H%M%S)"
BACKUP="/root/glsc-backups/$STAMP-3d"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

DOMAIN=3d.glsc.fr
SITE=/var/www/3d.glsc.fr
CONF_AVAIL="/etc/nginx/sites-available/$DOMAIN"
CONF_ENABLED="/etc/nginx/sites-enabled/$DOMAIN"
CERT="/etc/letsencrypt/live/$DOMAIN/fullchain.pem"

ok()   { printf '  \033[32m✔\033[0m %s\n' "$*"; }
info() { printf '\n\033[1m%s\033[0m\n' "$*"; }
warn() { printf '  \033[33m!\033[0m %s\n' "$*"; }
die()  { printf '\n\033[31m✘ %s\033[0m\n' "$*"; exit 1; }

[ "$(id -u)" -eq 0 ] || die "Lance ce script en root."

info "Quartier en 3D ($DOMAIN)"
# GLSC_SRC : dépôt déjà téléchargé par le script appelant, pour que tous posent la même version.
if [ -n "${GLSC_SRC:-}" ]; then
  SRC="$GLSC_SRC"
else
  SHA="$(GIT_TERMINAL_PROMPT=0 timeout 20 git ls-remote https://github.com/gabinlsc/portfolio.git refs/heads/main 2>/dev/null | cut -f1 || true)"
  curl -fsSL "https://codeload.github.com/gabinlsc/portfolio/tar.gz/${SHA:-refs/heads/main}" | tar -xz -C "$WORK"
  SRC="$(find "$WORK" -mindepth 1 -maxdepth 1 -type d | head -1)"
fi
for f in 3d/index.html 3d/monde.css 3d/monde.js 3d/og.jpg errors/404.html assets/_glsc/favicon.ico assets/_glsc/apple-touch-icon.png \
         seo/3d.glsc.fr/robots.txt seo/3d.glsc.fr/sitemap.xml 3d/table/index.html 3d/table/table.css 3d/table/table.js 3d/table/quartier.glb 3d/table/quartier.usdz 3d/table/qr.svg 3d/table/og.jpg \
         deploy/nginx/3d.glsc.fr.conf deploy/nginx/3d.glsc.fr.http.conf; do
  [ -s "$SRC/$f" ] || die "Archive incomplète : $f manquant. Rien n'a été modifié."
done

# ---------------------------------------------------------------- fichiers
if [ -d "$SITE" ]; then mkdir -p "$BACKUP"; cp -a "$SITE" "$BACKUP/site"; fi
install -d -m 755 "$SITE"
for f in 3d/index.html 3d/monde.css 3d/monde.js 3d/og.jpg errors/404.html assets/_glsc/favicon.ico assets/_glsc/apple-touch-icon.png \
         seo/3d.glsc.fr/robots.txt seo/3d.glsc.fr/sitemap.xml; do
  install -m 644 "$SRC/$f" "$SITE/$(basename "$f")"
done
install -d -m 755 "$SITE/table"
for f in "$SRC"/3d/table/*; do install -m 644 "$f" "$SITE/table/$(basename "$f")"; done
rm -rf "${SITE:?}/_glsc"; cp -r "$SRC/assets/_glsc" "$SITE/_glsc"
find "$SITE/_glsc" -type d -exec chmod 755 {} + ; find "$SITE/_glsc" -type f -exec chmod 644 {} +
ok "fichiers en place dans $SITE"

# ---------------------------------------------------------------- nginx et HTTPS
if [ ! -f "$CERT" ] && ! getent ahostsv4 "$DOMAIN" >/dev/null; then
  warn "le DNS $DOMAIN n'existe pas encore : crée un enregistrement A vers ce serveur, puis relance ce script."
  exit 0
fi

REAL="$CONF_AVAIL"
[ -e "$CONF_ENABLED" ] && REAL="$(readlink -f "$CONF_ENABLED")"
if [ -f "$REAL" ]; then mkdir -p "$BACKUP"; cp -a "$REAL" "$WORK/avant"; cp -a "$REAL" "$BACKUP/nginx.conf"; fi

apply_conf() {   # apply_conf <fichier du dépôt>  → 0 si nginx accepte, sinon restaure et 1
  install -m 644 "$SRC/$1" "$REAL"
  [ -e "$CONF_ENABLED" ] || ln -sf "$REAL" "$CONF_ENABLED"
  if nginx -t >/dev/null 2>&1; then systemctl reload nginx; return 0; fi
  nginx -t 2>&1 | sed 's/^/      /' | tail -5 || true
  if [ -f "$WORK/avant" ]; then cp -a "$WORK/avant" "$REAL"; else rm -f "$CONF_ENABLED" "$REAL"; fi
  if nginx -t >/dev/null 2>&1; then systemctl reload nginx; fi
  return 1
}

if [ ! -f "$CERT" ]; then
  apply_conf deploy/nginx/3d.glsc.fr.http.conf || die "nginx refuse la config HTTP : ancienne config restaurée."
  if certbot certonly --webroot -w "$SITE" -d "$DOMAIN" --non-interactive --agree-tos \
       --register-unsafely-without-email --keep-until-expiring >"$WORK/certbot.log" 2>&1; then
    ok "certificat Let's Encrypt obtenu"
  else
    warn "certbot a échoué (le DNS pointe-t-il bien vers ce serveur ?) :"
    tail -8 "$WORK/certbot.log" | sed 's/^/      /'
    exit 0
  fi
fi
apply_conf deploy/nginx/3d.glsc.fr.conf || die "nginx refuse la config HTTPS : ancienne config restaurée."

code="$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 "https://$DOMAIN/" || true)"
if [ "$code" = 200 ]; then ok "$code  https://$DOMAIN/"; else warn "$code  https://$DOMAIN/"; fi
