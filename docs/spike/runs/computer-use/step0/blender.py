# A small scene of our own, one picture of Blender's window by Blender itself, the places of its areas; ends when node writes run/quit.
import bpy, json, os, sys
run = sys.argv[sys.argv.index('--') + 1]
bpy.context.preferences.view.show_splash = False
bpy.context.preferences.use_preferences_save = False
bpy.ops.mesh.primitive_monkey_add(location=(3, 0, 1)); bpy.context.object.name = 'Monkey'
bpy.ops.mesh.primitive_torus_add(location=(-3, 0, 0.5)); bpy.context.object.name = 'Ring'
state = {'n': 0}
def tick():
    state['n'] += 1
    win = bpy.context.window_manager.windows[0]
    if state['n'] == 4:
        with bpy.context.temp_override(window=win):
            bpy.ops.screen.screenshot(filepath=os.path.join(run, 'blender.png'))
        json.dump({'w': win.width, 'h': win.height, 'areas': [{'type': a.type, 'x': a.x, 'y': win.height - a.y - a.height, 'w': a.width, 'h': a.height} for a in win.screen.areas]}, open(os.path.join(run, 'blender.json'), 'w'))
    if os.path.exists(os.path.join(run, 'quit')):
        with bpy.context.temp_override(window=win):
            bpy.ops.wm.quit_blender()
        return None
    return 1.0
bpy.app.timers.register(tick, first_interval=2.0)
