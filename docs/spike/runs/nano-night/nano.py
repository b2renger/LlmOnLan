# On spark-2cb5, for one night: its farm serves Mistral 5 Nano in place of Muse Glimmer, by the farm's own switch (the panel's Serve), and comes back.
#   python3 nano.py check    changes nothing: what is there, what would stand in the way
#   python3 nano.py there    Glimmer -> Nano; anything wrong: back by itself
#   python3 nano.py back     Nano -> Glimmer, compared with how it was before; what the timer of 06:30 runs too
# The Farm app is never stopped or started here, and no setting is written by hand. The panel's token is read into a variable and never shown.
import fcntl, glob, hashlib, json, os, re, subprocess, sys, time, urllib.error, urllib.request

HOME = os.path.expanduser('~'); MINE = HOME + '/lol-session-d0101'; BEFORE = MINE + '/before.json'; TIMER = 'lol-nano-back'
FARM = HOME + '/.config/LlmOnLan Farm/farm'; CONFIG = FARM + '/lol.config.json'
SELF, DOOR = 'http://127.0.0.1:41997', 'http://127.0.0.1:4000'
GLIMMER, NANO = 'muse-glimmer-1.5-30b', 'mistral-5-nano'
PACK = 'Mistral-5-Nano-Preview-MXFP4.basalt'; OURS = HOME + '/lol-session-mistral5/models/' + PACK; LINK = FARM + '/.basalt/models/' + PACK
SIZE, SHA = 59214119810, 'f7c3ce6be2204fead9cd4dd8c0cc41f50d54507009b8928e9fe153188b654523'      # the pack of 18 December, run here on Basalt 0.10.0 the 19th

NOW = []
conf = lambda: json.load(open(CONFIG))
TOKEN = (conf().get('admin') or {}).get('token') or ''


def say(*a):
    s = ' '.join(str(x) for x in a)
    if TOKEN: s = s.replace(TOKEN, '(hidden)')
    print(time.strftime('%T'), re.sub(r'\b[0-9a-f]{32,}\b|sk-[\w-]{8,}', '(hidden)', s), flush=True)


def get(url, body=None, head=None, sec=30):
    r = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), headers={'content-type': 'application/json', **(head or {})})
    return json.load(urllib.request.urlopen(r, timeout=sec))


def admin(path, body=None):
    try: return get(SELF + '/lol/admin/' + path, body, {'authorization': 'Bearer ' + TOKEN}, 60)
    except urllib.error.HTTPError as e: return {'ok': False, 'error': '%d %s' % (e.code, e.read().decode(errors='replace')[:300])}
    except OSError as e: return {'ok': False, 'error': 'the farm does not answer: %s' % e}


def me():
    """What /lol/self says, only the fields that are looked at here."""
    j = get(SELF + '/lol/self', sec=10); b = j['backend']
    return {'version': j['version'], 'healthy': j['healthy'], 'engine': b['engine'], 'model': b['model'], 'seats': b.get('slots'), 'window': b.get('contextLength'),
            'clients': (j.get('usage') or {}).get('clients'), 'plugins': {k: bool(v.get('healthy')) for k, v in (j.get('plugins') or {}).items() if v.get('enabled')}}


def engine_settings():
    """The engine's settings as they are in the farm's file, without its key."""
    return {k: v for k, v in conf()['external'].items() if k != 'apiKey'}


def unit():
    p = subprocess.run(['systemctl', '--user', 'show', 'lol-farm-app-0073', '-p', 'ActiveState', '-p', 'MainPID', '-p', 'ActiveEnterTimestamp'], capture_output=True, text=True).stdout.split('\n')
    return dict(x.split('=', 1) for x in p if '=' in x)


def outside():
    """Connections to the farm's door from another computer."""
    o = subprocess.run(['ss', '-Htn', 'state', 'established', '( sport = :4000 )'], capture_output=True, text=True).stdout.splitlines()
    return [x for x in o if '127.0.0.1' not in x and '[::1]' not in x]


def people(but_me=False):
    """Who is there, in words, or ''. `clients` counts the desktop apps only; whoever asks the model holds a seat for 15 minutes, which the panel alone says.
    Addresses are compared here and never printed. but_me: the seat that this script's own questions took does not count."""
    seats = (admin('state').get('capacity') or {}).get('seats')
    if seats is None: return 'the farm does not say its seats'
    seats = [x for x in seats if not (but_me and x['ip'] in ('127.0.0.1', '::1'))]; n, o = me()['clients'], len(outside())
    return '%s client(s), %d seat(s) held (the last asked %s s ago), %d connection(s) from other computers' % (n, len(seats), min((x['idleSec'] for x in seats), default='-'), o) if n or seats or o else ''


