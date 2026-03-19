/* ===== Map System (map.js) ===== */

const ZONE_GRADIENTS = [
  'linear-gradient(135deg,#8B7355,#DAA520)',
  'linear-gradient(135deg,#0d1b0d,#1a3a1a)',
  'linear-gradient(135deg,#696969,#A9A9A9)',
  'linear-gradient(135deg,#1a1a3e,#4B0082)',
  'linear-gradient(135deg,#1a2d0d,#3d6b1a)',
  'linear-gradient(135deg,#3d2b1f,#7a5540)',
  'linear-gradient(135deg,#5C0000,#cc3300)',
  'linear-gradient(135deg,#5a4000,#c4a35a)',
  'linear-gradient(135deg,#2d1a0d,#5c3d1e)',
  'linear-gradient(135deg,#1a3d5c,#4a9fd4)',
  'linear-gradient(135deg,#8B6914,#d4b04a)',
  'linear-gradient(135deg,#0d0520,#2d1054)',
  'linear-gradient(135deg,#1a1a1a,#3d3d3d)',
  'linear-gradient(135deg,#0d2d45,#1a6080)',
  'linear-gradient(135deg,#3d3d3d,#7a7a7a)',
  'linear-gradient(135deg,#0d0d3d,#2a2a7a)',
  'linear-gradient(135deg,#3d0d00,#8B2500)',
  'linear-gradient(135deg,#0a2040,#0d5c8b)',
  'linear-gradient(135deg,#1a1a3d,#4d3d6b)',
  'linear-gradient(135deg,#0d2050,#1a5aad)'
];

const ZONE_ICONS = [
  '🌾', '🌲', '⛰️', '💎', '🌿', '🏚️', '🌋', '🏛️', '⛏️', '❄️',
  '🌵', '🏰', '⚰️', '🌊', '🗻', '📚', '☣️', '🐠', '👻', '☁️'
];

let selectedZoneId = null;
let mapGameState = null;
let myMapId = null;
let isMoveOverlayOpen = false;

function initMap(gameState, myId) {
  mapGameState = gameState;
  myMapId = myId;
  renderMap(false);
}

function updateMap(gameState) {
  mapGameState = gameState;
  renderMap(false);
}

