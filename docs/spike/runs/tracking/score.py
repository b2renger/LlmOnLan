# Metric6D (https://github.com/gaoxiang12/Metric6D) on a film made by film.py, against the truth. Run in Metric6D's own Python, from its folder:
#   python score.py <film folder> <object file> [start error: degrees] [draw]
# The start is the truth turned by that many degrees and pushed 8 % further, as when a person places the guide by hand. No SAM 3, no DINOv3 file.
import json, sys, time
from pathlib import Path
import cv2, numpy as np, torch
from scipy.spatial.transform import Rotation as Rot
from metric6d.demo.renderer import load_demo_mesh
from metric6d.demo.tracker import SE3Smoother, TrackState, VideoPoseTracker, load_refiner_checkpoint
from metric6d.demo.live_engine import BatchMeshRenderer, refine_object_multiview
film, mesh_file = Path(sys.argv[1]), sys.argv[2]; off = float(sys.argv[3]) if len(sys.argv) > 3 else 15; draw = len(sys.argv) > 4
T = json.load(open(film / 'truth.json')); K = np.array(T['K']); fr = T['frames']; dev = torch.device('cuda')
model, cfg = load_refiner_checkpoint('weights/Metric6D.pt', device=dev); ren = BatchMeshRenderer(device=dev); mesh = load_demo_mesh(mesh_file, dev); crop = int(cfg.get('crop_size', 256))
trk = VideoPoseTracker(model, ren, {1: mesh}, crop_size=crop, enable_sam3=False, smooth=True); trk.smoother = SE3Smoother(min_alpha=0.55, max_alpha=0.94, trans_ref_mm=10.0, rot_ref_deg=8.0)
imgs = [cv2.cvtColor(cv2.imread(str(film / 'f' / f'{i + 1:04d}.png')), cv2.COLOR_BGR2RGB) for i in range(len(fr))]
R0, t0 = np.array(fr[0]['R']), np.array(fr[0]['t']); Rg = Rot.from_rotvec(np.radians(off) * np.array([.5, .7, .5]) / np.linalg.norm([.5, .7, .5])).as_matrix() @ R0; tg = t0 * 1.08 + np.array([6, -5, 0])
seeds = [(Rot.from_euler('xyz', e, degrees=True).as_matrix() @ Rg, tg.copy()) for e in [(0, 0, 0), (0, 22, 0), (0, -22, 0), (16, 0, 0), (-16, 0, 0), (0, 0, 18), (0, 0, -18)]]
s = time.perf_counter()
with torch.inference_mode(): res = refine_object_multiview(model, ren, mesh, [imgs[0]], [K], [np.eye(4)], seeds, num_iters=2, prune_ratio=.5, crop_size=crop, pad_scale=1.5, ransac_thresh_crop_px=4.0, post_pnp_rescore=True, batch_views=True, dedup_pnp=True)
print(f'lock: {time.perf_counter() - s:.2f} s, score {float(res.best_score):.2f}'); tr = [TrackState(track_id=1, obj_id=1, R=np.asarray(res.best_R).reshape(3, 3), t=np.asarray(res.best_t).reshape(3), score=1.0, logit=float(res.best_score))]
V = mesh.vertices.detach().cpu().numpy() if hasattr(mesh.vertices, 'detach') else np.asarray(mesh.vertices); V = V[:: max(1, len(V) // 800)]
def err(R, t, g):
    Rt, tt = np.array(g['R']), np.array(g['t']); a = np.degrees(np.linalg.norm(Rot.from_matrix(R @ Rt.T).as_rotvec())); p = V @ R.T + t; q = V @ Rt.T + tt
    pj = lambda x: (x @ K.T)[:, :2] / (x @ K.T)[:, 2:]; return np.linalg.norm(t - tt), abs(t[2] - tt[2]), a, float(np.mean(np.linalg.norm(p - q, axis=1))), float(np.mean(np.linalg.norm(pj(p) - pj(q), axis=1)))
rows, ms, vw = [], [], cv2.VideoWriter(str(film / 'tracked.mp4'), cv2.VideoWriter_fourcc(*'mp4v'), 30, (1280, 720)) if draw else None
for i, im in enumerate(imgs):
    if i:
        torch.cuda.synchronize(); s = time.perf_counter(); tr, _ = trk.track_frame(im, K, tr, min_keep_logit=-3.0, max_lost_frames=8, pad_scale=1.55, fast_motion=True, realtime=True, fallback_rot_deg=22.0, fallback_trans_ratio=.35, live_budget=True); torch.cuda.synchronize(); ms.append((time.perf_counter() - s) * 1000)
    if not tr: print('LOST at frame', i + 1); break
    rows.append((*err(tr[0].R, tr[0].t, fr[i]), tr[0].logit))
    if draw:
        o = cv2.cvtColor(im, cv2.COLOR_RGB2BGR); p = V @ tr[0].R.T + tr[0].t; p = (p @ K.T); p = (p[:, :2] / p[:, 2:]).astype(int); hull = cv2.convexHull(p.reshape(-1, 1, 2)); cv2.polylines(o, [hull], True, (90, 255, 60), 2)
        c = tr[0].t; L = T['size_mm'] * .6
        for ax, col in ((0, (60, 60, 255)), (1, (60, 220, 60)), (2, (255, 160, 60))):
            e = c + tr[0].R[:, ax] * L; a, b = [(int(v[0] * K[0, 0] / v[2] + K[0, 2]), int(v[1] * K[1, 1] / v[2] + K[1, 2])) for v in (c, e)]; cv2.line(o, a, b, col, 4)
        vw.write(o)
if vw: vw.release()
A = np.array(rows); N = len(fr); parts = [('still', 0, .2), ('turned, about 110 degrees a second', .2, .55), ('thrown about, about 420 a second', .55, .72), ('behind the hand', .75, .95), ('all', 0, 1.01)]
print(f'{len(rows)}/{N} frames kept; {1000 / np.median(ms):.0f} pictures a second (middle), slow ones {np.percentile(ms, 95):.0f} ms; card {torch.cuda.max_memory_allocated() / 2**30:.1f} GB')
for n, a, b in parts:
    x = A[int(a * N):int(b * N)]
    if len(x): print(f'{n:38s} middle: place {np.median(x[:, 0]):5.1f} mm (depth {np.median(x[:, 1]):5.1f}), angle {np.median(x[:, 2]):5.1f} deg, points {np.median(x[:, 3]):5.1f} mm, on the picture {np.median(x[:, 4]):4.1f} px | worst: {x[:, 0].max():6.1f} mm, {x[:, 2].max():6.1f} deg')
json.dump({'rows': A.tolist(), 'ms': ms}, open(film / 'score.json', 'w'))
