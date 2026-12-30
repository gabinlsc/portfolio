# Page « Le jeu redémarre » (errors/panne.html du dépôt), quand le conteneur d'un jeu ne répond pas encore.
# Incluse par game-proxy.conf.tpl, à côté de glsc-404.inc (qui active proxy_intercept_errors et sert la police).
error_page 502 503 504 /panne.html;
location = /panne.html { root /var/www/glsc-errors; internal; add_header Cache-Control "no-store" always; }
