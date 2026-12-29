# HELPER_MODELS_PLAN step 3: Superintelligence-1 (72.9 M parameters, English, 2,048 tokens) on the three jobs, offline, on
# the processor (4 threads). Its card says it is not made for strict formats, so jobs 1 and 2 are asked twice: `ranked`, the
# likeliest of the labels as its answer (its best chance), and `free`, what it writes. Job 3 is what it writes.
#   HF_HUB_OFFLINE=1 <farm/.classify/venv python> -I si1.py <model folder> <jobs.json> <out.json>
import importlib.util, json, statistics, sys, time
import torch
from safetensors.torch import load_file
from tokenizers import Tokenizer
torch.set_num_threads(4)
root, jobs, out = sys.argv[1], json.load(open(sys.argv[2], encoding='utf-8')), sys.argv[3]
spec = importlib.util.spec_from_file_location('si1_model', root + '/modeling_reasoning_lm.py')
mod = importlib.util.module_from_spec(spec); sys.modules['si1_model'] = mod; spec.loader.exec_module(mod)
cfg = mod.ReasoningLMConfig(**json.load(open(root + '/config.json', encoding='utf-8')))
model = mod.ReasoningLMForCausalLM(cfg)
missing = model.load_state_dict(load_file(root + '/model.safetensors'), strict=False)
print('not loaded:', missing.missing_keys[:5], 'unexpected:', missing.unexpected_keys[:5])
model.eval()
tok = Tokenizer.from_file(root + '/tokenizer.json')
ids = lambda s: tok.encode(s, add_special_tokens=False).ids
END = {32000, tok.token_to_id('<|end|>')}

def prompt(user):
    return ids(f'<|system|>\nReasoning effort: none<|end|>\n<|user|>\n{user}<|end|>\n<|assistant|>\n<think></think>')

@torch.no_grad()
def run(seq, past=None):   # the prompt is read once; what follows it reuses that
    o = model(input_ids=torch.tensor([seq]), past_key_values=past, use_cache=True)
    return o.logits[0].float(), o.past_key_values

def write(seq, n):
    out, past = [], None
    lg, past = run(seq)
    for _ in range(n):
        t = int(lg[-1].argmax())
        if t in END: break
        out.append(t); lg, past = run([t], past)
    return tok.decode(out)

def rank(seq, labels):
    lg, past = run(seq); best = {}
    for k in labels:
        a = ids(k); after = run(a[:-1], past)[0] if len(a) > 1 else lg[:0]
        lp = torch.log_softmax(torch.cat([lg[-1:], after]), -1)
        best[k] = float(lp[range(len(a)), a].mean())
    return max(best, key=best.get)

print('sanity:', repr(write(prompt('What is 12 + 7? Answer with the number.'), 24)))
rows = []
for job in (1, 2):
    for x in jobs[f'job{job}']:
        p = prompt(f"{x['q']}\n" + '\n'.join(f'- {k}: {v}' for k, v in x['options'].items()) + f"\n\nText: {json.dumps(x['text'], ensure_ascii=False)}\nAnswer with one of the names only.")
        t = time.time(); got = rank(p, x['options']); ms = (time.time() - t) * 1000
        t = time.time(); said = write(p, 16); ms2 = (time.time() - t) * 1000
        free = next((k for k in x['options'] if said.strip().lower().startswith(k)), None)
        rows.append({'job': job, 'id': x['id'], 'want': x['right'], 'got': got, 'ok': got in x['right'], 'allowed': got in x['right'] + x['ok'], 'ms': round(ms), 'said': said, 'freeOk': free in x['right'], 'freeMs': round(ms2)})
    l = [r for r in rows if r['job'] == job]
    print(f"job {job}: ranked {sum(r['ok'] for r in l)}/{len(l)} ({sum(r['allowed'] for r in l)} with the allowed ones), median {statistics.median(r['ms'] for r in l):.0f} ms; free {sum(r['freeOk'] for r in l)}/{len(l)}, median {statistics.median(r['freeMs'] for r in l):.0f} ms", flush=True)
for x in jobs['job3']:
    p = prompt(f"Read {x['what']} from the sentence. A field the sentence does not give is null.\n" + '\n'.join(f'- {k}: {f[1]}' for k, f in x['fields'].items()) + f"\n\nSentence: {json.dumps(x['text'], ensure_ascii=False)}\nAnswer with one JSON object only.")
    t = time.time(); said = write(p, 80); ms = (time.time() - t) * 1000
    try: v = json.loads(said[said.index('{'):said.rindex('}') + 1])
    except Exception: v = None
    rows.append({'job': 3, 'id': x['id'], 'want': x['right'], 'said': said, 'json': v is not None, 'ok': isinstance(v, dict) and all(v.get(k) == x['right'][k] for k in x['fields']), 'ms': round(ms)})
l = [r for r in rows if r['job'] == 3]
print(f"job 3: {sum(r['ok'] for r in l)}/{len(l)} right, {sum(r['json'] for r in l)} wrote JSON at all, median {statistics.median(r['ms'] for r in l):.0f} ms")
json.dump(rows, open(out, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
