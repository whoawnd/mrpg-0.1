/* ===== Main Game Logic (game.js) ===== */

let gameState = null;
let myId = null;
let myRole = null;
let myTeam = null;
let pendingAction = null;
let turnSubmitted = false;
let turnTimer = null;
let isSpectator = false;

const ROLE_CONFIGS = {
  citizen: { name: '시민', emoji: '🔵', color: '#3498db', team: 'citizens' },
  tanker: { name: '탱커', emoji: '🟦', color: '#17a589', team: 'citizens' },
  healer: { name: '힐러', emoji: '🟩', color: '#2dc653', team: 'citizens' },
  mafia: { name: '마피아', emoji: '🔴', color: '#e63946', team: 'mafia' },
  spy: { name: '스파이', emoji: '🟣', color: '#9b59b6', team: 'mafia' }
};

// ===== INIT =====
window.addEventListener('load', () => {
  const urlParams = new URLSearchParams(window.location.search);
  myId = urlParams.get('id') || sessionStorage.getItem('playerId');
  const savedName = sessionStorage.getItem('playerName');
  const savedRoom = urlParams.get('room') || sessionStorage.getItem('roomCode');

  if (!myId || !savedRoom) {
    window.location.href = '/';
    return;
  }

  gameWS.connect(() => {
    // 기존 방에 재접속 (방 코드 + 기존 ID 사용)
    gameWS.send({
      type: 'join_room',
      name: savedName || 'Player',
      code: savedRoom,
      existingId: myId
    });
  });

  setupWSHandlers();
  setupKeyboardHandlers();

  const chatInput = document.getElementById('gameChatInput');
  if (chatInput) {
    chatInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') sendTeamChat();
    });
  }
});

function setupWSHandlers() {
  gameWS.on('connected', () => {
    gameWS.send({ type: 'request_state' });
  });
  
  gameWS.on('role_reveal', (msg) => {
    showRoleReveal(msg);
  });
  
  gameWS.on('game_started', (msg) => {
    hideRoleReveal();
    const layout = document.getElementById('gameLayout');
    if (layout) layout.style.display = 'flex';
    
    showNewTurnAnimation(1);
    startTurnTimer(120);
  });
  
  gameWS.on('game_state', (msg) => {
    if (!msg.state) return;
    gameState = msg.state;
    myId = msg.state.selfId || myId;
    
    const me = gameState.players[myId];
    isSpectator = !me || me.isDead;
    
    if (me && !myRole) {
      myRole = me.role;
      myTeam = me.team;
    }
    
    // Show game layout
    const layout = document.getElementById('gameLayout');
    if (layout) layout.style.display = 'flex';
    
    // Hide role reveal if showing
    hideRoleReveal();
    
    updateAllUI();
  });
  
  gameWS.on('new_turn', (msg) => {
    turnSubmitted = false;
    pendingAction = null;
    
    updateTurnButton(false);
    showNewTurnAnimation(msg.turn);
    startTurnTimer(120);
    
    // Show revealed damage
    if (gameState && gameState.revealedDamage) {
      for (const [pid, dmg] of Object.entries(gameState.revealedDamage)) {
        const p = gameState.players[pid];
        if (p && dmg > 0) {
          showDamageOnZone(p.zoneId, dmg, 'dmg');
          if (pid === myId) {
            flashScreen('#e63946', 400);
            showEventToast(`💥 피해 ${dmg} 공개!`, 'danger');
          }
        }
      }
    }
    
    updateAllUI();
  });
  
  gameWS.on('turn_progress', (msg) => {
    updateTurnProgress(msg.doneCount, msg.aliveCount);
    
    if (msg.playerId && msg.playerName && msg.playerId !== myId) {
      // Show subtle notification
    }
  });
  
  gameWS.on('action_submitted', (msg) => {
    turnSubmitted = true;
    updateTurnButton(true);
    
    // Show cancel button
    if (msg.canCancel) {
      const cancelBtn = document.getElementById('btnTurnCancel');
      if (cancelBtn) cancelBtn.style.display = 'block';
      
      // Auto-hide cancel button after 10 seconds
      setTimeout(() => {
        if (turnSubmitted) {
          if (cancelBtn) cancelBtn.style.display = 'none';
        }
      }, 10000);
    }
  });
  
  gameWS.on('action_cancelled', () => {
    turnSubmitted = false;
    pendingAction = null;
    updateTurnButton(false);
    
    const cancelBtn = document.getElementById('btnTurnCancel');
    if (cancelBtn) cancelBtn.style.display = 'none';
    
    showEventToast('↩️ 턴 완료가 취소되었습니다.', 'info');
    renderActions();
  });
  
  gameWS.on('player_died', (msg) => {
    flashScreen('#e63946', 600);
    showEventToast(`💀 ${msg.playerName}이(가) ${msg.cause}으로 사망!`, 'death');
    addEventLogEntry(`💀 ${msg.playerName}이 사망! (원인: ${msg.cause})`, 'death');
    
    if (msg.playerId === myId) {
      // I died
      isSpectator = true;
      const spectatorBanner = document.getElementById('spectatorBanner');
      if (spectatorBanner) spectatorBanner.style.display = 'block';
      showEventToast('💀 당신이 사망했습니다. 관전 모드로 전환됩니다.', 'death');
      
      // Update info panel
      const actionsSection = document.getElementById('actionsSection');
      if (actionsSection) actionsSection.style.opacity = '0.4';
    }
    
    playDeathEffect(msg.zoneId);
    
    if (gameState) {
      updateAllUI();
    }
  });
  
  gameWS.on('zone_closed', (msg) => {
    const zones = msg.zones || [];
    if (!gameState) return;
    
    const zoneNames = zones.map(zid => {
      return gameState.zones[zid] ? gameState.zones[zid].name : `구역 ${zid}`;
    });
    
    playZoneClosureEffect(zones, zoneNames);
    addEventLogEntry(`🔴 ${zoneNames.join(', ')} 폐쇄!`, 'danger');
  });
  
  gameWS.on('game_over', (msg) => {
    if (turnTimer) clearInterval(turnTimer);
    showGameOver(msg.state || gameState);
  });
  
  gameWS.on('ping', (msg) => {
    showPingNotification(msg.from, msg.zoneName, msg.message);
    addEventLogEntry(`📍 ${msg.from}이 핑: ${msg.zoneName}`, 'info');
  });
  
  gameWS.on('team_chat', (msg) => {
    addTeamChatMessage(msg);
  });
  
  gameWS.on('tribunal_start', (msg) => {
    openTribunalModal(msg.targetId, msg.targetName, msg.endTime);
    addEventLogEntry(`⚖️ 심판 의식: ${msg.targetName}`, 'tribunal');
    flashScreen('#c4a35a', 500);
  });
  
  gameWS.on('tribunal_end', (msg) => {
    closeTribunalModal();
    const result = msg.result === 'guilty' ? '유죄 - 처형!' : '무죄 - 실패!';
    addEventLogEntry(`⚖️ 심판 결과: ${result}`, 'tribunal');
    showEventToast(`⚖️ 심판 결과: ${result}`, 'gold');
  });
  
  gameWS.on('tribunal_vote_update', (msg) => {
    const voteEl = document.getElementById('tbVoteCount');
    if (voteEl) voteEl.textContent = `${msg.votes}/${msg.total}명 투표`;
  });
  
  gameWS.on('fake_damage', (msg) => {
    showFakeDamage(msg.damage);
  });
  
  gameWS.on('evidence_added', (msg) => {
    updateEvidenceUI(msg.evidence);
  });
  
  gameWS.on('spectator_join', () => {
    isSpectator = true;
    const banner = document.getElementById('spectatorBanner');
    if (banner) banner.style.display = 'block';
    gameWS.send({ type: 'request_state' });
  });
  
  gameWS.on('disconnected', () => {
    showEventToast('⚠️ 연결이 끊어졌습니다. 재연결 중...', 'info');
  });
}

