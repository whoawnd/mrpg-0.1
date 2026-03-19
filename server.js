const express = require('express');
const http = require('http');
const WebSocket = require('ws');
const path = require('path');

const app = express();
const server = http.createServer(app);
const wss = new WebSocket.Server({ server });

const PORT = process.env.PORT || 3000;

app.use(express.static(path.join(__dirname, 'public')));
app.use(express.json());

// ===== GAME DATA DEFINITIONS =====

const ZONES = [
  { id: 0, name: '황금 평원', en: 'Plains', desc: '평지, 빠른 이동, 노출 위험', color: '#8B7355', gradient: 'linear-gradient(135deg,#8B7355,#DAA520)', moveBonus: 1, defBonus: 0, special: 'fast_move' },
  { id: 1, name: '어둠의 숲', en: 'Dark Forest', desc: '시민 은신 가능, 몬스터 多', color: '#1a3a1a', gradient: 'linear-gradient(135deg,#0d1b0d,#1a3a1a)', moveBonus: 0, defBonus: 0, special: 'hide' },
  { id: 2, name: '바위 언덕', en: 'Rocky Hills', desc: '높은 시야, 시민 방어력 +2', color: '#696969', gradient: 'linear-gradient(135deg,#696969,#A9A9A9)', moveBonus: 0, defBonus: 2, special: 'high_ground' },
  { id: 3, name: '수정 동굴', en: 'Crystal Cave', desc: '보물상자 많음, 은신 포인트', color: '#4B0082', gradient: 'linear-gradient(135deg,#1a1a3e,#4B0082)', moveBonus: 0, defBonus: 0, special: 'secret_meet', gimmickBonus: 2 },
  { id: 4, name: '독 늪지', en: 'Poison Swamp', desc: '느린 이동, 독 데미지', color: '#2d4a1e', gradient: 'linear-gradient(135deg,#1a2d0d,#3d6b1a)', moveBonus: -1, defBonus: 0, special: 'poison', hazard: 'poison' },
  { id: 5, name: '폐허 마을', en: 'Ruined Village', desc: '건물 은신, 상자 多', color: '#5C4033', gradient: 'linear-gradient(135deg,#3d2b1f,#7a5540)', moveBonus: 0, defBonus: 0, special: 'building_hide', gimmickBonus: 2 },
  { id: 6, name: '용암 지대', en: 'Lava Fields', desc: '화염 몬스터, 고위험', color: '#8B1A1A', gradient: 'linear-gradient(135deg,#5C0000,#cc3300)', moveBonus: 0, defBonus: 0, special: 'fire', hazard: 'burn' },
  { id: 7, name: '고대 신전', en: 'Ancient Temple', desc: '룬 기믹, 능력치 부스트', color: '#8B6914', gradient: 'linear-gradient(135deg,#5a4000,#c4a35a)', moveBonus: 0, defBonus: 0, special: 'rune_boost', healBonus: 1 },
  { id: 8, name: '광산 갱도', en: 'Mine Shaft', desc: '광물 채취, 어두운 통로', color: '#4a3728', gradient: 'linear-gradient(135deg,#2d1a0d,#5c3d1e)', moveBonus: 0, defBonus: 0, special: 'mining' },
  { id: 9, name: '얼음 설원', en: 'Frozen Tundra', desc: '느린 이동, 시야 제한', color: '#4a7fa5', gradient: 'linear-gradient(135deg,#1a3d5c,#4a9fd4)', moveBonus: -1, defBonus: 0, special: 'freeze', hazard: 'freeze' },
  { id: 10, name: '사막 오아시스', en: 'Desert Oasis', desc: '함정 많음, 은신 어려움', color: '#c4a35a', gradient: 'linear-gradient(135deg,#8B6914,#d4b04a)', moveBonus: 0, defBonus: 0, special: 'trap' },
  { id: 11, name: '어둠의 요새', en: 'Dark Fortress', desc: '마피아 홈그라운드, 어둠 속 이점', color: '#1a0a2e', gradient: 'linear-gradient(135deg,#0d0520,#2d1054)', moveBonus: 0, defBonus: 0, special: 'mafia_home' },
  { id: 12, name: '묘지', en: 'Haunted Graveyard', desc: '유령 몬스터, 저주 기믹', color: '#2d2d2d', gradient: 'linear-gradient(135deg,#1a1a1a,#3d3d3d)', moveBonus: 0, defBonus: 0, special: 'curse', hazard: 'curse' },
  { id: 13, name: '절벽 해안', en: 'Coastal Cliffs', desc: '숨을 곳 많음, 시민 방어력 +3', color: '#1a4a6e', gradient: 'linear-gradient(135deg,#0d2d45,#1a6080)', moveBonus: -1, defBonus: 3, special: 'cliff_hide' },
  { id: 14, name: '산 정상', en: 'Mountain Peak', desc: '전체 시야, 최종 결전 장소', color: '#5c5c5c', gradient: 'linear-gradient(135deg,#3d3d3d,#7a7a7a)', moveBonus: 0, defBonus: 0, special: 'full_sight' },
  { id: 15, name: '마법 도서관', en: 'Magic Library', desc: '지식의 힘, 능력치 부스트', color: '#1a1a5c', gradient: 'linear-gradient(135deg,#0d0d3d,#2a2a7a)', moveBonus: 0, defBonus: 0, special: 'int_boost', atkBonus: 2 },
  { id: 16, name: '독성 화산', en: 'Toxic Volcano', desc: '독+화염 복합 위험 구역', color: '#5c1a00', gradient: 'linear-gradient(135deg,#3d0d00,#8B2500)', moveBonus: 0, defBonus: 0, special: 'toxic_fire', hazard: 'toxic' },
  { id: 17, name: '수중 동굴', en: 'Underwater Cave', desc: '독특한 이동 규칙, 숨겨진 경로', color: '#0d3d5c', gradient: 'linear-gradient(135deg,#0a2040,#0d5c8b)', moveBonus: 0, defBonus: 1, special: 'underwater' },
  { id: 18, name: '유령 시장', en: 'Ghost Market', desc: '버프/디버프 교환 기믹', color: '#3d2d5c', gradient: 'linear-gradient(135deg,#1a1a3d,#4d3d6b)', moveBonus: 0, defBonus: 0, special: 'ghost_trade' },
  { id: 19, name: '천공 성채', en: 'Sky Fortress', desc: '혼자 있을 때 공격력 +3', color: '#1a3d7a', gradient: 'linear-gradient(135deg,#0d2050,#1a5aad)', moveBonus: 0, defBonus: 0, special: 'sky_power' }
];

const MONSTERS = [
  { id: 'wolf', name: '늑대', emoji: '🐺', atk: 5, hp: 20, reward: { atk: 1, def: 0 }, effect: null, difficulty: 1 },
  { id: 'ghost', name: '유령', emoji: '👻', atk: 3, hp: 15, reward: { atk: 0, def: 1 }, effect: 'paralyze', difficulty: 1 },
  { id: 'fire_elem', name: '화염 정령', emoji: '🔥', atk: 8, hp: 30, reward: { atk: 2, def: 0 }, effect: 'burn', difficulty: 2 },
  { id: 'zombie', name: '좀비', emoji: '🧟', atk: 4, hp: 25, reward: { atk: 0, def: 2 }, effect: 'poison', difficulty: 2 },
  { id: 'eagle', name: '독수리', emoji: '🦅', atk: 6, hp: 18, reward: { atk: 1, def: 1 }, effect: null, difficulty: 2 },
  { id: 'golem', name: '크리스탈 골렘', emoji: '💎', atk: 10, hp: 50, reward: { atk: 3, def: 2 }, effect: null, difficulty: 3, boss: true },
  { id: 'vampire', name: '뱀파이어', emoji: '🧛', atk: 7, hp: 35, reward: { atk: 0, def: 0, hp: 3 }, effect: 'drain', difficulty: 2 },
  { id: 'ice_spirit', name: '얼음 정령', emoji: '❄️', atk: 5, hp: 28, reward: { atk: 0, def: 3 }, effect: 'freeze', difficulty: 2 },
  { id: 'dark_knight', name: '어둠의 기사', emoji: '⚔️', atk: 9, hp: 45, reward: { atk: 2, def: 2 }, effect: null, difficulty: 3, boss: true }
];

