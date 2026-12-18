// Copied from github.com/gabrieldorosh/ui-patterns (C04 Origin aware menus), with a larger gap.
/**
 * Origin aware menus.
 *
 * Markup:
 *   <button class="oam__trigger" aria-expanded="false" aria-controls="menu-id">Account</button>
 *   <div class="oam__menu" id="menu-id" hidden>
 *     <ul><li><a class="oam__item" href="/profile">Profile</a></li>...</ul>
 *   </div>
 *
 * Usage: initOriginMenu(triggerButton) -> { open(), close(), destroy() }
 *
 * Behaviour: opens below the trigger (flips above / aligns right near the
 * viewport edge), scales out from the trigger's centre, moves focus to the
 * first item. Escape or choosing an item closes and returns focus to the
 * trigger; clicking outside or tabbing away closes it.
 * This is a disclosure menu (no role="menu"): items are normal links and
 * buttons reached with Tab.
 *
 * Motion variants (data-variant on the menu): default is a spring scale with
 * a blur-in and items cascading in; "reveal" is a circular clip that grows
 * from the trigger. Closing is quicker than opening.
 */
const EDGE = 8; // px kept clear of the viewport edge
const GAP = 12; // px between trigger and menu

export function initOriginMenu(trigger) {
  const menu = document.getElementById(trigger.getAttribute('aria-controls'));
  let closeTimer;

  const isOpen = () => menu.dataset.state === 'open' || menu.dataset.state === 'opening';
  const items = () => [...menu.querySelectorAll('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')];

  function position() {
    const t = trigger.getBoundingClientRect();
    const w = menu.offsetWidth;
    const h = menu.offsetHeight;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;

    let left = t.left;
    let align = 'start';
    if (left + w > vw - EDGE) { left = t.right - w; align = 'end'; }
    left = Math.max(EDGE, Math.min(left, vw - w - EDGE));

    let top = t.bottom + GAP;
    let side = 'bottom';
    const spaceBelow = vh - t.bottom;
    if (top + h > vh - EDGE && t.top > spaceBelow) { top = t.top - GAP - h; side = 'top'; }

    // Origin = trigger centre, expressed in the menu's own coordinates.
    const originX = Math.max(0, Math.min(w, t.left + t.width / 2 - left));
    const originY = side === 'bottom' ? 0 : h;

    menu.style.left = `${Math.round(left)}px`;
    menu.style.top = `${Math.round(top)}px`;
    menu.style.transformOrigin = `${Math.round(originX)}px ${originY}px`;
    menu.style.setProperty('--oam-ox', `${Math.round(originX)}px`);
    menu.style.setProperty('--oam-oy', `${originY}px`);
    menu.style.setProperty('--oam-dir', side === 'bottom' ? '1' : '-1');
    menu.dataset.side = side;
    menu.dataset.align = align;
  }

  function open() {
    if (isOpen()) return;
    clearTimeout(closeTimer);
    menu.hidden = false;
    menu.dataset.state = 'opening';
    position();
    trigger.setAttribute('aria-expanded', 'true');
    menu.offsetWidth; // start the transition from the closed styles
    menu.dataset.state = 'open';
    items()[0]?.focus();
    document.addEventListener('pointerdown', onOutside, true);
    window.addEventListener('resize', position);
    window.addEventListener('scroll', position, true);
  }

  function close({ returnFocus = false } = {}) {
    if (!isOpen()) return;
    menu.dataset.state = 'closing';
    trigger.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', onOutside, true);
    window.removeEventListener('resize', position);
    window.removeEventListener('scroll', position, true);
    if (returnFocus) trigger.focus();
    const ms = Math.max(0, ...getComputedStyle(menu).transitionDuration.split(',').map((d) => parseFloat(d) * 1000 || 0));
    closeTimer = setTimeout(() => {
      menu.hidden = true;
      menu.dataset.state = 'closed';
    }, ms);
  }

  function onOutside(event) {
    if (!menu.contains(event.target) && !trigger.contains(event.target)) close();
  }

  function onTriggerClick() {
    isOpen() ? close() : open();
  }

  function onKeydown(event) {
    if (event.key === 'Escape' && isOpen()) {
      event.preventDefault();
      close({ returnFocus: true });
    }
  }

  function onMenuClick(event) {
    if (event.target.closest('.oam__item')) close({ returnFocus: true });
  }

  function onFocusOut(event) {
    const next = event.relatedTarget;
    if (next && !menu.contains(next) && next !== trigger) close();
  }

  trigger.setAttribute('aria-expanded', 'false');
  menu.dataset.state = 'closed';
  menu.querySelectorAll('li').forEach((li, i) => li.style.setProperty('--i', String(i)));
  trigger.addEventListener('click', onTriggerClick);
  trigger.addEventListener('keydown', onKeydown);
  menu.addEventListener('keydown', onKeydown);
  menu.addEventListener('click', onMenuClick);
  menu.addEventListener('focusout', onFocusOut);

  return {
    open,
    close,
    destroy() {
      close();
      trigger.removeEventListener('click', onTriggerClick);
      trigger.removeEventListener('keydown', onKeydown);
      menu.removeEventListener('keydown', onKeydown);
      menu.removeEventListener('click', onMenuClick);
      menu.removeEventListener('focusout', onFocusOut);
    },
  };
}
