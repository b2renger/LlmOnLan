"""A farm that sends its people to other farms (LiteLLM's router, with the farm's own settings): how long before a person gets
the first word, or the refusal. Peers are gate.cjs on loopback. Each try has a router of its own, so no peer is set aside from the try before.
   python -I coordinator.py <router.json> <label> <tries> <streaming: 0|1> <results.jsonl> <peer port> [<peer port> ...]
router.json: the `router_settings` buildLitellmConfig writes (farm/src/litellm.js)."""
import asyncio, copy, json, os, statistics, sys, time
os.environ.setdefault('LITELLM_LOCAL_MODEL_COST_MAP', 'True')
sys.dont_write_bytecode = True
import litellm
from litellm import Router
litellm.telemetry = False; litellm.drop_params = True; litellm.suppress_debug_info = True
cfg, label, tries, stream, out, ports = json.load(open(sys.argv[1])), sys.argv[2], int(sys.argv[3]), sys.argv[4] == '1', sys.argv[5], sys.argv[6:]
models = [{'model_name': 'assistant', 'litellm_params': {'model': 'openai/assistant', 'api_base': f'http://127.0.0.1:{p}/v1', 'api_key': 'sk-lol-coordinator'}} for p in ports]

async def one():
    r = Router(model_list=copy.deepcopy(models), **copy.deepcopy(cfg)); t = time.perf_counter(); said = ''
    try:
        a = await r.acompletion(model='assistant', messages=[{'role': 'user', 'content': 'hello'}], stream=stream)
        if stream:
            async for c in a:
                said = c.choices[0].delta.content or ''
                if said: break
        else: said = a.choices[0].message.content
    except Exception as e:
        said = f'{type(e).__name__} {getattr(e, "status_code", "")}'
    return round(time.perf_counter() - t, 2), said

async def main():
    got = await asyncio.gather(*[one() for _ in range(tries)]) if 'together' in label else [await one() for _ in range(tries)]
    s = sorted(x for x, _ in got); said = {}
    for _, w in got: said[w] = said.get(w, 0) + 1
    line = {'what': 'coordinator', 'label': label, 'peers': len(ports), 'stream': stream, 'tries': tries, 'seconds': {'least': s[0], 'middle': round(statistics.median(s), 2), 'most': s[-1]}, 'said': said}
    open(out, 'a', encoding='utf8').write(json.dumps(line) + '\n'); print(json.dumps(line))
asyncio.run(main())