const GIMMICK_TYPES = [
  { id: 'treasure', name: '보물상자', emoji: '📦', desc: '능력치 랜덤 획득' },
  { id: 'alchemy', name: '연금술 단지', emoji: '⚗️', desc: '공격력 1.5배 (1턴)' },
  { id: 'altar', name: '마력의 제단', emoji: '🔮', desc: '팀 전체 능력치+3' },
  { id: 'portal', name: '전이 포탈', emoji: '🌀', desc: '랜덤 구역 이동' },
  { id: 'secret_path', name: '비밀 통로', emoji: '🕯️', desc: '시민 전용 경로' },
  { id: 'curse_stone', name: '저주의 석판', emoji: '💀', desc: '랜덤 디버프' },
  { id: 'spring', name: '별빛 샘물', emoji: '🌟', desc: '체력 완전 회복' },
  { id: 'lightning', name: '번개 제단', emoji: '⚡', desc: '공격력+4, 방어력-2' },
  { id: 'holy_shield', name: '신성한 방패', emoji: '🔱', desc: '다음 공격 면역' },
  { id: 'life_tree', name: '생명의 나무', emoji: '🌿', desc: '매 턴 체력+1 (3턴)' },
  { id: 'dark_mirror', name: '어둠의 거울', emoji: '🌑', desc: '다음 공격 반사' },
  { id: 'magic_crystal', name: '마법석', emoji: '🪄', desc: '강력한 랜덤 효과' }
];

const STATUS_EFFECTS = {
  poison:    { name: '중독',    emoji: '☠️', color: '#2dc653', duration: 3, atkMod: -1, defMod: 0,  hpPerTurn: 0 },
  freeze:    { name: '빙결',    emoji: '🧊', color: '#4a9fd4', duration: 1, cantMove: true },
  burn:      { name: '화상',    emoji: '🔥', color: '#e63946', duration: 2, hpPerTurn: -1 },
  paralyze:  { name: '마비',    emoji: '⚡', color: '#f4d03f', duration: 2, skipChance: 0.5 },
  drain:     { name: '흡혈',    emoji: '🩸', color: '#800000', duration: 2 },
  curse:     { name: '저주',    emoji: '💀', color: '#555',    duration: 1, atkMod: -2, defMod: -2 },
  blessed:   { name: '축복',    emoji: '✨', color: '#ffd700', duration: 2, atkMod: 2,  defMod: 1 },
  invisible: { name: '은신',    emoji: '👁️', color: '#aaa',    duration: 1, untargetable: true },
  berserk:   { name: '광분',    emoji: '😡', color: '#e63946', duration: 2, atkMod: 3,  defMod: -99 },
  shielded:  { name: '보호막',  emoji: '🛡️', color: '#c4a35a', duration: 1, blockHit: true },
  toxic:     { name: '독성화염',emoji: '☣️', color: '#5c8a00', duration: 3, atkMod: -1, hpPerTurn: -1 }
};

const ROLE_CONFIGS = {
  citizen: { name: '시민',   emoji: '🔵', color: '#3498db', atk: 3, def: 2, hp: 4, team: 'citizens', canFight: false },
  tanker:  { name: '탱커',   emoji: '🟦', color: '#17a589', atk: 4, def: 5, hp: 8, team: 'citizens', canFight: true },
  healer:  { name: '힐러',   emoji: '🟩', color: '#2dc653', atk: 3, def: 3, hp: 6, team: 'citizens', canFight: true },
  mafia:   { name: '마피아', emoji: '🔴', color: '#e63946', atk: 5, def: 3, hp: 6, team: 'mafia',    canFight: true },
  spy:     { name: '스파이', emoji: '🟣', color: '#9b59b6', atk: 3, def: 2, hp: 4, team: 'mafia',    canFight: false }
};

// ===== ROOM SYSTEM =====

// rooms: Map<roomCode, { code, gameState, lobbyPlayers, chatLog, createdAt, turnTimer }>
const rooms = new Map();
// clients: Map<ws, { id, name, roomCode }>
const clients = new Map();

function generateId() {
  return Math.random().toString(36).substr(2, 9);
}

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (rooms.has(code));
  return code;
}

function createRoom(ws, hostId, hostName) {
  const code = generateRoomCode();
  const room = {
    code,
    gameState: null,
    lobbyPlayers: new Map(), // id -> { id, name, ready, isHost, ws }
    chatLog: [],
    createdAt: Date.now(),
    turnTimer: null
  };
  // 방장 자동 추가
  if (ws && hostId && hostName) {
    room.lobbyPlayers.set(hostId, { id: hostId, name: hostName, ready: false, isHost: true, ws });
  }
  rooms.set(code, room);
  return room;
}

// 오래된 빈 방 자동 정리
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    const alive = [...room.lobbyPlayers.values()].filter(p => p.ws && p.ws.readyState === WebSocket.OPEN);
    if (alive.length === 0 && now - room.createdAt > 10 * 60 * 1000) {
      if (room.turnTimer) clearTimeout(room.turnTimer);
      rooms.delete(code);
    }
  }
}, 60 * 1000);

// ===== 방별 유틸 =====
function getRoomForClient(ws) {
  const c = clients.get(ws);
  return c && c.roomCode ? rooms.get(c.roomCode) : null;
}

function broadcastToRoom(room, msg) {
  if (!room) return;
  for (const p of room.lobbyPlayers.values()) {
    if (p.ws && p.ws.readyState === WebSocket.OPEN) p.ws.send(JSON.stringify(msg));
  }
}

function sendToPlayer(room, playerId, msg) {
  const p = room && room.lobbyPlayers.get(playerId);
  if (p && p.ws && p.ws.readyState === WebSocket.OPEN) p.ws.send(JSON.stringify(msg));
}

function getLobbyState(room) {
  return [...room.lobbyPlayers.values()].map(p => ({ id: p.id, name: p.name, ready: p.ready, isHost: p.isHost }));
}

function addLog(room, msg, type = 'info') {
  const gs = room.gameState;
  const entry = { msg, type, turn: gs ? gs.turn : 0, time: Date.now() };
  if (gs) gs.log.push(entry);
  return entry;
}