function setupKeyboardHandlers() {
  document.addEventListener('keydown', (e) => {
    // ESC closes overlays
    if (e.key === 'Escape') {
      closeMoveOverlay();
      closeCombatModal();
      closeTargetModal();
    }
    
    // Enter for chat
    if (e.key === 'Enter' && document.activeElement.id !== 'gameChatInput') {
      // Quick submit turn
    }
  });
}

// ===== UI UPDATES =====
function updateAllUI() {
  if (!gameState) return;
  
  const me = gameState.players[myId];
  isSpectator = !me || me.isDead;
  
  // Update top bar
  updateTopBar();
  
  // Update player info panel
  if (me) {
    updatePlayerInfoPanel(me);
  }
  
  // Update map
  updateMap(gameState);
  mapGameState = gameState;
  myMapId = myId;
  
  // Update current zone info
  if (me) {
    updateZoneInfoPanel(me.zoneId);
    updateZoneBackground(me.zoneId);
  }
  
  // Update actions
  renderActions();
  
  // Update players list
  updatePlayersList();
  
  // Update event log
  updateEventLog();
  
  // Update chat tag
  updateChatTag();
  
  // Update evidence
  if (me) updateEvidenceUI(me.evidence || []);
  
  // Update turn progress
  const doneCount = Object.values(gameState.players).filter(p => p.isAlive && p.turnDone).length;
  const aliveCount = Object.values(gameState.players).filter(p => p.isAlive).length;
  updateTurnProgress(doneCount, aliveCount);
  
  // Spectator banner
  const banner = document.getElementById('spectatorBanner');
  if (banner) banner.style.display = isSpectator ? 'block' : 'none';
}

function updateTopBar() {
  if (!gameState) return;
  
  const tbTurn = document.getElementById('tbTurn');
  const tbCitizens = document.getElementById('tbCitizens');
  const tbMafia = document.getElementById('tbMafia');
  const tbClosed = document.getElementById('tbClosed');
  
  if (tbTurn) tbTurn.textContent = `Turn ${gameState.turn}`;
  if (tbCitizens) tbCitizens.textContent = `🔵 ${gameState.aliveCitizens || 0}`;
  if (tbMafia) tbMafia.textContent = `🔴 ${gameState.aliveMafia || 0}`;
  if (tbClosed) tbClosed.textContent = `폐쇄: ${gameState.closedZones?.length || 0}/20`;
}

