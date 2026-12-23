// Spacing check with a mouse, a touch laptop and a phone: node smoke-density.js  (set JSDOM_PATH if jsdom lives elsewhere)
const { JSDOM, VirtualConsole } = require(process.env.JSDOM_PATH || 'jsdom');
const html = require('fs').readFileSync(__dirname + '/demo/index.html', 'utf8');
let pass = 0, fail = 0; const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL', m)); };
const open = async (hash, width, media, pick) => {
  const errs = [], vc = new VirtualConsole(); vc.on('jsdomError', e => { if (!/Not implemented/.test(e.message)) errs.push(e.message); }); vc.on('error', e => errs.push(String(e)));
  const w = new JSDOM(html, { runScripts: 'dangerously', url: 'https://x.test/' + hash, pretendToBeVisual: true, virtualConsole: vc, beforeParse(w) {
    w.innerWidth = width; w.matchMedia = q => ({ matches: media.test(q), addEventListener() { } }); w.scrollTo = () => { }; w.Element.prototype.scrollIntoView = () => { }; w.HTMLCanvasElement.prototype.getContext = () => null;
    if (pick) w.localStorage.setItem('tb-density', pick); } }).window;
  await new Promise(r => setTimeout(r, 300)); return { on: w.document.documentElement.classList.contains('compact'), errs: errs.concat(/is not defined/.test(w.document.body.textContent.slice(0, 0) + (w.document.querySelector('#view')?.textContent || '')) ? ['error on page'] : []), w };
};
(async () => {
  const h = '', mouse = await open(h, 1440, /pointer: fine/);
  ok(mouse.on && !mouse.errs.length, 'compact with a mouse ' + mouse.errs[0]);
  ok(!(await open(h, 600, /pointer: fine/)).on, 'comfort on a narrow window');
  ok(!(await open(h, 1440, /pointer: (fine|coarse)/)).on, 'touch laptop starts on comfort');
  ok((await open(h, 1440, /pointer: (fine|coarse)/, 'compact')).on, 'compact can be chosen on a touch laptop');
  ok(!(await open(h, 1440, /pointer: fine/, 'comfort')).on, 'comfort choice is kept');

  console.log(`${pass} passed, ${fail} failed`); process.exit(fail ? 1 : 0);
})();
