'use strict';
// WATER WORLD – Online-Multiplayer-Server
const http = require('http');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = process.env.PORT || 3000; // Render gibt PORT vor
const MAX_PLAYERS = 40;                // gesamt
const HIDDEN_Y = -1000;                // Spieler in anderem Level: unsichtbar

const clients = new Map(); // ws -> player
const social = new Map();  // öffentliche ID -> { name, flag, friends:Set, incoming:Set }
let nextId = 1;

const server = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/plain; charset=utf-8' });
  res.end(`WATER WORLD Server läuft. Spieler online: ${clients.size}\n`);
});

const wss = new WebSocketServer({
  server,
  maxPayload: 2048,
  // Komprimierung spart Datenvolumen (bei Render begrenzt)
  perMessageDeflate: { threshold: 64, serverMaxWindowBits: 10, zlibDeflateOptions: { level: 3, memLevel: 4 } },
});

const clean = (v, max, fallback) => {
  const s = typeof v === 'string' ? v.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, max) : '';
  return s || fallback;
};
const num = v => (Number.isFinite(v) ? Math.round(Math.max(-10000, Math.min(10000, v)) * 100) / 100 : 0);

function send(ws, msg) {
  // Langsame Verbindungen nicht volllaufen lassen
  if (ws.readyState === 1 && ws.bufferedAmount < 256 * 1024) ws.send(JSON.stringify(msg));
}

function toRoom(room, msg, except) {
  for (const [ws, p] of clients) if (p.room === room && ws !== except) send(ws, msg);
}

// So sieht "viewer" den Spieler "p". Wer in einem anderen Level ist, wird versteckt.
function view(p, viewer) {
  const same = p.level === viewer.level;
  return { id: p.id, name: p.name, flag: p.flag, x: p.x, y: same ? p.y : HIDDEN_Y, z: p.z, face: p.face, world: p.level };
}

// ---------- Freunde ----------
const card = key => ({ key, name: social.get(key).name, flag: social.get(key).flag });

function sendSocial() {
  const online = new Set([...clients.values()].map(p => p.key));
  for (const [ws, p] of clients) {
    const me = social.get(p.key);
    send(ws, {
      type: 'social',
      data: {
        online: [...online].filter(k => k !== p.key).map(card),
        incoming: [...me.incoming].map(card),
        friends: [...me.friends].map(card),
      },
    });
  }
}

function notify(key, message) {
  for (const [ws, p] of clients) if (p.key === key) send(ws, { type: 'friend_notice', message });
}

function friendAction(p, type, targetKey) {
  const me = social.get(p.key);
  const other = typeof targetKey === 'string' && social.get(targetKey);
  if (!other || targetKey === p.key) return;

  if (type === 'friend_request') {
    if (me.friends.has(targetKey) || other.incoming.has(p.key) || other.incoming.size >= 50) return;
    other.incoming.add(p.key);
    notify(targetKey, `${p.name} sent you a friend request.`);
  } else {
    if (!me.incoming.delete(targetKey)) return; // nur echte Anfragen
    other.incoming.delete(p.key);
    if (type === 'friend_accept') {
      me.friends.add(targetKey);
      other.friends.add(p.key);
      notify(targetKey, `${p.name} accepted your friend request.`);
    }
  }
  sendSocial();
}

// ---------- Nachrichten ----------
function join(ws, m) {
  if (clients.size >= MAX_PLAYERS) {
    send(ws, { type: 'error', message: 'Server is full.' });
    return ws.close();
  }
  // Der geheime Spielerschlüssel wird nie an andere weitergegeben, nur sein Hash.
  const secret = clean(m.playerKey, 100, crypto.randomUUID());
  const key = crypto.createHash('sha256').update(secret).digest('hex').slice(0, 24);

  const p = {
    id: 'p' + nextId++,
    key,
    name: clean(m.name, 16, 'Player'),
    flag: clean(m.flag, 8, '🏳️'),
    room: clean(m.room, 20, 'public').toUpperCase(),
    x: 0, y: 0, z: 0, face: 0, level: null,
  };
  clients.set(ws, p);

  if (!social.has(key)) {
    if (social.size >= 2000) social.delete(social.keys().next().value);
    social.set(key, { friends: new Set(), incoming: new Set() });
  }
  Object.assign(social.get(key), { name: p.name, flag: p.flag });
  // Verweise auf gelöschte Einträge entfernen
  for (const set of [social.get(key).friends, social.get(key).incoming])
    for (const k of set) if (!social.has(k)) set.delete(k);

  send(ws, { type: 'welcome', id: p.id, room: p.room });
  // Die Spieler erscheinen, sobald ihre erste Position da ist (siehe updateState).
  sendSocial();
}