function updatePlayerInfoPanel(me) {
  // Role badge
  const roleBadge = document.getElementById('myRoleBadge');
  if (roleBadge && me.role && ROLE_CONFIGS[me.role]) {
    const rc = ROLE_CONFIGS[me.role];
    roleBadge.textContent = `${rc.emoji} ${rc.name}`;
    roleBadge.style.background = rc.color + '33';
    roleBadge.style.color = rc.color;
    roleBadge.style.border = `1px solid ${rc.color}44`;
  }
  
  // Stats
  const maxStat = 15;
  const atkPct = Math.min(100, ((me.atk || 0) / maxStat) * 100);
  const defPct = Math.min(100, ((me.def || 0) / maxStat) * 100);
  const hpPct = me.maxHp > 0 ? Math.min(100, (me.hp / me.maxHp) * 100) : 0;
  
  const atkBar = document.getElementById('statAtkBar');
  const defBar = document.getElementById('statDefBar');
  const hpBar = document.getElementById('statHpBar');
  const atkNum = document.getElementById('statAtk');
  const defNum = document.getElementById('statDef');
  const hpNum = document.getElementById('statHp');
  
  if (atkBar) atkBar.style.width = `${atkPct}%`;
  if (defBar) defBar.style.width = `${defPct}%`;
  if (hpBar) {
    hpBar.style.width = `${hpPct}%`;
    if (hpPct < 30) hpBar.style.background = 'linear-gradient(90deg,#e63946,#ff6b6b)';
    else if (hpPct < 60) hpBar.style.background = 'linear-gradient(90deg,#f4d03f,#f4a261)';
    else hpBar.style.background = 'linear-gradient(90deg,#2dc653,#58d68d)';
  }
  
  if (atkNum) atkNum.textContent = me.atk || 0;
  if (defNum) defNum.textContent = me.def || 0;
  if (hpNum) hpNum.textContent = `${me.hp || 0}/${me.maxHp || 0}`;
  
  // Status effects
  const statusRow = document.getElementById('statusEffectsRow');
  if (statusRow) {
    statusRow.innerHTML = '';
    (me.statusEffects || []).forEach(eff => {
      const colors = {
        poison: '#2dc653', freeze: '#4a9fd4', burn: '#e63946', paralyze: '#f4d03f',
        drain: '#800000', curse: '#888', blessed: '#ffd700', invisible: '#aaa',
        berserk: '#e63946', shielded: '#c4a35a', toxic: '#5c8a00'
      };
      const emojis = {
        poison: '☠️', freeze: '🧊', burn: '🔥', paralyze: '⚡', drain: '🩸',
        curse: '💀', blessed: '✨', invisible: '👁️', berserk: '😡', shielded: '🛡️', toxic: '☣️'
      };
      const names = {
        poison: '중독', freeze: '빙결', burn: '화상', paralyze: '마비', drain: '흡혈',
        curse: '저주', blessed: '축복', invisible: '은신', berserk: '광분', shielded: '보호막', toxic: '독성화염'
      };
      
      const badge = document.createElement('div');
      badge.className = 'status-badge';
      badge.style.borderColor = (colors[eff.type] || '#888') + '66';
      badge.style.color = colors[eff.type] || '#888';
      badge.textContent = `${emojis[eff.type] || '❗'} ${names[eff.type] || eff.type} (${eff.turnsLeft}턴)`;
      statusRow.appendChild(badge);
    });
  }
  
  // Buffs
  const buffsRow = document.getElementById('buffsRow');
  if (buffsRow && me.buffs) {
    buffsRow.innerHTML = '';
    if (me.buffs.shielded) {
      const b = document.createElement('div');
      b.className = 'status-badge';
      b.style.borderColor = '#c4a35a66';
      b.style.color = '#c4a35a';
      b.textContent = '🛡️ 보호막';
      buffsRow.appendChild(b);
    }
    if (me.buffs.reflect) {
      const b = document.createElement('div');
      b.className = 'status-badge';
      b.style.borderColor = '#aaa';
      b.style.color = '#ccc';
      b.textContent = '🌑 반사';
      buffsRow.appendChild(b);
    }
    if (me.buffs.atkMultiplier > 1 && me.buffs.atkMultiplierTurns > 0) {
      const b = document.createElement('div');
      b.className = 'status-badge';
      b.style.borderColor = '#e6394666';
      b.style.color = '#e63946';
      b.textContent = `⚡ ATK×${me.buffs.atkMultiplier} (${me.buffs.atkMultiplierTurns}턴)`;
      buffsRow.appendChild(b);
    }
    if (me.buffs.lifeRegenTurns > 0) {
      const b = document.createElement('div');
      b.className = 'status-badge';
      b.style.borderColor = '#2dc65366';
      b.style.color = '#2dc653';
      b.textContent = `🌿 재생 (${me.buffs.lifeRegenTurns}턴)`;
      buffsRow.appendChild(b);
    }
  }
}

