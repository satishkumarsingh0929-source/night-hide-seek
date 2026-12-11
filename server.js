'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { WebSocketServer } = require('ws');

const PORT = Number(process.env.PORT) || 3000;
const STATIC_DIR = __dirname;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

/* =========================================================
   HTTP Server (Serves Game Files + /health Check)
   ========================================================= */
const httpServer = http.createServer((req, res) => {
  const urlPath = (req.url || '/').split('?')[0];

  if (urlPath === '/health') {
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*',
    });
    res.end(JSON.stringify({ ok: true, rooms: rooms.size, players: clients.size }));
    return;
  }

  let filePath = path.join(STATIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
  // Prevent directory traversal
  if (!filePath.startsWith(STATIC_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain' });
      res.end('Not found');
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
    res.end(content);
  });
});

/* =========================================================
   Authoritative WebSocket Multiplayer & WebRTC Signaling Server
   ========================================================= */
const wss = new WebSocketServer({ server: httpServer });

const clients = new Map(); // clientId -> { id, ws, roomCode, name, cosmetics, rolePref, isPolice, caught, policePriority }
const rooms = new Map();   // code -> Room

const BOT_NAMES = ['Bouncy', 'Mochi', 'Wobble', 'Nugget', 'Zesty', 'Pickle', 'Pudding', 'Jelly', 'Bloop', 'Taco'];
const SKIN_IDS = ['coral', 'sky', 'mint', 'sunny', 'grape', 'tangerine', 'pink', 'frost', 'obsidian', 'gold'];
const OUTFIT_IDS = ['casual', 'hoodie', 'tracksuit', 'ninja', 'tuxedo', 'astronaut'];
const HAT_IDS = ['none', 'cap', 'beanie', 'catears', 'tophat', 'viking', 'crown', 'halo'];
const FACE_IDS = ['none', 'glasses', 'shades', 'bandana', 'visor'];
const BACK_IDS = ['none', 'backpack', 'cape', 'katana', 'wings'];

function makeId(prefix = 'p') {
  return `${prefix}_${crypto.randomBytes(4).toString('hex')}`;
}

function makeRoomCode() {
  for (let i = 0; i < 30; i++) {
    const code = `NS-${Math.floor(1000 + Math.random() * 9000)}`;
    if (!rooms.has(code)) return code;
  }
  return `NS-${Date.now().toString().slice(-4)}`;
}

function send(ws, payload) {
  if (ws && ws.readyState === 1) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room, payload, excludeId = null) {
  const str = JSON.stringify(payload);
  for (const pid of room.playerIds) {
    if (pid === excludeId) continue;
    const c = clients.get(pid);
    if (c && c.ws.readyState === 1) c.ws.send(str);
  }
}

function getChannelForPlayer(client) {
  return (client.isPolice || client.caught) ? 'police_found' : 'hiders';
}

function serializeRoom(room) {
  const members = [];
  for (const pid of room.playerIds) {
    const c = clients.get(pid);
    if (!c) continue;
    members.push({
      id: c.id,
      name: c.name,
      isHuman: true,
      isRoomHost: c.id === room.hostId,
      cosmetics: c.cosmetics,
      rolePref: c.rolePref,
      policePriority: c.policePriority || 0,
    });
  }
  return {
    code: room.code,
    type: room.type,
    hasPassword: Boolean(room.password),
    password: room.password,
    hostId: room.hostId,
    hostName: (clients.get(room.hostId) || {}).name || 'Host',
    map: room.map,
    maxPlayers: room.maxPlayers,
    rounds: room.rounds,
    fillBots: room.fillBots,
    state: room.state,
    members,
  };
}

function broadcastRoomUpdate(room) {
  broadcastRoom(room, { type: 'room_update', room: serializeRoom(room) });
}