def memory(): return subprocess.run(['free', '-g'], capture_output=True, text=True).stdout.splitlines()[1].split()
def timer():
    """When Glimmer comes back by itself, or ''."""
    o = subprocess.run(['systemctl', '--user', 'show', TIMER + '.timer', '-p', 'ActiveState', '-p', 'NextElapseUSecRealtime'], capture_output=True, text=True).stdout
    d = dict(x.split('=', 1) for x in o.split('\n') if '=' in x); return d.get('NextElapseUSecRealtime') or '' if d.get('ActiveState') == 'active' else ''


def ask(text, **more):
    """One request through the farm's door, as a client's."""
    r = get(DOOR + '/v1/chat/completions', {'model': 'assistant', 'max_tokens': 4000, 'messages': [{'role': 'user', 'content': text}], **more}, {'authorization': 'Bearer lol'}, 180)
    return (r['choices'][0]['message'].get('content') or '').strip()


def answers():
    """The same two things, before, there and after: a sentence, and a form held by the engine (Glimmer fills it at random: its answer is kept, not judged)."""
    t = time.time(); a = ask('Écris une phrase courte sur la pluie, en français.')
    form = {'type': 'object', 'properties': {'keep': {'type': 'boolean'}}, 'required': ['keep'], 'additionalProperties': False}
    try: b = ask('Answer only with whether the item matches the criterion.\n\nIt is a fruit\n\n---\napple', response_format={'type': 'json_schema', 'json_schema': {'name': 'filter', 'strict': True, 'schema': form}}, chat_template_kwargs={'enable_thinking': False})
    except Exception as e: b = 'refused: %s' % e                     # the sentence alone decides: a model that fails a held form is what we came to measure
    say('   it answers, %.1f s for the two: %s | the form: %s' % (time.time() - t, a[:120], b[:60])); return {'sentence': a[:300], 'form': b[:100]} if a else None


def library(): return {m['id']: m for m in (((admin('state').get('basalt')) or {}).get('models') or [])}


def serve(model, sec=1200):
    """The panel's own Serve, and its end: (good, words)."""
    t = time.time() * 1000; r = admin('basalt-model', {'id': model, 'action': 'serve'})
    if r.get('already'): return True, r.get('message')
    if not r.get('ok'): return False, r.get('error')
    last = ''
    while time.time() * 1000 - t < sec * 1000:
        time.sleep(2)
        try: j = admin('state').get('job') or {}
        except OSError: continue
        if j.get('startedAt', 0) < t - 3000: continue
        if j.get('done'): return bool(j.get('ok')), j.get('message') or j.get('error')
        s = j.get('step') or j.get('progress') or j.get('message') or ''
        if isinstance(s, str) and s and s != last: say('  ', s[:160]); last = s
    return False, 'no end to the switch after %d s' % sec


def right(word, sec=90):
    """The farm is healthy, says this model, and the model answers."""
    t = time.time(); j = {}
    while time.time() - t < sec:
        try: j = me()
        except (OSError, ValueError, KeyError) as e: j = {'error': e}
        if j.get('healthy') and word in str(j.get('model')):
            try: NOW.append(answers()); return bool(NOW[-1])
            except (OSError, ValueError, KeyError) as e: say('   no answer:', e)
        time.sleep(3)
    say('   the farm says', j); return False


def check():
    j = me(); bad = []
    say('the farm:', j); say('its unit:', unit()); say('engine settings:', json.dumps(engine_settings())); m = memory(); say('memory: %s GB used, %s GB available of %s' % (m[2], m[6], m[1]))
    lib = library(); say('library:', {k: {a: v.get(a) for a in ('onDisk', 'current', 'runs', 'seats', 'window')} for k, v in lib.items()})
    job = admin('state').get('job'); say('a job:', job and {k: job.get(k) for k in ('label', 'done', 'ok')})
    if 'Glimmer' not in str(j['model']): bad.append('it does not serve Glimmer')
    if not (lib.get(NANO) or {}).get('runs'): bad.append('this Basalt does not run Nano')
    if not os.path.exists(OURS) or os.path.getsize(OURS) != SIZE: bad.append('the pack of 18 December is not there whole')
    if os.path.exists(OURS) and os.stat(OURS).st_dev != os.stat(os.path.dirname(LINK)).st_dev: bad.append('the pack is on another disk: no link')
    if job and not job.get('done'): bad.append('a job of the farm is running')
    if people(): bad.append(people())
    if os.path.lexists(LINK): bad.append('the farm\'s folder already has a file of that name: not touched')
    say('the timer:', timer() or 'none yet'); say('IN THE WAY: ' + '; '.join(bad) if bad else 'nothing in the way'); return not bad