function updateState(ws, p, m) {
  const first = p.level === null;
  const level = Number.isInteger(m.world) && m.world >= 0 && m.world < 100000 ? m.world : 0;
  const x = num(m.x), y = num(m.y), z = num(m.z);
  // Drehung fortlaufend halten, damit sich Figuren nicht einmal im Kreis drehen
  const raw = num(m.face);
  const d = raw - p.face;
  const face = num(p.face + Math.atan2(Math.sin(d), Math.cos(d)));

  const levelChanged = level !== p.level;
  const changed = levelChanged || x !== p.x || y !== p.y || z !== p.z || face !== p.face;
  if (!changed) return; // Stillstand kostet keinen Traffic
  Object.assign(p, { x, y, z, face, level });

  for (const [otherWs, o] of clients) {
    if (otherWs === ws || o.room !== p.room || o.level === null) continue;
    if (first) send(otherWs, { type: 'join', player: view(p, o) });
    else if (levelChanged || o.level === p.level) {
      // Ohne Name und Flagge: kleiner, und das Spiel muss das Namensschild nicht neu zeichnen
      const { name, flag, ...pos } = view(p, o);
      send(otherWs, { type: 'state', player: pos });
    }
  }
  if (levelChanged) {
    // Mir selbst alle anderen neu schicken (sichtbar oder versteckt)
    send(ws, {
      type: 'snapshot',
      players: [...clients.values()].filter(o => o !== p && o.room === p.room && o.level !== null).map(o => view(o, p)),
    });
  }
}

function leave(ws) {
  const p = clients.get(ws);
  if (!p) return;
  clients.delete(ws);
  if (p.level !== null) toRoom(p.room, { type: 'leave', id: p.id });
  sendSocial();
}

wss.on('connection', ws => {
  ws.isAlive = true;
  let count = 0, windowStart = Date.now();

  ws.on('pong', () => (ws.isAlive = true));
  ws.on('error', () => {});
  ws.on('close', () => leave(ws));

  ws.on('message', data => {
    const now = Date.now();
    if (now - windowStart > 1000) { count = 0; windowStart = now; }
    if (++count > 60) return; // Flut-Schutz

    let m;
    try { m = JSON.parse(data); } catch { return; }
    if (!m || typeof m !== 'object') return;

    const p = clients.get(ws);
    if (!p) { if (m.type === 'join') join(ws, m); return; }

    switch (m.type) {
      case 'state': updateState(ws, p, m); break;
      case 'chat': {
        if (now - (p.lastChat || 0) < 700) return;
        const text = clean(m.text, 160, '');
        if (!text) return;
        p.lastChat = now;
        toRoom(p.room, { type: 'chat', name: p.name, flag: p.flag, text });
        break;
      }
      case 'get_social': sendSocial(); break;
      case 'friend_request':
      case 'friend_accept':
      case 'friend_reject':
        if (now - (p.lastFriend || 0) < 500) return;
        p.lastFriend = now;
        friendAction(p, m.type, m.targetKey);
        break;
    }
  });
});

// Tote Verbindungen (Handy gesperrt, WLAN weg) entfernen
const heartbeat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.isAlive) { ws.terminate(); continue; }
    ws.isAlive = false;
    ws.ping();
  }
}, 15000);
wss.on('close', () => clearInterval(heartbeat));

server.listen(PORT, '0.0.0.0', () => console.log('WATER WORLD Server auf Port ' + PORT));