// ===== ROLE ASSIGNMENT =====
function assignRoles(playerIds) {
  const n = playerIds.length;
  let roles;
  if (n <= 3)       roles = ['citizen', 'mafia', 'citizen'];
  else if (n === 4) roles = ['citizen', 'citizen', 'mafia', 'spy'];
  else if (n === 5) roles = ['citizen', 'citizen', 'tanker', 'mafia', 'spy'];
  else if (n === 6) roles = ['citizen', 'citizen', 'tanker', 'healer', 'mafia', 'spy'];
  else if (n === 7) roles = ['citizen', 'citizen', 'citizen', 'tanker', 'healer', 'mafia', 'spy'];
  else if (n === 8) roles = ['citizen', 'citizen', 'citizen', 'tanker', 'healer', 'mafia', 'mafia', 'spy'];
  else if (n === 9) roles = ['citizen', 'citizen', 'citizen', 'citizen', 'tanker', 'healer', 'mafia', 'mafia', 'spy'];
  else              roles = ['citizen', 'citizen', 'citizen', 'citizen', 'tanker', 'healer', 'mafia', 'mafia', 'spy', 'spy'];

  for (let i = roles.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [roles[i], roles[j]] = [roles[j], roles[i]];
  }
  const assignment = {};
  playerIds.forEach((id, idx) => { assignment[id] = roles[idx] || 'citizen'; });
  return assignment;
}

// ===== MAP GENERATION =====
function generateZoneMonsters(zoneId) {
  const zonePools = {
    6: ['fire_elem','fire_elem','wolf'], 12: ['ghost','ghost','zombie'],
    9: ['ice_spirit','ice_spirit','wolf'], 4: ['zombie','zombie','wolf'],
    11: ['dark_knight','vampire','ghost'], 14: ['golem','dark_knight','eagle'],
    16: ['fire_elem','zombie','wolf'], 19: ['eagle','dark_knight','ice_spirit']
  };
  const pool = zonePools[zoneId] || ['wolf','ghost','eagle','zombie','fire_elem'];
  const count = Math.floor(Math.random() * 3) + 1;
  return Array.from({ length: count }, () => {
    const mId = pool[Math.floor(Math.random() * pool.length)];
    const m = MONSTERS.find(x => x.id === mId);
    return m ? { id: generateId(), type: m.id, name: m.name, emoji: m.emoji, atk: m.atk, maxHp: m.hp, hp: m.hp, reward: m.reward, effect: m.effect, boss: m.boss || false } : null;
  }).filter(Boolean);
}

function generateZoneGimmicks(zoneId) {
  const zone = ZONES[zoneId];
  const count = (zone.gimmickBonus || 0) + Math.floor(Math.random() * 2) + 1;
  return Array.from({ length: count }, () => {
    const t = GIMMICK_TYPES[Math.floor(Math.random() * GIMMICK_TYPES.length)];
    return { id: generateId(), type: t.id, name: t.name, emoji: t.emoji, desc: t.desc, revealed: false, activated: false };
  });
}

// ===== GAME INIT =====
function initGameState(room) {
  const playerIds = [...room.lobbyPlayers.keys()];
  const roleAssignment = assignRoles(playerIds);
  const players = {};
  const startZones = [0,1,2,3,4,5,6,7,8,9];

  playerIds.forEach((id, idx) => {
    const role = roleAssignment[id];
    const cfg = ROLE_CONFIGS[role];
    const lp = room.lobbyPlayers.get(id);
    players[id] = {
      id, name: lp ? lp.name : `Player${idx+1}`,
      role, team: cfg.team, canFight: cfg.canFight,
      atk: cfg.atk, def: cfg.def, hp: cfg.hp, maxHp: cfg.hp,
      baseAtk: cfg.atk, baseDef: cfg.def,
      zoneId: startZones[idx % startZones.length],
      statusEffects: [], isAlive: true, isDead: false,
      evidence: [], cameras: [], suspects: [],
      pendingAction: null, turnDone: false, turnCancelled: false, isSpectator: false,
      deathZone: null, deathTurn: null,
      terrainDisabled: false, pingBlocked: false,
      buffs: { atkBoost:0, defBoost:0, shielded:false, invisible:false, berserk:false, reflect:false, lifeRegen:0, lifeRegenTurns:0, atkMultiplier:1, atkMultiplierTurns:0 }
    };
  });

  const zones = {};
  ZONES.forEach((zDef, idx) => {
    zones[idx] = {
      id: idx, name: zDef.name, en: zDef.en, desc: zDef.desc,
      gradient: zDef.gradient, color: zDef.color, special: zDef.special,
      defBonus: zDef.defBonus||0, moveBonus: zDef.moveBonus||0, hazard: zDef.hazard||null,
      healBonus: zDef.healBonus||0, atkBonus: zDef.atkBonus||0,
      monsters: generateZoneMonsters(idx), gimmicks: generateZoneGimmicks(idx),
      closed: false, closingNextTurn: false, closingWarning: false
    };
  });

  room.gameState = {
    phase: 'role_reveal', turn: 1, players, zones,
    closedZones: [], pendingClosures: [], log: [],
    gameOver: false, winner: null, winnerTeam: null,
    tribunalActive: false, tribunalTarget: null, tribunalVotes: {}, tribunalEndTime: null,
    turnEndTime: null, turnPhase: 'action',
    pendingDamage: {}, revealedDamage: {}
  };

  return room.gameState;
}

// ===== PUBLIC GAME STATE =====
function getPublicGameState(room, forPlayerId) {
  const gs = room.gameState;
  if (!gs) return null;

  const player = gs.players[forPlayerId];
  const isSpectator = !player || player.isDead;
  const isMafia = player && player.role === 'mafia';
  const isSpy = player && player.role === 'spy';
  const isMafiaTeam = isMafia || isSpy;

  const publicPlayers = {};
  for (const [pid, p] of Object.entries(gs.players)) {
    const isSelf = pid === forPlayerId;
    const showRole = isSelf || isSpectator || (isMafiaTeam && p.team === 'mafia');
    publicPlayers[pid] = {
      id: p.id, name: p.name,
      role:  showRole ? p.role  : '???',
      team:  showRole ? p.team  : '???',
      color: showRole ? (ROLE_CONFIGS[p.role]?.color || '#888') : '#888',
      emoji: showRole ? (ROLE_CONFIGS[p.role]?.emoji || '⚫') : '⚫',
      zoneId: p.zoneId, hp: p.hp, maxHp: p.maxHp,
      atk: isSelf ? p.atk : null, def: isSelf ? p.def : null,
      isAlive: p.isAlive, isDead: p.isDead,
      statusEffects: p.statusEffects, turnDone: p.turnDone,
      isSpectator: p.isSpectator, deathZone: p.deathZone,
      evidence: isSelf ? p.evidence : [],
      cameras: (isSelf && isMafia) ? p.cameras : [],
      suspects: (isSelf && isMafia) ? p.suspects : [],
      buffs: isSelf ? p.buffs : {}
    };
  }

  const publicZones = {};
  for (const [zid, z] of Object.entries(gs.zones)) {
    publicZones[zid] = {
      ...z,
      gimmicks: z.gimmicks.map(g => ({
        ...g,
        type:  (g.revealed || isSpectator) ? g.type  : '???',
        name:  (g.revealed || isSpectator) ? g.name  : '???',
        emoji: (g.revealed || isSpectator) ? g.emoji : '❓',
        desc:  (g.revealed || isSpectator) ? g.desc  : '알 수 없는 기믹'
      }))
    };
  }

  const alive     = Object.values(gs.players).filter(p => p.isAlive);
  const doneCount = alive.filter(p => p.turnDone).length;

  return {
    phase: gs.phase, turn: gs.turn, players: publicPlayers, zones: publicZones,
    closedZones: gs.closedZones, pendingClosures: gs.pendingClosures,
    log: gs.log.slice(-20), gameOver: gs.gameOver, winner: gs.winner, winnerTeam: gs.winnerTeam,
    tribunalActive: gs.tribunalActive, tribunalTarget: gs.tribunalTarget, tribunalEndTime: gs.tribunalEndTime,
    turnEndTime: gs.turnEndTime, turnPhase: gs.turnPhase,
    doneCount, aliveCount: alive.length,
    aliveCitizens: alive.filter(p => p.team === 'citizens').length,
    aliveMafia:    alive.filter(p => p.team === 'mafia').length,
    revealedDamage: gs.revealedDamage || {},
    selfId: forPlayerId,
    roomCode: room.code
  };
}