function renderMap(forMove) {
  if (!mapGameState) return;
  
  const gridId = forMove ? 'moveMapGrid' : 'mapGrid';
  const grid = document.getElementById(gridId);
  if (!grid) return;
  
  grid.innerHTML = '';
  
  const myPlayer = mapGameState.players ? mapGameState.players[myMapId] : null;
  const myZone = myPlayer ? myPlayer.zoneId : -1;
  const isMafia = myPlayer && myPlayer.role === 'mafia';
  const isSpectator = !myPlayer || myPlayer.isDead;
  
  for (let i = 0; i < 20; i++) {
    const zone = mapGameState.zones ? mapGameState.zones[i] : null;
    if (!zone) continue;
    
    const cell = document.createElement('div');
    cell.className = 'zone-cell';
    cell.dataset.zone = i;
    cell.style.setProperty('--zone-gradient', ZONE_GRADIENTS[i]);
    
    // State classes
    if (zone.closed) cell.classList.add('closed');
    if (zone.closingWarning) cell.classList.add('closing-warning');
    if (i === myZone && !forMove) cell.classList.add('current-zone');
    if (forMove && !zone.closed) cell.classList.add('moveable');
    if (forMove && i === myZone) cell.classList.remove('moveable');
    
    // Get players in this zone
    const playersInZone = mapGameState.players
      ? Object.values(mapGameState.players).filter(p => p.zoneId === i)
      : [];
    
    // Build content
    const inner = document.createElement('div');
    inner.className = 'zone-inner';
    
    if (zone.closed) {
      inner.innerHTML = `
        <div class="zone-name" style="font-size:0.55rem;">🔴 ${zone.name}</div>
        <div class="zone-closed-text">폐쇄</div>
      `;
    } else {
      // Zone name
      const nameDiv = document.createElement('div');
      nameDiv.className = 'zone-name';
      nameDiv.textContent = `${ZONE_ICONS[i]} ${zone.name}`;
      inner.appendChild(nameDiv);
      
      // Zone icons (monsters, gimmicks)
      const iconsDiv = document.createElement('div');
      iconsDiv.className = 'zone-icons';
      
      // Monsters
      if (zone.monsters && zone.monsters.length > 0) {
        zone.monsters.slice(0, 3).forEach(m => {
          const span = document.createElement('span');
          span.className = 'zone-icon';
          span.textContent = m.emoji || '👾';
          span.title = `${m.name} (HP: ${m.hp})`;
          iconsDiv.appendChild(span);
        });
        if (zone.monsters.length > 3) {
          const more = document.createElement('span');
          more.className = 'zone-icon';
          more.style.color = '#888';
          more.textContent = `+${zone.monsters.length - 3}`;
          iconsDiv.appendChild(more);
        }
      }
      
      // Gimmicks (hidden)
      if (zone.gimmicks) {
        zone.gimmicks.filter(g => !g.activated).slice(0, 2).forEach(g => {
          const span = document.createElement('span');
          span.className = 'zone-icon';
          span.textContent = g.revealed ? g.emoji : '❓';
          span.title = g.revealed ? g.name : '???';
          iconsDiv.appendChild(span);
        });
      }
      
      inner.appendChild(iconsDiv);
      
      // Mafia camera
      if (isMafia && myPlayer.cameras) {
        const cam = myPlayer.cameras.find(c => c.zoneId === i);
        if (cam) {
          const camIcon = document.createElement('div');
          camIcon.className = 'camera-icon';
          camIcon.textContent = '📹';
          camIcon.title = '감시 카메라';
          inner.appendChild(camIcon);
        }
      }
    }
    
    // Player avatars
    const avatarsDiv = document.createElement('div');
    avatarsDiv.className = 'zone-players';
    
    playersInZone.forEach(p => {
      const avatar = document.createElement('div');
      avatar.className = 'player-avatar' + (p.id === myMapId ? ' self' : '');
      avatar.style.borderColor = p.color || '#888';
      avatar.style.background = (p.color || '#888') + '33';
      
      if (p.isDead) {
        avatar.innerHTML = `<div class="dead-overlay">💀</div>`;
        avatar.style.opacity = '0.6';
      } else {
        // Show emoji or first letter
        avatar.textContent = p.emoji || p.name.charAt(0);
        
        // Threat indicator (for enemies in same zone)
        if (!isSpectator && myPlayer && !p.isDead && p.id !== myMapId && p.zoneId === myZone && myZone === i) {
          const myAtk = myPlayer.atk || 3;
          const myDef = myPlayer.def || 2;
          const myHp = myPlayer.hp || 4;
          
          const threat = document.createElement('div');
          threat.className = 'threat-indicator';
          
          // Simple threat calculation based on hp ratio
          const winChance = calculateWinChance(myPlayer, p);
          if (winChance >= 0.6) threat.style.background = '#2dc653';
          else if (winChance >= 0.4) threat.style.background = '#f4d03f';
          else threat.style.background = '#e63946';
          
          avatar.appendChild(threat);
        }
      }
      
      avatar.title = p.name + (p.role && p.role !== '???' ? ` (${p.role})` : '');
      
      if (!forMove && p.id !== myMapId && !p.isDead) {
        avatar.onclick = (e) => {
          e.stopPropagation();
          onPlayerAvatarClick(p);
        };
      }
      
      avatarsDiv.appendChild(avatar);
    });
    
    inner.appendChild(avatarsDiv);
    cell.appendChild(inner);
    
    // Click handler
    if (!zone.closed) {
      if (forMove) {
        cell.onclick = () => selectMoveTarget(i);
      } else {
        cell.onclick = () => onZoneClick(i);
      }
    }
    
    grid.appendChild(cell);
  }
}

function calculateWinChance(me, enemy) {
  const myAtk = me.atk || 3;
  const myDef = me.def || 2;
  const myHp = me.hp || 4;
  
  // We don't always know enemy stats (shown as ?)
  // Use a heuristic
  const enemyAtk = 5; // assume worst
  const enemyDef = 3;
  const enemyHp = 6;
  
  const dmgToEnemy = Math.max(1, myAtk - enemyDef);
  const dmgToMe = Math.max(1, enemyAtk - myDef);
  
  const turnsToKillEnemy = Math.ceil(enemyHp / dmgToEnemy);
  const turnsToKillMe = Math.ceil(myHp / dmgToMe);
  
  if (turnsToKillMe <= 0) return 0;
  if (turnsToKillEnemy <= 0) return 1;
  
  // Simple ratio
  const ratio = turnsToKillMe / (turnsToKillMe + turnsToKillEnemy);
  return ratio;
}

