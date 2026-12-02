// Platzhalter für die Entwicklung (npm run dev) und den Build. Hier steht bewusst nichts drin, dann gelten die
// VITE_-Werte aus .env.development (siehe src/services/config.ts).
// Im Container überschreibt docker/40-app-config.sh diese Datei beim Start mit den Adressen der Umgebung.
window.APP_CONFIG = {}