function broadcastGameStateToAll(room) {
  for (const [id, p] of room.lobbyPlayers) {
    if (p.ws && p.ws.readyState === WebSocket.OPEN) {
      p.ws.send(JSON.stringify({ type: 'game_state', state: getPublicGameState(room, id) }));
    }
  }
}

// ===== WIN CHECK =====
function checkWinConditions(room) {
  const gs = room.gameState;
  if (!gs) return false;

  const aliveCitizens = Object.values(gs.players).filter(p => p.isAlive && p.team === 'citizens');
  const aliveMafia    = Object.values(gs.players).filter(p => p.isAlive && p.team === 'mafia');

  if (aliveMafia.length === 0) {
    gs.gameOver = true; gs.winnerTeam = 'citizens'; gs.winner = '시민팀'; gs.phase = 'game_over';
    addLog(room, '🎉 시민팀이 승리했습니다! 모든 마피아가 처치되었습니다!', 'victory');
    broadcastToRoom(room, { type: 'game_over', state: gs });
    return true;
  }
  if (aliveMafia.length >= aliveCitizens.length) {
    gs.gameOver = true; gs.winnerTeam = 'mafia'; gs.winner = '마피아팀'; gs.phase = 'game_over';
    addLog(room, '🔴 마피아팀이 승리했습니다! 시민들이 전멸했습니다!', 'defeat');
    broadcastToRoom(room, { type: 'game_over', state: gs });
    return true;
  }
  return false;
}

// ===== PLAYER DEATH =====
function killPlayer(room, playerId, cause) {
  const gs = room.gameState;
  const player = gs.players[playerId];
  if (!player || !player.isAlive) return;

  player.isAlive = false; player.isDead = true; player.hp = 0;
  player.deathZone = player.zoneId; player.deathTurn = gs.turn;
  player.isSpectator = true; player.turnDone = true;

  addLog(room, `💀 ${player.name}이(가) ${cause}으로 쓰러졌습니다!`, 'death');
  broadcastToRoom(room, { type: 'player_died', playerId, playerName: player.name, cause, zoneId: player.deathZone });
}

// ===== ZONE CLOSURES =====
function scheduleZoneClosures(room) {
  const gs = room.gameState;
  if (!gs) return;
  const turn = gs.turn;
  let num;
  if (turn <= 7)       num = Math.floor(Math.random() * 3) + 1;
  else if (turn <= 12) num = Math.floor(Math.random() * 5) + 4;
  else                 num = Math.floor(Math.random() * 5) + 9;

  const available = Object.keys(gs.zones).map(Number)
    .filter(z => !gs.zones[z].closed && !gs.zones[z].closingNextTurn);
  const toClose = available.sort(() => Math.random() - 0.5).slice(0, Math.min(num, available.length));

  toClose.forEach(zid => { gs.zones[zid].closingNextTurn = true; gs.zones[zid].closingWarning = true; });
  gs.pendingClosures = toClose;

  if (toClose.length > 0) {
    const names = toClose.map(z => gs.zones[z].name).join(', ');
    addLog(room, `⚠️ 경고: ${names} 구역이 다음 턴에 폐쇄됩니다!`, 'warning');
  }
}

function executeZoneClosures(room) {
  const gs = room.gameState;
  if (!gs || !gs.pendingClosures) return;

  const closed = [];
  gs.pendingClosures.forEach(zid => {
    const zone = gs.zones[zid];
    if (!zone) return;
    zone.closed = true; zone.closingNextTurn = false; zone.closingWarning = false;
    gs.closedZones.push(zid); closed.push(zid);
    addLog(room, `🔴 ${zone.name} 구역이 폐쇄되었습니다!`, 'danger');

    Object.values(gs.players).forEach(p => {
      if (!p.isAlive || p.zoneId !== zid) return;
      if (Math.random() < 0.5) {
        killPlayer(room, p.id, '구역 폐쇄');
      } else {
        const open = Object.keys(gs.zones).map(Number).filter(z => !gs.zones[z].closed);
        if (open.length > 0) { p.zoneId = open[Math.floor(Math.random() * open.length)]; addLog(room, `⚡ ${p.name}이 폐쇄 구역에서 강제 이동.`, 'warning'); }
        else killPlayer(room, p.id, '구역 폐쇄');
      }
    });
  });
  gs.pendingClosures = [];
  if (closed.length > 0) broadcastToRoom(room, { type: 'zone_closed', zones: closed });
}

// ===== COMBAT =====
function resolveCombat(room, attackerId, defenderId) {
  const gs = room.gameState;
  const atk = gs.players[attackerId], def = gs.players[defenderId];
  if (!atk || !def) return null;
  let atkVal = atk.atk + (atk.buffs?.atkBoost || 0);
  let defVal = def.def + (def.buffs?.defBoost || 0);
  if (atk.buffs?.atkMultiplier > 1 && atk.buffs?.atkMultiplierTurns > 0) atkVal = Math.floor(atkVal * atk.buffs.atkMultiplier);
  if (def.buffs?.berserk) defVal = 0;
  if (def.buffs?.shielded) { def.buffs.shielded = false; addLog(room, `🛡️ ${def.name}의 보호막이 공격을 막았습니다!`, 'info'); return { damage: 0, blocked: true }; }
  if (def.buffs?.reflect) {
    def.buffs.reflect = false;
    const rdmg = Math.max(1, atkVal - atk.def);
    addLog(room, `🌑 ${def.name}이 반사! ${atk.name}에게 ${rdmg} 피해!`, 'warning');
    atk.hp -= rdmg;
    if (atk.hp <= 0) killPlayer(room, attackerId, `${def.name}의 반사`);
    return { damage: 0, reflected: true };
  }
  const damage = Math.max(1, atkVal - defVal);
  if (atk.statusEffects?.find(e => e.type === 'drain')) atk.hp = Math.min(atk.maxHp, atk.hp + Math.floor(damage / 2));
  return { damage, blocked: false };
}

// ===== STATUS EFFECTS =====
function applyStatusEffect(room, playerId, effectType) {
  const gs = room.gameState;
  const p = gs.players[playerId];
  if (!p || !p.isAlive) return;
  const def = STATUS_EFFECTS[effectType];
  if (!def) return;
  if (def.atkMod) p.atk = Math.max(1, p.atk + def.atkMod);
  if (def.defMod) p.def = Math.max(0, p.def + def.defMod);
  p.statusEffects.push({ type: effectType, turnsLeft: def.duration, ...def });
  addLog(room, `${def.emoji} ${p.name}에게 ${def.name} 상태이상!`, 'status');
}