function onZoneClick(zoneId) {
  if (!mapGameState) return;
  
  const zone = mapGameState.zones[zoneId];
  if (!zone || zone.closed) return;
  
  // Update zone background
  updateZoneBackground(zoneId);
  
  // Update current zone info in panel
  updateZoneInfoPanel(zoneId);
  
  // Highlight selected zone
  document.querySelectorAll('.zone-cell').forEach(el => el.classList.remove('selected'));
  const cell = document.querySelector(`.zone-cell[data-zone="${zoneId}"]`);
  if (cell) cell.classList.add('selected');
  
  selectedZoneId = zoneId;
}

function updateZoneBackground(zoneId) {
  const zoneBg = document.getElementById('zoneBg');
  if (!zoneBg) return;
  
  const gradient = ZONE_GRADIENTS[zoneId] || 'linear-gradient(135deg, #1a1a2e, #2d2d4a)';
  zoneBg.style.background = gradient;
  zoneBg.style.opacity = '0.25';
}

function updateZoneInfoPanel(zoneId) {
  if (!mapGameState) return;
  
  const zone = mapGameState.zones[zoneId];
  if (!zone) return;
  
  const nameEl = document.getElementById('czName');
  const descEl = document.getElementById('czDesc');
  const bonusEl = document.getElementById('czBonus');
  const monstersEl = document.getElementById('czMonsters');
  const gimmicksEl = document.getElementById('czGimmicks');
  const playersEl = document.getElementById('czPlayers');
  
  if (nameEl) nameEl.textContent = `${ZONE_ICONS[zoneId]} ${zone.name}`;
  if (descEl) descEl.textContent = zone.desc || '';
  
  // Bonuses
  if (bonusEl) {
    bonusEl.innerHTML = '';
    if (zone.defBonus > 0) {
      const b = document.createElement('span');
      b.className = 'cz-bonus-badge';
      b.textContent = `🛡️ DEF+${zone.defBonus}`;
      bonusEl.appendChild(b);
    }
    if (zone.atkBonus > 0) {
      const b = document.createElement('span');
      b.className = 'cz-bonus-badge';
      b.textContent = `⚔️ ATK+${zone.atkBonus}`;
      bonusEl.appendChild(b);
    }
    if (zone.healBonus > 0) {
      const b = document.createElement('span');
      b.className = 'cz-bonus-badge';
      b.textContent = `💚 회복+${zone.healBonus}`;
      bonusEl.appendChild(b);
    }
    if (zone.hazard) {
      const hazardNames = {
        poison: '☠️ 독 위험', burn: '🔥 화상 위험', freeze: '❄️ 빙결 위험',
        curse: '💀 저주 위험', toxic: '☣️ 독성화염'
      };
      const b = document.createElement('span');
      b.className = 'cz-bonus-badge';
      b.style.borderColor = 'rgba(230,57,70,0.4)';
      b.style.color = '#e63946';
      b.textContent = hazardNames[zone.hazard] || zone.hazard;
      bonusEl.appendChild(b);
    }
    if (zone.closingWarning) {
      const b = document.createElement('span');
      b.className = 'cz-bonus-badge';
      b.style.color = '#e63946';
      b.style.borderColor = 'rgba(230,57,70,0.5)';
      b.style.animation = 'warningPulse 0.8s ease infinite';
      b.textContent = '⚠️ 폐쇄 예정!';
      bonusEl.appendChild(b);
    }
  }
  
  // Monsters
  if (monstersEl) {
    monstersEl.innerHTML = '';
    if (zone.monsters && zone.monsters.length > 0) {
      const label = document.createElement('div');
      label.className = 'cz-label';
      label.textContent = '👾 몬스터';
      monstersEl.appendChild(label);
      
      zone.monsters.forEach(m => {
        const el = document.createElement('div');
        el.className = 'mini-monster';
        el.innerHTML = `${m.emoji} <span>${m.name}</span> <span style="color:#e63946">HP:${m.hp}</span>`;
        el.onclick = () => showHuntModal(m, zoneId);
        monstersEl.appendChild(el);
      });
    }
  }
  
  // Gimmicks
  if (gimmicksEl) {
    gimmicksEl.innerHTML = '';
    const activeGimmicks = zone.gimmicks ? zone.gimmicks.filter(g => !g.activated) : [];
    if (activeGimmicks.length > 0) {
      const label = document.createElement('div');
      label.className = 'cz-label';
      label.textContent = '🔮 기믹';
      gimmicksEl.appendChild(label);
      
      activeGimmicks.forEach(g => {
        const el = document.createElement('div');
        el.className = 'mini-gimmick' + (g.revealed ? '' : ' hidden');
        el.innerHTML = `${g.emoji} <span>${g.name}</span>`;
        el.title = g.revealed ? g.desc : '상호작용하면 다음 턴에 효과 발동!';
        el.onclick = () => showGimmickInteract(g, zoneId);
        gimmicksEl.appendChild(el);
      });
    }
  }
  
  // Players in zone
  if (playersEl) {
    playersEl.innerHTML = '';
    const zPlayers = mapGameState.players
      ? Object.values(mapGameState.players).filter(p => p.zoneId === zoneId)
      : [];
    
    if (zPlayers.length > 0) {
      const label = document.createElement('div');
      label.className = 'cz-label';
      label.textContent = '👤 이 구역 플레이어';
      playersEl.appendChild(label);
      
      zPlayers.forEach(p => {
        const row = document.createElement('div');
        row.className = 'cz-player-row';
        row.innerHTML = `
          <div class="cz-player-dot" style="background:${p.color || '#888'};border:1.5px solid ${p.color || '#888'};"></div>
          <span style="font-weight:600;">${escapeHtmlInMap(p.name)}</span>
          ${p.isDead ? '<span style="color:#e63946;font-size:0.7rem;">💀</span>' : ''}
          ${p.id === myMapId ? '<span style="color:#888;font-size:0.65rem;">(나)</span>' : ''}
        `;
        playersEl.appendChild(row);
      });
    }
  }
}

