// ============================ LedgerFlow — Auth / Lock ============================
const lockScreen = document.getElementById('screen-lock');
const lockDots = document.getElementById('lock-dots');
const lockError = document.getElementById('lock-error');
const dots = lockDots.querySelectorAll('.dot');
let pinBuffer = '';
let unlockResolve = null;

async function initAuth() {
  return new Promise((resolve) => {
    unlockResolve = resolve;
    (async () => {
      const passcode = await window.ldb.getSetting('passcode', null);

      if (passcode) {
        const lastUnlock = parseInt(localStorage.getItem('lf_unlock') || '0', 10);
        const timeoutSec = parseInt(await window.ldb.getSetting('passcodeTimeout', '30'), 10);
        const now = Date.now();
        const expired = timeoutSec > 0 && (now - lastUnlock) > timeoutSec * 1000;

        if (expired || !lastUnlock) {
          showLockScreen();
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
  lockScreen.classList.add('active');
  pinBuffer = '';
  updateDots();
  lockError.textContent = '';
}

function hideLockScreen() {
  lockScreen.classList.remove('active');
}

function updateDots() {
  dots.forEach((d, i) => d.classList.toggle('filled', i < pinBuffer.length));
}

function appendDigit(d) {
  if (pinBuffer.length >= 4) return;
  pinBuffer += d;
  updateDots();
  if (pinBuffer.length === 4) setTimeout(() => checkPin(), 120);
}

function backspace() {
  pinBuffer = pinBuffer.slice(0, -1);
  updateDots();
}

async function checkPin() {
  const passcode = await window.ldb.getSetting('passcode', null);
  if (pinBuffer === passcode) {
    localStorage.setItem('lf_unlock', Date.now().toString());
    hideLockScreen();
    pinBuffer = '';
    updateDots();
    lockError.textContent = '';
    if (unlockResolve) { unlockResolve(); unlockResolve = null; }
  } else {
    pinBuffer = '';
    updateDots();
    lockError.textContent = 'Incorrect PIN';
    setTimeout(() => { lockError.textContent = ''; }, 1500);
  }
}

document.querySelectorAll('.numpad-btn[data-key]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const key = btn.dataset.key;
    if (key === 'del') backspace(); else appendDigit(key);
  });
});

document.addEventListener('keydown', (e) => {
  if (lockScreen.classList.contains('active')) {
    if (/^[0-9]$/.test(e.key)) appendDigit(e.key);
    if (e.key === 'Backspace') backspace();
    if (e.key === 'Enter' && pinBuffer.length === 4) checkPin();
  }
});

window.auth = { initAuth, showLockScreen, hideLockScreen };