function processStatusEffects(room) {
  const gs = room.gameState;
  for (const player of Object.values(gs.players)) {
    if (!player.isAlive) continue;
    const remaining = [];
    for (const eff of player.statusEffects) {
      if (eff.hpPerTurn) { player.hp += eff.hpPerTurn; if (player.hp <= 0) { killPlayer(room, player.id, STATUS_EFFECTS[eff.type]?.name || '상태이상'); break; } }
      eff.turnsLeft = (eff.turnsLeft || 1) - 1;
      if (eff.turnsLeft > 0) remaining.push(eff);
      else { if (eff.atkMod) player.atk = Math.max(1, player.atk - eff.atkMod); if (eff.defMod) player.def = Math.max(0, player.def - eff.defMod); }
    }
    player.statusEffects = remaining;
    player.terrainDisabled = false; player.pingBlocked = false;
  }
}

function processZoneHazards(room) {
  const gs = room.gameState;
  for (const p of Object.values(gs.players)) {
    if (!p.isAlive) continue;
    const zone = gs.zones[p.zoneId];
    if (!zone || !zone.hazard || p.terrainDisabled) continue;
    if (!p.statusEffects.find(e => e.type === zone.hazard)) applyZoneHazard(room, p.id, zone.hazard);
  }
}

function applyZoneHazard(room, playerId, hazardType) {
  const chanceMap = { poison: 1, burn: 1, freeze: 0.3, curse: 0.2, toxic: 1 };
  if (Math.random() < (chanceMap[hazardType] || 0.5)) applyStatusEffect(room, playerId, hazardType);
}

// ===== GIMMICK EFFECTS =====
function applyGimmickEffect(room, playerId, gimmick) {
  const gs = room.gameState;
  const player = gs.players[playerId];
  if (!player || !player.isAlive) return;

  switch (gimmick.type) {
    case 'treasure': { const b = Math.floor(Math.random()*4)+2; if (Math.random()<0.5) { player.atk += b; addLog(room, `📦 ${player.name} 보물상자: ATK+${b}!`, 'reward'); } else { player.def += b; addLog(room, `📦 ${player.name} 보물상자: DEF+${b}!`, 'reward'); } break; }
    case 'alchemy': player.buffs.atkMultiplier = 1.5; player.buffs.atkMultiplierTurns = 1; addLog(room, `⚗️ ${player.name} 연금술: ATK×1.5 (1턴)`, 'buff'); break;
    case 'altar': { const mates = Object.values(gs.players).filter(p => p.isAlive && p.team === player.team); mates.forEach(m => { m.atk+=3; m.def+=3; }); addLog(room, `🔮 ${player.name} 마력의 제단: 팀 능력치+3!`, 'buff'); break; }
    case 'portal': { const open = Object.keys(gs.zones).map(Number).filter(z => !gs.zones[z].closed); if (open.length) { player.zoneId = open[Math.floor(Math.random()*open.length)]; addLog(room, `🌀 ${player.name} 포탈: ${gs.zones[player.zoneId].name}(으)로!`, 'info'); } break; }
    case 'secret_path': if (player.team==='citizens') { player.atk+=1; addLog(room, `🕯️ ${player.name} 비밀 통로: ATK+1`, 'buff'); } break;
    case 'curse_stone': { const d = Math.random()<0.5?2:3; if (Math.random()<0.5) player.atk=Math.max(1,player.atk-d); else player.def=Math.max(0,player.def-d); applyStatusEffect(room, playerId, 'curse'); addLog(room, `💀 ${player.name} 저주의 석판: -${d}!`, 'danger'); break; }
    case 'spring': player.hp = player.maxHp; addLog(room, `🌟 ${player.name} 별빛 샘물: 체력 완전 회복!`, 'heal'); break;
    case 'lightning': player.atk+=4; player.def=Math.max(0,player.def-2); addLog(room, `⚡ ${player.name} 번개 제단: ATK+4, DEF-2!`, 'buff'); break;
    case 'holy_shield': player.buffs.shielded=true; addLog(room, `🔱 ${player.name} 신성한 보호막!`, 'buff'); break;
    case 'life_tree': player.buffs.lifeRegen=1; player.buffs.lifeRegenTurns=3; addLog(room, `🌿 ${player.name} 생명의 나무 (3턴 재생)!`, 'buff'); break;
    case 'dark_mirror': player.buffs.reflect=true; addLog(room, `🌑 ${player.name} 어둠의 거울: 반사 준비!`, 'buff'); break;
    case 'magic_crystal': {
      const effs = ['atk_big','def_big','hp_full','berserk','blessed'];
      const e = effs[Math.floor(Math.random()*effs.length)];
      if (e==='atk_big') { player.atk+=5; addLog(room, `🪄 마법석: ${player.name} ATK+5!`, 'buff'); }
      else if (e==='def_big') { player.def+=5; addLog(room, `🪄 마법석: ${player.name} DEF+5!`, 'buff'); }
      else if (e==='hp_full') { player.maxHp+=2; player.hp=player.maxHp; addLog(room, `🪄 마법석: ${player.name} MaxHP+2 & 회복!`, 'heal'); }
      else if (e==='berserk') { player.atk+=3; applyStatusEffect(room, playerId, 'berserk'); addLog(room, `🪄 마법석: ${player.name} 광분!`, 'warning'); }
      else { player.atk+=2; player.def+=1; applyStatusEffect(room, playerId, 'blessed'); addLog(room, `🪄 마법석: ${player.name} 축복!`, 'buff'); }
      break;
    }
  }
}

function processPendingGimmicks(room) {
  const gs = room.gameState;
  for (const zone of Object.values(gs.zones)) {
    for (const g of zone.gimmicks) {
      if (g.pendingActivation) { applyGimmickEffect(room, g.pendingActivation.playerId, g); g.pendingActivation = null; g.activated = true; }
    }
  }
}

