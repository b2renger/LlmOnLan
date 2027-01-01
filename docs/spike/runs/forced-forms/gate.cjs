// node gate.cjs <the Spark's address>: the new gate, on loopback, in front of the Spark's farm (a relay stands for its LiteLLM), then the same questions in the two forms that failed
const net = require('net'); const { spawn } = require('child_process'); const seatsMod = require('../../../../farm/src/seats.js');
(async () => {
  const relay = net.createServer((c) => { const u = net.connect(4000, process.argv[2]); c.pipe(u); u.pipe(c); c.on('error', () => u.destroy()); u.on('error', () => c.destroy()); });
  await new Promise((r) => relay.listen(0, '127.0.0.1', r));
  const seats = seatsMod.createSeats({ capacity: () => 4, idleReleaseSec: () => 900 });
  const gate = await seatsMod.startSeatGate({ host: '127.0.0.1', port: 0, upstreamPort: relay.address().port, seats, idleReleaseSec: () => 900, inWords: () => 'assistant' });
  const p = spawn(process.execPath, ['ask.mjs', 'x', 'glimmer-gate', 'schema,schema-free,object-free'], { cwd: __dirname, stdio: 'inherit', env: { ...process.env, ASK_URL: `http://127.0.0.1:${gate.address().port}/v1/chat/completions` } });
  p.on('exit', (c) => { gate.close(); relay.close(); process.exit(c); });
})();