function renderActions() {
  const grid = document.getElementById('actionGrid');
  if (!grid) return;
  
  if (!gameState) { grid.innerHTML = ''; return; }
  
  const me = gameState.players[myId];
  const isDead = !me || me.isDead;
  
  grid.innerHTML = '';
  
  if (isDead) {
    const msg = document.createElement('div');
    msg.style.cssText = 'grid-column:span 2;text-align:center;color:#888;padding:10px;font-size:0.85rem;';
    msg.textContent = '💀 사망 — 관전 중';
    grid.appendChild(msg);
    return;
  }
  
  const role = me.role;
  const myZone = gameState.zones[me.zoneId];
  const isFrozen = (me.statusEffects || []).some(e => e.type === 'freeze');
  
  // --- MOVE ---
  const moveBtn = createActionBtn('🗺️ 이동', 'btn-move', () => openMoveOverlay(), isFrozen);
  grid.appendChild(moveBtn);
  
  // --- HUNT ---
  const hasMonsters = myZone && myZone.monsters && myZone.monsters.length > 0;
  const huntBtn = createActionBtn('⚔️ 사냥', 'btn-hunt', () => {
    if (!hasMonsters) { showEventToast('이 구역에 몬스터가 없습니다.', 'info'); return; }
    const monsters = myZone.monsters;
    if (monsters.length === 1) {
      openHuntModal(monsters[0], me.zoneId);
    } else {
      const options = monsters.map(m => ({ ...m, id: m.id, name: m.name, color: '#e63946' }));
      openTargetModal('사냥할 몬스터 선택', options, (m) => openHuntModal(m, me.zoneId));
    }
  }, !hasMonsters);
  grid.appendChild(huntBtn);
  
  // --- INTERACT (Gimmick) ---
  const hasGimmicks = myZone && myZone.gimmicks && myZone.gimmicks.filter(g => !g.activated).length > 0;
  const interactBtn = createActionBtn('🔮 기믹', '', () => {
    if (!hasGimmicks) { showEventToast('이 구역에 기믹이 없습니다.', 'info'); return; }
    const gimmicks = myZone.gimmicks.filter(g => !g.activated);
    if (gimmicks.length === 1) {
      showGimmickInteract(gimmicks[0], me.zoneId);
    } else {
      const options = gimmicks.map(g => ({
        id: g.id, name: g.name, emoji: g.emoji, color: '#c4a35a'
      }));
      openTargetModal('상호작용할 기믹 선택', options.map(g => ({...g, hp: '다음 턴 효과 발동'})),
        (g) => showGimmickInteract(g, me.zoneId)
      );
    }
  }, !hasGimmicks);
  grid.appendChild(interactBtn);
  
  // --- HIDE (Citizens only) ---
  if (role === 'citizen' || role === 'tanker' || role === 'healer') {
    const hideBtn = createActionBtn('👁️ 은신', '', () => {
      setPendingAction({ type: 'hide' });
      showEventToast('👁️ 은신 준비! 1턴간 위치 숨김.', 'info');
    });
    grid.appendChild(hideBtn);
  }
  
  // --- REST ---
  const restBtn = createActionBtn('💤 휴식', 'btn-heal', () => {
    setPendingAction({ type: 'rest' });
    showEventToast('💤 휴식 준비! 체력 회복.', 'heal');
  });
  grid.appendChild(restBtn);
  
  // --- HEAL (Healer only) ---
  if (role === 'healer') {
    const healBtn = createActionBtn('💚 치유', 'btn-heal', () => {
      const teammates = Object.values(gameState.players).filter(p =>
        p.isAlive && p.team === 'citizens' && p.id !== myId
      );
      if (teammates.length === 0) { showEventToast('치유할 팀원이 없습니다.', 'info'); return; }
      openTargetModal('치유할 팀원 선택', teammates, (target) => {
        setPendingAction({ type: 'heal', targetId: target.id });
        showEventToast(`💚 ${target.name} 치유 준비!`, 'heal');
      });
    });
    grid.appendChild(healBtn);
  }
  
  // --- PING ---
  if (role !== 'mafia') {
    const pingBtn = createActionBtn('📍 핑', '', () => {
      if (me.pingBlocked) { showEventToast('📍 핑이 차단되었습니다!', 'warning'); return; }
      setPendingAction({ type: 'ping', message: '도움 요청!' });
      showEventToast('📍 핑 준비!', 'info');
    });
    grid.appendChild(pingBtn);
  }
  
  // --- MAFIA ONLY ---
  if (role === 'mafia') {
    // Camera
    const cameraBtn = createActionBtn('📹 카메라', '', () => {
      if ((me.cameras || []).length >= 3) {
        showEventToast('📹 카메라는 최대 3개까지 설치 가능합니다.', 'warning');
        return;
      }
      setPendingAction({ type: 'camera' });
      showEventToast('📹 카메라 설치 준비!', 'info');
    }, (me.cameras || []).length >= 3);
    grid.appendChild(cameraBtn);
    
    // Suspect
    const suspectBtn = createActionBtn('🎯 용의자', '', () => {
      const citizens = Object.values(gameState.players).filter(p =>
        p.isAlive && p.team === 'citizens'
      );
      openTargetModal('의심할 플레이어 선택', citizens, (target) => {
        setPendingAction({ type: 'suspect', targetId: target.id });
        showEventToast(`🎯 ${target.name} 의심 등록 준비!`, 'info');
      });
    });
    grid.appendChild(suspectBtn);
    
    // Attack
    const sameZonePlayers = Object.values(gameState.players).filter(p =>
      p.isAlive && p.team === 'citizens' && p.zoneId === me.zoneId
    );
    const attackBtn = createActionBtn('⚔️ 공격', 'btn-hunt', () => {
      if (sameZonePlayers.length === 0) {
        showEventToast('같은 구역에 공격할 시민이 없습니다.', 'info');
        return;
      }
      if (sameZonePlayers.length === 1) {
        openCombatModal(me, sameZonePlayers[0]);
      } else {
        openTargetModal('공격할 대상 선택', sameZonePlayers, (target) => {
          openCombatModal(me, target);
        });
      }
    }, sameZonePlayers.length === 0);
    grid.appendChild(attackBtn);
  }
  
  // --- SPY ONLY ---
  if (role === 'spy') {
    const spyBtn = createActionBtn('🟣 스파이 능력', 'btn-spy', () => {
      openSpyAbilityMenu(me, gameState.players);
    });
    spyBtn.style.gridColumn = 'span 2';
    grid.appendChild(spyBtn);
    
    // Attack (spy can also attack directly)
    const sameZonePlayers = Object.values(gameState.players).filter(p =>
      p.isAlive && p.team === 'citizens' && p.zoneId === me.zoneId
    );
    if (sameZonePlayers.length > 0) {
      const attackBtn = createActionBtn('⚔️ 공격', 'btn-hunt', () => {
        if (sameZonePlayers.length === 1) {
          openCombatModal(me, sameZonePlayers[0]);
        } else {
          openTargetModal('공격할 대상 선택', sameZonePlayers, (t) => openCombatModal(me, t));
        }
      });
      attackBtn.style.gridColumn = 'span 2';
      grid.appendChild(attackBtn);
    }
    
    // Tribunal for spy (start tribunal against someone)
    const tribunalSetupBtn = createActionBtn('⚖️ 심판 시작', 'btn-heal', () => {
      startTribunal();
    });
    tribunalSetupBtn.style.gridColumn = 'span 2';
    grid.appendChild(tribunalSetupBtn);
  }
  
  // --- TRIBUNAL for citizens ---
  if ((role === 'citizen' || role === 'healer' || role === 'tanker') && !isSpectator) {
    const evidence = me.evidence || [];
    const sameZoneCitizens = Object.values(gameState.players).filter(p =>
      p.isAlive && p.team === 'citizens' && p.zoneId === me.zoneId
    ).length;
    
    if (evidence.length >= 3 && sameZoneCitizens >= 3) {
      const tribunalBtn = document.getElementById('btnTribunal');
      if (tribunalBtn) tribunalBtn.style.display = 'block';
    }
  }
  
  // Highlight selected action
  if (pendingAction) {
    highlightSelectedAction(pendingAction.type);
  }
}