// ===== ACTION PROCESSING =====
function processPlayerAction(room, playerId, action) {
  const gs = room.gameState;
  const player = gs.players[playerId];
  if (!player || !player.isAlive) return;

  if (player.statusEffects.find(e => e.type === 'paralyze') && Math.random() < 0.5) { addLog(room, `⚡ ${player.name} 마비로 행동 실패!`, 'warning'); return; }

  switch (action.type) {
    case 'move': {
      if (player.statusEffects.find(e => e.type === 'freeze')) { addLog(room, `🧊 ${player.name} 빙결로 이동 불가!`, 'warning'); return; }
      const tz = action.zoneId;
      if (tz !== undefined && !gs.zones[tz]?.closed) {
        player.zoneId = tz;
        addLog(room, `📍 ${player.name} → ${gs.zones[tz].name}`, 'info');
        const z = gs.zones[tz]; if (z.hazard) applyZoneHazard(room, playerId, z.hazard);
      }
      break;
    }
    case 'hunt': {
      const zone = gs.zones[player.zoneId];
      const monster = zone?.monsters.find(m => m.id === action.monsterId);
      if (!monster) break;
      const pAtk = player.atk + (player.buffs?.atkBoost || 0);
      monster.hp -= Math.max(1, pAtk);
      if (monster.hp <= 0) {
        zone.monsters = zone.monsters.filter(m => m.id !== monster.id);
        if (monster.reward.atk) player.atk += monster.reward.atk;
        if (monster.reward.def) player.def += monster.reward.def;
        if (monster.reward.hp) { player.maxHp += monster.reward.hp; player.hp = Math.min(player.maxHp, player.hp + monster.reward.hp); }
        if (monster.effect && Math.random() < 0.3) applyStatusEffect(room, playerId, monster.effect);
        addLog(room, `⚔️ ${player.name} ${monster.name} 처치! ATK+${monster.reward.atk||0} DEF+${monster.reward.def||0}`, 'reward');
      } else {
        const dmg = Math.max(1, monster.atk - player.def);
        gs.pendingDamage[playerId] = (gs.pendingDamage[playerId]||0) + dmg;
        if (monster.effect && Math.random() < 0.5) applyStatusEffect(room, playerId, monster.effect);
        addLog(room, `⚔️ ${player.name} ${monster.name} 공격, 반격 ${dmg}`, 'combat');
      }
      break;
    }
    case 'interact': {
      const zone = gs.zones[player.zoneId];
      const gimmick = zone?.gimmicks.find(g => g.id === action.gimmickId && !g.activated);
      if (gimmick) { gimmick.pendingActivation = { playerId }; gimmick.revealed = true; addLog(room, `🔮 ${player.name} 기믹 상호작용 → 다음 턴 발동!`, 'info'); }
      break;
    }
    case 'hide': if (player.team==='citizens') { applyStatusEffect(room, playerId, 'invisible'); addLog(room, `👁️ ${player.name} 은신 (1턴)`, 'info'); } break;
    case 'rest': {
      player.hp = Math.min(player.maxHp, player.hp + 1);
      const z = gs.zones[player.zoneId]; if (z?.healBonus) player.hp = Math.min(player.maxHp, player.hp + z.healBonus);
      addLog(room, `💤 ${player.name} 휴식, 체력 회복`, 'heal'); break;
    }
    case 'heal': {
      if (player.role==='healer' && action.targetId) { const t = gs.players[action.targetId]; if (t&&t.isAlive) { t.hp=Math.min(t.maxHp,t.hp+2); addLog(room, `💚 ${player.name} → ${t.name} 치유+2`, 'heal'); } } break;
    }
    case 'ping': {
      if (player.pingBlocked) { addLog(room, `📍 ${player.name} 핑 차단됨`, 'warning'); break; }
      Object.values(gs.players).filter(p => p.isAlive && p.team===player.team && p.id!==playerId)
        .forEach(tp => sendToPlayer(room, tp.id, { type:'ping', from:player.name, fromId:playerId, zoneId:player.zoneId, zoneName:gs.zones[player.zoneId]?.name, message:action.message||'도움 요청!' }));
      addLog(room, `📍 ${player.name} 핑 전송`, 'info'); break;
    }
    case 'camera': {
      if (player.role==='mafia' && player.cameras.length < 3) { player.cameras.push({ zoneId:player.zoneId, turn:gs.turn }); addLog(room, `📹 마피아 카메라 설치`, 'info'); } break;
    }
    case 'suspect': {
      if (player.role==='mafia' && action.targetId) {
        const ex = player.suspects.find(s => s.playerId===action.targetId);
        if (ex) ex.level = Math.min(3, ex.level+1); else if (player.suspects.length<3) player.suspects.push({ playerId:action.targetId, level:1, turn:gs.turn });
      } break;
    }
    case 'attack': {
      if (!player.canFight && player.role!=='tanker' && player.role!=='healer' && player.role!=='mafia') break;
      const target = gs.players[action.targetId];
      if (!target || !target.isAlive || target.zoneId!==player.zoneId) break;
      const result = resolveCombat(room, playerId, action.targetId);
      if (result && result.damage > 0) {
        if (result.damage >= target.hp) { target.hp -= result.damage; killPlayer(room, action.targetId, `${player.name}의 공격`); }
        else if (result.damage >= target.hp * 0.7) { target.hp -= result.damage; addLog(room, `⚔️ ${player.name} → ${target.name} 강타 ${result.damage}!`, 'combat'); }
        else { gs.pendingDamage[action.targetId] = (gs.pendingDamage[action.targetId]||0)+result.damage; addLog(room, `⚔️ ${player.name} → ${target.name} 공격`, 'combat'); }
      } break;
    }
    case 'spy_debuff': {
      if (player.role!=='spy') break;
      const target = gs.players[action.targetId];
      switch (action.ability) {
        case 'deepen_suspicion': if (target&&target.isAlive) { target.atk=Math.max(1,target.atk-2); target.def=Math.max(0,target.def-2); addLog(room, `🟣 스파이 의심 심화: ${target.name} -2`, 'spy'); } break;
        case 'stat_crash': if (target&&target.isAlive) { target.atk=Math.max(1,target.atk-3); target.def=Math.max(0,target.def-3); addLog(room, `🟣 스파이 능력치 추락: ${target.name} -3`, 'spy'); } break;
        case 'damage_fake': if (target) sendToPlayer(room, action.targetId, { type:'fake_damage', damage:Math.floor(Math.random()*3)+1 }); addLog(room, `🟣 스파이 피해 조작`, 'spy'); break;
        case 'terrain_disable': if (target) { target.terrainDisabled=true; addLog(room, `🟣 스파이 지형 비활성화: ${target.name}`, 'spy'); } break;
        case 'team_split': Object.values(gs.players).filter(p=>p.team==='citizens').forEach(p=>{ p.pingBlocked=true; }); addLog(room, `🟣 스파이 핑 차단!`, 'spy'); break;
      } break;
    }
    case 'tribunal': {
      if (gs.tribunalActive || !action.targetId) break;
      const zone = player.zoneId;
      const sameCitizens = Object.values(gs.players).filter(p => p.isAlive && p.team==='citizens' && p.zoneId===zone);
      if (sameCitizens.length >= 3 && (gs.players[playerId]?.evidence||[]).length >= 3) {
        gs.tribunalActive = true; gs.tribunalTarget = action.targetId; gs.tribunalVotes = {};
        gs.tribunalEndTime = Date.now() + 60000;
        const tName = gs.players[action.targetId]?.name;
        addLog(room, `⚖️ 심판 의식! ${tName} 피의자 60초 투표!`, 'tribunal');
        broadcastToRoom(room, { type:'tribunal_start', targetId:action.targetId, targetName:tName, endTime:gs.tribunalEndTime });
        setTimeout(() => { if (room.gameState?.tribunalActive) resolveTribunal(room); }, 60000);
      } break;
    }
  }
}

function resolveTribunal(room) {
  const gs = room.gameState;
  if (!gs || !gs.tribunalActive) return;
  const votes = gs.tribunalVotes;
  const guilty = Object.values(votes).filter(v=>v==='guilty').length;
  const total  = Object.values(votes).length;
  const target = gs.players[gs.tribunalTarget];

  if (guilty > total / 2) {
    addLog(room, `⚖️ 유죄! ${target?.name} 처형!`, 'tribunal');
    if (target) { killPlayer(room, gs.tribunalTarget, '심판 의식'); addLog(room, target.team==='mafia' ? `✅ 정의 실현! ${target.name}은 마피아였습니다!` : `❌ 비극! ${target.name}은 무고했습니다...`, target.team==='mafia'?'victory':'danger'); }
  } else {
    addLog(room, `⚖️ 무죄! 심판 실패. 투표자 위치 노출!`, 'tribunal');
  }

  gs.tribunalActive = false; gs.tribunalTarget = null; gs.tribunalEndTime = null;
  broadcastToRoom(room, { type:'tribunal_end', result: guilty>total/2?'guilty':'innocent' });
  checkWinConditions(room);
}

