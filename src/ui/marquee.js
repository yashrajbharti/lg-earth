/**
 * Overflow-aware single-line marquee helper.
 *
 * - Keeps text strictly on 1 line with zero animation whenever it fits.
 * - Automatically engages a seamless infinite CSS marquee with soft edge fades
 *   only when content exceeds the available single-line width.
 * - Pauses on hover and respects `prefers-reduced-motion`.
 */
export function createAutoMarquee(el, { speedPxPerSec = 42, gapPx = 44 } = {}) {
  if (!el) return { setText: () => {}, setHtml: () => {}, measure: () => {} };

  el.classList.add('marquee-slot');
  el.style.setProperty('--marquee-gap', `${gapPx}px`);

  const track = document.createElement('span');
  track.className = 'marquee-track';

  const primaryItem = document.createElement('span');
  primaryItem.className = 'marquee-item';
  const primaryInner = document.createElement('span');
  primaryInner.className = 'marquee-inner';
  primaryItem.appendChild(primaryInner);

  const cloneItem = document.createElement('span');
  cloneItem.className = 'marquee-item marquee-clone';
  cloneItem.setAttribute('aria-hidden', 'true');
  const cloneInner = document.createElement('span');
  cloneInner.className = 'marquee-inner';
  cloneItem.appendChild(cloneInner);

  const initialHtml = el.innerHTML;
  el.textContent = '';
  primaryInner.innerHTML = initialHtml;
  cloneInner.innerHTML = initialHtml;
  track.append(primaryItem, cloneItem);
  el.appendChild(track);

  let lastValue = initialHtml;
  let lastOverflow = false;
  let rafId = 0;

  function measure() {
    rafId = 0;
    const slotW = el.clientWidth;
    if (slotW <= 0) return;

    const textW = Math.ceil(primaryInner.getBoundingClientRect().width);
    const overflows = lastOverflow ? textW > slotW - 1 : textW > slotW + 2;

    if (overflows !== lastOverflow) {
      lastOverflow = overflows;
      el.classList.toggle('is-marquee', overflows);
    }

    if (overflows) {
      const cyclePx = textW + gapPx;
      const durationSec = Math.max(6.5, cyclePx / speedPxPerSec);
      el.style.setProperty('--marquee-duration', `${durationSec.toFixed(2)}s`);
    }
  }

  function scheduleMeasure() {
    if (!rafId) rafId = requestAnimationFrame(measure);
  }

  function setText(text) {
    const str = String(text ?? '');
    if (str === lastValue) return;
    lastValue = str;
    primaryInner.textContent = str;
    cloneInner.textContent = str;
    scheduleMeasure();
  }

  function setHtml(html) {
    const str = String(html ?? '');
    if (str === lastValue) return;
    lastValue = str;
    primaryInner.innerHTML = str;
    cloneInner.innerHTML = str;
    scheduleMeasure();
  }

  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => scheduleMeasure());
    ro.observe(el);
  } else {
    window.addEventListener('resize', scheduleMeasure);
  }

  if (document.fonts?.ready) {
    document.fonts.ready.then(scheduleMeasure).catch(() => {});
  }

  scheduleMeasure();
  return { setText, setHtml, measure };
}