function leaveCurrentRoom(client) {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  room.playerIds.delete(client.id);
  broadcastRoom(room, { type: 'peer_left', id: client.id });

  if (room.playerIds.size === 0) {
    rooms.delete(room.code);
    return;
  }

  // Migrate Host automatically if Host left
  if (room.hostId === client.id) {
    room.hostId = Array.from(room.playerIds)[0];
  }
  broadcastRoomUpdate(room);

  // If match was running and Police disconnected, end match gracefully for Hiders
  if (room.state === 'playing' && client.isPolice) {
    room.state = 'staging';
    broadcastRoom(room, { type: 'match_ended', policeWon: false, reason: 'Police disconnected!' });
  }
}

function randomBotCosmetics(idx) {
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  return {
    skin: SKIN_IDS[idx % SKIN_IDS.length],
    outfit: pick(OUTFIT_IDS),
    hat: Math.random() < 0.75 ? pick(HAT_IDS.slice(1)) : 'none',
    face: Math.random() < 0.5 ? pick(FACE_IDS.slice(1)) : 'none',
    back: Math.random() < 0.5 ? pick(BACK_IDS.slice(1)) : 'none',
  };
}

/* =========================================================
   Server-Authoritative Weighted Fair Multi-Police Election
   ========================================================= */
function electPoliceForMatch(roster) {
  const policeQueue = roster.filter((m) => m.rolePref === 'police');
  const randomQueue = roster.filter((m) => m.rolePref === 'random');

  let winner = null;
  let summary = '';

  if (policeQueue.length === 1) {
    winner = policeQueue[0];
    const c = clients.get(winner.id);
    if (c) c.policePriority = 0;
    summary = `👮 ${winner.name} was the only Police pick!`;
  } else if (policeQueue.length >= 2) {
    const weights = policeQueue.map((m) => {
      const c = clients.get(m.id);
      return 1 + ((c ? c.policePriority : 0) || 0) * 1.5;
    });
    const totalW = weights.reduce((a, b) => a + b, 0);
    let r = Math.random() * totalW;
    winner = policeQueue[policeQueue.length - 1];
    for (let i = 0; i < policeQueue.length; i++) {
      r -= weights[i];
      if (r <= 0) { winner = policeQueue[i]; break; }
    }
    for (const m of policeQueue) {
      const c = clients.get(m.id);
      if (!c) continue;
      if (m.id === winner.id) c.policePriority = 0;
      else c.policePriority = (c.policePriority || 0) + 1;
    }
    summary = `⚖️ ${policeQueue.length} picked Police → Fair Lottery chose ${winner.name}!`;
  } else if (randomQueue.length > 0) {
    winner = randomQueue[Math.floor(Math.random() * randomQueue.length)];
    summary = `🎲 No Police picks → ${winner.name} drawn from Random!`;
  } else {
    winner = roster[Math.floor(Math.random() * roster.length)];
    summary = `🎲 All chose Hider → ${winner.name} drafted as Police!`;
  }
  return { winnerId: winner.id, summary };
}

function startRoomMatch(room) {
  const realMembers = [];
  for (const pid of room.playerIds) {
    const c = clients.get(pid);
    if (!c) continue;
    c.isPolice = false;
    c.caught = false;
    realMembers.push({
      id: c.id,
      name: c.name,
      isBot: false,
      cosmetics: c.cosmetics,
      rolePref: c.rolePref,
    });
  }

  const roster = realMembers.slice();
  if (room.fillBots) {
    const shuffled = BOT_NAMES.slice().sort(() => Math.random() - 0.5);
    let bi = 0;
    while (roster.length < room.maxPlayers) {
      const bName = shuffled[bi % shuffled.length];
      const roll = Math.random();
      roster.push({
        id: `bot_${bi}_${Date.now().toString(36)}`,
        name: bName,
        isBot: true,
        cosmetics: randomBotCosmetics(bi + roster.length),
        rolePref: roll < 0.15 ? 'police' : roll < 0.6 ? 'hider' : 'random',
      });
      bi++;
    }
  }

  if (roster.length < 2) {
    return false;
  }

  const { winnerId, summary } = electPoliceForMatch(roster);
  const totalHiders = roster.length - 1;
  let hIdx = 0;

  const matchPlayers = roster.map((m) => {
    const isPolice = m.id === winnerId;
    let spawnPos;
    if (isPolice) {
      spawnPos = { x: 0, y: 0, z: 0 };
    } else {
      const ang = (hIdx / totalHiders) * Math.PI * 2;
      const rad = 4.4 + (hIdx % 2) * 1.5;
      spawnPos = { x: Math.cos(ang) * rad, y: 0, z: Math.sin(ang) * rad };
      hIdx++;
    }
    const c = clients.get(m.id);
    if (c) {
      c.isPolice = isPolice;
      c.caught = false;
    }
    return {
      id: m.id,
      name: m.name,
      isBot: m.isBot,
      isPolice,
      cosmetics: m.cosmetics,
      spawnPos,
    };
  });

  room.state = 'playing';
  room.caughtIds = new Set();
  room.matchPlayers = matchPlayers;

  broadcastRoom(room, {
    type: 'match_started',
    map: room.map,
    rounds: room.rounds,
    hostId: room.hostId,
    summary,
    players: matchPlayers,
  });
  return true;
}

