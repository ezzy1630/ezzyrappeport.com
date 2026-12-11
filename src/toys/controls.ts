/** The line of words under a toy eases over when it changes. */
export function smoothControls(root: ParentNode) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  root.querySelectorAll<HTMLElement>('.toy [data-say]').forEach((el) =>
    new MutationObserver(() => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out' })).observe(el, { childList: true, characterData: true, subtree: true }),
  );
}