function escapeHtmlInMap(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

function openMoveOverlay() {
  isMoveOverlayOpen = true;
  const overlay = document.getElementById('moveOverlay');
  if (overlay) {
    overlay.style.display = 'flex';
    renderMap(true);
  }
}

function closeMoveOverlay() {
  isMoveOverlayOpen = false;
  const overlay = document.getElementById('moveOverlay');
  if (overlay) overlay.style.display = 'none';
}

function selectMoveTarget(zoneId) {
  // Called when player selects a zone to move to
  if (!mapGameState) return;
  
  const zone = mapGameState.zones[zoneId];
  if (!zone || zone.closed) return;
  
  const myPlayer = mapGameState.players ? mapGameState.players[myMapId] : null;
  if (!myPlayer || myPlayer.zoneId === zoneId) {
    closeMoveOverlay();
    return;
  }
  
  // Set the action
  if (typeof setPendingAction === 'function') {
    setPendingAction({
      type: 'move',
      zoneId: zoneId,
      zoneName: zone.name
    });
  }
  
  closeMoveOverlay();
  
  // Update zone info panel
  updateZoneInfoPanel(myPlayer.zoneId);
}

function showHuntModal(monster, zoneId) {
  // Open combat modal for hunting
  if (typeof openHuntModal === 'function') {
    openHuntModal(monster, zoneId);
  }
}

function showGimmickInteract(gimmick, zoneId) {
  // Select interact action with this gimmick
  if (typeof setPendingAction === 'function') {
    setPendingAction({
      type: 'interact',
      gimmickId: gimmick.id,
      gimmickName: gimmick.name
    });
    
    // Show toast
    showEventToast(`🔮 기믹 선택: ${gimmick.name} (다음 턴에 효과 발동!)`, 'gold');
  }
}

// Get my current zone
function getMyZone() {
  if (!mapGameState || !myMapId) return null;
  const me = mapGameState.players[myMapId];
  return me ? me.zoneId : null;
}
