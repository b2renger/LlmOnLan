// 1920x1080 -> 1366 wide, a real pixel reduction (no window): what cua-driver gives a model by default (its long edge is capped at 1366).
process.on('uncaughtException', (e) => { console.log('STOPPED', e && e.stack || e); process.exit(1); });
const { app, nativeImage } = require('electron'); const fs = require('fs'); const path = require('path');
app.disableHardwareAcceleration(); app.setPath('userData', path.join(__dirname, 'profile'));
app.whenReady().then(() => { const d = path.join(__dirname, 'shots'); let n = 0;
    for (const f of fs.readdirSync(d)) if (/^(?!drawn).*-1920\.png$/.test(f)) { fs.writeFileSync(path.join(d, f.replace('-1920', '-1366')), nativeImage.createFromPath(path.join(d, f)).resize({ width: 1366, height: 768, quality: 'best' }).toPNG()); n++; }
    console.log('shrunk', n); app.exit(0); });
