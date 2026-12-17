// moon glass's desktop window from the page's side (decision 0049): whether the page runs in `moonglass-window`,
// and the frame's desktop chrome. `desktop/` at the top of the repository is the window itself.

export { desktopChrome } from './chrome.ts';
export type { ChromeOptions, DesktopChrome } from './chrome.ts';
export { askWhereToSave, askWindow, chromeLayout, desktopOf, DESKTOP_EVENT, EDGES, isDesktop, pressAsk, windowButtons } from '../core/desktop.ts';
export type { Ask, DesktopInfo, Edge, Frame, Platform, Safe, Saving, WindowState } from '../core/desktop.ts';
