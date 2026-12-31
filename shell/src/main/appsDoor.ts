// "Apps on this computer": one tool server in front of the creative apps installed here (APPS_DOOR_PLAN, the owner's yes
// of 2026-12-29 20:22). Open WebUI talks to this computer's listener (mcp.ts, /apps); each app's own MCP server is
// started here, on stdio, at its first use. Five small tools instead of an app's whole list (PhotoCraft's is 23,680
// characters, sent with every message), and the list of the apps in the instructions, so that a chat can offer one.
//
//   - ONE FOLDER AND ONE PROCESS PER CHAT, under <data folder>/apps. An app writes over a file of the same name without a
//     word (PhotoCraft 0.25.0), and its open document is its process's: two chats must share neither. Which chat it is
//     comes from Open WebUI in a header its own setting fills (configBridge.ts, {{CHAT_ID}}).
//   - THE LIST MUST NOT CHANGE BETWEEN MESSAGES: it is in the system prompt, and a changed prompt is read again whole by
//     the engine. So it says installed, on or off, never "running".
//   - WHAT GOES TO THE MODEL: an app's answers, with this computer's paths taken out (they hold the person's name). With
//     "let the chat suggest" off, no app that is switched off is named, in any answer (privacy.md).
//   - A chat's attached file never reaches a tool (Open WebUI gives it to the model only): ask_for_file opens the
//     system's file window, and the person's pick is copied into the chat's folder.
import { spawn, type ChildProcess } from 'child_process';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { McpTool } from './mcp';
import { mimeOf } from './comfyqTools';
import type { AskFile } from './fileWindow';
import { removeTree } from './removeTree';

export const APPS_PATH = '/apps';
export const APPS_FILES = `${APPS_PATH}/files/`;
export const CHAT_HEADER = 'x-lol-chat';
const MAX_TEXT = 60_000;             // characters of one answer
const MAX_PICTURE = 6 * 1048576;     // base64 characters of one picture
const MAX_LIVE = 6;                  // apps' processes at once; the one unused longest goes first
const IDLE_MS = 30 * 60_000;
const START_MS = 30_000;
const CALL_MS = 280_000;             // Open WebUI drops a tool call at 300 s (its AIOHTTP_CLIENT_TIMEOUT)
const HOW_ON = 'in LlmOnLan: Preferences, Creative apps';

export interface AppRow {
    id: string; name: string; what: string;
    /** What a person could ask, shown in Preferences once the app is on: “<ask> in <name>.” */
    ask?: string;
    /** Where it is looked for; `*` stands for one part of a name in the last folder but one, the newest first. */
    at: string[];
    /** Its own server's arguments, held to a folder. None: the app has its own tool in Open WebUI (`tool`). */
    args?: (folder: string) => string[];
    tool?: string;
    page?: string;
    /** Tools of the app kept from the model. */
    hide?: string[];
    /** The app has no folder limit of its own: it runs in the chat's folder, and `strays` also looks inside its texts. */
    loose?: true;
    /** Commands kept from the model, by their ids: what no look at a path can hold back. */
    never?: RegExp;
    /** A recipe for the model, given with the app's tools (find_tools): where its own words lead a model astray. */
    tips?: string;
    /** The file types its file window shows first (All files stays a choice). */
    opens?: string[];
}
const PF = process.env.ProgramFiles || 'C:\\Program Files';
/** A Mac keeps its apps in one of two folders. An app of the suite carries its server inside (its packaging/macos/package.sh,
 *  read at each version of 2026-12-30), except FilmCraft 0.21.1, GridCraft 0.20.0, SoundCraft 0.21.0 and PdfCraft 0.23.2:
 *  for those it is a download of its own, which Homebrew puts in its bin folder. */
const MAC_APPS = ['/Applications', path.join(os.homedir(), 'Applications')];
const onMac = (name: string, id: string) => [...MAC_APPS.map((d) => `${d}/${name}.app/Contents/MacOS/${id}-cli`), `/opt/homebrew/bin/${id}-cli`, `/usr/local/bin/${id}-cli`];
/** An app of the ArtCraft suite: its own MCP server, without a window, held to the chat's folder by its own two options.
 *  One that starts another way gives its own `args` (each read from its own --help, 2026-12-30). */