function createActionBtn(label, extraClass, onClick, disabled = false) {
  const btn = document.createElement('button');
  btn.className = 'action-btn ' + (extraClass || '');
  btn.innerHTML = label;
  btn.disabled = disabled || isSpectator || turnSubmitted;
  btn.onclick = onClick;
  return btn;
}

function highlightSelectedAction(actionType) {
  const grid = document.getElementById('actionGrid');
  if (!grid) return;
  
  const actionMap = {
    'move': '🗺️ 이동', 'hunt': '⚔️ 사냥', 'interact': '🔮 기믹', 'hide': '👁️ 은신',
    'rest': '💤 휴식', 'heal': '💚 치유', 'ping': '📍 핑', 'camera': '📹 카메라',
    'suspect': '🎯 용의자', 'attack': '⚔️ 공격', 'spy_debuff': '🟣 스파이 능력',
    'tribunal': '⚖️ 심판 시작'
  };
  
  grid.querySelectorAll('.action-btn').forEach(btn => {
    btn.classList.remove('selected');
    if (pendingAction && btn.innerHTML.includes(actionMap[pendingAction.type]?.split(' ')[1] || pendingAction.type)) {
      btn.classList.add('selected');
    }
  });
}

function updatePlayersList() {
  const list = document.getElementById('playersList');
  if (!list || !gameState) return;
  
  list.innerHTML = '';
  
  const players = Object.values(gameState.players).sort((a, b) => {
    if (a.id === myId) return -1;
    if (b.id === myId) return 1;
    if (a.isDead && !b.isDead) return 1;
    if (!a.isDead && b.isDead) return -1;
    return 0;
  });
  
  players.forEach(p => {
    const row = document.createElement('div');
    row.className = 'pl-row' +
      (p.id === myId ? ' self' : '') +
      (p.isDead ? ' dead' : '');
    
    const color = p.color || '#888';
    const hpPct = p.maxHp > 0 ? p.hp / p.maxHp : 0;
    const hpClass = hpPct > 0.6 ? 'hp-high' : hpPct > 0.3 ? 'hp-mid' : 'hp-low';
    
    const currentZone = gameState.zones[p.zoneId];
    const zoneName = currentZone ? currentZone.name.slice(0, 6) : '-';
    
    row.innerHTML = `
      <div class="pl-avatar" style="background:${color}33;border-color:${color};">
        ${p.isDead ? '💀' : (p.emoji || p.name.charAt(0))}
      </div>
      <div class="pl-name" title="${escapeHtml2(p.name)}">${escapeHtml2(p.name)}</div>
      ${!p.isDead ? `<div class="pl-hp ${hpClass}">${p.hp}/${p.maxHp}</div>` : ''}
      <div class="pl-location">${p.isDead ? '사망' : zoneName}</div>
      ${p.isAlive ? `<div class="pl-done">${p.turnDone ? '✅' : '⏳'}</div>` : ''}
      ${p.id === myId ? '<div style="font-size:0.6rem;color:#888;">(나)</div>' : ''}
    `;
    
    list.appendChild(row);
  });
}

