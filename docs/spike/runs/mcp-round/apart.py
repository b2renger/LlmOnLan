"""Opens a program on a Windows desktop of its own: none of its windows, messages included, can come on the person's screen or take the focus.

    from apart import Apart;  a = Apart(name, [exe, args], cwd, env);  a.windows();  a.picture(hwnd, file);  a.poll();  a.close()
"""
import ctypes
import struct
import subprocess
import zlib
from ctypes import wintypes as w

u, k, g = ctypes.WinDLL("user32", use_last_error=True), ctypes.WinDLL("kernel32", use_last_error=True), ctypes.WinDLL("gdi32")
for f, r in ((u.CreateDesktopW, w.HANDLE), (k.OpenProcess, w.HANDLE), (u.GetDC, w.HDC), (g.CreateCompatibleDC, w.HDC), (g.CreateCompatibleBitmap, w.HBITMAP), (g.SelectObject, w.HGDIOBJ)):
    f.restype = r
u.CreateDesktopW.argtypes = [w.LPCWSTR, w.LPCWSTR, ctypes.c_void_p, w.DWORD, w.DWORD, ctypes.c_void_p]
u.SetThreadDesktop.argtypes = [w.HANDLE]
u.EnumDesktopWindows.argtypes = [w.HANDLE, ctypes.c_void_p, w.LPARAM]
EACH = ctypes.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)


class START(ctypes.Structure):
    _fields_ = [("cb", w.DWORD), ("r", w.LPWSTR), ("desktop", w.LPWSTR), ("title", w.LPWSTR)] + [(n, w.DWORD) for n in ("x", "y", "cx", "cy", "chx", "chy", "fill", "flags")] + [
        ("show", w.WORD), ("cb2", w.WORD), ("r2", ctypes.c_void_p), ("i", w.HANDLE), ("o", w.HANDLE), ("e", w.HANDLE)]


class PROC(ctypes.Structure):
    _fields_ = [("process", w.HANDLE), ("thread", w.HANDLE), ("pid", w.DWORD), ("tid", w.DWORD)]


class Apart:
    def __init__(self, name, args, cwd, env):
        self.desk = u.CreateDesktopW(name, None, None, 0, 0x10000000, None)
        if not self.desk:
            raise ctypes.WinError(ctypes.get_last_error())
        s, self.p = START(), PROC()
        s.cb, s.desktop = ctypes.sizeof(s), "winsta0\\" + name
        block = "".join("%s=%s\0" % x for x in sorted(env.items(), key=lambda x: x[0].upper())) + "\0"
        if not k.CreateProcessW(None, ctypes.create_unicode_buffer(subprocess.list2cmdline(args)), None, None, False, 0x400 | 0x08000000, ctypes.create_unicode_buffer(block), str(cwd), ctypes.byref(s), ctypes.byref(self.p)):
            raise ctypes.WinError(ctypes.get_last_error())
        self.pid = self.p.pid

    def poll(self):
        c = w.DWORD()
        k.GetExitCodeProcess(w.HANDLE(self.p.process), ctypes.byref(c))
        return None if c.value == 259 else c.value

    def close(self):
        if self.poll() is None:
            k.TerminateProcess(w.HANDLE(self.p.process), 1)
        k.WaitForSingleObject(w.HANDLE(self.p.process), 60000)

    def windows(self):
        """[(handle, class, title, width, height, [(class, text) of what is inside])], the visible ones."""
        out = []

        def words(h):
            t, c = ctypes.create_unicode_buffer(2000), ctypes.create_unicode_buffer(100)
            u.SendMessageTimeoutW(w.HWND(h), 0x000D, 2000, t, 2, 500, None)
            u.GetClassNameW(w.HWND(h), c, 100)
            return c.value, t.value

        def each(h, _l):
            if u.IsWindowVisible(w.HWND(h)):
                r, inside = w.RECT(), []
                u.GetWindowRect(w.HWND(h), ctypes.byref(r))
                u.EnumChildWindows(w.HWND(h), EACH(lambda c, _m: inside.append(words(c)) or True), 0)
                out.append((h, *words(h), r.right - r.left, r.bottom - r.top, inside))
            return True
        u.EnumDesktopWindows(self.desk, EACH(each), 0)
        return out

    def picture(self, h, file):
        u.SetThreadDesktop(self.desk)      # this thread has no window: it may look at that desktop
        r = w.RECT()
        u.GetWindowRect(w.HWND(h), ctypes.byref(r))
        x, y = r.right - r.left, r.bottom - r.top
        dc = u.GetDC(None)
        m = g.CreateCompatibleDC(w.HDC(dc))
        b = g.CreateCompatibleBitmap(w.HDC(dc), x, y)
        g.SelectObject(w.HDC(m), w.HGDIOBJ(b))
        u.PrintWindow(w.HWND(h), w.HDC(m), 2)
        head = struct.pack("<IiiHHIIiiII", 40, x, -y, 1, 32, 0, 0, 0, 0, 0, 0)
        buf = ctypes.create_string_buffer(x * y * 4)
        g.GetDIBits(w.HDC(m), w.HBITMAP(b), 0, y, buf, ctypes.create_string_buffer(head, 44), 0)
        raw = bytearray(buf.raw)
        raw[0::4], raw[2::4] = raw[2::4], raw[0::4]
        raw[3::4] = b"\xff" * (x * y)
        rows = b"".join(b"\0" + bytes(raw[i * x * 4:(i + 1) * x * 4]) for i in range(y))
        part = lambda t, d: struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d))
        open(file, "wb").write(b"\x89PNG\r\n\x1a\n" + part(b"IHDR", struct.pack(">IIBBBBB", x, y, 8, 6, 0, 0, 0)) + part(b"IDAT", zlib.compress(rows, 6)) + part(b"IEND", b""))