const craft = (name: string, what: string, ask: string, more: Partial<AppRow> = {}): AppRow => {
    const id = name.toLowerCase();
    return { id, name, what, ask, at: [`${PF}\\ArtCraft\\${name}\\${id}-cli.exe`, ...onMac(name, id)], page: `https://getartcraft.com/apps/${id}`,
        args: (f) => ['mcp', '--headless', '--automation-read-root', f, '--automation-write-root', f], hide: ['agent_folders'], ...more };
};
const roots = (f: string) => ['--automation-read-root', f, '--automation-write-root', f];
/** The apps. One row an app, no code of its own. */
export const APPS: AppRow[] = [
    craft('PhotoCraft', 'retouch and assemble photos: crop, correct colours, cut out, add text, book covers (PNG, JPEG, PSD)', 'make a book cover from one of my photos', {
        // 0.25.0 opened a small PNG, JPEG, WebP, TIFF, GIF, BMP, TGA and PDF (tried 2026-12-29); it refuses AVIF.
        // PSD, HEIC, SVG and camera raw: its program knows them, not tried here.
        opens: ['png', 'jpg', 'jpeg', 'webp', 'tif', 'tiff', 'gif', 'bmp', 'tga', 'heic', 'heif', 'psd', 'psb', 'pcraft', 'pdf', 'svg', 'dng', 'cr3', 'nef', 'arw'],
        tips: 'To cut something out, command_batch {steps:[{id, params}]}. On a plain ground: select.magicWand {x, y, tolerance:32} on the ground, again with mode:"add" in each hole where the ground shows (inside a handle), select.modify.expand {radius:1}, select.inverse, layer.new.layerViaCopy. On any other ground: select.subject, select.modify.contract {radius:1}, layer.new.layerViaCopy. Not filter.other.colorToAlpha: it takes that colour out of the thing itself too. A new ground: layer.newFillLayer.solidColor {color}, then layer.arrange.sendToBack. No ground at all: layer.delete {layer:"Background"} ("Layer 0" in a PNG that has transparency), and export a PNG.' }),
    craft('VectorCraft', 'draw shapes that stay sharp at any size: logos, icons, illustrations, plans to laser cut (SVG, PDF)', 'draw a logo for a bicycle workshop', {
        tips: 'For a real size (to cut, to print), first run_command {command:"file.new", params:{width:"200 mm", height:"150 mm", units:"Millimeters"}}, larger than the piece: only then does the SVG carry its size in mm. The first document is in pixels: what is drawn there opens a quarter too small. Numbers are points all the same, 1 mm = 2.835: 80 by 40 mm is 226.8 by 113.4, a hole of 5 mm 14.17.' }),
    craft('DesignCraft', 'lay out printed pages: leaflets, posters, booklets, magazines (PDF)', 'lay out an A5 leaflet for our exhibition', { tips: 'Sizes are in points (1 mm = 2.835; A5 is 420 by 595, A4 595 by 842). Lay the page out in one batch {commands:[{command, params}]}, where "$1.id" is the id made by step 1 (counted from 0): swatch.create {name:"Blue", color:"#1f3a4d"}; a picture: frame.create {rect:[x0,y0,x1,y1], content:"graphic"}, file.place {path, frame:"$1.id"}, object.fit {mode:"fillProportionally"}; a text, one frame each: frame.create {rect, content:"text", text}, selection.set {ids:["$4.id"]}, type.char {attrs:{fontFamily, fontStyle, size, leading:{kind:"points", value}, fill:"Blue"}}, type.para {attrs:{align:"left", spaceAfter:6}} (justified: "leftJustified"). A fill is a swatch\'s name, "[Black]" and "[Paper]" too, never a #colour. Look with render_page {page:0}; finish with execute file.exportPdf {path} or export_png {page:0, path}.' }),
    craft('FigCraft', 'design the screens of an app or a website, and their components', 'draw the screen of a booking app'),
    craft('EffectCraft', 'animated titles, motion graphics and effects on video (MP4)', 'animate the title of my film'),
    // FilmCraft 0.21.1 and GridCraft 0.20.0 have no folder limit of their own: ours is the only one. FilmCraft's commands also
    // look through any folder, open the microphone, fetch models and voices, delete media, and tell of the computer.
    craft('FilmCraft', 'edit a film from video, pictures and sound: cuts, transitions, sound mix', 'join my two clips with a dissolve', { args: (f) => ['--data-dir', path.join(f, 'data'), 'mcp'], loose: true,
        tips: 'Through command_run or command_batch: file.import {paths}, file.newSequence {name, width, height, fps}, then a clip with timeline.place {item, track:"V1", seconds:4, duration:{seconds:5}}: duration is how long it stays, for a photo too (clip.speedDuration changes a speed, not a length). A dissolve on a cut: sequence.applyVideoTransition {clip: the second one, effect:"cross_dissolve", edge:"in", align:"center", frames:12}. A slow zoom: effects.setParam {clip, effect:"motion", param:"scale", value, time, keyframe:true}, once at its start and once at its end. Here time is a plain number of ticks from the start of the film, 254016000000 a second (4 s: 1016064000000); any other form is ignored without an error. The second answer must say keyframes:2. A photo rarely has the shape of the film: begin the zoom at the scale where render_preview shows no black around it. Before file.exportMedia {format:"h264", path, range:"entire", wait:true}, read durationFrames in sequence_inspect: the length asked for?',
        never: /"(mediaBrowser\.\w+|audio\.voiceover\.\w+|mixer\.record\w*|transcript\.downloadModel|tts\.downloadVoices|help\.\w+|file\.reveal|file\.importFromMediaBrowser|media\.makeOffline)"/i }),
    craft('AniCraft', '2D character and cartoon animation, drawn frame by frame or by keys (GIF, MP4)', 'animate a bouncing ball', { args: (f) => ['mcp', '--sample', ...roots(f)],
        tips: 'A movement is a few poses and tweens, all in one anicraft_run_script {steps:[{command, params}]}: file.new {width, height, fps, confirm:true}; draw.ellipse {x, y, w, h, fill}; modify.convert_to_symbol {name}; timeline.insert_frame {frame: the last one}: the length; for each pose, timeline.insert_keyframe {frame, advance:false}, timeline.goto {frame}, element.set_transform {x, y, sx, sy, rotation} (x and y are the middle of the drawing; the symbol stays selected); then for each stretch timeline.create_tween {frame: its first, easing}: "QuadIn" for a fall, "QuadOut" for a rise. Look at the poses only, with anicraft_render {frame}, then anicraft_run file.export_gif {path, from:0, to: the last one}. For several shapes, a layer each.' }),
    // Its own words send a model to the typed command line, two calls a line and a prompt to close: 121 calls, a room with
    // no door and nothing saved (2026-12-30).
    craft('CADCraft', 'technical drawings to scale: plans, sections, dimensions (DXF, PDF)', 'draw the plan of a 6 by 4 m room, with its dimensions,', { tips: 'Draw with execute, several in one answer, not with command_line or script. Walls: one closed pline for each straight piece, which stops at every door and window (a wall with a door in it is two pieces), never the outline of the whole room. Params: line {points:[[0,0],[6000,0]]}; pline {vertices:[[x,y],…], closed}; rectang {p1, p2}; arc.csa {center, start, angle} (a door\'s swing); text {at, text, height}; dimlinear {p1, p2, at}; layer.new {name, color}, then layer.current {name} before drawing on it; erase {handles}. In millimetres, before the first dimension: dimstyle.overrides {DIMTXT:150, DIMASZ:150, DIMEXO:60, DIMEXE:100, DIMGAP:40}. Look with render; save writes the DXF, execute exportpdf {path, fit:true} the PDF.' }),
    craft('SoundCraft', 'record and mix sound: tracks, cuts, effects, music (WAV, FLAC)', 'keep the first ten seconds of my recording', { args: (f) => ['mcp', ...roots(f)],
        tips: 'Two sounds that overlap go on two tracks (on one track the second cuts the first). execute file.import_audio {paths} lays each on a track of its own, at 0; edit.move_clips {clips:[id], to:{seconds:3}} slides one. A crossfade: edit.fades_create {clip, side:"out", length, shape:"equal power"} on the first, side:"in" on the second; length is in samples, 48000 a second, as long as they overlap. Before bounce_mix, inspect_session: each clip there once, where it must be. It writes WAV, AIFF and FLAC, never MP3, whatever the file\'s name. For an MP3, bounce a WAV, then, if FilmCraft is in list_apps (if not, say so and give the WAV), its command_batch {steps:[{id, params}]}: file.import {paths:["mix.wav"]}, file.newSequence {name, width:640, height:360, fps:25}, timeline.place {item: the number of the import, track:"A1", seconds:0}, file.exportMedia {format:"mp3", path, range:"entire", wait:true}.' }),
    craft('DeckCraft', 'slides for a talk: layouts, pictures, transitions (PPTX, PDF)', 'make five slides about our open day'),
    craft('WordCraft', 'long documents to hand in or print, with headings and a table of contents: a report, a thesis (DOCX, PDF)', 'lay out my report, with a table of contents,', {
        tips: 'After new_document, write in one batch {commands:[{command, params}]}, each paragraph ended by text.newParagraph, or the next one runs on in it: para.style {style:"Title"}, text.insert {text}, text.newParagraph; a part: para.heading1 (or para.heading2), text.insert, text.newParagraph, then its text, which is plain again; a list: para.bullets, text.insert {text:"one\\ntwo", paragraphs:true}, text.newParagraph. Then the contents, under the title: caret.docStart, caret.end, text.newParagraph, references.toc {levels:3, title}, and insert.pageNumber {position:"bottom", align:"center"}; after a change, references.updateToc. Look with render_page, then save_document {path} once for the DOCX, once for the PDF. Other commands: list_commands {query}.' }),
    craft('GridCraft', 'spreadsheets: tables, formulas, charts (XLSX, CSV)', 'make the budget of a class trip', { args: () => ['mcp'], loose: true }),
    craft('PdfCraft', 'change a PDF that exists: join, split, turn, reorder, fill in, hide a passage (PDF)', 'join my two PDFs', { args: (f) => ['mcp', '--root', f, '--compact'] }),
    { id: 'blender', name: 'Blender', what: '3D models, materials, light, renders and 3D animation', tool: 'Blender',
        at: [`${PF}\\Blender Foundation\\Blender 5.*\\blender.exe`, '/Applications/Blender.app'] },
    { id: 'twinmotion', name: 'Twinmotion', what: 'show an architecture model in its surroundings: vegetation, weather, light, walk-through images', tool: 'Twinmotion',
        at: [`${PF}\\Epic Games\\Twinmotion*\\Twinmotion.exe`] },
    { id: 'unreal', name: 'Unreal Engine', what: 'real-time 3D worlds: games, virtual visits, virtual reality', tool: 'Unreal Editor', at: [] },
    { id: 'comfyq', name: 'ComfyQ', what: 'make a new picture, video, sound or song from a description; change a picture; turn a photo into a video or a 3D object', tool: 'ComfyQ', at: [] },
    // Not "computer": Qwen4 read that id as "this computer" and opened its tools for a poster (step 0, run 3).
    { id: 'lol-graphs', name: 'LlmOnLan Computer', what: 'LlmOnLan\'s node graph: a chain that runs again and again, with sensors, boards, lamps, the camera and the model', tool: 'LlmOnLan Computer', at: [] },
];

