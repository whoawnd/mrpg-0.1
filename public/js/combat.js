/* ===== Combat System (combat.js) ===== */

let combatTarget = null;
let huntTarget = null;
let targetModalCallback = null;
let currentAction = null;

// Open combat modal against another player
function openCombatModal(myPlayer, enemy) {
  combatTarget = enemy;
  
  const modal = document.getElementById('combatModal');
  if (!modal) return;
  
  // Fill in my info
  const myEmoji = myPlayer.emoji || '⚫';
  const enemyEmoji = enemy.emoji || '⚫';
  
  document.getElementById('cmMyAvatar').textContent = myEmoji;
  document.getElementById('cmMyName').textContent = myPlayer.name + ' (나)';
  document.getElementById('cmMyAtk').textContent = myPlayer.atk || '?';
  document.getElementById('cmMyDef').textContent = myPlayer.def || '?';
  document.getElementById('cmMyHp').textContent = myPlayer.hp || '?';
  
  document.getElementById('cmEnemyAvatar').textContent = enemyEmoji;
  document.getElementById('cmEnemyName').textContent = enemy.name;
  document.getElementById('cmEnemyAtk').textContent = '?';
  document.getElementById('cmEnemyDef').textContent = '?';
  document.getElementById('cmEnemyHp').textContent = enemy.hp || '?';
  
  // Prediction
  const myAtk = myPlayer.atk || 3;
  const myDef = myPlayer.def || 2;
  const assumedEnemyAtk = 5; // worst case
  const assumedEnemyDef = 3;
  
  const dmgTake = Math.max(1, assumedEnemyAtk - myDef);
  const dmgDeal = Math.max(1, myAtk - assumedEnemyDef);
  
  document.getElementById('cmDmgTake').textContent = `~${dmgTake}`;
  document.getElementById('cmDmgDeal').textContent = `~${dmgDeal}`;
  
  // Threat
  const winChance = calculateWinChance(myPlayer, enemy);
  const threatEl = document.getElementById('cmThreat');
  if (winChance >= 0.6) {
    threatEl.textContent = '🟢 유리한 전투 (승률 ~' + Math.round(winChance * 100) + '%)';
    threatEl.style.background = 'rgba(45,198,83,0.15)';
    threatEl.style.color = '#2dc653';
  } else if (winChance >= 0.4) {
    threatEl.textContent = '🟡 비등한 전투 (승률 ~' + Math.round(winChance * 100) + '%)';
    threatEl.style.background = 'rgba(244,212,63,0.15)';
    threatEl.style.color = '#f4d03f';
  } else {
    threatEl.textContent = '🔴 불리한 전투 (승률 ~' + Math.round(winChance * 100) + '%)';
    threatEl.style.background = 'rgba(230,57,70,0.15)';
    threatEl.style.color = '#e63946';
  }
  
  modal.style.display = 'flex';
}

function closeCombatModal() {
  const modal = document.getElementById('combatModal');
  if (modal) modal.style.display = 'none';
  combatTarget = null;
}

function confirmFight() {
  if (!combatTarget) return;
  
  if (typeof setPendingAction === 'function') {
    setPendingAction({
      type: 'attack',
      targetId: combatTarget.id,
      targetName: combatTarget.name
    });
  }
  
  closeCombatModal();
  showEventToast(`⚔️ ${combatTarget.name} 공격 준비!`, 'danger');
}

// Hunt monster
function openHuntModal(monster, zoneId) {
  huntTarget = { monster, zoneId };
  
  // Simple confirm without full modal
  if (typeof setPendingAction === 'function') {
    setPendingAction({
      type: 'hunt',
      monsterId: monster.id,
      monsterName: monster.name
    });
    showEventToast(`⚔️ ${monster.name} 사냥 준비! (공격력: ${monster.atk}, HP: ${monster.hp})`, 'danger');
  }
}

// Target selection modal
function openTargetModal(title, players, callback) {
  targetModalCallback = callback;
  
  const modal = document.getElementById('targetModal');
  const titleEl = document.getElementById('tmTitle');
  const listEl = document.getElementById('targetList');
  
  if (!modal || !listEl) return;
  
  titleEl.textContent = title;
  listEl.innerHTML = '';
  
  players.forEach(p => {
    const item = document.createElement('div');
    item.className = 'target-item';
    item.innerHTML = `
      <div class="target-dot" style="background:${p.color || '#888'};"></div>
      <span>${escapeHtmlTarget(p.name)}</span>
      ${p.hp ? `<span style="color:#888;font-size:0.75rem;margin-left:auto;">HP: ${p.hp}</span>` : ''}
    `;
    item.onclick = () => {
      closeTargetModal();
      callback(p);
    };
    listEl.appendChild(item);
  });
  
  modal.style.display = 'flex';
}

