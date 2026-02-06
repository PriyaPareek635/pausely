// Micro Break Reminder - Background Service Worker

const ALARM_NAME = 'microBreakReminder';
const DEFAULT_INTERVAL = 25; // minutes
const SNOOZE_DURATION = 10; // minutes

const REMINDER_MESSAGES = [
  { text: "Blink slowly for 20 seconds", emoji: "👀", category: "eyes" },
  { text: "Look at something 20 feet away for 20 seconds", emoji: "🌳", category: "eyes" },
  { text: "Close your eyes and take 3 deep breaths", emoji: "😌", category: "eyes" },
  { text: "Roll your shoulders back 5 times", emoji: "🧍", category: "posture" },
  { text: "Stretch your neck gently side to side", emoji: "🙆", category: "posture" },
  { text: "Stand up and stretch for a moment", emoji: "🧘", category: "posture" },
  { text: "Sip some water", emoji: "💧", category: "hydration" },
  { text: "Time for a quick water break", emoji: "🥤", category: "hydration" },
  { text: "Take a deep breath and relax", emoji: "🌬️", category: "mental" },
  { text: "Unclench your jaw and relax your face", emoji: "😊", category: "mental" },
  { text: "Check your posture - sit up straight", emoji: "🪑", category: "posture" }
];

// Initialize extension on install
chrome.runtime.onInstalled.addListener(async () => {
  const settings = await chrome.storage.local.get(['interval', 'enabled']);

  if (settings.interval === undefined) {
    await chrome.storage.local.set({
      interval: DEFAULT_INTERVAL,
      enabled: true,
      lastReminder: null,
      stats: { completed: 0, skipped: 0, snoozed: 0 }
    });
  }

  if (settings.enabled !== false) {
    startAlarm(settings.interval || DEFAULT_INTERVAL);
  }
});

// Start the reminder alarm
async function startAlarm(intervalMinutes) {
  await chrome.alarms.clear(ALARM_NAME);
  chrome.alarms.create(ALARM_NAME, {
    delayInMinutes: intervalMinutes,
    periodInMinutes: intervalMinutes
  });
}

// Stop the reminder alarm
async function stopAlarm() {
  await chrome.alarms.clear(ALARM_NAME);
}

// Get a random reminder message
function getRandomReminder() {
  const index = Math.floor(Math.random() * REMINDER_MESSAGES.length);
  return REMINDER_MESSAGES[index];
}

// Show reminder in the active tab
async function showReminder() {
  const reminder = getRandomReminder();

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (tab && tab.id && !tab.url.startsWith('chrome://')) {
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: injectReminder,
        args: [reminder]
      });

      await chrome.storage.local.set({ lastReminder: Date.now() });
    }
  } catch (error) {
    console.log('Could not show reminder in tab:', error.message);
  }
}