// ===== MAIN TURN PROCESSING =====
function processActions(room) {
  const gs = room.gameState;
  if (!gs) return;
  gs.turnPhase = 'processing';

  // Reveal last turn's delayed damage
  gs.revealedDamage = { ...(gs.pendingDamage||{}) };
  gs.pendingDamage = {};
  for (const [pid, dmg] of Object.entries(gs.revealedDamage)) {
    const p = gs.players[pid];
    if (p && p.isAlive) { p.hp -= dmg; if (p.hp <= 0) killPlayer(room, pid, '지연된 전투 피해'); }
  }

  executeZoneClosures(room);

  for (const [pid, player] of Object.entries(gs.players)) {
    if (!player.isAlive || !player.pendingAction) continue;
    processPlayerAction(room, pid, player.pendingAction);
  }

  processStatusEffects(room);
  processZoneHazards(room);
  processPendingGimmicks(room);

  if (checkWinConditions(room)) return;
  scheduleZoneClosures(room);

  gs.turn++;
  gs.turnPhase = 'action';
  gs.turnEndTime = Date.now() + 120000;

  for (const player of Object.values(gs.players)) {
    if (player.isAlive) { player.turnDone = false; player.turnCancelled = false; player.pendingAction = null; }
    if (player.buffs) {
      if (player.buffs.atkMultiplierTurns > 0) { player.buffs.atkMultiplierTurns--; if (player.buffs.atkMultiplierTurns <= 0) player.buffs.atkMultiplier = 1; }
      if (player.buffs.lifeRegenTurns > 0) { player.hp = Math.min(player.maxHp, player.hp + player.buffs.lifeRegen); player.buffs.lifeRegenTurns--; }
    }
  }

  broadcastGameStateToAll(room);
  broadcastToRoom(room, { type:'new_turn', turn:gs.turn });
  startTurnTimer(room);
}

function startTurnTimer(room) {
  if (room.turnTimer) clearTimeout(room.turnTimer);
  room.turnTimer = setTimeout(() => {
    const gs = room.gameState;
    if (gs && gs.turnPhase === 'action') {
      Object.values(gs.players).forEach(p => {
        if (p.isAlive && !p.turnDone) { p.turnDone = true; p.pendingAction = { type:'skip' }; addLog(room, `⏰ ${p.name} 자동 스킵`, 'info'); }
      });
      processActions(room);
    }
  }, 120000);
}

// ===== WEBSOCKET =====
wss.on('connection', (ws) => {
  const clientId = generateId();
  clients.set(ws, { id: clientId, name: null, roomCode: null });

  ws.send(JSON.stringify({ type: 'connected', id: clientId }));

  ws.on('message', (rawMsg) => {
    let msg;
    try { msg = JSON.parse(rawMsg); } catch { return; }

    const client = clients.get(ws);
    if (!client) return;

    switch (msg.type) {

      // ─── 방 생성 ───────────────────────────────────────────────────────
      case 'create_room': {
        const name = (msg.name || 'Player1').slice(0, 20);
        client.name = name;

        const room = createRoom(ws, clientId, name);
        client.roomCode = room.code;

        const origin = (msg.origin || '').replace(/\/$/, '');
        ws.send(JSON.stringify({
          type:      'room_created',
          code:      room.code,
          id:        clientId,
          name,
          isHost:    true,
          inviteUrl: `${origin}/?room=${room.code}`
        }));

        broadcastToRoom(room, { type: 'lobby_update', players: getLobbyState(room), code: room.code });
        break;
      }

      // ─── 방 참가 ───────────────────────────────────────────────────────
      case 'join_room': {
        const name = (msg.name || `Player`).slice(0, 20);
        const code = (msg.code || '').toUpperCase().trim();
        client.name = name;

        if (!code) { ws.send(JSON.stringify({ type:'error', msg:'방 코드를 입력하세요.' })); return; }

        const room = rooms.get(code);
        if (!room) { ws.send(JSON.stringify({ type:'error', msg:`방 코드 "${code}"를 찾을 수 없습니다.` })); return; }

        // 재접속 처리 (기존 ID)
        const existingId = msg.existingId;
        if (existingId && room.lobbyPlayers.has(existingId)) {
          const ep = room.lobbyPlayers.get(existingId);
          ep.ws = ws;
          client.id = existingId;
          client.roomCode = code;

          ws.send(JSON.stringify({ type:'rejoined', id:existingId, name:ep.name, isHost:ep.isHost, code }));

          const gs = room.gameState;
          if (gs && gs.phase !== 'lobby') {
            ws.send(JSON.stringify({ type:'game_state', state: getPublicGameState(room, existingId) }));
            if (gs.phase === 'playing') ws.send(JSON.stringify({ type:'game_started', turn:gs.turn }));
          } else {
            broadcastToRoom(room, { type:'lobby_update', players: getLobbyState(room), code });
          }
          return;
        }

        if (room.lobbyPlayers.size >= 10) { ws.send(JSON.stringify({ type:'error', msg:'최대 10명까지 참가 가능합니다.' })); return; }

        const isHost = room.lobbyPlayers.size === 0;
        room.lobbyPlayers.set(clientId, { id:clientId, name, ready:false, isHost, ws });
        client.roomCode = code;

        // 게임 진행 중이면 관전자로
        if (room.gameState && room.gameState.phase !== 'lobby') {
          ws.send(JSON.stringify({ type:'spectator_join', code }));
          ws.send(JSON.stringify({ type:'game_state', state: getPublicGameState(room, clientId) }));
          return;
        }

        broadcastToRoom(room, { type:'lobby_update', players: getLobbyState(room), code });
        ws.send(JSON.stringify({ type:'joined_room', id:clientId, name, isHost, code }));
        break;
      }

      // ─── (하위호환) join_lobby → join_room 처리 ───────────────────────
      case 'join_lobby': {
        const name = (msg.name || 'Player').slice(0, 20);
        const code = (msg.code || '').toUpperCase().trim();
        client.name = name;

        // 기존 세션 재접속
        if (msg.existingId && code) {
          const room = rooms.get(code);
          if (room && room.lobbyPlayers.has(msg.existingId)) {
            const ep = room.lobbyPlayers.get(msg.existingId);
            ep.ws = ws; client.id = msg.existingId; client.roomCode = code;
            ws.send(JSON.stringify({ type:'rejoined', id:msg.existingId, name:ep.name, isHost:ep.isHost, code }));
            const gs = room.gameState;
            if (gs && gs.phase !== 'lobby') {
              ws.send(JSON.stringify({ type:'game_state', state: getPublicGameState(room, msg.existingId) }));
              if (gs.phase === 'playing') ws.send(JSON.stringify({ type:'game_started', turn:gs.turn }));
            }
            return;
          }
        }

        if (!code) { ws.send(JSON.stringify({ type:'error', msg:'방 코드가 필요합니다.' })); return; }
        // fall through to join_room logic
        const jr = rooms.get(code);
        if (!jr) { ws.send(JSON.stringify({ type:'error', msg:`방 "${code}"을 찾을 수 없습니다.` })); return; }
        if (jr.lobbyPlayers.size >= 10) { ws.send(JSON.stringify({ type:'error', msg:'방이 꽉 찼습니다.' })); return; }
        const isHostFb = jr.lobbyPlayers.size === 0;
        jr.lobbyPlayers.set(clientId, { id:clientId, name, ready:false, isHost:isHostFb, ws });
        client.roomCode = code;
        if (jr.gameState && jr.gameState.phase !== 'lobby') {
          ws.send(JSON.stringify({ type:'spectator_join', code }));
          ws.send(JSON.stringify({ type:'game_state', state: getPublicGameState(jr, clientId) }));
          return;
        }
        broadcastToRoom(jr, { type:'lobby_update', players: getLobbyState(jr), code });
        ws.send(JSON.stringify({ type:'joined_room', id:clientId, name, isHost:isHostFb, code }));
        break;
      }

      // ─── 이후 메시지는 모두 방이 있어야 처리 ─────────────────────────
      default: {
        const room = getRoomForClient(ws);
        if (!room) { ws.send(JSON.stringify({ type:'error', msg:'방에 참가하지 않았습니다.' })); return; }
        const playerId = client.id;

        handleRoomMessage(ws, client, room, playerId, msg);
        break;
      }
    }
  });

  ws.on('close', () => {
    const client = clients.get(ws);
    if (!client) return;
    const room = client.roomCode ? rooms.get(client.roomCode) : null;
    if (room) {
      const gs = room.gameState;
      if (gs && gs.players[client.id]) addLog(room, `📤 ${gs.players[client.id].name} 연결 끊김`, 'info');
      broadcastToRoom(room, { type:'lobby_update', players: getLobbyState(room), code: room.code });
    }
    clients.delete(ws);
  });

  ws.on('error', (err) => { console.error('WS error:', err.message); });
});