function closeTargetModal() {
  const modal = document.getElementById('targetModal');
  if (modal) modal.style.display = 'none';
  targetModalCallback = null;
}

function escapeHtmlTarget(str) {
  const div = document.createElement('div');
  div.textContent = str;
  return div.innerHTML;
}

// Tribunal
let tribunalTimer = null;
let tribunalVoted = false;

function openTribunalModal(targetId, targetName, endTime) {
  const modal = document.getElementById('tribunalModal');
  const targetEl = document.getElementById('tbTarget');
  
  if (!modal) return;
  
  if (targetEl) targetEl.textContent = `피의자: ${targetName}`;
  tribunalVoted = false;
  
  modal.style.display = 'flex';
  
  // Start countdown
  tribunalTimer = setInterval(() => {
    const remaining = Math.max(0, Math.ceil((endTime - Date.now()) / 1000));
    const timerEl = document.getElementById('tbTimer');
    if (timerEl) timerEl.textContent = `${remaining}초 남음`;
    
    if (remaining <= 0) {
      clearInterval(tribunalTimer);
      closeTribunalModal();
    }
  }, 1000);
  
  // Disable vote buttons after voting
  const guiltyBtn = document.querySelector('.btn-guilty');
  const innocentBtn = document.querySelector('.btn-innocent');
  if (guiltyBtn) guiltyBtn.disabled = false;
  if (innocentBtn) innocentBtn.disabled = false;
}

function closeTribunalModal() {
  const modal = document.getElementById('tribunalModal');
  if (modal) modal.style.display = 'none';
  if (tribunalTimer) clearInterval(tribunalTimer);
}

function voteTribunal(vote) {
  if (tribunalVoted) return;
  tribunalVoted = true;
  
  if (typeof gameWS !== 'undefined') {
    gameWS.send({ type: 'tribunal_vote', vote });
  }
  
  // Disable buttons
  const guiltyBtn = document.querySelector('.btn-guilty');
  const innocentBtn = document.querySelector('.btn-innocent');
  if (guiltyBtn) guiltyBtn.disabled = true;
  if (innocentBtn) innocentBtn.disabled = true;
  
  const msg = vote === 'guilty' ? '유죄 투표 완료' : '무죄 투표 완료';
  showEventToast(`⚖️ ${msg}`, 'gold');
}

// Spy abilities UI
function openSpyAbilityMenu(spyPlayer, allPlayers) {
  const aliveCitizens = Object.values(allPlayers).filter(p => p.isAlive && p.team !== 'mafia');
  
  const abilities = [
    { id: 'deepen_suspicion', name: '의심 심화', emoji: '😰', desc: '능력치 -2, 1턴 쿨', cd: 1 },
    { id: 'terrain_disable', name: '지형 이용 불가', emoji: '🚫', desc: '지형 능력 비활성화', cd: 3 },
    { id: 'stat_crash', name: '능력치 추락', emoji: '📉', desc: '능력치 -3 (정체 위험!)', cd: 5 },
    { id: 'team_split', name: '팀 분열', emoji: '✂️', desc: '핑 차단 1턴', cd: 4, noTarget: true },
    { id: 'damage_fake', name: '피해 신호 조작', emoji: '📡', desc: '거짓 피해 알림', cd: 3 }
  ];
  
  openTargetModal('🟣 스파이 능력 선택 → 대상 선택', aliveCitizens, (target) => {
    // Then select ability
    const abilityList = abilities.map(ab => ({
      id: ab.id, name: `${ab.emoji} ${ab.name}`, desc: ab.desc, color: '#9b59b6', noTarget: ab.noTarget
    }));
    
    openTargetModal(`🟣 ${target.name}에게 사용할 능력`, abilityList.map(a => ({
      ...a, hp: a.desc
    })), (ability) => {
      if (typeof setPendingAction === 'function') {
        setPendingAction({
          type: 'spy_debuff',
          ability: ability.id,
          targetId: ability.noTarget ? null : target.id,
          targetName: target.name,
          abilityName: ability.name
        });
        showEventToast(`🟣 ${ability.name} → ${target.name} 준비!`, 'spy');
      }
    });
  });
}
