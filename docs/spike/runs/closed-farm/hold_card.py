"""python hold_card.py <GB> [check]: another program on the graphics card, for strata.mjs ROOM: it takes <GB> of it, writes to all of it, and keeps writing to it until its input ends.

It speaks to the driver alone (nvcuda.dll), so it needs nothing installed. On its input: a line starts the taking, the end frees all. It says `ready`, then `held <MiB> in <s>`.
`check`: only whether the driver has the calls; the card is not touched.
"""
import ctypes
import sys
import threading
import time

lib = ctypes.WinDLL("nvcuda.dll")
CALLS = ["cuInit", "cuDeviceGet", "cuCtxCreate_v2", "cuMemAlloc_v2", "cuMemsetD8_v2", "cuMemcpyDtoH_v2", "cuCtxSynchronize", "cuCtxDestroy_v2"]
calls = {n: getattr(lib, n) for n in CALLS}
if sys.argv[-1] == "check":
    print("the driver has the calls")
    sys.exit(0)


def call(name, *args):
    r = calls[name](*args)
    if r:
        print(f"FAILED {name}: error {r}", flush=True)
        sys.exit(1)


MIB = 1 << 20
CONTEXT = 500   # what a CUDA program takes of the card before it asks for anything: in the GB it is given, as Blender's own is
want = int(float(sys.argv[1]) * 1024) - CONTEXT
device = ctypes.c_int()
context = ctypes.c_void_p()
call("cuInit", 0)
call("cuDeviceGet", ctypes.byref(device), 0)
call("cuCtxCreate_v2", ctypes.byref(context), 0, device)
print("ready", flush=True)
sys.stdin.readline()
t0 = time.perf_counter()
parts = []
while sum(n for _, n in parts) < want:
    n = min(256, want - sum(n for _, n in parts))
    p = ctypes.c_uint64()
    call("cuMemAlloc_v2", ctypes.byref(p), ctypes.c_size_t(n * MIB))
    call("cuMemsetD8_v2", p, ctypes.c_ubyte(165), ctypes.c_size_t(n * MIB))
    parts.append((p, n))
call("cuCtxSynchronize")
last, size = parts[-1]
byte = (ctypes.c_ubyte * 1)()
call("cuMemcpyDtoH_v2", byte, ctypes.c_uint64(last.value + size * MIB - 1), ctypes.c_size_t(1))
print(f"held {want} MiB, its last byte read back as {byte[0]}, in {time.perf_counter() - t0:.1f} s", flush=True)
ended = threading.Event()
threading.Thread(target=lambda: (sys.stdin.read(), ended.set()), daemon=True).start()
while not ended.wait(0.5):
    for p, n in parts:
        call("cuMemsetD8_v2", p, ctypes.c_ubyte(90), ctypes.c_size_t(n * MIB))
call("cuCtxDestroy_v2", context)
