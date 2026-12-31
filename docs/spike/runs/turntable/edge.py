# python edge.py <the folder of make.py>: the ways a model names its files, each once with a picture of this computer (does Blender follow it?) and once
# with an address of another one (192.0.2.7, which RFC 5737 keeps for examples): never import a far-* file but through bring.py, which refuses it.
import os, shutil, json, sys
m = os.path.abspath(sys.argv[1]); e = os.path.join(m, 'edge'); os.makedirs(e, exist_ok=True)
base = [l for l in open(m + '/bare.obj').read().splitlines() if not l.startswith(('mtllib', 'usemtl'))]; body = '\n'.join(base[:2] + ['usemtl Red'] + base[2:]) + '\n'
mtl = lambda pic: f'newmtl Red\nKd 0.8 0.1 0.1\nmap_Kd {pic}\n'
shutil.copy(m + '/bricks.png', e + '/red.png'); far = '\\\\192.0.2.7\\share\\red.png'
def put(n, head, **files):
    open(f'{e}/{n}.obj', 'w', newline='').write(head + body)
    for k, v in files.items(): open(f'{e}/{k}.mtl', 'w', newline='').write(v)
for w, pic in (('near', 'red.png'), ('far', far)):
    put(w + '-quoted', f'mtllib "{w}-q.mtl"\n', **{w + '-q': mtl(f'"{pic}"')}); put(w + '-same', '', **{w + '-same': mtl(pic)})
    put(w + '-joined', f'mtllib \\\n{w}-j.mtl\n', **{w + '-j': mtl('\\\n' + pic)}); put(w + '-crlf', f'mtllib {w}-c.mtl\r\n', **{w + '-c': mtl('-s 1 1 1 ' + pic).replace('\n', '\r\n')})
put('far-lib', 'mtllib "//192.0.2.7/share/x.mtl"\n'); put('near-comment', '# from //server/share, 3//4\nmtllib near-c.mtl\n')
g = json.load(open(m + '/sep.gltf')); shutil.copy(m + '/sep.bin', e + '/sep.bin')
for n, u in (('far-pct', '%5C%5C192.0.2.7%5Cshare%5Coak.png'), ('far-mix', '\\/192.0.2.7/share/oak.png'), ('far-dev', '\\\\?\\UNC\\192.0.2.7\\share\\oak.png')): g['images'] = [{'uri': u, 'mimeType': 'image/png'}]; json.dump(g, open(f'{e}/{n}.gltf', 'w'))
g['images'] = ['x', {'uri': '//192.0.2.7/share/oak.png'}]; json.dump(g, open(e + '/far-odd.gltf', 'w'))