// This function is injected into the page
function injectReminder(reminder) {
  // Remove existing reminder if any
  const existing = document.getElementById('micro-break-reminder');
  if (existing) existing.remove();

  // Create container
  const container = document.createElement('div');
  container.id = 'micro-break-reminder';
  container.innerHTML = `
    <style>
      #micro-break-reminder {
        position: fixed;
        top: 20px;
        right: 20px;
        z-index: 2147483647;
        font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        animation: slideIn 0.3s ease-out;
      }
      @keyframes slideIn {
        from { transform: translateX(120%); opacity: 0; }
        to { transform: translateX(0); opacity: 1; }
      }
      @keyframes slideOut {
        from { transform: translateX(0); opacity: 1; }
        to { transform: translateX(120%); opacity: 0; }
      }
      .mbr-card {
        background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
        border-radius: 16px;
        padding: 20px 24px;
        box-shadow: 0 10px 40px rgba(102, 126, 234, 0.4);
        max-width: 320px;
        color: white;
      }
      .mbr-emoji {
        font-size: 32px;
        margin-bottom: 8px;
      }
      .mbr-text {
        font-size: 16px;
        font-weight: 500;
        line-height: 1.4;
        margin-bottom: 16px;
      }
      .mbr-buttons {
        display: flex;
        gap: 10px;
      }
      .mbr-btn {
        flex: 1;
        padding: 10px 16px;
        border: none;
        border-radius: 8px;
        font-size: 14px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.2s ease;
      }
      .mbr-btn:hover {
        transform: translateY(-1px);
      }
      .mbr-snooze {
        background: rgba(255,255,255,0.2);
        color: white;
      }
      .mbr-snooze:hover {
        background: rgba(255,255,255,0.3);
      }
      .mbr-skip {
        background: white;
        color: #667eea;
      }
      .mbr-skip:hover {
        background: #f0f0f0;
      }
      .mbr-close {
        position: absolute;
        top: 8px;
        right: 12px;
        background: none;
        border: none;
        color: rgba(255,255,255,0.7);
        font-size: 20px;
        cursor: pointer;
        padding: 4px;
        line-height: 1;
      }
      .mbr-close:hover {
        color: white;
      }
    </style>
    <div class="mbr-card">
      <button class="mbr-close" id="mbr-close">&times;</button>
      <div class="mbr-emoji">${reminder.emoji}</div>
      <div class="mbr-text">${reminder.text}</div>
      <div class="mbr-buttons">
        <button class="mbr-btn mbr-snooze" id="mbr-snooze">Snooze 10m</button>
        <button class="mbr-btn mbr-skip" id="mbr-skip">Got it!</button>
      </div>
    </div>
  `;

  document.body.appendChild(container);

  // Auto-dismiss after 30 seconds
  const autoDismiss = setTimeout(() => {
    dismissReminder('auto');
  }, 30000);

  function dismissReminder(action) {
    clearTimeout(autoDismiss);
    container.style.animation = 'slideOut 0.3s ease-in forwards';
    setTimeout(() => container.remove(), 300);

    // Send action to background
    chrome.runtime.sendMessage({ type: 'reminderAction', action });
  }

  document.getElementById('mbr-snooze').addEventListener('click', () => dismissReminder('snooze'));
  document.getElementById('mbr-skip').addEventListener('click', () => dismissReminder('skip'));
  document.getElementById('mbr-close').addEventListener('click', () => dismissReminder('skip'));
}

// Handle alarm trigger
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === ALARM_NAME) {
    showReminder();
  }
});

// Handle messages from popup and content
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'reminderAction') {
    handleReminderAction(message.action);
  } else if (message.type === 'updateSettings') {
    handleSettingsUpdate(message.settings);
  } else if (message.type === 'getStatus') {
    getStatus().then(sendResponse);
    return true; // Keep channel open for async response
  } else if (message.type === 'testReminder') {
    showReminder();
  }
});

async function handleReminderAction(action) {
  const { stats } = await chrome.storage.local.get('stats');
  const newStats = stats || { completed: 0, skipped: 0, snoozed: 0 };

  if (action === 'snooze') {
    newStats.snoozed++;
    // Clear current alarm and set a snooze alarm
    await chrome.alarms.clear(ALARM_NAME);
    chrome.alarms.create(ALARM_NAME, {
      delayInMinutes: SNOOZE_DURATION
    });
  } else if (action === 'skip') {
    newStats.completed++;
  }

  await chrome.storage.local.set({ stats: newStats });
}

async function handleSettingsUpdate(settings) {
  await chrome.storage.local.set(settings);

  if (settings.enabled === false) {
    await stopAlarm();
  } else if (settings.enabled === true || settings.interval) {
    const current = await chrome.storage.local.get('interval');
    await startAlarm(settings.interval || current.interval || DEFAULT_INTERVAL);
  }
}

async function getStatus() {
  const data = await chrome.storage.local.get(['interval', 'enabled', 'stats', 'lastReminder']);
  const alarm = await chrome.alarms.get(ALARM_NAME);

  return {
    interval: data.interval || DEFAULT_INTERVAL,
    enabled: data.enabled !== false,
    stats: data.stats || { completed: 0, skipped: 0, snoozed: 0 },
    lastReminder: data.lastReminder,
    nextReminder: alarm ? alarm.scheduledTime : null
  };
}
