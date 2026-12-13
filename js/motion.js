// Counts steps from the phone's motion sensor. Browsers only allow this while the app is open on the screen.
/** Returns a function to call with each reading (m/s² including gravity, time in ms); it returns the steps to add. */
export function stepCounter() {
  let gravity = 9.8, smooth = 0, prevT = 0, rising = false, low = 0, high = 0, lastStep = 0, run = 0;
  return (x, y, z, t) => {
    const dt = Math.min(Math.max(t - prevT, 1), 100), size = Math.hypot(x, y, z);
    prevT = t;
    gravity += (size - gravity) * Math.min(1, dt / 900);
    const was = smooth;
    smooth += (size - gravity - smooth) * Math.min(1, dt / 70);
    if (t - lastStep > 1600) run = 0; // stopped walking
    if (smooth > was) { if (!rising) { rising = true; low = was; } high = smooth; return 0; }
    if (!rising) return 0;
    rising = false; // just passed a peak
    if (high < .55 || high - low < 1.1 || t - lastStep < 290) return 0;
    lastStep = t;
    // Wait for a steady walk, so picking the phone up doesn't count.
    run++;
    return run < 8 ? 0 : run === 8 ? 8 : 1;
  };
}
export const canCount = () => 'DeviceMotionEvent' in globalThis && matchMedia('(pointer: coarse)').matches;
let stop = null;
export const counting = () => !!stop;
/** Starts counting; call from a tap, because iPhones ask for permission. Resolves to false if refused. */
export async function start(onSteps) {
  if (stop) return true;
  if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission().catch(() => 'denied') !== 'granted') return false;
  const count = stepCounter();
  const read = e => { const a = e.accelerationIncludingGravity; if (a?.x != null) { const n = count(a.x, a.y, a.z, e.timeStamp); if (n) onSteps(n); } };
  // The screen has to stay on, or the phone stops sending readings.
  let lock = null;
  const awake = () => { if (!document.hidden) navigator.wakeLock?.request('screen').then(l => { if (stop) lock = l; else l.release(); }).catch(() => {}); };
  addEventListener('devicemotion', read);
  document.addEventListener('visibilitychange', awake);
  stop = () => { removeEventListener('devicemotion', read); document.removeEventListener('visibilitychange', awake); lock?.release(); };
  awake();
  return true;
}
export function finish() { stop?.(); stop = null; }
