/* ===== MRPG Shadow Land - Lobby Logic (v2 Room Code Edition) ===== */

// ── 상태 변수 ────────────────────────────────────────────────────────────────
let myLobbyId   = null;
let myLobbyName = null;
let myRoomCode  = null;
let isHost      = false;
let isReady     = false;
let lobbyPlayers = [];

// ── 알림 ─────────────────────────────────────────────────────────────────────
function showNotification(msg, type = 'info', duration = 3500) {
  const notif = document.getElementById('notification');
  if (!notif) return;
  notif.textContent = msg;
  notif.style.display = 'block';
  notif.style.borderColor = type === 'error' ? '#e63946' : '#c4a35a';
  notif.style.color       = type === 'error' ? '#e63946' : '#c4a35a';
  clearTimeout(notif._timer);
  notif._timer = setTimeout(() => { notif.style.display = 'none'; }, duration);
}

// ── HTML 이스케이프 ───────────────────────────────────────────────────────────
function escapeHtml(str) {
  const d = document.createElement('div');
  d.textContent = str || '';
  return d.innerHTML;
}

// ── 방 만들기 ─────────────────────────────────────────────────────────────────
function createRoom() {
  const nameEl = document.getElementById('createName');
  const name   = nameEl ? nameEl.value.trim() : '';
  if (!name) { showNotification('닉네임을 입력하세요!', 'error'); nameEl && nameEl.focus(); return; }

  myLobbyName = name;
  sessionStorage.setItem('playerName', name);

  // origin 정보를 서버로 전달해 초대 URL 생성에 사용
  const origin = window.location.origin;

  gameWS.connect(() => {
    gameWS.send({ type: 'create_room', name, origin });
  });
}

// ── 방 참가 ───────────────────────────────────────────────────────────────────
function joinRoom() {
  const nameEl = document.getElementById('joinName');
  const codeEl = document.getElementById('joinCode');
  const name   = nameEl ? nameEl.value.trim() : '';
  const code   = codeEl ? codeEl.value.trim().toUpperCase() : '';

  if (!name) { showNotification('닉네임을 입력하세요!', 'error'); nameEl && nameEl.focus(); return; }
  if (code.length !== 4) { showNotification('4자리 방 코드를 입력하세요!', 'error'); codeEl && codeEl.focus(); return; }

  myLobbyName = name;
  sessionStorage.setItem('playerName', name);

  gameWS.connect(() => {
    gameWS.send({ type: 'join_room', name, code });
  });
}

// ── 준비 토글 ─────────────────────────────────────────────────────────────────
function toggleReady() {
  if (!myLobbyId) return;
  gameWS.send({ type: 'ready_toggle' });
  isReady = !isReady;

  const btn = document.getElementById('btnReady');
  if (btn) {
    btn.textContent = isReady ? '✅ 준비 완료' : '준비';
    btn.classList.toggle('active', isReady);
  }
}

// ── 게임 시작 ─────────────────────────────────────────────────────────────────
function startGame() {
  gameWS.send({ type: 'start_game' });
}

// ── 채팅 전송 ─────────────────────────────────────────────────────────────────
function sendChat() {
  const input = document.getElementById('chatInput');
  if (!input || !input.value.trim()) return;
  gameWS.send({ type: 'lobby_chat', msg: input.value.trim() });
  input.value = '';
}

// ── 규칙 모달 ─────────────────────────────────────────────────────────────────
function showRules() {
  const modal = document.getElementById('rulesModal');
  if (modal) modal.classList.add('active');
}
function closeRules() {
  const modal = document.getElementById('rulesModal');
  if (modal) modal.classList.remove('active');
}

// ── 코드/링크 복사 ───────────────────────────────────────────────────────────
function copyCode() {
  if (!myRoomCode) return;
  navigator.clipboard.writeText(myRoomCode).then(() => {
    const btn = document.getElementById('btnCopyCode');
    if (btn) {
      btn.textContent = '✅ 복사됨!';
      btn.classList.add('copied');
      setTimeout(() => { btn.textContent = '📋 코드 복사'; btn.classList.remove('copied'); }, 2000);
    }
    showNotification(`방 코드 "${myRoomCode}" 가 복사되었습니다!`);
  }).catch(() => {
    // 클립보드 접근 불가 시 fallback
    const ta = document.createElement('textarea');
    ta.value = myRoomCode;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showNotification(`방 코드 "${myRoomCode}" 가 복사되었습니다!`);
  });
}

