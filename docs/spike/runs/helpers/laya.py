# HELPER_MODELS_PLAN step 2: Laya on jobs 1 and 2, as the farm's classify_server.py calls it (one item at a time, 4 threads,
# criteria = the options with their words). It only chooses among options, so job 3 (fields) is not for it.
#   HF_HUB_OFFLINE=1 <farm/.classify/venv python> -I laya.py <jobs.json> <out.json>
#   jobs.json: node -e "import('./examples.mjs').then(m=>console.log(JSON.stringify({job1:m.job1,job2:m.job2,job3:m.job3})))"
import json, statistics, sys, time
import torch
torch.set_num_threads(4)
from laya import Router
jobs = json.load(open(sys.argv[1], encoding='utf-8'))
router = Router()
router.predict({'text': 'warm up'}, {'q': {'type': 'choice', 'instructions': 'Warm up.', 'criteria': {'a': 'first', 'b': 'second'}}})
rows = []
for job in (1, 2):
    for x in jobs[f'job{job}']:
        t = time.time()
        r = router.predict({'text': x['text']}, {'q': {'type': 'choice', 'instructions': x['q'], 'criteria': x['options']}})
        a = (r or {}).get('answers', {}).get('q', {})
        got = a.get('choice')
        rows.append({'job': job, 'id': x['id'], 'got': got, 'want': x['right'], 'ok': got in x['right'], 'allowed': got in x['right'] + x['ok'],
                     'sure': float(a.get('answer_confidence', 0) or 0), 'ms': round((time.time() - t) * 1000, 1)})
    l = [r for r in rows if r['job'] == job]
    wrong = [r for r in l if not r['allowed']]
    print(f"job {job}: {sum(r['ok'] for r in l)}/{len(l)} right, {sum(r['allowed'] for r in l)} with the allowed ones, median {statistics.median(r['ms'] for r in l):.0f} ms; "
          f"wrong and 0.8 sure or more: {sum(r['sure'] >= .8 for r in wrong)} of {len(wrong)}; right and under 0.8: {sum(r['sure'] < .8 for r in l if r['allowed'])}")
json.dump(rows, open(sys.argv[2], 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