/** What LlmOnLan makes in its own tabs, always there (LEARN_AND_SUGGEST_PLAN step 1, the owner's yes of 2026-12-30 19:21).
 *  A line says what its tab does not make too: without it the model promised a printer's leaflet and a booklet from LOL Vibe
 *  (measured that day). */
export const TABS = [
    { name: 'LOL Motion', what: 'a short film drawn from code, 10 to 60 seconds: a teaser, an animated title, a diagram that explains, a small story (MP4). Not filmed or photographic images' },
    { name: 'LOL Vibe', what: 'what a web page can hold: a page, a small site, an interactive sketch, a game, a 3D scene to turn, slides to show in a browser; an object to print in 3D (STL); a program for an ESP32 or Arduino board. Not a leaflet or a booklet for a printer, not a photo' },
    { name: 'LOL Computer', what: 'a chain of steps that runs by itself, again and again: read the news or open data each morning, sort the files of a folder, watch a sensor, answer visitors by voice, drive lights' },
];

/** PURE but for the look: on a Mac, an app that is here without the program we talk to: what to do, in one sentence. */
export function macNeeds(row: AppRow, platform: string = process.platform, has: (p: string) => boolean = fs.existsSync): string {
    if (platform !== 'darwin' || !row.args || row.at.some((p) => has(p)) || !MAC_APPS.some((d) => has(`${d}/${row.name}.app`))) return '';
    return `${row.name} is here, without the command-line tool LlmOnLan talks to. In Terminal, with Homebrew: brew install ${row.id}-cli`;
}

