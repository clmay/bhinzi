// Native-only needs go through this small interface. These are the web
// implementations; a Tauri build can swap in plugin-backed ones (native
// keep-awake, scheduled local notifications) without touching the UI.

export interface Platform {
  /** Keep the screen awake until the returned function is called. */
  keepAwake(): () => void;
  /** Ask once for permission to show notifications. */
  prepareNotifications(): void;
  /** Schedule a notification with sound for `at`; returns a cancel function. */
  scheduleNotification(at: number, title: string, body: string): () => void;
  /** Start the alarm (sound + vibration); it repeats until stopAlarm(). */
  startAlarm(): void;
  stopAlarm(): void;
  /** Let the user keep `text` as a file. Resolves false if they backed out. */
  saveFile(name: string, text: string): Promise<boolean>;
}

const inTauri = () => '__TAURI_INTERNALS__' in window;

let audio: AudioContext | undefined;
let alarmTimer: ReturnType<typeof setInterval> | undefined;

function beep() {
  try {
    audio ??= new AudioContext();
    void audio.resume();
    const t = audio.currentTime;
    for (const offset of [0, 0.25, 0.5]) {
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.frequency.value = 880;
      gain.gain.setValueAtTime(0.0001, t + offset);
      gain.gain.exponentialRampToValueAtTime(0.4, t + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + offset + 0.18);
      osc.connect(gain).connect(audio.destination);
      osc.start(t + offset);
      osc.stop(t + offset + 0.2);
    }
  } catch {
    /* no audio available */
  }
  navigator.vibrate?.([200, 100, 200, 100, 200]);
}

export const platform: Platform = {
  keepAwake() {
    let lock: WakeLockSentinel | undefined;
    let released = false;
    const acquire = async () => {
      if (released || document.visibilityState !== 'visible') return;
      try {
        lock = await navigator.wakeLock?.request('screen');
      } catch {
        /* not allowed right now */
      }
    };
    // The lock is dropped whenever the page is hidden; take it again on return.
    document.addEventListener('visibilitychange', acquire);
    void acquire();
    return () => {
      released = true;
      document.removeEventListener('visibilitychange', acquire);
      void lock?.release();
    };
  },

  prepareNotifications() {
    // Must run from a tap so the browser lets the alarm sound play later.
    try {
      audio ??= new AudioContext();
      void audio.resume();
    } catch {
      /* no audio available */
    }
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      void Notification.requestPermission();
    }
  },

  scheduleNotification(at, title, body) {
    // The web can't hand a future notification to the OS, so this only fires
    // while the page is alive. Native builds should schedule a real one.
    const timer = setTimeout(() => {
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification(title, { body, tag: 'bhinzi-step' });
        } catch {
          /* some browsers only allow this from a service worker */
        }
      }
    }, Math.max(0, at - Date.now()));
    return () => clearTimeout(timer);
  },

  startAlarm() {
    if (alarmTimer) return;
    beep();
    alarmTimer = setInterval(beep, 1500);
  },

  stopAlarm() {
    if (!alarmTimer) return;
    clearInterval(alarmTimer);
    alarmTimer = undefined;
    navigator.vibrate?.(0);
  },

  async saveFile(name, text) {
    if (inTauri()) {
      // A webview has no downloads: ask where to save, then write the file natively.
      const { save } = await import('@tauri-apps/plugin-dialog');
      const { writeTextFile } = await import('@tauri-apps/plugin-fs');
      const path = await save({ defaultPath: name, filters: [{ name: 'Bhinzi backup', extensions: ['json'] }] });
      if (!path) return false;
      await writeTextFile(path, text);
      return true;
    }
    const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    return true;
  },
};