function getRoomForClient(ws) {
  const c = clients.get(ws);
  return c && c.roomCode ? rooms.get(c.roomCode) : null;
}

function handleRoomMessage(ws, client, room, playerId, msg) {
  const gs = room.gameState;

  switch (msg.type) {
    case 'ready_toggle': {
      const lp = room.lobbyPlayers.get(playerId);
      if (lp) { lp.ready = !lp.ready; broadcastToRoom(room, { type:'lobby_update', players: getLobbyState(room), code: room.code }); }
      break;
    }

    case 'lobby_chat': {
      const lp = room.lobbyPlayers.get(playerId);
      const chatMsg = { type:'lobby_chat', from: lp?.name || client.name, msg:(msg.msg||'').slice(0,200), time:Date.now() };
      room.chatLog.push(chatMsg);
      broadcastToRoom(room, chatMsg);
      break;
    }

    case 'start_game': {
      const lp = room.lobbyPlayers.get(playerId);
      if (!lp?.isHost) { ws.send(JSON.stringify({ type:'error', msg:'호스트만 게임을 시작할 수 있습니다.' })); return; }
      if (room.lobbyPlayers.size < 2) { ws.send(JSON.stringify({ type:'error', msg:'최소 2명이 필요합니다.' })); return; }

      initGameState(room);
      room.gameState.phase = 'role_reveal';

      for (const [pid, p] of Object.entries(room.gameState.players)) {
        const cfg = ROLE_CONFIGS[p.role];
        sendToPlayer(room, pid, { type:'role_reveal', role:p.role, roleName:cfg.name, color:cfg.color, emoji:cfg.emoji, team:p.team });
      }
      broadcastToRoom(room, { type:'game_starting' });

      setTimeout(() => {
        if (!room.gameState) return;
        room.gameState.phase = 'playing';
        room.gameState.turnEndTime = Date.now() + 120000;
        broadcastGameStateToAll(room);
        broadcastToRoom(room, { type:'game_started', turn:1 });
        scheduleZoneClosures(room);
        startTurnTimer(room);
      }, 5000);
      break;
    }

    case 'submit_action': {
      if (!gs || gs.phase !== 'playing') return;
      const player = gs.players[playerId];
      if (!player || !player.isAlive || player.isSpectator) return;

      player.pendingAction = msg.action; player.turnDone = true; player.turnCancelled = false;
      addLog(room, `✅ ${player.name} 행동 선택`, 'info');

      const done = Object.values(gs.players).filter(p=>p.isAlive && p.turnDone).length;
      const alive = Object.values(gs.players).filter(p=>p.isAlive).length;
      broadcastToRoom(room, { type:'turn_progress', doneCount:done, aliveCount:alive, playerId, playerName:player.name });

      if (done >= alive) { clearTimeout(room.turnTimer); setTimeout(() => processActions(room), 1000); }
      ws.send(JSON.stringify({ type:'action_submitted', canCancel:true }));
      break;
    }

    case 'cancel_action': {
      if (!gs || gs.phase !== 'playing') return;
      const player = gs.players[playerId];
      if (!player || !player.isAlive) return;
      if (player.turnDone) {
        player.pendingAction = null; player.turnDone = false; player.turnCancelled = true;
        const done = Object.values(gs.players).filter(p=>p.isAlive && p.turnDone).length;
        const alive = Object.values(gs.players).filter(p=>p.isAlive).length;
        broadcastToRoom(room, { type:'turn_progress', doneCount:done, aliveCount:alive });
        ws.send(JSON.stringify({ type:'action_cancelled' }));
      }
      break;
    }

    case 'tribunal_vote': {
      if (!gs || !gs.tribunalActive) return;
      const player = gs.players[playerId];
      if (!player || !player.isAlive || player.team !== 'citizens') return;
      gs.tribunalVotes[playerId] = msg.vote;
      const total = Object.values(gs.players).filter(p=>p.isAlive && p.team==='citizens').length;
      broadcastToRoom(room, { type:'tribunal_vote_update', votes: Object.keys(gs.tribunalVotes).length, total });
      if (Object.keys(gs.tribunalVotes).length >= total) resolveTribunal(room);
      break;
    }

    case 'add_evidence': {
      if (!gs) return;
      const player = gs.players[playerId];
      if (!player || !player.isAlive) return;
      const types = ['의심스러운 움직임','야간 활동','동맹 신호','회피 행동','정보 유출','의도적 타겟팅'];
      const emojis = ['🐾','🌙','🤝','➡️','📄','🏹'];
      const idx = Math.floor(Math.random() * types.length);
      player.evidence.push({ id:generateId(), type:types[idx], emoji:emojis[idx], targetId:msg.targetId, turn:gs.turn });
      ws.send(JSON.stringify({ type:'evidence_added', evidence:player.evidence, count:player.evidence.length }));
      break;
    }

    case 'team_chat': {
      if (!gs) return;
      const player = gs.players[playerId];
      if (!player) return;
      const chatMsg = { type:'team_chat', from:player.name, fromId:playerId, msg:(msg.msg||'').slice(0,200), team:player.team, isSpectator:player.isDead, time:Date.now() };
      for (const [id, p] of room.lobbyPlayers) {
        const tp = gs.players[id];
        if (tp && (tp.team===player.team || tp.isDead) && p.ws && p.ws.readyState === WebSocket.OPEN) p.ws.send(JSON.stringify(chatMsg));
      }
      break;
    }

    case 'request_state': {
      ws.send(JSON.stringify({ type:'game_state', state: getPublicGameState(room, playerId) }));
      break;
    }

    case 'restart_game': {
      const lp = room.lobbyPlayers.get(playerId);
      if (!lp?.isHost) return;
      if (room.turnTimer) clearTimeout(room.turnTimer);
      room.gameState = null;
      for (const p of room.lobbyPlayers.values()) p.ready = false;
      broadcastToRoom(room, { type:'game_restart', players: getLobbyState(room), code: room.code });
      break;
    }
  }
}

// ─── HTTP API ─────────────────────────────────────────────────────────────────
// 방 상태 확인 (초대 링크에서 미리보기용)
app.get('/api/room/:code', (req, res) => {
  const room = rooms.get(req.params.code.toUpperCase());
  if (!room) return res.json({ exists: false });
  res.json({
    exists: true,
    code: room.code,
    players: room.lobbyPlayers.size,
    maxPlayers: 10,
    phase: room.gameState?.phase || 'lobby'
  });
});

server.listen(PORT, () => {
  console.log(`🏰 MRPG Shadow Land Server running on port ${PORT}`);
});

module.exports = { app, server };
