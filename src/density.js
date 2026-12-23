/* ---------- spacing: Comfort or Compact, same file in every Time Blocking app ----------
   Compact is the default with a mouse on a wide window. Touch screens start on Comfort; phones always use it.
   One choice is shared by all apps on the same site. */
const densPick = v => { try { if (v) localStorage.setItem('tb-density', v); return localStorage.getItem('tb-density'); } catch (e) { return v; } };
let densV = densPick();
const densCan = () => matchMedia('(pointer: fine)').matches && innerWidth > 900 && densHere();
const densWant = () => densV ? densV === 'compact' : !matchMedia('(any-pointer: coarse)').matches;
const applyDens = () => document.documentElement.classList.toggle('compact', densCan() && densWant());
const densMenu = () => { if (!densCan()) return ''; const id = document.documentElement.lang === 'id'; return `<div class="over" style="padding:6px 12px">${id ? 'Kerapatan' : 'Spacing'}</div>${[['comfort', id ? 'Lega' : 'Comfort'], ['compact', id ? 'Rapat' : 'Compact']].map(([k, l]) => `<button type="button" role="menuitemradio" aria-checked="${densWant() === (k === 'compact')}" data-dens="${k}">${l}</button>`).join('')}`; };
document.addEventListener('click', e => {
  const b = e.target.closest?.('[data-dens]'); if (!b) return;
  densV = b.dataset.dens; densPick(densV); applyDens();
  document.querySelectorAll('[data-dens]').forEach(x => x.setAttribute('aria-checked', x.dataset.dens === densV));
  dispatchEvent(new Event('resize'));
});
addEventListener('resize', applyDens);
const densHere = () => true;
applyDens(); // so sign-in and loading screens match

