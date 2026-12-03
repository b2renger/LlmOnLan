"""How fast do Qwen3.6's weights reach the GPU, by reading alone (no vLLM model, no per-tensor processing)?
docs/research/FLASHPACK_2026-12-03.md holds the results. In WSL, with the trial root's Python (never production's):

    ~/lol-vllm-033/.venv/bin/python -I flashpack_read_bench.py <method> <cold|warm> <model_dir> <flashpack_stub_dir>

<flashpack_stub_dir> holds fpk/__init__.py (empty) and fal-ai/flashpack's src/flashpack/utils.py and parallel_read.py
at commit b1058b4, copied unchanged: the reader alone, without the package's __init__ (it needs accelerate and a
setuptools-scm version.py). Keep that folder apart from this script; -I keeps the current folder off sys.path.

method:
  st_lazy        vLLM 0.33.0's safetensors_weights_iterator, default strategy, each tensor .to(cuda)
  st_prefetch    the same with safetensors_load_strategy="prefetch" (the farm's flag since 2026-11-24)
  fastsafetensors  vLLM's fastsafetensors_weights_iterator (tensors land on the GPU)
  flashpack      flashpack v0.4.5's parallel_read_into_storage (16 preadv threads, pinned staging, async H2D,
                 O_DIRECT when cold), each whole .safetensors file into one GPU uint8 buffer: the raw-read ceiling
cold: posix_fadvise(DONTNEED) on every .safetensors file first (Linux's page cache; Windows may still cache the
WSL disk image). warm: every file read once first.
Prints one JSON line. Read-only on the model folder.
"""
import glob
import json
import os
import sys
import time

method, state, model_dir, stub = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
files = sorted(glob.glob(os.path.join(model_dir, "*.safetensors")))
size = sum(os.path.getsize(f) for f in files)


def resident_fraction() -> float:
    import mmap, ctypes
    tot = res = 0
    libc = ctypes.CDLL(None, use_errno=True)
    libc.mincore.argtypes = [ctypes.c_void_p, ctypes.c_size_t, ctypes.POINTER(ctypes.c_ubyte)]
    for f in files:
        n = os.path.getsize(f)
        fd = os.open(f, os.O_RDONLY)
        mm = mmap.mmap(fd, n, flags=mmap.MAP_PRIVATE, prot=mmap.PROT_READ | mmap.PROT_WRITE)
        os.close(fd)
        pages = (n + mmap.PAGESIZE - 1) // mmap.PAGESIZE
        vec = (ctypes.c_ubyte * pages)()
        buf = (ctypes.c_char * n).from_buffer(mm)
        libc.mincore(ctypes.c_void_p(ctypes.addressof(buf)), ctypes.c_size_t(n), vec)
        res += sum(b & 1 for b in bytes(vec))
        tot += pages
        del buf
        mm.close()
    return res / tot


if state == "cold":
    for f in files:
        fd = os.open(f, os.O_RDONLY)
        os.posix_fadvise(fd, 0, 0, os.POSIX_FADV_DONTNEED)
        os.close(fd)
else:
    for f in files:
        with open(f, "rb") as h:
            while h.read(256 << 20):
                pass
resident = resident_fraction()

import torch  # noqa: E402

torch.cuda.init()
torch.empty(1, device="cuda")  # context up before the clock
keep = []
moved = 0
t0 = time.perf_counter()
if method in ("st_lazy", "st_prefetch", "fastsafetensors"):
    from vllm.model_executor.model_loader import weight_utils as wu

    if method == "fastsafetensors":
        it = wu.fastsafetensors_weights_iterator(files, False)
    else:
        it = wu.safetensors_weights_iterator(files, False, "prefetch" if method == "st_prefetch" else None)
    for _name, t in it:
        g = t if t.is_cuda else t.to("cuda")
        if method == "fastsafetensors":
            g = g.clone()  # its buffers are reused shard to shard, as vLLM copies them into parameters
        keep.append(g)
        moved += g.numel() * g.element_size()
elif method == "flashpack":
    sys.path.insert(0, stub)
    from types import SimpleNamespace

    from fpk.parallel_read import parallel_read_into_storage

    for f in files:
        n = os.path.getsize(f)
        buf = torch.empty(n, dtype=torch.uint8, device="cuda")
        parallel_read_into_storage(f, [SimpleNamespace(offset_bytes=0, length_bytes=n)], [buf], torch.device("cuda"))
        keep.append(buf)
        moved += n
else:
    raise SystemExit(f"unknown method {method}")
torch.cuda.synchronize()
dt = time.perf_counter() - t0
print(json.dumps({"method": method, "state": state, "resident_before": round(resident, 3), "files": len(files),
                  "file_gb": round(size / 1e9, 2), "moved_gb": round(moved / 1e9, 2), "seconds": round(dt, 2),
                  "gb_per_s": round(moved / 1e9 / dt, 2)}))