/** Where an app is on this computer, or null. */
export function findApp(row: AppRow): string | null {
    for (const at of row.at) {
        if (!path.isAbsolute(at)) continue;
        if (!at.includes('*')) { if (fs.existsSync(at)) return at; continue; }
        const dir = path.dirname(path.dirname(at)); const [head, tail = ''] = path.basename(path.dirname(at)).split('*');
        try {
            const hit = fs.readdirSync(dir).filter((n) => n.startsWith(head) && n.endsWith(tail)).sort().reverse().map((n) => path.join(dir, n, path.basename(at))).find((p) => fs.existsSync(p));
            if (hit) return hit;
        } catch { /* no such folder */ }
    }
    return null;
}

export interface AppsDeps {
    /** <data folder>/apps, asked each time. */
    root: () => string;
    /** Is this app's switch on? (For an app with its own tool: is that tool offered to Open WebUI?) */
    on: (id: string) => boolean;
    /** Preferences: let the chat suggest this computer's apps. */
    suggest: () => boolean;
    /** The system's file window (fileWindow.ts), the one ComfyQ's tool opens too. */
    askFile: AskFile<Out>;
    secret: string;
    base: string;
    rows?: AppRow[];
    find?: (row: AppRow) => string | null;
    now?: () => number;
}
type Out = { text: string; isError?: boolean; content?: object[] };
export interface AppsFace { tools: McpTool[]; instructions: string; call: (name: string, args: Record<string, unknown>, gone?: AbortSignal) => Promise<Out> }

const S = (properties: object, required: string[]) => ({ type: 'object', properties, required });
const APP = { type: 'string', description: 'the app\'s id, e.g. photocraft' };
export const TOOLS: McpTool[] = [
    { name: 'list_apps', description: 'The creative apps of this computer: what each is for, and whether the person has it switched on.', inputSchema: S({}, []) },
    { name: 'find_tools', description: 'The tools of one app, one line each.', inputSchema: S({ app: APP }, ['app']) },
    { name: 'describe_tools', description: 'How to call some tools of one app: the whole description and the arguments of each. Ask for several at once.', inputSchema: S({ app: APP, tools: { type: 'array', items: { type: 'string' } } }, ['app', 'tools']) },
    { name: 'run_tool', description: 'Run one tool of one app with its arguments, as describe_tools gives them.', inputSchema: S({ app: APP, tool: { type: 'string' }, arguments: { type: 'object' } }, ['app', 'tool']) },
    { name: 'ask_for_file', description: 'Open this computer\'s file window so that the person picks a file (a photo, a document) for an app to work on. An app cannot reach a picture attached to the chat: use this. Answers with the file\'s name.', inputSchema: S({ app: APP }, ['app']) },
];

// The words measured in step 0 (docs/spike/runs/apps_door): the right app offered 107 times in 108.
const DO = 'To work in one: find_tools (its tools, one line each), describe_tools (how to call the ones you need, several at once), then run_tool. For a photo or a file of the person\'s, ask_for_file.';
const RULES = `When the person asks for a thing one of these makes (a file, a picture, a layout, a model, a film, a page), begin your answer with the one that fits best: its name and where it is, in one short sentence, then help as usual; or do the work with an app if they asked you to. For a question, an explanation, advice, or a text, a table or code to read here, answer as usual and do not mention them, not even at the end.`;
const TABS_LIST = `Tabs of LlmOnLan, at the top of this window (nothing to switch on: the person opens the tab and writes the request there):\n${TABS.map((t) => `- ${t.name}: ${t.what}.`).join('\n')}`;
const RULES_QUIET = `Creative apps this person has switched on. ${DO} Use one when they ask for work in it.`;

