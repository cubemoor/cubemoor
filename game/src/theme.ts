// 1.1.3: seasonal themes (Halloween) are removed from the game — no more pumpkin buttons,
// bats, pumpkins in the menu or in the worlds, spooky splashes and music. The flag is
// permanently off and setTheme is a no-op so the rest of the code compiles untouched.
let onThemeChange: (() => void) | null = null;

/** called when the theme changes — never fires now */
export const setThemeHook = (f: () => void) => { onThemeChange = f; };

/** no-op: the seasonal theme cannot be switched on anymore */
export function setTheme(_name: string) {
  void onThemeChange;
}

export const isHalloween = () => false;
export const hwSplash = () => '';
