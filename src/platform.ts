// The few things that depend on where the app runs.
export const inTauri = () => '__TAURI_INTERNALS__' in window;

/** Keep the screen on until the returned function is called. */
export function keepAwake(): () => void {
  let lock: WakeLockSentinel | undefined;
  let over = false;
  const take = async () => {
    if (over || document.visibilityState !== 'visible') return;
    try {
      lock = await navigator.wakeLock?.request('screen');
      if (over) void lock?.release();
    } catch {
      /* not allowed right now */
    }
  };
  // The lock is dropped whenever the page is hidden; take it again on return.
  document.addEventListener('visibilitychange', take);
  void take();
  return () => {
    over = true;
    document.removeEventListener('visibilitychange', take);
    void lock?.release();
  };
}

// ---------- Sound ----------

let audio: AudioContext | undefined;
let planned: OscillatorNode[] = [];

/** Browsers only allow sound that begins from a tap, so call this from one. True if it was locked until now. */
export function unlockSound(): boolean {
  const first = audio?.state !== 'running';
  try {
    audio ??= new AudioContext();
    void audio.resume();
  } catch {
    /* no audio here */
  }
  return first;
}

function note(ctx: AudioContext, freq: number, when: number, length: number, level: number) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(0.0001, when);
  gain.gain.exponentialRampToValueAtTime(level, when + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, when + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(when);
  osc.stop(when + length + 0.05);
  planned.push(osc);
}

/**
 * Hand every coming chime to the audio clock at once. It keeps time even when the page is in the
 * background and its own timers are slowed down.
 */
export function planChimes(changes: { at: number; last: boolean }[]) {
  cancelChimes();
  const ctx = audio;
  if (!ctx) return;
  void ctx.resume();
  for (const { at, last } of changes) {
    const when = ctx.currentTime + (at - Date.now()) / 1000;
    for (const s of [3, 2, 1]) if (when - s > ctx.currentTime) note(ctx, 440, when - s, 0.09, 0.12);
    if (when < ctx.currentTime) continue;
    const tune = last ? [659.25, 830.61, 987.77, 1318.5] : [659.25, 987.77];
    tune.forEach((f, i) => note(ctx, f, when + i * 0.13, 0.7, 0.32));
  }
}

export function cancelChimes() {
  for (const o of planned) {
    try {
      o.stop();
      o.disconnect();
    } catch {
      /* already over */
    }
  }
  planned = [];
}

export const buzz = (pattern: number | number[]) => void navigator.vibrate?.(pattern);

// ---------- Files and links ----------

/** Let the user keep text as a file. Resolves false if they backed out. */
export async function saveFile(name: string, text: string): Promise<boolean> {
  if (inTauri()) {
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
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return true;
}
