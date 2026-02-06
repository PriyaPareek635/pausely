document.addEventListener('DOMContentLoaded', init);

const enableToggle = document.getElementById('enableToggle');
const intervalSlider = document.getElementById('intervalSlider');
const intervalValue = document.getElementById('intervalValue');
const nextReminder = document.getElementById('nextReminder');
const completedCount = document.getElementById('completedCount');
const snoozedCount = document.getElementById('snoozedCount');
const testBtn = document.getElementById('testBtn');
const container = document.querySelector('.container');

async function init() {
  await loadStatus();

  enableToggle.addEventListener('change', handleToggle);
  intervalSlider.addEventListener('input', handleSliderInput);
  intervalSlider.addEventListener('change', handleSliderChange);
  testBtn.addEventListener('click', handleTest);

  // Refresh status periodically
  setInterval(loadStatus, 10000);
}

async function loadStatus() {
  try {
    const status = await chrome.runtime.sendMessage({ type: 'getStatus' });

    enableToggle.checked = status.enabled;
    intervalSlider.value = status.interval;
    intervalValue.textContent = `${status.interval} min`;

    completedCount.textContent = status.stats.completed;
    snoozedCount.textContent = status.stats.snoozed;

    updateNextReminder(status.nextReminder, status.enabled);
    updateDisabledState(status.enabled);
  } catch (error) {
    console.log('Could not load status:', error);
  }
}

function updateNextReminder(timestamp, enabled) {
  if (!enabled) {
    nextReminder.textContent = 'Paused';
    return;
  }

  if (!timestamp) {
    nextReminder.textContent = '--';
    return;
  }

  const now = Date.now();
  const diff = timestamp - now;

  if (diff <= 0) {
    nextReminder.textContent = 'Soon...';
    return;
  }

  const minutes = Math.ceil(diff / 60000);
  if (minutes === 1) {
    nextReminder.textContent = '1 minute';
  } else if (minutes < 60) {
    nextReminder.textContent = `${minutes} minutes`;
  } else {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    nextReminder.textContent = mins > 0 ? `${hours}h ${mins}m` : `${hours}h`;
  }
}

function updateDisabledState(enabled) {
  if (enabled) {
    container.classList.remove('disabled');
  } else {
    container.classList.add('disabled');
  }
}

async function handleToggle() {
  const enabled = enableToggle.checked;
  await chrome.runtime.sendMessage({
    type: 'updateSettings',
    settings: { enabled }
  });
  updateDisabledState(enabled);

  if (enabled) {
    // Reload to get updated next reminder
    setTimeout(loadStatus, 500);
  } else {
    nextReminder.textContent = 'Paused';
  }
}

function handleSliderInput() {
  intervalValue.textContent = `${intervalSlider.value} min`;
}

async function handleSliderChange() {
  const interval = parseInt(intervalSlider.value, 10);
  await chrome.runtime.sendMessage({
    type: 'updateSettings',
    settings: { interval }
  });
  // Reload to get updated next reminder
  setTimeout(loadStatus, 500);
}

async function handleTest() {
  testBtn.textContent = 'Showing...';
  testBtn.disabled = true;

  await chrome.runtime.sendMessage({ type: 'testReminder' });

  setTimeout(() => {
    testBtn.textContent = 'Test Reminder';
    testBtn.disabled = false;
  }, 1000);
}
