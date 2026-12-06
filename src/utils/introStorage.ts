export const INTRO_HIDE_STORAGE_KEY = 'smart_teaching_board_hide_intro_v1';

export function loadHideIntroOnStartup(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return window.localStorage.getItem(INTRO_HIDE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveHideIntroOnStartup(hide: boolean): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    if (hide) {
      window.localStorage.setItem(INTRO_HIDE_STORAGE_KEY, 'true');
    } else {
      window.localStorage.removeItem(INTRO_HIDE_STORAGE_KEY);
    }
    return true;
  } catch {
    return false;
  }
}
