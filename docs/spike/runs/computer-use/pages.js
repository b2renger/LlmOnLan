// Five small screens written for this measurement, 30 targets. Nothing here is a picture of a real screen or of a real app.
// data-t marks a target. `mute` marks an icon that carries no name for the accessibility tree, as many real apps have.
const I = {   // icons drawn by hand, 24 by 24
    archive: '<rect x="3" y="4" width="18" height="5"/><path d="M5 9v11h14V9M10 13h4"/>',
    trash: '<path d="M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7"/>',
    flag: '<path d="M5 21V4h12l-3 4 3 4H5"/>',
    mail: '<rect x="3" y="5" width="18" height="14"/><path d="M3 6l9 7 9-7"/>',
    gear: '<circle cx="12" cy="12" r="4"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4M5 5l3 3M16 16l3 3M19 5l-3 3M8 16l-3 3"/>',
    clip: '<path d="M8 12l6-6a3 3 0 014 4l-8 8a5 5 0 01-7-7l8-8"/>',
    brush: '<path d="M20 3L9 14M9 14c-3 0-4 2-4 4s-1 2-2 2c4 2 9 1 9-3a3 3 0 00-3-3z"/>',
    eraser: '<path d="M4 15l9-10 7 6-9 9H7zM9 10l7 6M4 21h16"/>',
    crop: '<path d="M6 2v16h16M2 6h16v16"/>',
    drop: '<path d="M12 3c4 6 6 8 6 12a6 6 0 01-12 0c0-4 2-6 6-12z"/>',
    text: '<path d="M4 6V4h16v2M12 4v16M8 20h8"/>',
    lasso: '<ellipse cx="12" cy="9" rx="9" ry="6"/><path d="M6 14c-2 2 1 4 0 7"/>',
    hand: '<path d="M7 12V6a1.500 1.500 0 013 0v5V4a1.500 1.500 0 013 0v7V6a1.500 1.500 0 013 0v8c0 5-2 7-5 7s-5-2-7-6l-2-3a1.500 1.500 0 013-1z"/>',
    zoom: '<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6M7 10h6M10 7v6"/>',
    eye: '<path d="M2 12c5-8 15-8 20 0-5 8-15 8-20 0z"/><circle cx="12" cy="12" r="3"/>',
    lock: '<rect x="5" y="11" width="14" height="10"/><path d="M8 11V7a4 4 0 018 0v4"/>',
    dots: '<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>',
    x: '<path d="M5 5l14 14M19 5L5 19"/>', undo: '<path d="M8 4L3 9l5 5M3 9h11a6 6 0 010 12h-3"/>', redo: '<path d="M16 4l5 5-5 5M21 9H10a6 6 0 000 12h3"/>',
};
const icon = (n, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.800">${I[n]}</svg>`;
const ib = (n, name, t = '', mute = false, s = 18) => `<button class="ib" ${mute ? '' : `aria-label="${name}"`} ${t ? `data-t="${t}"` : ''}>${icon(n, s)}</button>`;

const people = ['Ada Moreau', 'Tom Leroy', 'Print shop', 'Ines Garcia', 'Library', 'Noah Petit', 'Studio B', 'Lea Fontaine', 'Rail tickets', 'Hugo Blanc', 'Museum news', 'Sara Roux'];
const subj = ['Room for Thursday', 'Posters, second proof', 'Your order is ready', 'Photos of the visit', 'Two books are late', 'Laser cutter key', 'Sound test at 4', 'Jury dates', 'Your trip on Monday', 'Wood for the model', 'New show in spring', 'Lunch?'];
const mail = `<div class="bar">${ib('archive', 'Archive')}${ib('trash', 'Delete message', 'm-trash')}${ib('mail', 'Mark as unread')}${ib('flag', 'Flag', 'm-flag', true)}<span class="grow"></span>
 <input placeholder="Search mail" aria-label="Search mail" data-t="m-search" style="width:260px">${ib('gear', 'Settings')}</div>
 <div class="cols"><nav style="width:170px"><button class="pri" data-t="m-new">New message</button>${['Inbox', 'Drafts', 'Sent', 'Archive', 'Spam', 'Bin'].map((f) => `<a href="#">${f}</a>`).join('')}</nav>
 <div class="list" style="width:32%">${people.map((p, i) => `<div class="row" role="button" tabindex="0" ${i === 5 ? 'data-t="m-row"' : ''}><b>${p}</b><span>${subj[i]}</span></div>`).join('')}</div>
 <article><h2>Posters, second proof</h2><p>From Tom Leroy to you, 12:04</p><p>The blue is still too dark. I moved the date under the title and left more room at the bottom for the two logos. Can you look before four?</p>
 <p><a href="#" class="small">Show pictures</a> &nbsp; <a href="#" class="small" data-t="m-unsub">Unsubscribe</a> &nbsp; <a href="#" class="small">View in browser</a></p>
 <div class="acts"><button>Reply</button><button data-t="m-all">Reply all</button><button>Forward</button></div></article></div>`;

const sw = (label, on, t = '') => `<label class="line"><span>${label}</span><input type="checkbox" role="switch" ${on ? 'checked' : ''} ${t ? `data-t="${t}"` : ''}></label>`;
const settings = `<div class="bar"><b>Preferences</b><span class="grow"></span><input placeholder="Find a setting" aria-label="Find a setting"></div>
 <div class="cols"><nav style="width:190px">${['General', 'Display', 'Sound', 'Network', 'Printers', 'Accounts', 'Backup'].map((n) => `<a href="#" ${n === 'Printers' ? 'data-t="s-print"' : ''}>${n}</a>`).join('')}</nav>
 <main><h2>Network</h2><div class="form">
 <label>Computer name<input value="studio-14" data-t="s-name"></label><label>Address<input value="192.0.2.14"></label><label>Gateway<input value="192.0.2.1"></label>
 <label>Proxy<select data-t="s-proxy"><option>None</option><option>Automatic</option></select></label></div>
 ${sw('Connect by itself', true)}${sw('Share files on this network', false, 's-share')}${sw('Let others print here', true)}${sw('Wake for the network', false)}
 <p class="small">A shared folder is seen by everyone on this network. <a href="#" class="small" data-t="s-learn">Learn more</a></p>
 <div class="acts"><button>Restore defaults</button><span class="grow"></span><button>Cancel</button><button class="pri" data-t="s-save">Save</button></div></main></div>`;

const tools = [['hand', 'Move'], ['lasso', 'Lasso', 'p-lasso', true], ['crop', 'Crop', 'p-crop'], ['brush', 'Brush'], ['eraser', 'Eraser', 'p-eraser'], ['drop', 'Pick a colour'], ['text', 'Text', 'p-text', true], ['zoom', 'Zoom']];
const photo = `<div class="bar">${['File', 'Edit', 'Image', 'Layer', 'Select', 'Filter', 'View', 'Help'].map((m) => `<button class="menu">${m}</button>`).join('')}<span class="grow"></span>${ib('undo', 'Undo')}${ib('redo', 'Redo')}</div>
 <div class="cols"><div class="pal">${tools.map(([i, n, t, m]) => ib(i, n, t, m, 18)).join('')}</div>
 <div class="canvas"><div class="art"></div></div>
 <aside style="width:240px"><h3>Adjust</h3>${['Exposure', 'Contrast', 'Warmth', 'Sharpness'].map((n) => `<label class="sl">${n}<input type="range" value="${n === 'Contrast' ? 70 : 45}"></label>`).join('')}
 <h3>Layers</h3>${['Title', 'Shadow', 'Portrait', 'Paper', 'Background'].map((n) => `<div class="layer"><button class="tiny" aria-label="Hide ${n}" ${n === 'Portrait' ? 'data-t="p-eye"' : ''}>${icon('eye', 13)}</button><span>${n}</span><button class="tiny" aria-label="Lock ${n}">${icon('lock', 12)}</button></div>`).join('')}
 <div class="acts"><button class="sm">Add</button><button class="sm" data-t="p-dup">Duplicate</button><button class="sm">Merge</button></div></aside></div>`;

const files = ['brief.pdf', 'budget.xlsx', 'cover-v1.png', 'cover-v2.png', 'cover-v3.png', 'credits.txt', 'floor plan.dxf', 'interview.wav', 'jury notes.docx', 'logo.svg', 'photos.zip', 'poster A2.pdf'];
const table = `<div class="bar"><a href="#">Home</a> / <a href="#" data-t="f-crumb">Exhibition</a> / <b>Print</b><span class="grow"></span><button>Upload</button><button class="pri">New folder</button></div>
 <table><thead><tr><th style="width:36px"><input type="checkbox" aria-label="Select all"></th><th><button class="th">Name</button></th><th><button class="th" data-t="f-size">Size</button></th><th><button class="th">Changed</button></th><th></th></tr></thead>
 <tbody>${files.map((f, i) => `<tr><td><input type="checkbox" aria-label="Select ${f}" ${i === 3 ? 'data-t="f-check"' : ''}></td><td><a href="#" ${i === 9 ? 'data-t="f-logo"' : ''}>${f}</a></td><td>${(i * 137 + 41) % 900} KB</td><td>${(i * 5) % 28 + 1} Nov</td><td><button class="tiny" ${i === 6 ? 'data-t="f-dots"' : ''}>${icon('dots', 16)}</button></td></tr>`).join('')}</tbody></table>
 <div class="pages"><button class="sm">Previous</button>${[1, 2, 3, 4, 5].map((n) => `<button class="sm" ${n === 3 ? 'data-t="f-page"' : ''}>${n}</button>`).join('')}<button class="sm">Next</button></div>`;

const booking = `<div class="note">The ticket office closes at six on Friday.<span class="grow"></span><button class="tiny" aria-label="Close this message" data-t="b-close">${icon('x', 12)}</button></div>
 <div class="cols pad"><section style="width:330px"><h2>November</h2><div class="cal">${['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d) => `<i>${d}</i>`).join('')}${Array.from({ length: 30 }, (_, i) => `<button class="day" ${i + 1 === 17 ? 'data-t="b-day"' : ''}>${i + 1}</button>`).join('')}</div></section>
 <section class="cart"><h2>Your tickets</h2>${['Adult', 'Student', 'Child'].map((n, i) => `<div class="item"><span>${n}</span><button class="step" aria-label="One less ${n}">−</button><b>${i + 1}</b><button class="step" aria-label="One more ${n}" ${i === 1 ? 'data-t="b-plus"' : ''}>+</button><a href="#" class="small" ${i === 2 ? 'data-t="b-remove"' : ''}>Remove</a></div>`).join('')}
 <label class="promo">Reduction code<input data-t="b-code"></label><div class="acts"><a href="#" class="small">Terms</a><span class="grow"></span><button>Keep looking</button><button class="pri" data-t="b-pay">Go to payment</button></div></section></div>`;

const css = `*{box-sizing:border-box}body{margin:0;font:14px/1.45 "Segoe UI",system-ui,sans-serif;background:var(--bg);color:var(--fg);height:100vh;overflow:hidden}
.light{--bg:#fff;--fg:#1c1e21;--soft:#f1f2f4;--line:#d4d7dc;--acc:#1f6feb;--mute:#666c75}.dark{--bg:#1b1c1f;--fg:#e4e5e8;--soft:#26282c;--line:#3b3e45;--acc:#4c8dff;--mute:#9a9fa8}
.bar{display:flex;gap:8px;align-items:center;padding:8px 14px;border-bottom:1px solid var(--line);background:var(--soft)}.grow{flex:1}
button,input,select{font:inherit;color:inherit;background:var(--bg);border:1px solid var(--line);border-radius:5px;padding:5px 12px}
.pri{background:var(--acc);color:#fff;border-color:var(--acc)}.ib{padding:5px;width:32px;height:32px;display:grid;place-items:center;background:none;border-color:transparent}.menu{border:0;background:none;padding:3px 9px}
.tiny{border:0;background:none;padding:2px;line-height:0}.sm{padding:2px 9px;font-size:12px}.small{font-size:11.500px}a{color:var(--acc);text-decoration:none}p{color:var(--mute)}
.cols{display:flex;height:calc(100vh - 49px)}nav{padding:14px;display:flex;flex-direction:column;gap:9px;border-right:1px solid var(--line)}
.list{border-right:1px solid var(--line);overflow:hidden}.row{padding:9px 14px;border-bottom:1px solid var(--line);display:flex;flex-direction:column}.row span{color:var(--mute);font-size:12.500px}
article,main{flex:1;padding:18px 26px;max-width:980px}.acts{display:flex;gap:8px;margin-top:18px;align-items:center}.form{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:16px}
.form label,.promo{display:flex;flex-direction:column;gap:4px;font-size:12.500px;color:var(--mute)}.line{display:flex;justify-content:space-between;padding:9px 0;border-top:1px solid var(--line)}
.pal{width:44px;padding:6px;display:flex;flex-direction:column;gap:2px;background:var(--soft);border-right:1px solid var(--line)}.canvas{flex:1;display:grid;place-items:center;background:var(--soft)}
.art{width:58%;height:70%;background:linear-gradient(140deg,#c96f4a,#e7c48b 45%,#40655f)}aside{padding:6px 14px;border-left:1px solid var(--line)}h3{font-size:13px;margin:12px 0 6px}.sl{display:block;font-size:12px}.sl input{width:100%;padding:0}
.layer{display:flex;gap:8px;align-items:center;padding:4px 0;font-size:12.500px;border-bottom:1px solid var(--line)}.layer span{flex:1}
table{width:100%;border-collapse:collapse}td,th{text-align:left;padding:7px 14px;border-bottom:1px solid var(--line)}.th{border:0;background:none;padding:0;font-weight:600}.pages{padding:14px;display:flex;gap:5px;justify-content:center}
.note{display:flex;padding:8px 14px;background:var(--soft);font-size:12.500px;align-items:center}.pad{padding:20px 40px;gap:60px}.cal{display:grid;grid-template-columns:repeat(7,1fr);gap:4px}.cal i{text-align:center;font-size:11px;color:var(--mute)}.day{padding:6px 0;text-align:center}
.cart{flex:1;max-width:560px}.item{display:flex;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)}.item span{flex:1}.step{width:26px;height:26px;padding:0}.promo{margin-top:16px;width:220px}`;

const PAGES = { mail, settings, photo, table, booking };
// id: [page, kind, what a person would call it]
const TARGETS = {
    'm-trash': ['mail', 'icon', 'the trash can icon in the toolbar'], 'm-flag': ['mail', 'icon', 'the flag icon in the toolbar'], 'm-search': ['mail', 'field', 'the search field for mail'],
    'm-new': ['mail', 'button', 'the New message button'], 'm-row': ['mail', 'row', 'the message from Noah Petit in the list'], 'm-unsub': ['mail', 'small link', 'the Unsubscribe link'], 'm-all': ['mail', 'button', 'the Reply all button'],
    's-print': ['settings', 'link', 'Printers in the menu on the left'], 's-name': ['settings', 'field', 'the field with the computer name'], 's-proxy': ['settings', 'field', 'the drop-down list for the proxy'],
    's-share': ['settings', 'box', 'the check box for Share files on this network'], 's-learn': ['settings', 'small link', 'the Learn more link'], 's-save': ['settings', 'button', 'the Save button'],
    'p-lasso': ['photo', 'icon', 'the lasso tool in the palette on the left'], 'p-crop': ['photo', 'icon', 'the crop tool in the palette on the left'], 'p-eraser': ['photo', 'icon', 'the eraser tool in the palette on the left'],
    'p-text': ['photo', 'icon', 'the text tool (a T) in the palette on the left'], 'p-eye': ['photo', 'tiny icon', 'the eye icon of the layer Portrait'], 'p-dup': ['photo', 'button', 'the small Duplicate button under the layers'],
    'f-crumb': ['table', 'link', 'Exhibition in the path at the top'], 'f-size': ['table', 'small link', 'the heading of the Size column'], 'f-check': ['table', 'box', 'the check box in front of cover-v2.png'],
    'f-logo': ['table', 'link', 'the file logo.svg'], 'f-dots': ['table', 'tiny icon', 'the three dots at the end of the row floor plan.dxf'], 'f-page': ['table', 'button', 'page 3 at the bottom'],
    'b-close': ['booking', 'tiny icon', 'the cross that closes the message at the top'], 'b-day': ['booking', 'button', 'the 17th in the calendar'], 'b-plus': ['booking', 'button', 'the plus for one more Student ticket'],
    'b-remove': ['booking', 'small link', 'Remove on the line Child'], 'b-code': ['booking', 'field', 'the field for the reduction code'], 'b-pay': ['booking', 'button', 'the Go to payment button'],
};
const html = (page, theme) => `<!doctype html><html lang="en"><meta charset="utf-8"><title>${page}</title><style>${css}</style><body class="${theme}">${PAGES[page]}</body></html>`;
module.exports = { PAGES, TARGETS, html };