function copyLink() {
  const urlBox = document.getElementById('inviteUrlBox');
  const url    = urlBox ? urlBox.textContent.trim() : '';
  if (!url) return;
  navigator.clipboard.writeText(url).then(() => {
    const btn = document.getElementById('btnCopyLink');
    if (btn) {
      btn.textContent = '✅ 링크 복사됨!';
      btn.classList.add('copied');
      setTimeout(() => { btn.textContent = '🔗 초대 링크 복사'; btn.classList.remove('copied'); }, 2000);
    }
    showNotification('초대 링크가 복사되었습니다!');
  }).catch(() => {
    const ta = document.createElement('textarea');
    ta.value = url;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showNotification('초대 링크가 복사되었습니다!');
  });
}

// ── 방 코드 배너 표시 ────────────────────────────────────────────────────────
function showRoomCodeBanner(code) {
  myRoomCode = code;
  const banner  = document.getElementById('roomCodeBanner');
  const rcbCode = document.getElementById('rcbCode');
  const urlBox  = document.getElementById('inviteUrlBox');

  if (rcbCode) rcbCode.textContent = code;

  const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${code}`;
  if (urlBox) urlBox.textContent = inviteUrl;

  if (banner) banner.classList.add('visible');

  // 세션에 방 코드 저장
  sessionStorage.setItem('roomCode', code);
}

// ── 로비 본문 표시 ──────────────────────────────────────────────────────────
function showLobbyMain() {
  const entryArea = document.getElementById('entryArea');
  const lobbyMain = document.getElementById('lobbyMain');
  if (entryArea) entryArea.style.display = 'none';
  if (lobbyMain) lobbyMain.style.display = 'grid';

  const chatInput = document.getElementById('chatInput');
  if (chatInput) chatInput.disabled = false;

  const btnReady = document.getElementById('btnReady');
  if (btnReady) btnReady.disabled = false;
}

// ── 플레이어 그리드 렌더링 ────────────────────────────────────────────────────
function renderPlayers(players) {
  const grid = document.getElementById('playersGrid');
  if (!grid) return;

  grid.innerHTML = '';
  for (let i = 0; i < 10; i++) {
    const p    = players[i];
    const slot = document.createElement('div');
    slot.className = 'player-slot'
      + (p ? ' occupied' + (p.ready ? ' ready' : '') + (p.isHost ? ' host' : '') : ' empty');

    if (p) {
      slot.innerHTML = `
        ${p.isHost ? '<span class="slot-badge">HOST</span>' : ''}
        <div class="slot-avatar">${escapeHtml(p.name.charAt(0).toUpperCase())}</div>
        <div class="slot-name">${escapeHtml(p.name)}</div>
        <div class="slot-status ${p.isHost ? 'host' : p.ready ? 'ready' : ''}">
          ${p.isHost ? '👑 호스트' : p.ready ? '✅ 준비 완료' : '⏳ 대기 중'}
        </div>
        ${p.id === myLobbyId ? '<div style="font-size:0.65rem;color:#888;margin-top:2px;">(나)</div>' : ''}
      `;
    } else {
      slot.innerHTML = `
        <div class="slot-avatar" style="background:rgba(255,255,255,.05);color:#555;">+</div>
        <div class="slot-status" style="font-size:.75rem;color:#444;">빈 슬롯</div>
      `;
    }
    grid.appendChild(slot);
  }

  // 인원 배지
  const badge = document.getElementById('playerCountBadge');
  if (badge) badge.textContent = `${players.filter(Boolean).length} / 10`;

  // 준비 진행바
  const readyCount = players.filter(p => p && (p.ready || p.isHost)).length;
  const total      = players.filter(Boolean).length;
  const fillEl  = document.getElementById('readyFill');
  const textEl  = document.getElementById('readyText');
  if (fillEl) fillEl.style.width = `${total > 0 ? (readyCount / total) * 100 : 0}%`;
  if (textEl) textEl.textContent = `준비 완료: ${readyCount}/${total}명`;

  // 시작 버튼
  const btnStart = document.getElementById('btnStart');
  if (btnStart) btnStart.style.display = isHost ? 'block' : 'none';
}

// ── 채팅 메시지 추가 ─────────────────────────────────────────────────────────
function addChatMessage(from, msg, isSystem = false) {
  const messages = document.getElementById('chatMessages');
  if (!messages) return;

  const div = document.createElement('div');
  div.className = 'chat-msg' + (isSystem ? ' system' : '');
  div.innerHTML = isSystem
    ? `<span>${escapeHtml(msg)}</span>`
    : `<span class="from">${escapeHtml(from)}:</span> <span class="text">${escapeHtml(msg)}</span>`;

  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;
  while (messages.children.length > 50) messages.removeChild(messages.firstChild);
}

// ══════════════════════════════════════════════════════════════════════════════
// WebSocket 핸들러
// ══════════════════════════════════════════════════════════════════════════════

gameWS.on('connected', () => {
  // 서버 연결 완료 - 이후 send 처리는 gameWS.connect() 콜백에서 수행
});

// ── 방 생성 성공 ──────────────────────────────────────────────────────────────
gameWS.on('room_created', (msg) => {
  myLobbyId   = msg.id;
  myLobbyName = msg.name;
  isHost      = true;
  isReady     = true; // 호스트는 자동 준비

  sessionStorage.setItem('playerId',   msg.id);
  sessionStorage.setItem('playerName', msg.name);
  sessionStorage.setItem('roomCode',   msg.code);

  showLobbyMain();
  showRoomCodeBanner(msg.code);

  const btnReady = document.getElementById('btnReady');
  if (btnReady) { btnReady.textContent = '✅ 준비 완료 (호스트)'; btnReady.classList.add('active'); }

  addChatMessage('시스템', `방이 생성되었습니다! 방 코드: ${msg.code}`, true);
  showNotification(`🏰 방 ${msg.code} 생성! 친구에게 코드를 공유하세요.`);
});

// ── 방 참가 성공 ─────────────────────────────────────────────────────────────
gameWS.on('joined_room', (msg) => {
  myLobbyId   = msg.id;
  myLobbyName = msg.name;
  isHost      = msg.isHost;

  sessionStorage.setItem('playerId',   msg.id);
  sessionStorage.setItem('playerName', msg.name);
  sessionStorage.setItem('roomCode',   msg.code);

  showLobbyMain();
  showRoomCodeBanner(msg.code);

  if (isHost) {
    const btnReady = document.getElementById('btnReady');
    if (btnReady) { btnReady.textContent = '✅ 준비 완료 (호스트)'; btnReady.classList.add('active'); isReady = true; }
  }

  addChatMessage('시스템', `${myLobbyName}님이 입장했습니다.`, true);
  showNotification(isHost ? '호스트로 입장했습니다!' : `방 ${msg.code}에 입장했습니다!`);
});

// ── 재접속 성공 ───────────────────────────────────────────────────────────────
gameWS.on('rejoined', (msg) => {
  myLobbyId   = msg.id;
  myLobbyName = msg.name;
  isHost      = msg.isHost;

  sessionStorage.setItem('playerId',   msg.id);
  sessionStorage.setItem('playerName', msg.name);
  sessionStorage.setItem('roomCode',   msg.code);

  showLobbyMain();
  showRoomCodeBanner(msg.code);
  addChatMessage('시스템', `${myLobbyName}님이 재접속했습니다.`, true);
  showNotification('재접속되었습니다!');
});

// ── 하위호환: joined_lobby ────────────────────────────────────────────────────
gameWS.on('joined_lobby', (msg) => {
  myLobbyId   = msg.id;
  myLobbyName = msg.name;
  isHost      = msg.isHost;

  sessionStorage.setItem('playerId',   msg.id);
  sessionStorage.setItem('playerName', msg.name);
  if (msg.code) {
    sessionStorage.setItem('roomCode', msg.code);
    showRoomCodeBanner(msg.code);
  }

  showLobbyMain();

  const btnReady = document.getElementById('btnReady');
  if (btnReady) {
    btnReady.disabled = false;
    if (isHost) { btnReady.textContent = '✅ 준비 완료 (호스트)'; btnReady.classList.add('active'); isReady = true; }
  }

  addChatMessage('시스템', `${myLobbyName}님이 입장했습니다.`, true);
  showNotification(isHost ? '호스트로 입장했습니다!' : '로비에 입장했습니다!');
});

// ── 로비 상태 업데이트 ────────────────────────────────────────────────────────
gameWS.on('lobby_update', (msg) => {
  lobbyPlayers = msg.players || [];
  if (msg.code && !myRoomCode) showRoomCodeBanner(msg.code);
  renderPlayers(lobbyPlayers);

  const me = lobbyPlayers.find(p => p.id === myLobbyId);
  if (me) isHost = me.isHost;

  const btnStart = document.getElementById('btnStart');
  if (btnStart) btnStart.style.display = isHost ? 'block' : 'none';
});

// ── 채팅 수신 ─────────────────────────────────────────────────────────────────
gameWS.on('lobby_chat', (msg) => {
  addChatMessage(msg.from, msg.msg);
});

// ── 게임 시작 ─────────────────────────────────────────────────────────────────
gameWS.on('game_starting', () => {
  showNotification('🎮 게임 시작! 역할을 확인하세요...');
  setTimeout(() => {
    window.location.href = '/game.html?id=' + myLobbyId + '&room=' + (myRoomCode || '');
  }, 600);
});

// ── 게임 재시작 ───────────────────────────────────────────────────────────────
gameWS.on('game_restart', (msg) => {
  lobbyPlayers = msg.players || [];
  renderPlayers(lobbyPlayers);
  isReady = false;
  const btn = document.getElementById('btnReady');
  if (btn) { btn.textContent = '준비'; btn.classList.remove('active'); }
  showNotification('게임이 재시작되었습니다. 다시 준비해주세요!');
});

// ── 에러 ─────────────────────────────────────────────────────────────────────
gameWS.on('error', (msg) => {
  showNotification('❌ ' + (msg.msg || '오류가 발생했습니다.'), 'error');
});

// ── 연결 끊김 ─────────────────────────────────────────────────────────────────
gameWS.on('disconnected', () => {
  showNotification('⚠️ 연결이 끊어졌습니다. 재연결 시도 중...', 'error');
});

// ══════════════════════════════════════════════════════════════════════════════
// 키보드 단축키
// ══════════════════════════════════════════════════════════════════════════════
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const active = document.activeElement;
  if (!active) return;

  const id = active.id;
  if (id === 'createName') { createRoom(); }
  else if (id === 'joinName' || id === 'joinCode') { joinRoom(); }
  else if (id === 'chatInput') { sendChat(); }
});

// ══════════════════════════════════════════════════════════════════════════════
// 초기화
// ══════════════════════════════════════════════════════════════════════════════
window.addEventListener('load', () => {
  // 플레이어 그리드 초기화
  renderPlayers([]);

  // URL 파라미터에서 방 코드 자동 입력 (?room=ABCD)
  const params   = new URLSearchParams(window.location.search);
  const roomParam = params.get('room');
  if (roomParam) {
    const codeEl = document.getElementById('joinCode');
    if (codeEl) codeEl.value = roomParam.toUpperCase();

    // 닉네임 인풋에 포커스
    const savedName = sessionStorage.getItem('playerName');
    const nameEl    = document.getElementById('joinName');
    if (nameEl && savedName) nameEl.value = savedName;
    nameEl && nameEl.focus();

    // 안내 배너 표시
    showUrlInviteBanner(roomParam.toUpperCase());
  }

  // 세션 저장된 이름 복원
  const savedName = sessionStorage.getItem('playerName');
  if (savedName) {
    const cn = document.getElementById('createName');
    const jn = document.getElementById('joinName');
    if (cn && !cn.value) cn.value = savedName;
    if (jn && !jn.value) jn.value = savedName;
  }
});

// URL 초대 배너 (링크로 들어온 경우)
function showUrlInviteBanner(code) {
  let banner = document.getElementById('urlInviteBanner');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'urlInviteBanner';
    banner.style.cssText = `
      position:fixed; top:0; left:0; right:0; z-index:999;
      background:linear-gradient(135deg,rgba(196,163,90,.25),rgba(139,105,20,.25));
      border-bottom:1px solid rgba(196,163,90,.4);
      padding:12px 20px; text-align:center;
      font-family:'Cinzel',serif; font-size:.95rem;
      color:#c4a35a; display:flex; align-items:center;
      justify-content:center; gap:12px;
    `;
    document.body.insertBefore(banner, document.body.firstChild);
  }
  banner.innerHTML = `
    🎮 <strong>${code}</strong> 방에 초대받으셨습니다!
    닉네임을 입력한 뒤 <strong>참가하기</strong> 버튼을 누르세요.
    <button onclick="this.parentElement.remove()" style="
      background:none; border:1px solid rgba(196,163,90,.4);
      color:#888; padding:3px 10px; border-radius:6px;
      cursor:pointer; font-size:.8rem; margin-left:8px;
    ">✕</button>
  `;
}
