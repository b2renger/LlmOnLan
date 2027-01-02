# nano.py against a stand-in farm on this computer: the way there, the ways it can go wrong, the way back
import http.server, json, os, sys, threading, time, types, tempfile, shutil
home = tempfile.mkdtemp(dir=os.path.dirname(os.path.abspath(__file__))); os.environ['HOME'] = os.environ['USERPROFILE'] = home
sys.modules.setdefault('fcntl', types.ModuleType('fcntl')); sys.dont_write_bytecode = True
farm = home + '/.config/LlmOnLan Farm/farm'; os.makedirs(farm + '/.basalt/models'); os.makedirs(home + '/lol-session-mistral5/models')
G = {'parallel': 4, 'basalt': {'pack': 'Glimmer'}, 'apiKey': 'a' * 48}; N = {'parallel': 4, 'basalt': {'pack': 'Nano'}, 'apiKey': 'b' * 48}
W = {'now': 'G', 'clients': 0, 'fail': False, 'dumb': False, 'job': None, 'served': [], 'seats': []}
def save(): json.dump({'admin': {'token': 'f' * 40}, 'external': G if W['now'] == 'G' else N}, open(farm + '/lol.config.json', 'w'))
save()
import nano
open(nano.OURS, 'wb').write(b'pack'); nano.SIZE = 4
import hashlib; nano.SHA = hashlib.sha256(b'pack').hexdigest()
class H(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def out(self, j): b = json.dumps(j).encode(); self.send_response(200); self.send_header('content-length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if self.path == '/lol/self': return self.out({'version': '1', 'healthy': True, 'backend': {'engine': 'external', 'model': {'G': 'Muse-Glimmer', 'N': 'Mistral-5-Nano'}[W['now']], 'slots': 4, 'contextLength': 9}, 'usage': {'clients': W['clients']}, 'plugins': {'ocr': {'enabled': True, 'healthy': True}}})
        assert self.headers['authorization'] == 'Bearer ' + 'f' * 40
        self.out({'job': W['job'], 'capacity': {'seats': W['seats']}, 'basalt': {'models': [{'id': nano.GLIMMER, 'runs': True, 'onDisk': True}, {'id': nano.NANO, 'runs': True, 'onDisk': os.path.exists(nano.LINK)}]}})
    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers['content-length'])))
        if W.get('refuses') and W['now'] == 'N' and 'response_format' in b: return self.send_error(400, 'no forms')
        if 'chat' in self.path: W['seats'] = [x for x in W['seats'] if x['ip'] != '127.0.0.1'] + [{'ip': '127.0.0.1', 'inFlight': 0, 'idleSec': 1}]; W['asked'] = W.get('asked', 0) + 1; W['seats'] += W.pop('comes', []); return self.out({'choices': [{'message': {'content': '' if W['dumb'] and W['now'] == 'N' else 'Il pleut.'}}]})
        want = 'G' if b['id'] == nano.GLIMMER else 'N'; W['served'].append(want)
        if want == W['now']: return self.out({'ok': True, 'already': True, 'message': 'already'})
        if want == 'N' and not os.path.exists(nano.LINK): return self.out({'ok': False, 'error': 'Download it first.'})
        W['job'] = {'startedAt': time.time() * 1000, 'done': False, 'step': 'loading'}; self.out({'ok': True, 'started': True})
        def end():
            time.sleep(3)
            if want == 'N' and W['fail']: W['job'].update(done=True, ok=False, error='did not become ready. The previous settings are back'); return
            W['now'] = want; save(); W['job'].update(done=True, ok=True, message='serves ' + want)
        threading.Thread(target=end, daemon=True).start()
s = http.server.ThreadingHTTPServer(('127.0.0.1', 0), H); threading.Thread(target=s.serve_forever, daemon=True).start()
nano.SELF = nano.DOOR = 'http://127.0.0.1:%d' % s.server_port
app = ['active']; nano.unit = lambda: {'MainPID': '1', 'ActiveState': app[0]}; nano.outside = lambda: []; nano.memory = lambda: ['', '121', '35', '', '', '', '85']; when = ['06:30']; nano.timer = lambda: when[0]
real = nano.right; nano.right = lambda w, sec=8: real(w, sec)
def ok(name, x): print(('good  ' if x else 'BAD   ') + name, flush=True); bad.append(name) if not x else None
bad = []
ok('back with nothing noted before', nano.back() and W['now'] == 'G')
free = lambda: W.update(seats=[]); free()
when[0] = ''; ok('no timer: refused, nothing asked', not nano.there() and W['served'][-1] == 'G' and not os.path.exists(nano.LINK)); when[0] = '06:30'
W['clients'] = 1; n = len(W['served']); ok('somebody connected: refused', not nano.there() and len(W['served']) == n); W['clients'] = 0
W['seats'] = [{'ip': '10.0.0.9', 'inFlight': 0, 'idleSec': 300}]; ok('no app, a seat held five minutes ago: refused', nano.me()['clients'] == 0 and not nano.there() and len(W['served']) == n); free()
open(nano.LINK, 'wb').write(b'theirs'); ok('a file of that name is there: refused and left alone', not nano.there() and len(W['served']) == n and open(nano.LINK, 'rb').read() == b'theirs'); os.unlink(nano.LINK); free()
W['comes'] = [{'ip': '10.0.0.9', 'inFlight': 1, 'idleSec': 0}]; ok('somebody comes while it is checked: refused, no link, no success said', not nano.there() and len(W['served']) == n and not os.path.exists(nano.LINK)); free()
nano.SHA, k = 'x', nano.SHA; ok('another pack: refused', not nano.there() and len(W['served']) == n); nano.SHA = k
free(); ok('there', nano.there() and W['now'] == 'N' and os.path.samefile(nano.LINK, nano.OURS) and json.load(open(nano.BEFORE))['answers']['sentence'] == 'Il pleut.')
app[0] = 'inactive'; n = len(W['served']); ok('the app is stopped: said, nothing started or asked', not nano.back() and len(W['served']) == n); app[0] = 'active'
nano.SELF, k = 'http://127.0.0.1:9', nano.SELF; nano.time = types.SimpleNamespace(**{**vars(time), 'sleep': lambda s: time.sleep(min(s, .2))}); ok('the farm does not answer: three tries, said, no crash', not nano.back()); nano.SELF = k; nano.time = time
ok('back', nano.back() and W['now'] == 'G' and not os.path.exists(nano.LINK) and os.path.exists(nano.OURS))
free(); W['refuses'] = True; ok('Nano refuses a held form with a 400: it stays, and says so', nano.there() and W['now'] == 'N' and 'refused' in nano.NOW[-1]['form']); W['refuses'] = False; nano.back()
free(); k = nano.right; nano.right = lambda w, sec=8: 1 / 0 if w == 'Nano' else k(w, sec); ok('the script itself breaks after the switch: Glimmer, and the link gone', not nano.there() and W['now'] == 'G' and not os.path.exists(nano.LINK)); nano.right = k
free(); W['fail'] = True; ok('Nano does not load: Glimmer, and the link gone', not nano.there() and W['now'] == 'G' and not os.path.exists(nano.LINK)); W['fail'] = False
free(); W['dumb'] = True; ok('Nano serves and says nothing: back by itself', not nano.there() and W['now'] == 'G' and not os.path.exists(nano.LINK)); W['dumb'] = False
free(); nano.there(); G['parallel'] = 3; ok('a setting that differs is said', not nano.back() and W['now'] == 'G'); G['parallel'] = 4
s.shutdown(); shutil.rmtree(home); print('ALL GOOD' if not bad else 'BAD: ' + ', '.join(bad))
