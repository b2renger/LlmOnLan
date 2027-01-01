// @ts-check
// The charts of a film, as lines of its list (MOTION_IDEAS_PLAN step 4). PURE.
//
// A chart is a shot with no program: "chart": { "table": "table-1", "kind": "bars", "names": "Mois", "values": "Visiteurs", "title": "Le mois le plus fort : {top}" }.
// assets/agent-page/lol-chart.mjs draws it from the table that the person gave, on this computer. Here are its line, its menus, and what the agent is told.
//
// THE ROWS NEVER GO TO THE FARM'S MODEL, nor does a picture where they can be read. The roads, and where each is closed:
//   what the agent is told        aboutTables, below: columns, kinds, the number of rows
//   the film's check, a fault     lol-motion.mjs ▸ judged: nothing of a chart is said; a mistake in its line names columns (lol-chart.mjs ▸ SAYS)
//   the look, its small pictures  film.mjs ▸ drawnBy leaves charts out; lol-motion.mjs ▸ veiled paints one that a passage still shows without what is in it
//   a note, its marked picture    ui/film-panel.mjs ▸ keepNote: the words and the place, no picture
//   EffectCraft and AniCraft      not for a chart: the shot's film would be a file of the project, which the agent can open
//   LOL Vibe's Annotate           ui/project-panel.mjs ▸ toggleAnnotate: refused for a film that has a chart
//   what a ComfyQ card made of a table: its rows can be read there too. src/main/tables.ts knows such a file by its bytes, whatever its name and its line
//     say later, and all of the above asks there: the film's page (lol-film.mjs ▸ where, and no program of a shot can draw it), Annotate, the agent's
//     read_image (studio.ts ▸ FENCE_JS), the Computer's Image box (projects.ts ▸ readBinary), what EffectCraft makes of it (handWork.ts)
import { tableLine } from './tables.mjs';

/** @typedef {{id: string, name?: string, columns: {name: string, kind: string, unit?: string}[], rows: number}} Table a table as its columns: never a row */
export const KINDS = Object.freeze(['bars', 'line', 'number']);
export const SHOWS = Object.freeze(['max', 'min', 'total', 'mean', 'last']);
/** @param {any} s a line of the list */
export const isChart = (s) => !!(s && s.chart && typeof s.chart === 'object' && !Array.isArray(s.chart));
/** @param {{kind: string}} c */
export const holdsNumbers = (c) => c.kind === 'number' || c.kind === 'share';

/** A first chart of that table: its first numbers, by its first names. @param {Table|undefined} table @returns {any} */
export function firstChart(table) {
  const values = table && table.columns.find(holdsNumbers); if (!table || !values) return undefined;
  const names = table.columns.find((c) => !holdsNumbers(c)) || table.columns.find((c) => c !== values);
  return { table: table.id, kind: names && names.kind === 'date' ? 'line' : 'bars', ...(names ? { names: names.name } : {}), values: values.name, title: '' };
}
const plain = (/** @type {any} */ x) => String(x || '').normalize('NFD').replace(/\p{M}/gu, '').replace(/\s+/g, ' ').trim().toLowerCase();
/** The columns by their exact names: the film's server gives only the cells of those (src/main/tables.ts). A name that differs by a capital, an accent or a space is that column; one left out is the first that fits. @param {any} chart @param {Table[]} tables */
export function tidyChart(chart, tables) {
  const table = tables.find((x) => x.id === chart.table) || (tables.length === 1 && !chart.table ? tables[0] : undefined); const first = firstChart(table); if (!table || !first) return chart;
  const exact = (/** @type {any} */ name, /** @type {string} */ other) => { if (!name) return other; if (table.columns.some((c) => c.name === name)) return name; const like = table.columns.filter((c) => plain(c.name) === plain(name)); return like.length === 1 ? like[0].name : name; };
  const next = { ...chart, table: table.id, names: exact(chart.names, first.names), values: exact(chart.values, first.values) };
  return ['table', 'names', 'values'].every((k) => next[k] === chart[k]) ? chart : next;
}
/** @param {any} film @param {Table[]} tables */
export function tidyCharts(film, tables) {
  let moved = false; const shots = film.shots.map((/** @type {any} */ s) => { const chart = isChart(s) ? tidyChart(s.chart, tables) : s.chart; if (chart === s.chart) return s; moved = true; return { ...s, chart }; });
  return moved ? { ...film, shots } : film;
}
/** What the title itself says, without what the table fills in. @param {any} chart */
export const titleWords = (chart) => String((chart && chart.title) || '').replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim();

/** What the agent is told in a film that has a table, with every message; '' when it has none. @param {Table[]} tables */
export function aboutTables(tables) {
  const t = tables.find((x) => firstChart(x)); if (!t) return ''; const c = firstChart(t);
  return `(The person gave this film ${tables.length > 1 ? 'tables' : 'a table'} of figures. You see the columns, never the rows; LlmOnLan draws them.
${tables.map((x) => `- ${tableLine(x)}`).join('\n')}
To show it, a shot is only a line of film.json, with "chart" and no program (write no shot.mjs for it): ${JSON.stringify({ id: '03-chart', name: '…', seconds: 5, ask: '…', chart: { ...c, title: '…: {top}' } })}
"kind": "bars" compares, "line" follows dates or months, "number" is one big figure (with "show": "max", "min", "total", "mean" or "last"). "names" and "values": two columns of the table, letter for letter. "title": one short sentence in the film's language that says what to see. What the table holds goes in it as a word in braces, which LlmOnLan fills: {top} and {low}, the names of the largest and the smallest; {first}, {last}; {max}, {min}, {total}, {mean}, {count}. {max} is the figure of {top}, and {min} that of {low}: a sentence that names {top} gives {max}, never {total}, which would read as that one's own; the total has its own sentence (“… {top} : {max}. … {total}.”). Never write a figure, a name or a result of the table yourself, in any shot or sentence: you have not seen it. A chart fills its shot; one chart says one thing.)`;
}
