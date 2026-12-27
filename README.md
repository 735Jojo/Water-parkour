# WATER WORLD – Online-Server

Multiplayer-Server (Node.js + WebSockets) für das Spiel **WATER WORLD**.
Das Spiel bleibt unverändert auf Netlify, nur dieser Server läuft auf Render.

## Was er kann
- Mehrere Spieler (bis 40) auf Handy, iPad und PC
- Räume mit Einladungscode
- Andere Spieler in Echtzeit sehen (mit Name und Flagge)
- Spieler verschwinden, wenn sie gehen
- Raum-Chat und Freundesanfragen

## Dateien
- `server.js` – der Server
- `package.json` – Einstellungen für Node.js
- `README.md` – diese Anleitung

## Veröffentlichen mit dem iPad (kostenlos)

### 1. Auf GitHub hochladen
1. In Safari https://github.com öffnen und ein kostenloses Konto erstellen.
2. Oben auf **+** → **New repository**.
3. Name: `water-world-server`, dann **Create repository**.
4. Auf der neuen Seite den Link **uploading an existing file** antippen.
5. **choose your files** → in der Dateien-App `server.js`, `package.json` und `README.md` auswählen.
6. Unten **Commit changes**.

Die Namen müssen genau stimmen. Heißt eine Datei `server 2.js`, erst umbenennen.

### 2. Auf Render starten
1. https://render.com öffnen → **Get Started** → mit **GitHub** anmelden.
2. **New +** → **Web Service**.
3. Das Repository `water-world-server` verbinden (ggf. Render den Zugriff erlauben).
4. Einstellungen:

| Feld | Wert |
|---|---|
| Language | Node |
| Region | Frankfurt |
| Branch | main |
| Build Command | `npm install` |
| Start Command | `npm start` |
| Instance Type | **Free** |

5. **Deploy Web Service** antippen und warten, bis **Live** erscheint.

Den PORT gibt Render selbst vor, du musst nichts eintragen.

### 3. Im Spiel verbinden
1. Oben bei Render steht deine Adresse, z. B. `https://water-world-server-abcd.onrender.com`.
2. Öffne sie in Safari. Du solltest sehen: **WATER WORLD Server läuft.**
3. Öffne dein Spiel → **Online Multiplayer**.
4. Bei **Server WebSocket URL** die Adresse mit `wss://` statt `https://` eintragen.
5. Name und Flagge wählen → **Make Server / Create Room** (verbindet automatisch).
6. **Copy invite code** und an Freunde schicken.
7. **Back to menu** → **Play**.

Deine Freunde öffnen dasselbe Spiel, tragen **dieselbe Adresse** und **denselben Code** ein
und tippen **Connect to server**. Ihr seht euch, wenn ihr im **gleichen Level** seid.

## Gut zu wissen (Render Free)
- Ohne Aktivität schläft der Server nach 15 Minuten ein. Das Aufwachen dauert etwa 1 Minute:
  erst die `https://`-Adresse öffnen, warten bis der Text erscheint, dann im Spiel verbinden.
- Pro Monat: 750 Stunden Laufzeit und 5 GB Datenverkehr. Für eine kleine Freundesgruppe reicht das gut.
- Freunde und Anfragen sind nur im Arbeitsspeicher. Nach Neustart oder Einschlafen sind sie weg.

## Grenzen
- Die Liste „Players in this room“ bleibt leer: Das Spiel selbst füllt sie nicht.
- Bewegliche und verschwindende Plattformen laufen auf jedem Gerät einzeln,
  andere Spieler können darauf kurz zu schweben scheinen.
- Es gibt keinen Schutz gegen Schummeln und keine echten Konten.

## Ändern
Datei auf GitHub öffnen → Stift-Symbol → speichern. Render veröffentlicht die neue Version automatisch.