function updateEventLog() {
  const logEl = document.getElementById('eventLog');
  if (!logEl || !gameState) return;
  
  const entries = (gameState.log || []).slice(-30);
  logEl.innerHTML = '';
  
  entries.forEach(entry => {
    const div = document.createElement('div');
    div.className = `log-entry ${entry.type || 'info'}`;
    div.textContent = entry.msg;
    logEl.appendChild(div);
  });
  
  logEl.scrollTop = logEl.scrollHeight;
}

function addEventLogEntry(msg, type = 'info') {
  const logEl = document.getElementById('eventLog');
  if (!logEl) return;
  
  const div = document.createElement('div');
  div.className = `log-entry ${type}`;
  div.textContent = msg;
  logEl.appendChild(div);
  logEl.scrollTop = logEl.scrollHeight;
  
  // Keep max entries
  while (logEl.children.length > 50) {
    logEl.removeChild(logEl.firstChild);
  }
}

function updateChatTag() {
  const tag = document.getElementById('chatTeamTag');
  if (!tag) return;
  
  const me = gameState?.players[myId];
  if (!me) return;
  
  if (me.isDead) {
    tag.textContent = '[관전]';
    tag.style.background = 'rgba(155,89,182,0.2)';
    tag.style.color = '#9b59b6';
  } else if (me.team === 'citizens') {
    tag.textContent = '시민팀';
    tag.style.background = 'rgba(52,152,219,0.2)';
    tag.style.color = '#3498db';
  } else {
    tag.textContent = '마피아팀';
    tag.style.background = 'rgba(230,57,70,0.2)';
    tag.style.color = '#e63946';
  }
}

function updateEvidenceUI(evidence) {
  const cards = document.getElementById('evidenceCards');
  const count = document.getElementById('evidenceCount');
  const collectBtn = document.getElementById('btnCollectEvidence');
  const tribunalBtn = document.getElementById('btnTribunal');
  
  if (count) count.textContent = `${evidence.length}/3`;
  
  if (cards) {
    cards.innerHTML = '';
    for (let i = 0; i < 3; i++) {
      const card = document.createElement('div');
      card.className = 'ev-card ' + (evidence[i] ? 'filled' : 'empty');
      if (evidence[i]) {
        card.textContent = evidence[i].emoji || '🔍';
        card.title = evidence[i].type;
      } else {
        card.textContent = '?';
      }
      cards.appendChild(card);
    }
  }
  
  if (collectBtn) {
    collectBtn.style.opacity = '1';
    collectBtn.style.pointerEvents = 'auto';
  }
  
  // Check tribunal conditions
  const me = gameState?.players[myId];
  if (tribunalBtn) {
    const canTribunal = evidence.length >= 3 &&
      me && !me.isDead &&
      gameState &&
      Object.values(gameState.players).filter(p =>
        p.isAlive && p.team === 'citizens' && p.zoneId === me.zoneId
      ).length >= 3;
    
    tribunalBtn.style.display = canTribunal ? 'block' : 'none';
  }
}