const text = (t: string, isError = false): Out => ({ text: t, isError });
const firstLine = (d: unknown) => { const s = String(d || '').replace(/\s+/g, ' '); const m = /^.{20,}?[.;](?=\s)/.exec(s); return (m ? m[0] : s).slice(0, 170); };
const re = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** PURE: the folder's name for a chat: the day it began, and eight characters that stand for the chat's id. The id is
 *  whatever a header holds ("temporary:…", empty, an older Open WebUI's unfilled {{CHAT_ID}}), so it never names a path. */
export function chatKey(chat: string): string {
    const c = String(chat || '').trim();
    return !c || c.includes('{{') ? 'shared00' : crypto.createHash('sha256').update(c).digest('hex').slice(0, 8);
}
/** PURE: does one of a call's arguments name a place outside the app's folder? The app has its own limit (PhotoCraft: its
 *  automation roots); this one is ours, for each app. Words to draw (`text`, `name`) are not paths. `deep`, for an app with
 *  no limit of its own: every text is looked at, and a path anywhere in it counts (a script, JSON inside a text). */
export function strays(args: unknown, folder: string, deep = false, key = ''): string | null {
    if (typeof args === 'string') {
        if (!deep && /^(text|name|title|label|content)$/i.test(key)) return null;
        const v = args.trim();
        // On a Mac or Linux a whole path begins with a slash: anywhere but after a letter, a digit, a dot or a "<" (and/or, 1/2, </p>), and never in a web address.
        const rest = v.split(folder + path.sep).join('').split(folder).join('');
        if (deep && (/(?<![a-z])[a-z]:[\\/]|\\\\|file:|\.\.[\\/]|(?<!\w)~[\\/]/i.test(rest) || (path.sep === '/' && /(?<![\w.<])\/\w/.test(rest.replace(/\bhttps?:\/\/\S*/gi, ''))))) return args;
        if (!/^([a-z]:|file:|[\\/~])/i.test(v) && !/(^|[\\/])\.\.([\\/]|$)/.test(v)) return null;
        const to = path.resolve(folder, v); const rel = path.relative(folder, to);
        return !/^(~|file:|\\\\)/i.test(v) && !rel.startsWith('..') && !path.isAbsolute(rel) ? null : args;
    }
    if (Array.isArray(args)) { for (const v of args) { const hit = strays(v, folder, deep, key); if (hit) return hit; } return null; }
    if (args && typeof args === 'object') for (const [k, v] of Object.entries(args)) { const hit = strays(v, folder, deep, k); if (hit) return hit; }
    return null;
}
/** PURE: a call's arguments with each bare file name completed by the chat's folder. The apps do not agree on what a bare
 *  name means (2026-12-30): PhotoCraft reads it from its write root, VectorCraft from its program's folder and then refuses it,
 *  EffectCraft wants a whole path; and the model cannot give one, as `scrub` takes the folder out of every answer. Only an
 *  argument named as a file's and holding a file's name: EffectCraft's `path` is also "transform/opacity", a drawing's "M 1 2 L 3.5 4". */
export function placed(args: unknown, folder: string, key = ''): unknown {
    if (typeof args === 'string') return /(path|file|output|dest|destination|src|source)s?$/i.test(key) && /^[^\n:*?"<>|]{1,200}\.[a-z][a-z0-9]{1,11}$/i.test(args) && !path.isAbsolute(args) ? path.join(folder, args) : args;
    if (Array.isArray(args)) return args.map((v) => placed(v, folder, key));
    return args && typeof args === 'object' ? Object.fromEntries(Object.entries(args).map(([k, v]) => [k, placed(v, folder, k)])) : args;
}
/** PURE: an app's words without this computer's paths: the chat's folder gone (a file is its bare name), the person's home "~". */
export function scrub(said: string, folder: string, home = os.homedir()): string {
    const LONG = String.raw`(?:\\\\\\\\\?\\\\|\\\\\?\\)?`;   // Windows' long form of a path, as it is or inside JSON
    const SEP = String.raw`(?:\\\\|[\\/])?`;
    let out = said;
    for (const [p, to] of [[folder, ''], [home, '~']]) {
        for (const form of [p.replace(/\\/g, '\\\\'), p, p.replace(/\\/g, '/')]) out = out.replace(new RegExp(LONG + re(form) + (to ? '' : SEP), 'gi'), to);
    }
    return out;
}
/** PURE: a kept file's signature. Its own label: a ComfyQ link never opens a file here. */
export const signOf = (secret: string, rel: string) => crypto.createHmac('sha256', secret).update(`apps-file\n${rel}`).digest('hex').slice(0, 32);
/** PURE: a link's path as a Markdown link takes it: a file's name is the model's (spaces, accents, brackets). */
export const linkOf = (rel: string) => rel.split('/').map((s) => encodeURIComponent(s).replace(/[()'!*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)).join('/');

interface Live { p: ChildProcess; rpc: (method: string, params: object, ms: number) => Promise<any>; ready: Promise<{ guide: string; tools: McpTool[]; version: string }>; at: number; busy: number }

export function makeAppsDoor(deps: AppsDeps) {
    const rows = deps.rows || APPS;
    const find = deps.find || findApp;
    const now = deps.now || Date.now;
    const live = new Map<string, Live>();       // `${app} ${folder}`
    const ended = new Set<string>();            // had one that stopped: the model is told its document is gone
    const line = new Map<string, Promise<unknown>>();   // a folder's calls one after another: they share a document

    // --- the apps a chat may be told of -------------------------------------------------------------------------------
    const known = () => rows.filter((r) => (r.at.length && find(r)) || (r.tool && deps.on(r.id)));
    const shown = () => known().filter((r) => deps.suggest() || deps.on(r.id));
    const say = (r: AppRow) => `- ${r.name} (${r.id}, ${deps.on(r.id) ? 'on' : 'off'}): ${r.what}`;
    /** An app here to drive? Without one the five tools stay out of the chat: the list alone goes. */
    const drives = () => shown().some((r) => r.args);
    const instructions = () => {
        // With the tabs named, the node graph is one of them: not said twice.
        const l = shown().filter((r) => !deps.suggest() || r.id !== 'lol-graphs').map(say).join('\n');
        if (!deps.suggest()) return `${RULES_QUIET}\n\n${l ? `Installed:\n${l}` : 'None is switched on now.'}`;
        const apps = l ? `Creative apps of this person's computer (one that is off is switched on ${HOW_ON}):\n${l}\n${drives() ? `${DO}\n` : ''}\n` : '';
        return `What can make things here, beyond this chat. ${RULES}\n\n${apps}${TABS_LIST}`;
    };

    // --- a chat's folder ----------------------------------------------------------------------------------------------
    function folderFor(chat: string): string {
        const root = deps.root(); const k = chatKey(chat);
        const day = new Date(now()).toISOString().slice(0, 10);
        let name = `${day}-${k}`;
        // The folder keeps the day the chat began. A call that names no chat gets one folder a day.
        if (k !== 'shared00') try { name = fs.readdirSync(root).filter((n) => /^\d{4}-\d{2}-\d{2}-/.test(n) && n.endsWith(`-${k}`)).sort()[0] || name; } catch { /* the first */ }
        const dir = path.join(root, name);
        fs.mkdirSync(dir, { recursive: true });
        return dir;
    }
    /** The files of a folder (two levels), each with what changes when it is written again. */
    function look(dir: string): Map<string, string> {
        const out = new Map<string, string>();
        const walk = (d: string, rel: string, depth: number) => { try { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const r = rel ? `${rel}/${e.name}` : e.name; if (e.isDirectory()) { if (depth < 2) walk(path.join(d, e.name), r, depth + 1); } else if (e.isFile()) { const s = fs.statSync(path.join(d, e.name)); out.set(r, `${s.mtimeMs} ${s.size}`); } } } catch { /* gone meanwhile */ } };
        walk(dir, '', 0);
        return out;
    }
    // `v` is the moment of writing: a file saved again under its name needs another address, or the page shows the picture it
    // already has beside the new words (seen in Open WebUI 0.14.3, 2026-12-29). It is not signed: any value opens the file.
    const mark = (rel: string, folder: string, at: string) => {
        const full = `${path.basename(folder)}/${rel}`; const url = `${deps.base}${APPS_FILES}${linkOf(full)}?sig=${signOf(deps.secret, full)}&v=${Math.floor(Number(at.split(' ')[0])).toString(36)}`;
        const label = rel.replace(/[[\]]/g, '');
        return `${/^image\/(png|jpeg|webp|gif)$/.test(mimeOf(rel)) ? '!' : ''}[${label}](${url})`;
    };

    // --- an app's own server ------------------------------------------------------------------------------------------
    function start(row: AppRow, exe: string, folder: string): Live {
        // Its working folder is not the data folder: Windows would keep that one from being moved while an app runs. An app
        // with no folder limit reads a bare name there, so it gets the chat's (a move of the data folder ends the apps first).
        const p = spawn(exe, row.args!(folder), { cwd: row.loose ? folder : os.tmpdir(), stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
        const key = `${row.id} ${folder}`; const wait = new Map<number, (m: any) => void>(); let buf = ''; let n = 0; let gone = '';
        const end = (why: string) => { gone = gone || why; for (const f of wait.values()) f({ error: { message: gone } }); wait.clear(); if (live.get(key)?.p === p) { live.delete(key); ended.add(key); } };
        p.on('error', (e) => end(`${row.name} did not start: ${e.message}`)); p.on('close', () => end(`${row.name} stopped.`)); p.stdin!.on('error', () => { /* 'close' says it */ });
        p.stdout!.setEncoding('utf8');
        p.stdout!.on('data', (d: string) => {
            buf += d; let i: number;
            while ((i = buf.indexOf('\n')) >= 0) { const l = buf.slice(0, i); buf = buf.slice(i + 1); try { const m = JSON.parse(l); const f = wait.get(m.id); if (f) { wait.delete(m.id); f(m); } } catch { /* a log line */ } }
        });
        const send = (m: object) => { p.stdin!.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`); };
        const rpc = (method: string, params: object, ms: number) => new Promise<any>((resolve, reject) => {
            if (gone) return reject(new Error(gone));
            const id = ++n;
            const t = setTimeout(() => { wait.delete(id); reject(new Error(`${row.name} did not answer in ${Math.round(ms / 1000)} s.`)); }, ms);
            wait.set(id, (m) => { clearTimeout(t); if (m.error) reject(new Error(String(m.error.message || 'refused'))); else resolve(m.result); });
            send({ id, method, params });
        });
        const ready = (async () => {
            const hi = await rpc('initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'LlmOnLan', version: '1' } }, START_MS);
            send({ method: 'notifications/initialized' });
            const tools: McpTool[] = ((await rpc('tools/list', {}, START_MS)).tools || []).filter((t: McpTool) => !(row.hide || []).includes(t.name));
            // The app's own words, without the sentences that send the model to a tool it does not have.
            const guide = String(hi.instructions || '').split(/(?<=\.)\s+/).filter((l) => !(row.hide || []).some((h) => l.includes(h))).join(' ');
            return { guide, tools, version: String((hi.serverInfo && hi.serverInfo.version) || '') };
        })();
        ready.catch(() => { p.kill(); });
        return { p, rpc, ready, at: now(), busy: 0 };
    }
    const stopOne = (key: string) => { const l = live.get(key); if (!l) return; live.delete(key); ended.add(key); try { l.p.stdin!.end(); } catch { /* closed */ } l.p.kill(); };
    const sweep = setInterval(() => { for (const [k, l] of live) if (!l.busy && now() - l.at > IDLE_MS) stopOne(k); }, 60_000);
    sweep.unref?.();
    async function use<T>(row: AppRow, folder: string, fn: (l: Live, again: boolean) => Promise<T>): Promise<T> {
        const key = `${row.id} ${folder}`; let l = live.get(key); const again = !l && ended.delete(key);
        if (!l) {
            const exe = find(row); if (!exe) throw new Error(`${row.name} is not on this computer any more.`);
            const idle = [...live].filter(([, x]) => !x.busy).sort((a, b) => a[1].at - b[1].at);
            if (live.size >= MAX_LIVE && idle.length) stopOne(idle[0][0]);
            live.set(key, l = start(row, exe, folder));
        }
        l.busy++;
        try { await l.ready; return await fn(l, again); } finally { l.busy--; l.at = now(); }
    }

    // --- a file of the person's ---------------------------------------------------------------------------------------
    function keep(files: string[], folder: string): Out {
        if (!files.length) return text('The person closed the file window without picking a file. Do not open it again unless they ask. A file attached to the chat does not reach an app: never offer that.');
        const names: string[] = [];
        for (const f of files.slice(0, 12)) {
            const { name, ext } = path.parse(f); let to = `${name}${ext}`;
            for (let i = 2; ; i++) { try { fs.copyFileSync(f, path.join(folder, to), fs.constants.COPYFILE_EXCL); break; } catch (e) { if ((e as NodeJS.ErrnoException).code !== 'EEXIST' || i > 200) return text(`That file could not be copied (${(e as NodeJS.ErrnoException).code || 'error'}).`, true); to = `${name}-${i}${ext}`; } }
            names.push(to);
        }
        return text(`The person picked ${names.length > 1 ? `${names.length} files` : 'a file'}, now in this chat's folder: ${names.map((n) => JSON.stringify(n)).join(', ')}. Open ${names.length > 1 ? 'each' : 'it'} in the app by that name.`);
    }
    async function askFile(row: AppRow, folder: string, gone?: AbortSignal): Promise<Out> {
        const out = await deps.askFile(folder, { title: `Pick a file for ${row.name}`, opens: row.opens || [], many: true }, (files) => keep(files, folder), gone);
        if (out === 'elsewhere') return text('The file window is already open for another chat: the person answers that one first.', true);
        return out === 'open' ? text('The file window is still open and nothing is picked yet. Tell the person it waits for them, and to write to you once they have picked; then call ask_for_file again.') : out;
    }

    // --- the five tools -----------------------------------------------------------------------------------------------
    async function call(chat: string, name: string, a: Record<string, unknown>, gone?: AbortSignal): Promise<Out> {
        // One of ours asked for through run_tool: what is meant is plain, so it is answered (it was the commonest refusal left).
        const inner = name === 'run_tool' && TOOLS.find((t) => t.name !== 'run_tool' && t.name === String(a.tool || '').replace(/^lol[-_]apps_/, ''));
        if (inner) return call(chat, inner.name, { ...(a.arguments && typeof a.arguments === 'object' ? a.arguments : {}), app: a.app }, gone);
        if (name === 'list_apps') return text(shown().map(say).join('\n') || 'No creative app is switched on. The person switches one on ' + HOW_ON + '.');
        const want = String(a.app || '').trim().toLowerCase();
        const row = shown().find((r) => r.id === want || r.name.toLowerCase() === want);
        if (!row) return text(`No app "${want.slice(0, 40)}" here. The apps: ${shown().map((r) => r.id).join(', ') || 'none is switched on'}.`, true);
        if (row.tool) return text(`${row.name} has its own tool in this chat, called directly, not through this one: ${deps.on(row.id) ? `if you do not have it, the person switches on ${row.tool} with the + button beside the message box, then Tools` : `the person switches it on first ${HOW_ON}`}.`, true);
        if (!deps.on(row.id)) return text(`${row.name} is switched off. The person switches it on ${HOW_ON}.`, true);
        const folder = folderFor(chat);
        if (name === 'ask_for_file') return askFile(row, folder, gone);
        const turn = (line.get(folder) || Promise.resolve()).catch(() => { /* its own caller has it */ }).then(() => inApp(row, folder, name, a));
        line.set(folder, turn); void turn.catch(() => { /* returned below */ }).then(() => { if (line.get(folder) === turn) line.delete(folder); });
        try { return await turn; } catch (e) { return text(scrub(String((e as Error)?.message || e), folder), true); }
    }
    const inApp = (row: AppRow, folder: string, name: string, a: Record<string, unknown>) => use(row, folder, async (l, again) => {
        const { guide, tools } = await l.ready;
        if (name === 'find_tools') return text(`${guide ? `${scrub(guide, folder)}\n\n` : ''}${row.tips ? `${row.tips}\n\n` : ''}Files: this chat has a folder of its own; give a bare file name (cover.png), it is read and saved there. Save a changed version under a new name (cover-2.png): the same name writes over the first.\n\n${tools.map((t) => `${t.name}: ${firstLine(t.description)}`).join('\n')}`);
        if (name === 'describe_tools') {
            const names = (Array.isArray(a.tools) ? a.tools : [a.tools]).map(String);
            const hit = tools.filter((t) => names.includes(t.name)); const miss = names.filter((w) => !hit.some((t) => t.name === w));
            return text(cut(hit.map((t) => `## ${t.name}\n${t.description || ''}\narguments: ${JSON.stringify(t.inputSchema)}`).join('\n\n') + (miss.length ? `${hit.length ? '\n\n' : ''}No tool named ${miss.join(', ')}. ${row.name}'s tools: ${tools.map((t) => t.name).join(', ')}.` : '')), !hit.length);
        }
        // Three levels meet here (this server's tools, the app's, and the commands many apps keep inside one of theirs): a call
        // at the wrong level is answered with the right one (step 0: two refusals in three were that).
        const asked = String(a.tool || '').replace(/^lol[-_]apps_/, ''); const own = (n: string) => tools.some((t) => t.name === n);
        const tool = own(asked) ? asked : asked.replace(new RegExp(`^${re(row.id)}[_.:/-]`), '');
        if (!own(tool)) return text(`${row.name} has no tool ${tool.slice(0, 60)}. Its tools: ${tools.map((t) => t.name).join(', ')}.`, true);
        let args: unknown = a.arguments ?? {};
        if (typeof args === 'string') { try { args = JSON.parse(args); } catch { /* said below */ } }
        if (!args || typeof args !== 'object' || Array.isArray(args)) return text('arguments must be an object.', true);
        if (row.never?.test(JSON.stringify(args))) return text(`That command of ${row.name} is not available here.`, true);
        const out = strays(args, folder, row.loose);
        if (out) return text(`${JSON.stringify(out.slice(0, 80))} is outside this chat's folder. Give a bare file name; for a file of the person's, ask_for_file.`, true);
        const before = look(folder);
        // Most of the apps refuse with a protocol error, not with an answer: their words get the lines below all the same.
        const r = await l.rpc('tools/call', { name: tool, arguments: placed(args, folder) }, CALL_MS).catch((e: Error) => ({ isError: true, content: [{ type: 'text', text: String(e.message || e) }] }));
        const items: any[] = Array.isArray(r.content) ? r.content : [];
        let said = scrub(items.filter((x) => x && x.type === 'text').map((x) => String(x.text)).join('\n'), folder);
        // A file sent as text (VectorCraft's export without a path): nobody can use it, and the model reads it all.
        said = said.replace(/"[A-Za-z0-9+/=]{2000,}"/g, (m) => `"(a file of ${m.length} characters, not shown: give a path to save it)"`);
        const pictures = items.filter((x) => x && (x.type === 'image' || x.type === 'audio') && typeof x.data === 'string');
        const media = pictures.filter((x) => x.data.length <= MAX_PICTURE).slice(0, 8);
        if (media.length < pictures.length) said += '\nA picture was too big to show: ask for a smaller preview.';
        const wrong = (r.isError || /"ok":\s*false/.test(said)) && tools.find((t) => t.name !== tool && new RegExp(`unknown command\\W+${re(t.name)}\\b`).test(said));
        if (wrong) said += `\n${wrong.name} is one of ${row.name}'s tools, not a command: run_tool with "tool": "${wrong.name}".`;
        const schema = (tools.find((t) => t.name === tool)!.inputSchema || {}) as { properties?: object; additionalProperties?: unknown };
        const props = Object.keys(schema.properties || {});
        const odd = props.length && !schema.additionalProperties ? Object.keys(args).filter((k) => !props.includes(k)) : [];
        const lost = r.isError ? /unknown argument|missing (field|argument)|required/i.test(said) : odd.length || said.length > MAX_TEXT;
        const saved = [...look(folder)].filter(([f, v]) => before.get(f) !== v).slice(0, 12);
        said = cut(said);
        // Without it a model asks for the whole of a long list again and again (WordCraft's: 185,000 characters, its `filter` ignored without a word).
        if (lost) said += `\n${odd.length && !r.isError ? `${tool} has no argument ${odd.join(', ').slice(0, 80)}. ` : ''}${tool} takes: ${props.join(', ') || 'no argument'}.`;
        if (saved.length) said += `\n\nSaved in this chat's folder, which only ${row.name} opens (not view_file, not display_file). The person cannot see ${saved.length > 1 ? 'them' : 'it'} yet: when the work is finished, put in your answer, as written: ${saved.map(([f, at]) => mark(f, folder, at)).join(' ')}`;
        if (again) said = `${row.name} was started again: nothing was open in it. Open the saved file if you go on with earlier work.\n\n${said}`;
        return { text: said, isError: !!r.isError, content: media };
    });
    const cut = (s: string) => (s.length > MAX_TEXT ? `${s.slice(0, MAX_TEXT)}\n… cut here (${s.length} characters): ask for less at once.` : s);

    return {
        /** What /apps answers a chat with. */
        face: (chat: string): AppsFace => ({ tools: drives() || !deps.suggest() ? TOOLS : [], instructions: instructions(), call: (n, a, gone) => call(chat, n, a, gone) }),
        /** A signed link's file, or null. */
        fileFor(rel: string, sig: string): { file: string; mime: string } | null {
            if (typeof sig !== 'string' || sig.length !== 32 || !crypto.timingSafeEqual(Buffer.from(signOf(deps.secret, rel)), Buffer.from(sig.replace(/[^\x20-\x7e]/g, '?')))) return null;
            const parts = rel.split('/');
            if (parts.length < 2 || !/^\d{4}-\d{2}-\d{2}-[0-9a-z]{8}$/.test(parts[0]) || parts.some((p) => !p || p === '.' || p === '..' || /[\\:\0]/.test(p))) return null;
            try {
                const root = fs.realpathSync(deps.root()); const file = fs.realpathSync(path.join(root, ...parts));
                return file.startsWith(root + path.sep) && fs.statSync(file).isFile() ? { file, mime: mimeOf(rel) } : null;
            } catch { return null; }
        },
        /** Preferences' rows: the apps this server drives itself. */
        list: () => rows.filter((r) => r.args).map((r) => ({ id: r.id, name: r.name, what: r.what, ask: r.ask || '', page: r.page || '', installed: !!find(r), needs: macNeeds(r), on: deps.on(r.id) })),
        /** In new chats' selection: with "let the chat suggest" on. */
        select: () => deps.suggest(),
        async test(id: string): Promise<{ ok: boolean; name?: string; version?: string; tools?: number; why?: string }> {
            const row = rows.find((r) => r.id === id && r.args); if (!row) return { ok: false, why: 'no such app' };
            const exe = find(row); if (!exe) return { ok: false, why: macNeeds(row) || 'it is not installed on this computer' };
            const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lol-app-test-')); const l = start(row, exe, dir);
            try { const r = await l.ready; return { ok: true, name: row.name, version: r.version, tools: r.tools.length }; } catch (e) { return { ok: false, why: scrub(String((e as Error)?.message || e), dir) }; } finally {
                // The folder goes once the app has ended, with what it wrote there: a running app holds its files.
                await new Promise<void>((r) => { if (l.p.exitCode !== null || l.p.signalCode !== null || !l.p.pid) return r(); setTimeout(r, 2000); l.p.once('close', () => r()); l.p.kill(); });
                try { removeTree(dir); } catch { /* the app holds a file: the system's temporary folder keeps it */ }
            }
        },
        /** Every app's process ended (the app quits, the data folder moves), or one app's (its switch off). */
        async stop(id?: string): Promise<void> {
            const going = [...live].filter(([k]) => !id || k.startsWith(`${id} `));
            await Promise.all(going.map(([k, l]) => new Promise<void>((r) => { const t = setTimeout(r, 2000); l.p.once('close', () => { clearTimeout(t); r(); }); stopOne(k); })));
        },
    };
}
export type AppsDoor = ReturnType<typeof makeAppsDoor>;
