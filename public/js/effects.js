/* ===== Effects & Animations (effects.js) ===== */

// Show damage float at position
function showDamageFloat(x, y, amount, type = 'dmg') {
  const container = document.getElementById('damageFloats');
  if (!container) return;
  
  const el = document.createElement('div');
  el.className = `damage-float ${type}`;
  el.textContent = type === 'dmg' ? `-${amount}` : `+${amount}`;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  
  container.appendChild(el);
  setTimeout(() => el.remove(), 1500);
}

// Show damage float on a zone cell
function showDamageOnZone(zoneId, amount, type = 'dmg') {
  const zoneEl = document.querySelector(`.zone-cell[data-zone="${zoneId}"]`);
  if (!zoneEl) return;
  
  const rect = zoneEl.getBoundingClientRect();
  showDamageFloat(
    rect.left + rect.width / 2 + (Math.random() * 20 - 10),
    rect.top + rect.height / 2,
    amount,
    type
  );
}

// Flash screen red for damage
function flashScreen(color = '#e63946', duration = 300) {
  const overlay = document.createElement('div');
  overlay.style.cssText = `
    position: fixed; inset: 0; pointer-events: none; z-index: 9000;
    background: ${color}; opacity: 0.2;
    animation: screenFlash ${duration}ms ease forwards;
  `;
  
  const style = document.createElement('style');
  style.textContent = `
    @keyframes screenFlash {
      0% { opacity: 0.3; }
      50% { opacity: 0.15; }
      100% { opacity: 0; }
    }
  `;
  document.head.appendChild(style);
  document.body.appendChild(overlay);
  setTimeout(() => { overlay.remove(); style.remove(); }, duration + 100);
}

// Zone closure effect
function playZoneClosureEffect(zoneIds, zoneNames) {
  // Show zone closure flash overlay
  const flash = document.getElementById('zoneClosure');
  if (flash) {
    flash.style.display = 'flex';
    
    // Update text
    const text = flash.querySelector('.zcf-text');
    if (text) {
      text.textContent = `🔴 ${zoneNames.join(', ')} 구역이 폐쇄되었습니다!`;
    }
    
    // Flash and hide
    flash.style.animation = 'none';
    flash.offsetHeight; // reflow
    flash.style.animation = 'zonePulse 0.5s ease 3';
    
    setTimeout(() => {
      flash.style.display = 'none';
    }, 2000);
  }
  
  // Red flash on screen
  flashScreen('#e63946', 500);
  
  // Apply red overlay to zone cells
  zoneIds.forEach(zid => {
    const cell = document.querySelector(`.zone-cell[data-zone="${zid}"]`);
    if (cell) {
      cell.style.transition = 'all 0.5s';
      cell.classList.add('closed');
      cell.classList.remove('closing-warning');
      
      // Add red X
      const overlay = document.createElement('div');
      overlay.style.cssText = `
        position: absolute; inset: 0; z-index: 20;
        background: rgba(200,0,0,0.5); border-radius: 8px;
        display: flex; align-items: center; justify-content: center;
        font-size: 1.5rem; font-weight: 900; color: #ff4444;
        animation: closureIn 0.5s ease;
      `;
      overlay.textContent = '🔴';
      cell.appendChild(overlay);
    }
  });
}

// Warning effect for zones about to close
function showZoneWarning(zoneId) {
  const cell = document.querySelector(`.zone-cell[data-zone="${zoneId}"]`);
  if (cell) {
    cell.classList.add('closing-warning');
  }
}

// Player death effect
function playDeathEffect(zoneId) {
  const cell = document.querySelector(`.zone-cell[data-zone="${zoneId}"]`);
  if (cell) {
    flashScreen('#e63946', 600);
    
    // Shake the zone
    cell.style.animation = 'none';
    cell.offsetHeight;
    cell.style.animation = 'cellShake 0.5s ease';
    
    setTimeout(() => { cell.style.animation = ''; }, 500);
  }
}

// Heal effect
function playHealEffect(zoneId) {
  flashScreen('#2dc653', 300);
  showDamageOnZone(zoneId, '💚', 'heal');
}

// Combat effect
function playCombatEffect(zoneId) {
  const cell = document.querySelector(`.zone-cell[data-zone="${zoneId}"]`);
  if (cell) {
    cell.style.animation = 'none';
    cell.offsetHeight;
    cell.style.animation = 'combatFlash 0.3s ease 2';
    setTimeout(() => { cell.style.animation = ''; }, 600);
  }
}

// Add required animations to document
function initEffectStyles() {
  const style = document.createElement('style');
  style.textContent = `
    @keyframes cellShake {
      0%,100% { transform: translateX(0); }
      20% { transform: translateX(-4px) scale(1.01); }
      40% { transform: translateX(4px) scale(1.01); }
      60% { transform: translateX(-3px); }
      80% { transform: translateX(3px); }
    }
    
    @keyframes combatFlash {
      0%,100% { border-color: rgba(255,255,255,0.08); }
      50% { border-color: #e63946; box-shadow: 0 0 15px rgba(230,57,70,0.5); }
    }
    
    @keyframes closureIn {
      from { opacity: 0; transform: scale(2); }
      to { opacity: 1; transform: scale(1); }
    }
    
    @keyframes newTurnPulse {
      0% { transform: scale(1); }
      50% { transform: scale(1.05); }
      100% { transform: scale(1); }
    }
    
    @keyframes avatarEnter {
      from { transform: scale(0); opacity: 0; }
      to { transform: scale(1); opacity: 1; }
    }
    
    @keyframes glowPulse {
      0%,100% { box-shadow: 0 0 5px currentColor; }
      50% { box-shadow: 0 0 20px currentColor; }
    }
  `;
  document.head.appendChild(style);
}