// ===== ACTION HANDLERS =====
function setPendingAction(action) {
  if (isSpectator || turnSubmitted) return;
  
  pendingAction = action;
  
  // Show in UI
  let actionLabel = '';
  switch (action.type) {
    case 'move': actionLabel = `🗺️ 이동: ${action.zoneName || '선택됨'}`; break;
    case 'hunt': actionLabel = `⚔️ 사냥: ${action.monsterName}`; break;
    case 'interact': actionLabel = `🔮 기믹: ${action.gimmickName}`; break;
    case 'hide': actionLabel = '👁️ 은신'; break;
    case 'rest': actionLabel = '💤 휴식'; break;
    case 'heal': actionLabel = `💚 치유: ${action.targetName || '대상'}`; break;
    case 'ping': actionLabel = '📍 핑 전송'; break;
    case 'camera': actionLabel = '📹 카메라 설치'; break;
    case 'suspect': actionLabel = `🎯 의심: ${action.targetName || '대상'}`; break;
    case 'attack': actionLabel = `⚔️ 공격: ${action.targetName}`; break;
    case 'spy_debuff': actionLabel = `🟣 ${action.abilityName}: ${action.targetName || '대상'}`; break;
    case 'tribunal': actionLabel = `⚖️ 심판 의식`; break;
    default: actionLabel = action.type;
  }
  
  const turnBtnText = document.getElementById('btnTurnText');
  if (turnBtnText) {
    turnBtnText.textContent = `✅ 완료: ${actionLabel}`;
  }
  
  // Enable turn end button
  const turnEndBtn = document.getElementById('btnTurnEnd');
  if (turnEndBtn) turnEndBtn.disabled = false;
  
  renderActions(); // Re-render to show selection
}

function submitTurn() {
  if (!pendingAction) {
    showEventToast('먼저 행동을 선택해주세요!', 'warning');
    return;
  }
  if (turnSubmitted) return;
  if (isSpectator) return;
  
  gameWS.send({ type: 'submit_action', action: pendingAction });
  
  // Optimistic update
  turnSubmitted = true;
  updateTurnButton(true);
  showEventToast('✅ 행동 제출 완료! 10초 내로 취소 가능.', 'info');
}

function cancelTurn() {
  if (!turnSubmitted) return;
  
  gameWS.send({ type: 'cancel_action' });
  
  // Optimistic
  turnSubmitted = false;
  pendingAction = null;
  updateTurnButton(false);
  
  const cancelBtn = document.getElementById('btnTurnCancel');
  if (cancelBtn) cancelBtn.style.display = 'none';
  
  const turnBtnText = document.getElementById('btnTurnText');
  if (turnBtnText) turnBtnText.textContent = '✅ 턴 완료';
}

function updateTurnButton(done) {
  const btn = document.getElementById('btnTurnEnd');
  if (!btn) return;
  
  btn.classList.toggle('done', done);
  btn.disabled = done || isSpectator;
  
  const text = document.getElementById('btnTurnText');
  if (text && done) text.textContent = '⏳ 대기 중...';
}

function updateTurnProgress(done, total) {
  const label = document.getElementById('tpLabel');
  const count = document.getElementById('tpCount');
  const fill = document.getElementById('turnBarFill');
  
  if (label) label.textContent = done >= total ? '모든 플레이어 완료!' : `${done}명 완료 대기 중...`;
  if (count) count.textContent = `${done}/${total}`;
  if (fill) fill.style.width = `${total > 0 ? (done / total) * 100 : 0}%`;
}

// ===== TURN TIMER =====
function startTurnTimer(seconds) {
  if (turnTimer) clearInterval(turnTimer);
  
  let remaining = seconds;
  updateTimerVisual(remaining, seconds);
  
  turnTimer = setInterval(() => {
    remaining--;
    updateTimerVisual(remaining, seconds);
    
    if (remaining <= 0) {
      clearInterval(turnTimer);
    }
  }, 1000);
}

// ===== ROLE REVEAL =====
function showRoleReveal(msg) {
  myRole = msg.role;
  myTeam = msg.team;
  myId = myId || sessionStorage.getItem('playerId');
  
  const overlay = document.getElementById('roleRevealOverlay');
  if (!overlay) return;
  
  overlay.style.display = 'flex';
  
  // Flip card after 1.5s
  setTimeout(() => {
    const inner = document.getElementById('flipCardInner');
    const emojiEl = document.getElementById('revealEmoji');
    const nameEl = document.getElementById('revealName');
    const teamEl = document.getElementById('revealTeam');
    const descEl = document.getElementById('revealDesc');
    
    if (inner) inner.classList.add('flipped');
    
    const rc = ROLE_CONFIGS[msg.role] || {};
    if (emojiEl) emojiEl.textContent = rc.emoji || '❓';
    if (nameEl) nameEl.textContent = rc.name || msg.role;
    if (nameEl) nameEl.style.color = rc.color || '#c4a35a';
    if (teamEl) teamEl.textContent = msg.team === 'citizens' ? '🔵 시민팀' : '🔴 마피아팀';
    if (teamEl) teamEl.style.color = msg.team === 'citizens' ? '#3498db' : '#e63946';
    
    // Role descriptions
    const descs = {
      citizen: '몬스터 처치와 지형 활용으로 능력치를 올리고, 증거를 모아 마피아를 처형하라!',
      tanker: '높은 방어력으로 팀을 보호하고, 마피아와 맞서 싸우는 방패가 되어라!',
      healer: '팀원을 치유하고 버프를 주며, 시민팀의 생존률을 극대화하라!',
      mafia: '전체 맵 시야와 카메라로 시민들을 추적하고 하나씩 제거하라!',
      spy: '시민으로 위장하여 팀 내부를 혼란에 빠뜨리고 마피아와 협력하라!'
    };
    
    if (descEl) descEl.textContent = descs[msg.role] || '';
    
    // Countdown
    let count = 5;
    const countEl = document.getElementById('rrCountdown');
    const countInterval = setInterval(() => {
      count--;
      if (countEl) countEl.textContent = `게임 시작까지 ${count}초...`;
      if (count <= 0) {
        clearInterval(countInterval);
        hideRoleReveal();
      }
    }, 1000);
  }, 1500);
}

