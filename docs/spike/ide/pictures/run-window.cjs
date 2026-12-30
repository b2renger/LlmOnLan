// The client's own closed window (shell/build/main/runProgram.js), for the bench (docs/spike/ide/run.js, IDE_RUN=1): run.js is
// plain Node and has no window, so it starts this in the client's Electron and asks it by the channel between the two.
const { app, BrowserWindow, session, protocol } = require('electron');
const fs = require('fs'); const path = require('path');
const SHELL = path.join(__dirname, '..', '..', '..', '..', 'shell');
const { createProgramRunner, RUN_SCHEME } = require(path.join(SHELL, 'build', 'main', 'runProgram.js'));
app.setPath('userData', process.argv[process.argv.length - 1]);   // a folder of this bench: never the client's
app.on('window-all-closed', () => {});
protocol.registerSchemesAsPrivileged([RUN_SCHEME]);
const programs = createProgramRunner({ electron: { app, BrowserWindow, session }, nodeLike: fs.readFileSync(path.join(SHELL, 'assets', 'agent-run', 'node-like.js'), 'utf8') });
app.whenReady().then(() => {
    process.on('message', async (m) => { process.send({ id: m.id, r: await programs.run(m.q) }); });
    process.on('disconnect', () => app.exit(0));
    process.send({ ready: true });
});
