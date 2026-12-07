# The farm keeps no search (docs/context/privacy.md; HUMAN_TESTS K12). SearXNG keeps its caches in SQLite files in
# the temp folder (searx/cache.py, `sxng_cache_<name>.db`), and DuckDuckGo's web engine writes
# "nextpage_url|<the query>|<page>" there for 2 hours (searx/engines/duckduckgo_web.py): people's search words on the
# farm's disk, found by test/nothing-kept.real.js on 2026-12-07. This folder goes on SearXNG's own PYTHONPATH only
# (farm/src/searxng.js spawnSearxng), so it runs at SearXNG's start: an import hook that, once searx.cache has run,
# makes every cache SearXNG builds (ExpireCache.build_cache: the engines', the data's, the weather's) a dictionary in
# this process. Each entry keeps its expiry; nothing reaches the disk, and all of it is gone when SearXNG stops.
# It raises if searx.cache no longer has what it replaces, so a SearXNG bump that changes it fails at start, never
# silently.
import importlib.machinery
import sys
import threading
import time

_TARGET = "searx.cache"
# ponytail: a ceiling, not an eviction policy. Past it the entries closest to their end go first; SearXNG's caches
# hold tokens and next-page links (a few per search, 2 hours at most) and its data tables (about 10,000 rows).
_MAX_ITEMS = 50000


class _NoConnection:
    def close(self):
        pass

    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def _memory_cache(mod):
    base = mod.ExpireCache

    class _Properties(dict):
        """SQLiteProperties' two calls SearXNG makes: props(name, default) and props.set(name, value)."""

        def __call__(self, name, default=None):
            return self.get(name, default)

        def set(self, name, value):
            self[name] = value

        def m_time(self, name, default=0):
            return default

    class ExpireCacheMemory(base):
        def __init__(self, cfg):
            self.cfg = cfg
            self.properties = _Properties()
            self._items = {}   # (table, key) -> (expires at, the pickled value)
            self._lock = threading.Lock()

        def _table(self, ctx):
            return ctx or self.normalize_name(self.cfg.name)

        def _prune(self):
            now = time.time()
            for k in [k for k, (t, _) in self._items.items() if t < now]:
                del self._items[k]
            if len(self._items) > _MAX_ITEMS:
                for k, _ in sorted(self._items.items(), key=lambda kv: kv[1][0])[: len(self._items) - _MAX_ITEMS]:
                    del self._items[k]

        def setmany(self, opt_list, ctx=None):
            rows = []
            for key, value, expire in opt_list:
                data = self.serialize(value)
                if len(data) > self.cfg.MAX_VALUE_LEN:
                    continue   # as the SQLite cache: a value too big is not kept
                rows.append((key, data, int(time.time()) + (expire or self.cfg.MAXHOLD_TIME)))
            with self._lock:
                for key, data, until in rows:
                    self._items[(self._table(ctx), key)] = (until, data)
                self._prune()
            return len(rows)

        def set(self, key, value, expire, ctx=None):
            return bool(self.setmany([(key, value, expire)], ctx=ctx))

        def get(self, key, default=None, ctx=None):
            with self._lock:
                hit = self._items.get((self._table(ctx), key))
            if hit is None or hit[0] < time.time():
                return default
            return self.deserialize(hit[1])

        def pairs(self, ctx):
            table, now = self._table(ctx), time.time()
            with self._lock:
                rows = [(k, v) for (t, k), (until, v) in self._items.items() if t == table and until >= now]
            for key, data in rows:
                yield key, self.deserialize(data)

        def maintenance(self, force=False, truncate=False):
            with self._lock:
                if truncate:
                    self._items.clear()
                else:
                    self._prune()
            return True

        def connect(self):
            """searx/webapp.py init() opens and closes one connection per cache to create its tables: none here."""
            return _NoConnection()

        def state(self):
            items = {}
            with self._lock:
                for (table, key), (until, data) in self._items.items():
                    items.setdefault(table, []).append((key, self.deserialize(data), until))
            return mod.ExpireCacheStats(cached_items=items)

    return ExpireCacheMemory


def _patch(mod):
    for name in ("ExpireCache", "ExpireCacheSQLite", "ExpireCacheCfg", "ExpireCacheStats"):
        if not hasattr(mod, name):
            raise RuntimeError(f"LOL SearXNG hook: {_TARGET}.{name} is gone; the in-memory cache cannot replace it")
    if not isinstance(mod.ExpireCache.__dict__.get("build_cache"), staticmethod):
        raise RuntimeError(f"LOL SearXNG hook: {_TARGET}.ExpireCache.build_cache is no longer a staticmethod")
    memory = _memory_cache(mod)
    mod.ExpireCacheMemory = memory
    mod.ExpireCache.build_cache = staticmethod(lambda cfg: memory(cfg))
    # Every caller writes ExpireCacheSQLite.build_cache or ExpireCache.build_cache: both must now be the memory one.
    if mod.ExpireCacheSQLite.build_cache.__name__ != "<lambda>":
        raise RuntimeError(f"LOL SearXNG hook: {_TARGET}.ExpireCacheSQLite has its own build_cache")


class _Loader(importlib.machinery.SourceFileLoader):
    def exec_module(self, module):
        super().exec_module(module)
        _patch(module)


class _Finder:
    @staticmethod
    def find_spec(fullname, path=None, target=None):
        if fullname != _TARGET:
            return None
        spec = importlib.machinery.PathFinder.find_spec(fullname, path)
        if spec is None or not isinstance(spec.loader, importlib.machinery.SourceFileLoader):
            raise RuntimeError(f"LOL SearXNG hook: cannot find the source of {_TARGET}")
        spec.loader = _Loader(fullname, spec.origin)
        return spec


sys.meta_path.insert(0, _Finder())
