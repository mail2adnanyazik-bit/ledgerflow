// ============================ LedgerFlow — Auth / Lock ============================
const LOCK_KEY = 'ledgerflow_passcode';
const LOCK_TIME_KEY = 'ledgerflow_last_unlock';

const lockScreen = document.getElementById('lock-screen');
const lockDots = document.getElementById('lock-dots');
const lockError = document.getElementById('lock-error');
const lockHelp = document.getElementById('lock-help');
const dots = lockDots.querySelectorAll('.dot');
let pinBuffer = '';
let unlockTimeout = null;

async function initAuth() {
  return new Promise((resolve) => {
    (async () => {
      const passcode = await window.ldb.getSetting('passcode', null);

      if (passcode) {
        // Check if auto-lock timeout has passed
        const lastUnlock = parseInt(localStorage.getItem(LOCK_TIME_KEY) || '0', 10);
        const timeoutSec = parseInt(await window.ldb.getSetting('passcodeTimeout', '30'), 10);
        const now = Date.now();
        const expired = timeoutSec > 0 && (now - lastUnlock) > timeoutSec * 1000;

        if (expired || !lastUnlock) {
          showLockScreen();
          // Wait for successful unlock
          const checkUnlock = setInterval(() => {
            if (lockScreen.classList.contains('hidden')) {
              clearInterval(checkUnlock);
              resolve();
            }
          }, 100);
        } else {
          hideLockScreen();
          resolve();
        }
      } else {
        hideLockScreen();
        resolve();
      }
    })();
  });
}

function showLockScreen() {
  lockScreen.classList.remove('hidden');
  pinBuffer = '';
  updateDots();
  lockError.textContent = '';
  // focus handling not needed for on-screen numpad
}

function hideLockScreen() {
  lockScreen.classList.add('hidden');
}

function updateDots() {
  dots.forEach((d, i) => {
    d.classList.toggle('filled', i < pinBuffer.length);
  });
}

function appendDigit(d) {
  if (pinBuffer.length >= 4) return;
  pinBuffer += d;
  updateDots();
  if (pinBuffer.length === 4) {
    setTimeout(() => checkPin(), 120);
  }
}

function backspace() {
  pinBuffer = pinBuffer.slice(0, -1);
  updateDots();
}

async function checkPin() {
  const passcode = await window.ldb.getSetting('passcode', null);
  if (pinBuffer === passcode) {
    localStorage.setItem(LOCK_TIME_KEY, Date.now().toString());
    hideLockScreen();
    pinBuffer = '';
    updateDots();
    lockError.textContent = '';
  } else {
    pinBuffer = '';
    updateDots();
    lockError.textContent = 'Incorrect PIN';
    setTimeout(() => { lockError.textContent = ''; }, 1500);
  }
}

function wireAuth() {
  document.querySelectorAll('.numpad-btn[data-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.key;
      if (key === 'delete') backspace(); else appendDigit(key);
    });
  });

  // Allow keyboard too
  document.addEventListener('keydown', (e) => {
    if (!lockScreen.classList.contains('hidden')) {
      if (/^[0-9]$/.test(e.key)) appendDigit(e.key);
      if (e.key === 'Backspace') backspace();
      if (e.key === 'Enter') { if (pinBuffer.length === 4) checkPin(); }
    }
  });
}

// Public
window.auth = {
  initAuth,
  showLockScreen,
  hideLockScreen,
  isLocked: () => lockScreen.classList.contains('hidden') === false,
};