// Show ping notification
function showPingNotification(from, zoneName, message) {
  const notif = document.getElementById('pingNotif');
  const text = document.getElementById('pnText');
  
  if (!notif || !text) return;
  
  text.textContent = `📍 ${from}: ${message} (${zoneName})`;
  notif.style.display = 'block';
  
  setTimeout(() => {
    notif.style.display = 'none';
  }, 4000);
}

// Show fake damage notification (spy ability)
function showFakeDamage(amount) {
  flashScreen('#e63946', 400);
  
  const notif = document.createElement('div');
  notif.style.cssText = `
    position: fixed; top: 100px; left: 50%; transform: translateX(-50%);
    background: rgba(230,57,70,0.3); border: 2px solid #e63946;
    color: #e63946; padding: 12px 24px; border-radius: 10px;
    font-family: 'Cinzel', serif; font-size: 1.1rem; font-weight: 700;
    z-index: 5000; animation: fadeInOut 2s ease forwards;
  `;
  notif.textContent = `💥 피해 -${amount}!`;
  
  const anim = document.createElement('style');
  anim.textContent = `
    @keyframes fadeInOut {
      0% { opacity: 0; transform: translateX(-50%) scale(0.8); }
      20% { opacity: 1; transform: translateX(-50%) scale(1); }
      80% { opacity: 1; }
      100% { opacity: 0; transform: translateX(-50%) translateY(-20px); }
    }
  `;
  document.head.appendChild(anim);
  document.body.appendChild(notif);
  
  setTimeout(() => { notif.remove(); anim.remove(); }, 2100);
}

// New turn announcement
function showNewTurnAnimation(turn) {
  const el = document.createElement('div');
  el.style.cssText = `
    position: fixed; top: 50%; left: 50%; transform: translate(-50%, -50%);
    font-family: 'Cinzel', serif; font-size: 2.5rem; font-weight: 900;
    color: #c4a35a; text-shadow: 0 0 30px rgba(196,163,90,0.8);
    z-index: 7000; pointer-events: none;
    animation: turnAnnounce 2s ease forwards;
  `;
  el.textContent = `TURN ${turn}`;
  
  const anim = document.createElement('style');
  anim.textContent = `
    @keyframes turnAnnounce {
      0% { opacity: 0; transform: translate(-50%, -50%) scale(2); }
      30% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      70% { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      100% { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
    }
  `;
  document.head.appendChild(anim);
  document.body.appendChild(el);
  setTimeout(() => { el.remove(); anim.remove(); }, 2100);
}

// Timer color update
function updateTimerVisual(secondsLeft, totalSeconds) {
  const circle = document.getElementById('timerCircle');
  const num = document.getElementById('timerNum');
  
  if (!circle || !num) return;
  
  const circumference = 2 * Math.PI * 26; // r=26
  const offset = circumference - (secondsLeft / totalSeconds) * circumference;
  circle.style.strokeDashoffset = offset;
  
  // Color phases
  let color;
  if (secondsLeft > 80) color = '#2dc653';
  else if (secondsLeft > 40) color = '#f4d03f';
  else if (secondsLeft > 20) color = '#f4a261';
  else if (secondsLeft > 10) color = '#e63946';
  else {
    color = '#e63946';
    // Pulse animation on low time
    circle.style.animation = 'timerPulse 0.5s ease infinite';
  }
  
  if (secondsLeft > 10) circle.style.animation = 'none';
  circle.style.stroke = color;
  num.style.color = color;
  num.textContent = secondsLeft;
}

// Achievement/event toast
function showEventToast(msg, type = 'info') {
  const colorMap = {
    info: '#3498db',
    success: '#2dc653',
    danger: '#e63946',
    gold: '#c4a35a',
    death: '#e63946',
    victory: '#c4a35a'
  };
  
  const el = document.createElement('div');
  el.style.cssText = `
    position: fixed; bottom: 80px; left: 50%; transform: translateX(-50%);
    background: rgba(0,0,0,0.85); border: 1px solid ${colorMap[type] || '#888'};
    color: ${colorMap[type] || '#ccc'}; padding: 10px 20px; border-radius: 8px;
    font-size: 0.88rem; z-index: 1000; max-width: 400px; text-align: center;
    animation: toastSlide 3s ease forwards;
  `;
  el.textContent = msg;
  
  const anim = document.createElement('style');
  anim.textContent = `
    @keyframes toastSlide {
      0% { opacity: 0; transform: translateX(-50%) translateY(20px); }
      15% { opacity: 1; transform: translateX(-50%) translateY(0); }
      70% { opacity: 1; }
      100% { opacity: 0; transform: translateX(-50%) translateY(-10px); }
    }
  `;
  document.head.appendChild(anim);
  document.body.appendChild(el);
  setTimeout(() => { el.remove(); anim.remove(); }, 3100);
}

// Initialize effects on load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initEffectStyles);
} else {
  initEffectStyles();
}
