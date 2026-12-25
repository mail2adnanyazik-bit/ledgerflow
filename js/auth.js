/* ============================================================
   LedgerFlow — PIN lock & auto-lock
   ============================================================ */
(function () {
  'use strict';
  const AUTOLOCK_VALUES = ['immediate', '1', '5', '15', 'never'];
  let pinHash = null;
  let pinSalt = null;
  let autoLock = '5';
  let locked = false;
  let buffer = [];
  let busy = false;
  let lastActivity = Date.now();
  let hiddenAt = 0;
  let intervalId = null;
  let wired = false;

  function randomSalt() {
    const arr = new Uint8Array(12);
    if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(arr);
    else for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256);
    return Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
  }

  function fallbackHash(str) {
    let h1 = 0xdeadbeef ^ 17, h2 = 0x41c6ce57 ^ 31;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return ('00000000' + (h2 >>> 0).toString(16)).slice(-8) + ('00000000' + (h1 >>> 0).toString(16)).slice(-8);
  }

  async function hashPin(pin, salt) {
    const input = salt + ':' + pin + ':ledgerflow';
    try {
      if (window.crypto && window.crypto.subtle && window.isSecureContext) {
        const buf = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
        return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* fall through */ }
    return fallbackHash(input) + fallbackHash(input + '|salt');
  }

  async function refresh() {
    const s = await LDB.getSettings();
    pinHash = s.pinHash || null;
    pinSalt = s.pinSalt || null;
    autoLock = AUTOLOCK_VALUES.includes(String(s.autoLock)) ? String(s.autoLock) : '5';
  }

  function timeoutMs() {
    if (autoLock === 'immediate') return 0;
    if (autoLock === 'never') return Infinity;
    return (parseFloat(autoLock) || 5) * 60000;
  }

  /* ---------- Lock screen DOM ---------- */
  function el(id) { return document.getElementById(id); }
  function renderDots() {
    const dots = el('pin-dots');
    if (!dots) return;
    dots.querySelectorAll('i').forEach((d, i) => d.classList.toggle('on', i < buffer.length));
  }
  function setError(msg) {
    const e = el('pin-error');
    if (e) e.textContent = msg || '';
  }
  function showLockScreen(show) {
    const scr = el('lock-screen');
    if (scr) scr.hidden = !show;
    document.body.classList.toggle('locked', show);
  }
  function lock() {
    if (!pinHash) return;
    locked = true;
    buffer = [];
    busy = false;
    setError('');
    renderDots();
    showLockScreen(true);
    if (typeof window.LF !== 'undefined' && typeof window.LF.onLock === 'function') window.LF.onLock();
  }
  function unlock() {
    locked = false;
    buffer = [];
    busy = false;
    setError('');
    renderDots();
    showLockScreen(false);
    lastActivity = Date.now();
    if (typeof window.LF !== 'undefined' && typeof window.LF.onUnlock === 'function') window.LF.onUnlock();
  }

  async function submitBuffer() {
    if (busy) return;
    busy = true;
    const pin = buffer.join('');
    const ok = await verifyPin(pin);
    if (ok) {
      unlock();
      return;
    }
    const dots = el('pin-dots');
    setError('Incorrect PIN. Please try again.');
    if (dots) {
      dots.classList.remove('shake');
      void dots.offsetWidth;
      dots.classList.add('shake');
    }
    setTimeout(() => {
      buffer = [];
      busy = false;
      renderDots();
      if (dots) dots.classList.remove('shake');
    }, 420);
  }

  function press(key) {
    if (!locked || busy) return;
    if (key === 'back') {
      buffer.pop();
      setError('');
    } else if (/^\d$/.test(key)) {
      if (buffer.length >= 4) return;
      buffer.push(key);
      setError('');
    } else return;
    renderDots();
    if (buffer.length === 4 && key !== 'back') {
      const dots = el('pin-dots');
      if (dots) dots.classList.remove('shake');
      setTimeout(submitBuffer, 110);
    }
  }

  function touch() {
    if (!locked) lastActivity = Date.now();
  }

  function onVisibility() {
    if (document.hidden) {
      hiddenAt = Date.now();
      if (pinHash && !locked && autoLock === 'immediate') lock();
    } else {
      if (pinHash && !locked) {
        if (autoLock === 'immediate' && hiddenAt) lock();
        else if (Date.now() - lastActivity > timeoutMs()) lock();
      }
      hiddenAt = 0;
    }
  }

  function tick() {
    if (!pinHash || locked) return;
    if (autoLock === 'never' || autoLock === 'immediate') return;
    if (Date.now() - lastActivity > timeoutMs()) lock();
  }

  function wire() {
    if (wired) return;
    wired = true;
    const pad = el('pin-pad');
    if (pad) pad.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-pin]');
      if (!btn || btn.disabled) return;
      press(btn.dataset.pin);
    });
    document.addEventListener('keydown', (e) => {
      if (!locked) return;
      if (/^\d$/.test(e.key)) { e.preventDefault(); press(e.key); }
      else if (e.key === 'Backspace') { e.preventDefault(); press('back'); }
    });
    ['pointerdown', 'keydown', 'input', 'wheel', 'touchstart'].forEach((evt) => {
      window.addEventListener(evt, touch, { passive: true, capture: true });
    });
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', () => {
      if (pinHash && !locked && autoLock !== 'never' && autoLock !== 'immediate' && Date.now() - lastActivity > timeoutMs()) lock();
    });
    intervalId = setInterval(tick, 5000);
  }

  /* ---------- Public API ---------- */
  async function init() {
    await refresh();
    wire();
    renderDots();
    if (pinHash) lock(); else { locked = false; showLockScreen(false); }
    return { hasPin: !!pinHash };
  }
  async function verifyPin(pin) {
    if (!pinHash || !pinSalt) return false;
    const h = await hashPin(pin, pinSalt);
    return h === pinHash;
  }
  async function setPin(pin, newAutoLock) {
    const salt = randomSalt();
    const hash = await hashPin(pin, salt);
    await LDB.setSettings({ pinSalt: salt, pinHash: hash, autoLock: newAutoLock || autoLock });
    pinSalt = salt; pinHash = hash; autoLock = newAutoLock || autoLock;
    lastActivity = Date.now();
  }
  async function removePin() {
    await LDB.setSettings({ pinSalt: null, pinHash: null });
    pinSalt = null; pinHash = null;
    locked = false;
    showLockScreen(false);
  }
  async function setAutoLock(v) {
    if (!AUTOLOCK_VALUES.includes(String(v))) return;
    autoLock = String(v);
    await LDB.setSetting('autoLock', autoLock);
    if (autoLock === 'never' || autoLock === 'immediate') { /* nothing */ }
  }

  window.LFAuth = {
    init, refresh, hasPin: () => !!pinHash, isLocked: () => locked,
    verifyPin, setPin, removePin, setAutoLock, getAutoLock: () => autoLock,
    lock, unlock, touch, AUTOLOCK_VALUES,
  };
})();
