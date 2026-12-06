// localStorage can be unavailable (private windows), so every access is guarded.
export function load(key, fallback) {
  try {
    const raw = localStorage.getItem(`teleprompter.${key}`);
    return raw === null ? fallback : JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    if (value === null) localStorage.removeItem(`teleprompter.${key}`);
    else localStorage.setItem(`teleprompter.${key}`, JSON.stringify(value));
  } catch {
    // The app still works; it just will not remember.
  }
}
