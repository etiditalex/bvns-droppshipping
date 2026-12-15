export const ADMIN_IDLE_MS = 5 * 60 * 1000;

// Use the stable Supabase session identifier so refreshing a token cannot
// restart the timer. This identifier is used only for local UI state.
export function idleKey(token: string): string {
  const payload = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
  const { session_id } = JSON.parse(atob(payload));
  if (!session_id) throw new Error("Missing admin session ID");
  return "bvns-admin-activity:" + session_id;
}

export function beginAdminSession(token: string) {
  localStorage.setItem(idleKey(token), String(Date.now()));
}

export function activeAdminSession(token: string): boolean {
  try {
    const last = Number(localStorage.getItem(idleKey(token)));
    const elapsed = Date.now() - last;
    return last > 0 && elapsed >= 0 && elapsed < ADMIN_IDLE_MS;
  } catch {
    return false;
  }
}

export function watchAdminActivity(token: string, expire: () => void) {
  const key = idleKey(token);
  let timer: number | undefined;
  let stopped = false;
  let lastMove = 0;

  function check() {
    if (stopped) return;
    window.clearTimeout(timer);
    if (!activeAdminSession(token)) {
      stop();
      expire();
      return;
    }
    const last = Number(localStorage.getItem(key));
    timer = window.setTimeout(check, Math.max(0, last + ADMIN_IDLE_MS - Date.now()));
  }

  function activity(event: Event) {
    if (stopped || !event.isTrusted || document.visibilityState !== "visible") return;
    const now = Date.now();
    if (event.type === "pointermove" && now - lastMove < 250) return;
    if (event.type === "pointermove") lastMove = now;
    // A delayed timer in a sleeping tab must not let the first click revive it.
    if (!activeAdminSession(token)) return check();
    localStorage.setItem(key, String(now));
    check();
  }

  function sync(event: StorageEvent) {
    if (event.key === key || event.key === null) check();
  }

  const inputs = ["pointerdown", "pointermove", "keydown", "wheel", "touchstart", "touchmove", "input", "click"];
  function stop() {
    stopped = true;
    window.clearTimeout(timer);
    for (const name of inputs) window.removeEventListener(name, activity, true);
    window.removeEventListener("storage", sync);
    window.removeEventListener("pageshow", check);
    window.removeEventListener("focus", check);
    document.removeEventListener("visibilitychange", check);
  }
  for (const name of inputs) window.addEventListener(name, activity, { capture: true, passive: true });
  window.addEventListener("storage", sync);
  window.addEventListener("pageshow", check);
  window.addEventListener("focus", check);
  document.addEventListener("visibilitychange", check);
  check();
  return stop;
}