def whole():
    h = hashlib.sha256()
    with open(OURS, 'rb') as f:
        while b := f.read(1 << 24): h.update(b)
    return h.hexdigest() == SHA


def there():
    if not check(): return False
    if not timer(): say('no timer to put Glimmer back: not now'); return False
    if not whole(): say('the pack is not the one of 18 December: not now'); return False
    os.makedirs(MINE, exist_ok=True)
    was = {'self': me(), 'external': engine_settings(), 'unit': unit(), 'inode': os.stat(OURS).st_ino, 'answers': answers()}
    if not was['answers']: say('Glimmer itself does not answer: not now'); return False
    with open(BEFORE, 'w') as f: json.dump(was, f, indent=1)
    if people(True): say('somebody came: not now.', people(True)); return False
    try:
        os.link(OURS, LINK)                                          # a second name for the same file: no copy; it fails if the name is taken
        t = time.time(); ok, words = serve(NANO); say('Nano:', ok, words, '| %d s' % (time.time() - t))
        if ok and right('Nano'): say('SERVES NANO', me(), 'memory used', memory()[2], 'GB'); return True
        say('not right: Glimmer comes back')
    except Exception as e: say('something broke here: Glimmer comes back.', type(e).__name__, e)
    back(); return False


def back():
    was = json.load(open(BEFORE)) if os.path.exists(BEFORE) else None
    if unit().get('ActiveState') != 'active': say('THE FARM APP IS STOPPED, and it is not started from here: a person decides.', unit()); return False
    for n in range(3):
        t = time.time(); ok, words = serve(GLIMMER); say('Glimmer:', ok, words, '| %d s' % (time.time() - t))
        if ok and right('Glimmer'): break
        time.sleep(60)
    else: say('GLIMMER IS NOT BACK: the farm needs a person'); return False
    if not was: say('Glimmer serves, and nothing was noted before: nothing to compare'); return True
    for _ in range(40):                                              # the plugins as before
        try: j = me()
        except (OSError, ValueError, KeyError): time.sleep(3); continue
        if j['plugins'] == was['self']['plugins']: break
        time.sleep(3)
    if os.path.lexists(LINK):                                        # only the link made here: the same file as the pack of 18 December
        a, b = os.lstat(LINK), os.stat(OURS)
        if (a.st_dev, a.st_ino) == (b.st_dev, b.st_ino) and a.st_ino == was['inode'] and b.st_nlink > 1: os.unlink(LINK); say('the link is removed; the pack of 18 December is still there:', os.path.getsize(OURS) == SIZE)
        else: say('A FILE OF THAT NAME IS NOT OURS: left where it is')
    differs = [k for k in ('version', 'healthy', 'engine', 'model', 'seats', 'window', 'plugins') if j[k] != was['self'][k]]
    if engine_settings() != was['external']: differs.append('the engine\'s settings')
    if unit() != was['unit']: differs.append('the Farm app\'s unit')
    say('before:', was['answers'], '| now:', NOW[-1])
    say('GLIMMER IS BACK', j, 'memory used', memory()[2], 'GB'); say('DIFFERS FROM BEFORE: ' + ', '.join(differs) if differs else 'all as before: farm, model, seats, window, plugins, settings, unit')
    return not differs


if __name__ == '__main__':
    what = sys.argv[1]
    if what != 'check':
        os.makedirs(MINE, exist_ok=True); lock = open(MINE + '/lock', 'w'); fcntl.flock(lock, fcntl.LOCK_EX)      # the timer and a person never at once
    good = {'check': check, 'there': there, 'back': back}[what](); say('END', what, 'good' if good else 'NOT GOOD'); sys.exit(0 if good else 1)
