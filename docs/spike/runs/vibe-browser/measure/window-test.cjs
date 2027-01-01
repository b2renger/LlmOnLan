// What the trial's window must be able to do before it judges or helps anybody: drag in a drawing, drag an HTML card, move a box, answer a page's question,
// say a file saved and a file asked for, set a colour and a slider. No model. One hidden window, about 15 s.   node window-test.cjs
process.env.TRIAL_PROBE = '1';
const path = require('path'), { serve, hands, WORK } = require('../lib.cjs');
(async () => {
    const srv = await serve(path.join(__dirname, 'window-test')), w = await hands('window', srv.url, path.join(WORK, 'window-test')); let bad = 0;
    const must = (what, ok, saw) => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', what, ok ? '' : '| ' + String(saw).slice(0, 400)); };
    const first = (await w.call('open')).text; console.log(first);
    const mark = (l) => (/\[(e\d+)\]/.exec(first.split('\n').find((x) => x.includes(l)) || '') || [])[1];
    const js = async (code) => JSON.parse((await w.call('probe', { code })).text);
    must('a card that moves keeps its own button in the reading', /movable "Draw the plan/.test(first) && /button "x"/.test(first), first);
    let a = await w.call('drag', { on: mark('paper'), path: [[20, 20], [200, 20], [200, 150]] });
    must('a line is drawn along the way', await js('(() => { const d = (x, y) => g.getImageData(x - 2, y - 2, 5, 5).data.some((v) => v); return d(100, 20) && d(200, 100) && !d(100, 100); })()'), a.text);
    a = await w.call('drag', { on: mark('Draw the plan'), to: mark('Done') }); must('an HTML card is dropped in the other column', /dropped in b/.test(a.text) && await js('c.parentElement.id') === 'b', a.text);
    must('and its drag is ended', await js('document.body.dataset.end') === '1', await js('document.body.dataset.end || ""'));
    a = await w.call('drag', { path: [[640, 40], [700, 140]] }); must('a box follows the mouse', /box at 660,120/.test(a.text), a.text);
    a = await w.call('click', { on: mark('Clear') }); must('a question is answered yes, and said', /cleared/.test(a.text) && /asks: "Clear the whole drawing\?"/.test(a.text), a.text);
    a = await w.call('click', { on: mark('Save') }); must('a file saved is said', /file to save: "drawing.png"/.test(a.text), a.text);
    a = await w.call('click', { on: mark('photo') }); must('a file asked for is said, no dialog', /asked for a file/.test(a.text), a.text);
    a = await w.call('click', { on: mark('"colour"') }); must('a press on a colour field says how', !a.ok && /with type/.test(a.text), a.text);
    a = await w.call('type', { on: mark('"colour"'), text: '#ff8800' }); must('a colour is set', /colour #ff8800/.test(a.text), a.text);
    a = await w.call('type', { on: mark('"size"'), text: '20' }); must('a slider is set', /size 20/.test(a.text), a.text);
    await js("document.querySelector('label').click(), 1"); await new Promise((r) => setTimeout(r, 1500));   // a colour picker asked for by the page: nothing must come on the screen (see the README)
    const small = (await w.call('open', { width: 390 })).text; must('on a phone, what is for a finger only is there', /button "finger"/.test(small) && !/button "finger"/.test(first), small);
    const on = (l) => /\[(e\d+)\]/.exec(small.split('\n').find((x) => x.includes(l)) || '')[1];
    a = await w.call('click', { on: on('"finger"') }); must('a tap is a touch and a click', /touched and clicked/.test(a.text), a.text);
    a = await w.call('drag', { on: on('paper'), path: [[20, 20], [200, 20], [200, 150]] }); must('a finger draws', await js('(() => { const d = (x, y) => g.getImageData(x - 2, y - 2, 5, 5).data.some((v) => v); return d(100, 20) && d(200, 100) && !d(100, 100); })()'), a.text);
    a = await w.call('read'); must('the window still answers', a.ok, a.text);
    await w.close(); srv.close(); console.log(bad ? bad + ' FAILED' : 'all good'); process.exit(bad ? 1 : 0);
})();
