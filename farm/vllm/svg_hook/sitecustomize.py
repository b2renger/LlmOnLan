# SVG_TRACE_PLAN step 0: Unlimited-SVG reads a picture at 2048 x 2048 without tiles, and vLLM 0.33 hard-codes
# DeepSeek-OCR's sizes as module constants (vllm/transformers_utils/processors/deepseek_ocr.py: BASE_SIZE = 1024,
# IMAGE_SIZE = 640, CROP_MODE = True). The model card edits that installed file; we never edit vLLM's files. This
# folder goes on the SVG server's own PYTHONPATH only, so every Python process of that server (the API server, the
# EngineCore) runs this at start: an import hook that rewrites the three lines in memory before the module runs.
# Rewriting the source, not setting attributes after import, matters: the processor's __init__ defaults and the
# model files' `from ... import BASE_SIZE, ...` are bound when those modules run.
# It raises if a line is not found exactly once, so a vLLM that renames them fails at start, never silently.
import importlib.machinery
import re
import sys

_TARGET = "vllm.transformers_utils.processors.deepseek_ocr"
_VALUES = {"BASE_SIZE": "2048", "IMAGE_SIZE": "2048", "CROP_MODE": "False"}


def rewrite(source):
    for name, value in _VALUES.items():
        source, count = re.subn(rf"^{name} = .+$", f"{name} = {value}", source, flags=re.M)
        if count != 1:
            raise RuntimeError(f"SVG trace hook: {name} found {count} times in {_TARGET}, not once")
    return source


class _Loader(importlib.machinery.SourceFileLoader):
    def get_code(self, fullname):   # always from the rewritten source, never the cached bytecode
        return compile(rewrite(self.get_data(self.path).decode("utf-8")), self.path, "exec", dont_inherit=True)


class _Finder:
    @staticmethod
    def find_spec(fullname, path=None, target=None):
        if fullname != _TARGET:
            return None
        spec = importlib.machinery.PathFinder.find_spec(fullname, path)
        if spec is None or not isinstance(spec.loader, importlib.machinery.SourceFileLoader):
            raise RuntimeError(f"SVG trace hook: cannot find the source of {_TARGET}")
        spec.loader = _Loader(fullname, spec.origin)
        return spec


sys.meta_path.insert(0, _Finder())
