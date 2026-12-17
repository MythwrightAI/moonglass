// What the window adds to the app's own page, before any of its scripts (`told::page_manners`): a link pressed that
// leads out of the app is handed to the system's browser, and what a browser would say, the window's page says: how to
// leave full screen, and where a file was saved. Run in the page itself and in none of its frames, after what the window
// says it is (`window.moonglassDesktop`), whose `ask` is the one way to speak to it.
(() => {
  const ask = window.moonglassDesktop?.ask;
  if (window.top !== window || !ask) return;
  const read = URL;
  /** The address, where it is of the web or of mail and not the app's. */
  const outside = (href) => {
    try {
      const to = new read(href, document.baseURI);
      const own = to.origin === location.origin;
      return !own && ['http:', 'https:', 'mailto:'].includes(to.protocol) ? to.href : null;
    } catch {
      return null;
    }
  };
  const hand = (to) => ask({ outside: to });

  // A person's press on a link, by the pointer or by Enter, that the page itself did nothing with.
  const pressed = (event) => {
    if (!event.isTrusted || event.defaultPrevented || event.button > 1) return;
    const link = event.composedPath().find((one) => one instanceof Element && one.matches('a[href], area[href]'));
    const to = link && typeof link.href === 'string' ? outside(link.href) : null;
    if (!to) return;
    event.preventDefault();
    hand(to);
  };
  window.addEventListener('click', pressed);
  window.addEventListener('auxclick', pressed);
  // A window the page asks for as it answers a press; one asked for by itself is none.
  const open = window.open;
  window.open = function (href, ...rest) {
    const to = href === undefined ? null : outside(String(href));
    if (!to) return open.call(window, href, ...rest);
    if (navigator.userActivation?.isActive) hand(to);
    return null;
  };

  /** A line at the foot of the page for a few seconds, over all of it, a thing in full screen too. */
  let note = null;
  let going = 0;
  const say = (words) => {
    note?.remove();
    clearTimeout(going);
    note = document.createElement('div');
    note.className = 'mg-window-note';
    note.setAttribute('role', 'status');
    note.setAttribute('popover', 'manual');
    note.textContent = words;
    Object.assign(note.style, { position: 'fixed', inset: 'auto 0 32px', margin: '0 auto', width: 'fit-content', maxWidth: '80vw', boxSizing: 'border-box', padding: '8px 14px', border: '1px solid rgba(255, 255, 255, 0.22)', borderRadius: '2px', background: 'rgba(16, 18, 24, 0.94)', color: '#fff', font: '13px system-ui, sans-serif', pointerEvents: 'none', zIndex: '2147483002' });
    document.body.append(note);
    note.showPopover?.();
    going = setTimeout(() => {
      note?.remove();
      note = null;
    }, 4000);
  };
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) say('Press Esc to leave full screen');
    else note?.remove();
  });
  window.addEventListener('moonglass-saved', (event) => {
    const { name, saved, folder, missed } = event.detail ?? {};
    const where = typeof folder === 'string' && folder ? folder : 'Downloads';
    if (!saved) say(`${name} could not be saved`);
    else if (missed) say(`${name} could not be put there, so it is in ${where}`);
    else say(`Saved ${name} in ${where}`);
  });
})();
