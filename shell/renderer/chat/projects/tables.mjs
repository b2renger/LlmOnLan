// @ts-check
// STAND-IN for the branch motion-tables, whose file of this name takes its place at the merge: only what the charts call.

/** Every word about a table that goes to the farm's model: its number in the film, the names of its columns, the kind of each, the number of rows. Never the file's name, nor a cell. @param {{id: string, columns: any[], rows: any[] | number}} table */
export function tableLine(table) {
  const n = Array.isArray(table.rows) ? table.rows.length : Number(table.rows) || 0;
  return `${table.id}: ${n} row${n === 1 ? '' : 's'}. Columns: ${table.columns.map((c) => `${JSON.stringify(c.name)} (${c.kind})`).join(', ')}.`;
}
