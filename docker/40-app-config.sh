#!/bin/sh
# Erzeugt beim Start des Containers die config.js mit den Adressen dieser Umgebung.
# nginx:alpine führt alle Skripte in /docker-entrypoint.d/ vor dem Start von nginx aus.
# Die Werte kommen aus Umgebungsvariablen (docker-compose.yml im Deployment Repo) und
# überschreiben den Platzhalter aus public/config.js. So läuft dasselbe Image lokal und auf der BW Cloud.
set -eu

cat > /usr/share/nginx/html/config.js <<EOF
window.APP_CONFIG = {
  API_URL: "${API_URL:?API_URL fehlt}",
  KEYCLOAK_URL: "${KEYCLOAK_URL:?KEYCLOAK_URL fehlt}",
  KEYCLOAK_REALM: "${KEYCLOAK_REALM:?KEYCLOAK_REALM fehlt}",
  KEYCLOAK_CLIENT_ID: "${KEYCLOAK_CLIENT_ID:?KEYCLOAK_CLIENT_ID fehlt}",
  USE_MOCKS: "${USE_MOCKS:-false}"
};
EOF

echo "config.js erzeugt (API_URL=${API_URL}, KEYCLOAK_URL=${KEYCLOAK_URL})"