function hideRoleReveal() {
  const overlay = document.getElementById('roleRevealOverlay');
  if (overlay) overlay.style.display = 'none';
  
  const layout = document.getElementById('gameLayout');
  if (layout) layout.style.display = 'flex';
}

// ===== EVIDENCE & TRIBUNAL =====
function collectEvidence() {
  gameWS.send({ type: 'add_evidence' });
  showEventToast('🔍 증거 수집 중...', 'gold');
}

function startTribunal() {
  const me = gameState?.players[myId];
  if (!me) return;
  
  const sameZonePlayers = Object.values(gameState.players).filter(p =>
    p.isAlive && p.id !== myId && p.zoneId === me.zoneId
  );
  
  openTargetModal('심판 대상 선택', sameZonePlayers, (target) => {
    setPendingAction({ type: 'tribunal', targetId: target.id });
    showEventToast(`⚖️ ${target.name} 심판 준비!`, 'gold');
  });
}

// ===== TEAM CHAT =====
function sendTeamChat() {
  const input = document.getElementById('gameChatInput');
  if (!input || !input.value.trim()) return;
  
  gameWS.send({ type: 'team_chat', msg: input.value.trim() });
  input.value = '';
}

function addTeamChatMessage(msg) {
  const messages = document.getElementById('gameChatMessages');
  if (!messages) return;
  
  const div = document.createElement('div');
  div.className = 'gcm-msg' +
    (msg.isSpectator ? ' spectator' : '') +
    (msg.type === 'system' ? ' system' : '');
  
  const nameColor = (() => {
    if (msg.isSpectator) return '#9b59b6';
    const p = gameState?.players[msg.fromId];
    return p?.color || '#c4a35a';
  })();
  
  div.innerHTML = `
    <span class="gcm-from" style="color:${nameColor};">${escapeHtml2(msg.from)}${msg.isSpectator ? ' [관전]' : ''}:</span>
    <span class="gcm-text"> ${escapeHtml2(msg.msg)}</span>
  `;
  
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  
  while (messages.children.length > 50) {
    messages.removeChild(messages.firstChild);
  }
}

// ===== GAME OVER =====
function showGameOver(state) {
  const overlay = document.getElementById('gameOverOverlay');
  const title = document.getElementById('goTitle');
  const subtitle = document.getElementById('goSubtitle');
  const rolesEl = document.getElementById('goRoles');
  
  if (!overlay) return;
  
  const isVictory = state.winnerTeam === 'citizens';
  
  if (title) {
    title.textContent = isVictory ? '🎉 시민팀 승리!' : '🔴 마피아팀 승리!';
    title.style.color = isVictory ? '#2dc653' : '#e63946';
  }
  
  if (subtitle) {
    subtitle.textContent = isVictory ? '마피아가 모두 처치되었습니다.' : '시민팀이 전멸했습니다.';
  }
  
  // Show all roles
  if (rolesEl && state.players) {
    rolesEl.innerHTML = '<div style="font-size:0.85rem;color:#888;margin-bottom:8px;">모든 플레이어 역할 공개:</div>';
    Object.values(state.players).forEach(p => {
      const rc = ROLE_CONFIGS[p.role] || {};
      const badge = document.createElement('div');
      badge.className = 'go-role-badge';
      badge.style.background = (rc.color || '#888') + '22';
      badge.style.color = rc.color || '#888';
      badge.style.borderColor = (rc.color || '#888') + '55';
      badge.innerHTML = `${rc.emoji || '⚫'} ${escapeHtml2(p.name)}: ${rc.name || p.role}${p.id === myId ? ' (나)' : ''}`;
      rolesEl.appendChild(badge);
    });
  }
  
  overlay.style.display = 'flex';
  
  // Victory/defeat effects
  if (isVictory) {
    flashScreen('#2dc653', 800);
  } else {
    flashScreen('#e63946', 800);
  }
}

function returnToLobby() {
  window.location.href = '/';
}

function onPlayerAvatarClick(player) {
  if (!gameState || !myId) return;
  
  const me = gameState.players[myId];
  if (!me || me.isDead) return;
  
  // If enemy in same zone, offer combat
  if (player.zoneId === me.zoneId && !player.isDead && player.id !== myId) {
    if (me.team !== player.team) {
      // Enemy - open combat
      if (me.role === 'mafia' || me.role === 'tanker' || me.role === 'healer') {
        openCombatModal(me, player);
      }
    }
  }
}

function escapeHtml2(str) {
  const div = document.createElement('div');
  div.textContent = str || '';
  return div.innerHTML;
}
