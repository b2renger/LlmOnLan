// @ts-check
// The coding agent not installed yet: one line and one button, a person's click (it downloads from GitHub). Shared by the
// panels that need the agent: LOL Vibe's Project panel and LOL Motion's film panel (whose Make the film installs it too).
import { t } from '../core/i18n.mjs';
import { onInstall } from '../projects/agent.mjs';
import '../strings/project.en.mjs';

/** `check` says whether the agent is missing, and `seen` hears it each time; `run` installs it, and says whether it is there.
 *  @param {Document} doc @param {any} door @param {(missing: boolean) => void} [seen]
 *  @returns {{el: HTMLElement, check: () => Promise<boolean>, run: () => Promise<boolean>, off: () => void}} */
export function installRow(doc, door, seen) {
  const row = doc.createElement('div'); row.className = 'chat-proj-install'; row.hidden = true;
  const note = doc.createElement('span'); note.className = 'chat-proj-note'; note.textContent = t('project.notInstalled'); note.setAttribute('role', 'status');
  const btn = doc.createElement('button'); btn.type = 'button'; btn.className = 'chat-proj-btn chat-proj-create chat-proj-install-btn'; btn.textContent = t('project.install');
  row.append(note, btn);
  async function check() {
    if (!door) return false;
    const s = await door.status();
    row.hidden = !(s && s.ok && !s.installed);
    if (seen) seen(!row.hidden);
    return !row.hidden;
  }
  async function run() {
    if (!door) return false;
    btn.disabled = true;
    const r = await door.install();
    btn.disabled = false;
    if (r && r.ok) { note.textContent = t('project.installed'); return !(await check()); }
    note.textContent = String((r && r.message) || '');
    return false;
  }
  btn.addEventListener('click', () => { void run(); });
  const off = onInstall((/** @type {any} */ p) => {
    if (!p) return;
    note.textContent = p.phase === 'download' ? t('project.installing', { percent: p.percent != null ? p.percent : 0 })
      : p.phase === 'extract' ? t('project.unpacking') : p.phase === 'check' ? t('project.installCheck') : note.textContent;
  });
  return { el: row, check, run, off };
}