/* =========================================================
   WebSocket Connection Handlers
   ========================================================= */
wss.on('connection', (ws) => {
  const id = makeId('p');
  const client = {
    id,
    ws,
    roomCode: null,
    name: 'Player',
    cosmetics: { skin: 'coral', outfit: 'hoodie', hat: 'cap', face: 'none', back: 'backpack' },
    rolePref: 'random',
    isPolice: false,
    caught: false,
    policePriority: 0,
  };
  clients.set(id, client);

  send(ws, { type: 'welcome', id });

  ws.on('message', (raw) => {
    let msg;
    try {
      msg = JSON.parse(raw.toString());
    } catch {
      return;
    }
    if (!msg || typeof msg.type !== 'string') return;

    switch (msg.type) {
      case 'quick_play': {
        leaveCurrentRoom(client);
        client.name = String(msg.name || 'Player').slice(0, 14);
        client.cosmetics = msg.cosmetics || client.cosmetics;
        client.rolePref = msg.rolePref || 'random';

        // Find an open public staging room matching requested map (or create one!)
        let targetRoom = null;
        for (const r of rooms.values()) {
          if (r.type === 'public' && r.state === 'staging' && r.playerIds.size < r.maxPlayers && (!msg.map || r.map === msg.map)) {
            targetRoom = r;
            break;
          }
        }
        if (!targetRoom) {
          const code = makeRoomCode();
          targetRoom = {
            code,
            type: 'public',
            password: '',
            hostId: client.id,
            map: msg.map === 'forest' ? 'forest' : 'mansion',
            maxPlayers: 10,
            rounds: 3,
            fillBots: true,
            state: 'staging',
            playerIds: new Set(),
            caughtIds: new Set(),
          };
          rooms.set(code, targetRoom);
        }
        targetRoom.playerIds.add(client.id);
        client.roomCode = targetRoom.code;
        broadcastRoomUpdate(targetRoom);
        break;
      }

      case 'create_room': {
        leaveCurrentRoom(client);
        client.name = String(msg.name || 'Player').slice(0, 14);
        client.cosmetics = msg.cosmetics || client.cosmetics;
        client.rolePref = msg.rolePref || 'random';

        const reqCode = String(msg.code || '').trim().toUpperCase().slice(0, 10);
        const code = (reqCode && !rooms.has(reqCode)) ? reqCode : makeRoomCode();
        const room = {
          code,
          type: 'private',
          password: String(msg.password || '').trim().slice(0, 16),
          hostId: client.id,
          map: msg.map === 'forest' ? 'forest' : 'mansion',
          maxPlayers: Math.max(4, Math.min(10, Number(msg.maxPlayers) || 10)),
          rounds: Math.max(1, Math.min(5, Number(msg.rounds) || 3)),
          fillBots: msg.fillBots !== false,
          state: 'staging',
          playerIds: new Set([client.id]),
          caughtIds: new Set(),
        };
        rooms.set(code, room);
        client.roomCode = code;
        broadcastRoomUpdate(room);
        break;
      }

      case 'join_room': {
        const code = String(msg.code || '').trim().toUpperCase();
        const pass = String(msg.password || '').trim();
        const room = rooms.get(code);
        if (!room) {
          send(ws, { type: 'join_error', message: `Room "${code || '(empty)'}" not found online.` });
          return;
        }
        if (room.password && room.password !== pass) {
          send(ws, { type: 'join_error', message: 'Incorrect room password!' });
          return;
        }
        if (room.state === 'playing') {
          send(ws, { type: 'join_error', message: 'Match already in progress in that room!' });
          return;
        }
        if (room.playerIds.size >= room.maxPlayers) {
          send(ws, { type: 'join_error', message: 'Room is full!' });
          return;
        }

        leaveCurrentRoom(client);
        client.name = String(msg.name || 'Player').slice(0, 14);
        client.cosmetics = msg.cosmetics || client.cosmetics;
        client.rolePref = msg.rolePref || 'random';
        room.playerIds.add(client.id);
        client.roomCode = room.code;
        broadcastRoomUpdate(room);
        break;
      }

      case 'leave_room': {
        leaveCurrentRoom(client);
        break;
      }

      case 'update_prefs': {
        if (msg.rolePref && ['random', 'hider', 'police'].includes(msg.rolePref)) {
          client.rolePref = msg.rolePref;
        }
        if (msg.name) client.name = String(msg.name).slice(0, 14);
        if (msg.cosmetics) client.cosmetics = msg.cosmetics;
        const room = rooms.get(client.roomCode);
        if (room && room.state === 'staging') broadcastRoomUpdate(room);
        break;
      }

      case 'update_room_settings': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id || room.state !== 'staging') return;
        if (msg.map === 'mansion' || msg.map === 'forest') room.map = msg.map;
        if (msg.maxPlayers) room.maxPlayers = Math.max(4, Math.min(10, Number(msg.maxPlayers)));
        if (msg.rounds) room.rounds = Math.max(1, Math.min(5, Number(msg.rounds)));
        if (typeof msg.fillBots === 'boolean') room.fillBots = msg.fillBots;
        broadcastRoomUpdate(room);
        break;
      }

      case 'start_match': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id || room.state !== 'staging') return;
        const ok = startRoomMatch(room);
        if (!ok) {
          send(ws, { type: 'join_error', message: 'Need at least 2 players (or enable Fill Bots)!' });
        }
        break;
      }

      case 'state': {
        const room = rooms.get(client.roomCode);
        if (!room || room.state !== 'playing') return;
        broadcastRoom(room, {
          type: 'peer_state',
          id: client.id,
          x: msg.x,
          y: msg.y,
          z: msg.z,
          yaw: msg.yaw,
          crouching: !!msg.crouching,
          torchOn: !!msg.torchOn,
          moving: !!msg.moving,
          onGround: !!msg.onGround,
        }, client.id);
        break;
      }

      case 'bot_states': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id || room.state !== 'playing') return;
        broadcastRoom(room, { type: 'bot_states', bots: msg.bots }, client.id);
        break;
      }

      case 'phase_sync': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id || room.state !== 'playing') return;
        broadcastRoom(room, {
          type: 'phase_sync',
          phase: msg.phase,
          phaseTimer: msg.phaseTimer,
          round: msg.round,
        }, client.id);
        break;
      }

      case 'player_found': {
        const room = rooms.get(client.roomCode);
        if (!room || room.state !== 'playing') return;
        const targetId = String(msg.targetId || '');
        if (!targetId || room.caughtIds.has(targetId)) return;
        room.caughtIds.add(targetId);

        const targetClient = clients.get(targetId);
        if (targetClient) targetClient.caught = true;

        broadcastRoom(room, {
          type: 'player_found',
          targetId,
          policeId: msg.policeId || client.id,
          viaMainFlash: !!msg.viaMainFlash,
        });

        const totalHiders = (room.matchPlayers || []).filter((p) => !p.isPolice).length;
        if (room.caughtIds.size >= totalHiders) {
          room.state = 'staging';
          broadcastRoom(room, { type: 'match_ended', policeWon: true });
        }
        break;
      }

      case 'match_ended': {
        const room = rooms.get(client.roomCode);
        if (!room || room.hostId !== client.id || room.state !== 'playing') return;
        room.state = 'staging';
        broadcastRoom(room, { type: 'match_ended', policeWon: !!msg.policeWon });
        break;
      }

      /* STRICT SERVER-ENFORCED ROLE-ISOLATED TEXT CHAT!
         Police NEVER receives Safe Hider packets; Safe Hiders NEVER receive Police & Found packets! */
      case 'chat': {
        const room = rooms.get(client.roomCode);
        if (!room || room.state !== 'playing') return;
        const text = String(msg.text || '').trim().slice(0, 80);
        if (!text) return;
        const senderChan = getChannelForPlayer(client);
        const tag = client.isPolice ? `👮 ${client.name}` : client.caught ? `👻 ${client.name}` : client.name;
        const out = JSON.stringify({ type: 'chat', from: client.id, channel: senderChan, sender: tag, text });

        for (const pid of room.playerIds) {
          if (pid === client.id) continue; // Sender displays immediately with zero latency!
          const peer = clients.get(pid);
          if (!peer || peer.ws.readyState !== 1) continue;
          if (getChannelForPlayer(peer) === senderChan) {
            peer.ws.send(out);
          }
        }
        break;
      }

      /* STRICT SERVER-ENFORCED WEBRTC VOICE SIGNALING!
         Only relays voice offers/answers/ICE between peers in the EXACT SAME voice channel! */
      case 'rtc_signal': {
        const room = rooms.get(client.roomCode);
        if (!room || room.state !== 'playing') return;
        const target = clients.get(msg.to);
        if (!target || target.roomCode !== room.code) return;
        if (getChannelForPlayer(client) !== getChannelForPlayer(target)) return;
        send(target.ws, {
          type: 'rtc_signal',
          from: client.id,
          fromName: client.name,
          signal: msg.signal,
        });
        break;
      }

      /* STRICT SERVER-ENFORCED LIVE VOICE AUDIO RELAY FALLBACK!
         Guarantees real-time voice works on 4G/5G/CGNAT mobile phones even when P2P UDP is blocked!
         Strictly isolates Safe Hiders from Police & Found players on the server! */
      case 'voice_chunk': {
        const room = rooms.get(client.roomCode);
        if (!room || room.state !== 'playing') return;
        if (typeof msg.pcm !== 'string' || msg.pcm.length === 0 || msg.pcm.length > 16384) return;
        const sr = Math.max(8000, Math.min(24000, Number(msg.sr) || 10000));
        const senderChan = getChannelForPlayer(client);
        const tag = client.isPolice ? `👮 ${client.name}` : client.caught ? `👻 ${client.name}` : client.name;
        const out = JSON.stringify({
          type: 'voice_chunk',
          from: client.id,
          sender: tag,
          channel: senderChan,
          sr,
          pcm: msg.pcm,
        });
        for (const pid of room.playerIds) {
          if (pid === client.id) continue;
          const peer = clients.get(pid);
          if (peer && peer.ws.readyState === 1 && getChannelForPlayer(peer) === senderChan) {
            peer.ws.send(out);
          }
        }
        break;
      }

      case 'voice_speaking': {
        const room = rooms.get(client.roomCode);
        if (!room || room.state !== 'playing') return;
        const senderChan = getChannelForPlayer(client);
        const tag = client.isPolice ? `👮 ${client.name}` : client.caught ? `👻 ${client.name}` : client.name;
        const out = JSON.stringify({ type: 'voice_speaking', channel: senderChan, sender: tag, speaking: !!msg.speaking });
        for (const pid of room.playerIds) {
          if (pid === client.id) continue;
          const peer = clients.get(pid);
          if (peer && peer.ws.readyState === 1 && getChannelForPlayer(peer) === senderChan) {
            peer.ws.send(out);
          }
        }
        break;
      }
    }
  });

  ws.on('close', () => {
    leaveCurrentRoom(client);
    clients.delete(id);
  });
});

httpServer.listen(PORT, '0.0.0.0', () => {
  console.log(`Night Stumble Online Server running on http://localhost:${PORT}`);
});
