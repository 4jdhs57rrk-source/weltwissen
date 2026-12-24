# Globle

Geografie-Quiz als Web-App: Flaggen, Länder finden, Umrisse, Hauptstädte und Natur (Flüsse, Gebirge, Meere) für die ganze Welt, einzelne Kontinente und Deutschland. Dazu Tagesrätsel mit Serie, Wiederholen nach Lernstufen, Coins für Tipps und ein Shop mit Stilen, Globen und Konfetti. Hell- und Dunkelmodus, abschaltbare Töne.

Reines HTML, CSS und JavaScript ohne Build-Schritt. Lokal starten: `python3 -m http.server`.

Quellen: Natural Earth, deutschlandGeoJSON, flag-icons, region-flags, d3-geo, topojson-client, Nunito.

## Freunde und Battles

`server/worker.js` ist ein kleiner Cloudflare Worker für 4-stellige Freundescodes, Anfragen, die Rangliste und Live-Battles. Gespeichert werden Name, Code, Zahl der gekonnten Fragen je Kategorie, Freundschaften und gewonnene Battles.

1. Im [Cloudflare-Dashboard](https://dash.cloudflare.com) unter **Workers & Pages** eine neue Anwendung anlegen und dieses Repository importieren.
2. Projektname `weltwissen`, Build-Befehl leer lassen, Deploy-Befehl `npx wrangler deploy`.
3. Die Adresse steht in `app.js` bei `const API`. Jeder Push auf `main` aktualisiert auch den Server.

Lokal: `npx wrangler dev --var TEST_ORIGIN:http://localhost:8000`, die App verbindet sich auf `localhost` mit Port 8787.
