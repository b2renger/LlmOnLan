// Loaded before the agent's program (--require): what Node's limits leave open and a program has no need of.
for (const k of ['kill', '_kill', '_debugProcess', '_debugEnd', '_startProfilerIdleNotifier', 'dlopen']) { try { delete process[k]; } catch { /* not there */ } if (process[k]) Object.defineProperty(process, k, { value: undefined, writable: false, configurable: false }); }
