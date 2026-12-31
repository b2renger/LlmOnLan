# a scan of the size people have, about 300 MB: heavy.glb and heavy.obj (bpy and numpy, no download)
import bpy, sys, numpy as np, time
out = sys.argv[sys.argv.index('--') + 1]; bpy.ops.wm.read_factory_settings(use_empty=True)
def scan(n, m):
    u, v = np.meshgrid(np.linspace(0, 2 * np.pi, n, endpoint=False), np.linspace(.02, np.pi - .02, m)); r = .3 + .02 * np.sin(9 * u) * np.sin(7 * v) + .004 * np.sin(60 * u) * np.sin(50 * v); co = np.stack([r * np.sin(v) * np.cos(u), r * np.sin(v) * np.sin(u), r * np.cos(v)], -1).reshape(-1, 3).astype('f')
    i, j = np.meshgrid(np.arange(n), np.arange(m - 1)); a, b = j * n + i, j * n + (i + 1) % n; q = np.stack([a, a + n, b + n, b], -1).reshape(-1, 4).astype('i')
    me = bpy.data.meshes.new('Scan'); me.vertices.add(len(co)); me.vertices.foreach_set('co', co.ravel()); me.loops.add(q.size); me.loops.foreach_set('vertex_index', q.ravel()); me.polygons.add(len(q)); me.polygons.foreach_set('loop_start', np.arange(len(q), dtype='i') * 4); me.update(calc_edges=True); me.shade_smooth()
    o = bpy.data.objects.new('Scan', me); bpy.context.collection.objects.link(o); print('SCAN', len(co), me.validate()); return o
t = time.time(); o = scan(3600, 1800); bpy.ops.export_scene.gltf(filepath=out + '/heavy.glb', export_materials='NONE'); print('SCAN glb', time.time() - t); bpy.data.objects.remove(o)
t = time.time(); o = scan(2200, 1100); bpy.ops.wm.obj_export(filepath=out + '/heavy.obj', export_materials=False); print('SCAN obj', time.time() - t)
