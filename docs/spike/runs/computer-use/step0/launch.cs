// The bench's hands on Windows. C# 5, built by the compiler every Windows has (csc.exe): node run.cjs build
//   run <desktop|default> <show> <normal|below> <pidfile> <exe> [args]   start a program on a desktop of its own, in a job: when this process ends, all it started ends
//   wins <desktop|default> <pid,pid>        the top-level windows of these processes, as JSON
//   shot <desktop|default> <pid,pid> <hwnd> <out.png>   a picture of ONE window of these processes (PrintWindow only: never the screen)
//   watch                                   the process in front, each time it changes; and how often a person touched the computer. Ends with its input
//   green <png> | blank <png> x,y,w,h;...   the share of the bench's own colour in a picture | paint over some places of a picture
//   memory <pid,pid>                        private memory of these processes, in GB
//   screens                                 the rectangle that holds every screen
//   idle                                    seconds since the last key or mouse move
//   settings                                every window of Windows Settings, also hidden or minimised
//   open-settings <uri>                     asks Windows to open one page of Settings
//   invoke <hwnd> <automation id> <name>    press ONE control of Settings that opens a page; refuses switches, sliders, lists that open, fields
//   close <hwnd>                            ask one window of Settings to close
using System; using System.Collections.Generic; using System.Diagnostics; using System.Drawing; using System.Drawing.Imaging; using System.IO; using System.Runtime.InteropServices; using System.Text; using System.Threading; using System.Windows.Automation;
static class P {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct SI { public int cb; public string r, desktop, title; public int x, y, xs, ys, xc, yc, fill, flags; public short show, r2; public IntPtr r3, i, o, e; }
    [StructLayout(LayoutKind.Sequential)] struct PI { public IntPtr hp, ht; public int pid, tid; }
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int l, t, r, b; }
    [StructLayout(LayoutKind.Sequential)] struct LII { public uint cb, tick; }
    [StructLayout(LayoutKind.Sequential)] struct BASIC { public long a, b; public uint flags; public UIntPtr min, max; public uint active; public UIntPtr aff; public uint prio, sched; }
    [StructLayout(LayoutKind.Sequential)] struct IO { public ulong a, b, c, d, e, f; }
    [StructLayout(LayoutKind.Sequential)] struct EXT { public BASIC basic; public IO io; public UIntPtr a, b, c, d; }
    delegate bool Enum(IntPtr h, IntPtr l);
    [DllImport("user32", CharSet = CharSet.Unicode, SetLastError = true)] static extern IntPtr CreateDesktopW(string n, IntPtr a, IntPtr b, int f, uint access, IntPtr sa);
    [DllImport("user32", SetLastError = true)] static extern bool SetThreadDesktop(IntPtr d);
    [DllImport("user32")] static extern bool EnumWindows(Enum f, IntPtr l);
    [DllImport("user32")] static extern bool EnumChildWindows(IntPtr h, Enum f, IntPtr l);
    [DllImport("user32")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint pid);
    [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr h, StringBuilder s, int n);
    [DllImport("user32", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr h, StringBuilder s, int n);
    [DllImport("user32")] static extern bool GetWindowRect(IntPtr h, out RECT r);
    [DllImport("user32")] static extern bool IsWindowVisible(IntPtr h);
    [DllImport("user32")] static extern bool IsIconic(IntPtr h);
    [DllImport("user32")] static extern bool PrintWindow(IntPtr h, IntPtr dc, uint flags);
    [DllImport("user32")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32")] static extern int GetSystemMetrics(int i);
    [DllImport("user32")] static extern bool GetLastInputInfo(ref LII i);
    [DllImport("user32")] static extern bool PostMessageW(IntPtr h, uint m, IntPtr w, IntPtr l);
    [DllImport("user32")] static extern bool SetProcessDpiAwarenessContext(IntPtr c);
    [DllImport("dwmapi")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out int v, int n);
    [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)] static extern bool CreateProcessW(string app, StringBuilder cmd, IntPtr a, IntPtr b, bool inherit, uint flags, IntPtr env, string dir, ref SI si, out PI pi);
    [DllImport("kernel32", SetLastError = true)] static extern IntPtr CreateJobObjectW(IntPtr a, string n);
    [DllImport("kernel32", SetLastError = true)] static extern bool SetInformationJobObject(IntPtr j, int c, ref EXT e, int n);
    [DllImport("kernel32", SetLastError = true)] static extern bool QueryInformationJobObject(IntPtr j, int c, IntPtr p, int n, IntPtr r);
    [DllImport("kernel32", SetLastError = true)] static extern bool AssignProcessToJobObject(IntPtr j, IntPtr p);
    [DllImport("kernel32")] static extern uint ResumeThread(IntPtr t);
    [DllImport("kernel32")] static extern bool TerminateProcess(IntPtr p, uint c);
    [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr h, uint ms);
    [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr p, out uint c);
    [DllImport("kernel32")] static extern IntPtr GetStdHandle(int n);
    [DllImport("ntdll")] static extern int NtQueryInformationProcess(IntPtr h, int c, IntPtr[] info, int n, IntPtr r);

    static string Q(string s) { var b = new StringBuilder("\""); foreach (var c in s ?? "") { if (c == '"' || c == '\\') b.Append('\\').Append(c); else if (c < 32) b.Append("\\u").Append(((int)c).ToString("x4")); else b.Append(c); } return b.Append('"').ToString(); }
    static string Arg(string a) { // the quoting rule of CommandLineToArgvW
        if (a.Length > 0 && a.IndexOfAny(new[] { ' ', '\t', '"' }) < 0) return a;
        var b = new StringBuilder("\""); int n = 0;
        foreach (var c in a) { if (c == '\\') { n++; continue; } b.Append('\\', c == '"' ? 2 * n + 1 : n).Append(c); n = 0; }
        return b.Append('\\', 2 * n).Append('"').ToString();
    }
    static string Class(IntPtr h) { var s = new StringBuilder(256); GetClassNameW(h, s, 256); return s.ToString(); }
    static string Title(IntPtr h) { var s = new StringBuilder(512); GetWindowTextW(h, s, 512); return s.ToString(); }
    static int Pid(IntPtr h) { uint p; GetWindowThreadProcessId(h, out p); return (int)p; }
    static string Name(int pid) { try { using (var p = Process.GetProcessById(pid)) return p.ProcessName; } catch { return ""; } }
    static IntPtr H(string s) { return new IntPtr(long.Parse(s)); }
    static HashSet<int> Pids(string s) { var r = new HashSet<int>(); foreach (var x in s.Split(',')) if (x != "") r.Add(int.Parse(x)); return r; }
    static void On(string desk) { if (desk == "default") return; var d = CreateDesktopW(desk, IntPtr.Zero, IntPtr.Zero, 0, 0x10000000, IntPtr.Zero); if (d == IntPtr.Zero || !SetThreadDesktop(d)) throw new Exception("desktop " + Marshal.GetLastWin32Error()); }
    static string Row(IntPtr h) { RECT r; GetWindowRect(h, out r); int c; DwmGetWindowAttribute(h, 14, out c, 4); return "{\"hwnd\":" + h + ",\"pid\":" + Pid(h) + ",\"class\":" + Q(Class(h)) + ",\"title\":" + Q(Title(h)) + ",\"visible\":" + (IsWindowVisible(h) ? "true" : "false") + ",\"minimised\":" + (IsIconic(h) ? "true" : "false") + ",\"cloaked\":" + c + ",\"x\":" + r.l + ",\"y\":" + r.t + ",\"w\":" + (r.r - r.l) + ",\"h\":" + (r.b - r.t) + "}"; }

    static int Run(string[] a) {
        string desk = a[1]; IntPtr d = IntPtr.Zero;
        if (desk != "default") { d = CreateDesktopW(desk, IntPtr.Zero, IntPtr.Zero, 0, 0x10000000, IntPtr.Zero); if (d == IntPtr.Zero) throw new Exception("desktop " + Marshal.GetLastWin32Error()); }
        var job = CreateJobObjectW(IntPtr.Zero, null); var e = new EXT(); e.basic.flags = 0x2000; // the job dies with its last handle, which is ours
        if (!SetInformationJobObject(job, 9, ref e, Marshal.SizeOf(typeof(EXT)))) throw new Exception("job " + Marshal.GetLastWin32Error());
        var cmd = new StringBuilder(Arg(a[5])); for (int i = 6; i < a.Length; i++) cmd.Append(' ').Append(Arg(a[i]));
        var si = new SI(); si.cb = Marshal.SizeOf(typeof(SI)); si.desktop = d == IntPtr.Zero ? null : "winsta0\\" + desk; si.flags = 0x101; si.show = short.Parse(a[2]); si.i = GetStdHandle(-10); si.o = GetStdHandle(-11); si.e = GetStdHandle(-12);
        PI pi; uint flags = 0x4 | 0x08000000u | (a[3] == "below" ? 0x4000u : 0u); // suspended, no console window
        if (!CreateProcessW(a[5], cmd, IntPtr.Zero, IntPtr.Zero, true, flags, IntPtr.Zero, Path.GetDirectoryName(a[4]), ref si, out pi)) throw new Exception("start " + Marshal.GetLastWin32Error());
        if (!AssignProcessToJobObject(job, pi.hp)) { TerminateProcess(pi.hp, 1); throw new Exception("job " + Marshal.GetLastWin32Error()); }
        File.WriteAllText(a[4], pi.pid + "\t" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "\t" + a[5] + "\r\n"); ResumeThread(pi.ht);
        var info = new IntPtr[6]; NtQueryInformationProcess(Process.GetCurrentProcess().Handle, 0, info, IntPtr.Size * 6, IntPtr.Zero); Process parent = null; try { parent = Process.GetProcessById((int)info[5]); } catch { }
        IntPtr list = Marshal.AllocHGlobal(8 + 8 * 1024); var seen = new HashSet<long>(); seen.Add(pi.pid);
        for (;;) {
            bool gone = WaitForSingleObject(pi.hp, 400) == 0;
            // Everything the job holds, so that the list of what ran is whole.
            if (QueryInformationJobObject(job, 3, list, 8 + 8 * 1024, IntPtr.Zero)) for (int i = 0, n = Marshal.ReadInt32(list, 4); i < n && i < 1024; i++) { long p = Marshal.ReadInt64(list, 8 + 8 * i); if (seen.Add(p)) try { File.AppendAllText(a[4], p + "\t" + DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + "\t" + Name((int)p) + "\r\n"); } catch { } }
            if (gone) { uint c; GetExitCodeProcess(pi.hp, out c); return (int)c; }
            if (parent == null || parent.HasExited) return 3; // the bench is gone: so are we, and the job with us
        }
    }
    static void Shot(string[] a) {
        On(a[1]); var h = H(a[3]); if (!Pids(a[2]).Contains(Pid(h))) throw new Exception("not a window of ours");
        RECT r; GetWindowRect(h, out r); using (var b = new Bitmap(r.r - r.l, r.b - r.t, PixelFormat.Format32bppRgb)) { bool ok; using (var g = Graphics.FromImage(b)) { var dc = g.GetHdc(); ok = PrintWindow(h, dc, 2); g.ReleaseHdc(dc); }
            var colours = new HashSet<int>(); for (int y = 5; y < b.Height; y += 23) for (int x = 5; x < b.Width; x += 23) colours.Add(b.GetPixel(x, y).ToArgb());
            b.Save(a[4], ImageFormat.Png); Console.WriteLine("{\"ok\":" + (ok ? "true" : "false") + ",\"w\":" + b.Width + ",\"h\":" + b.Height + ",\"colours\":" + colours.Count + "}"); }
    }
    static Bitmap Load(string f) { using (var m = new MemoryStream(File.ReadAllBytes(f))) using (var b = new Bitmap(m)) return new Bitmap(b); }
    static uint LastInput() { var l = new LII(); l.cb = 8; GetLastInputInfo(ref l); return l.tick; }
    static void Watch() {
        int last = -1, touches = 0; uint tick = LastInput(); bool end = false; new Thread(() => { while (Console.In.Read() >= 0) { } end = true; }) { IsBackground = true }.Start();
        while (!end) { int p = Pid(GetForegroundWindow()); if (p != last) { last = p; Console.WriteLine("front " + p); } uint t = LastInput(); if (t != tick) { tick = t; touches++; } Thread.Sleep(40); }
        Console.WriteLine("touches " + touches);
    }
    static List<IntPtr> SettingsWindows() {
        var found = new List<IntPtr>(); EnumWindows((h, l) => { if (Class(h) == "ApplicationFrameWindow") { bool ours = false; EnumChildWindows(h, (c, m) => { if (Name(Pid(c)) == "SystemSettings") { ours = true; return false; } return true; }, IntPtr.Zero); if (ours) found.Add(h); } return true; }, IntPtr.Zero); return found;
    }
    static void Invoke(string[] a) {
        var h = H(a[1]); if (!SettingsWindows().Contains(h)) throw new Exception("not a window of Settings");
        var all = AutomationElement.FromHandle(h).FindAll(TreeScope.Descendants, new PropertyCondition(AutomationElement.AutomationIdProperty, a[2])); AutomationElement one = null; int n = 0;
        foreach (AutomationElement x in all) if (x.Current.Name == a[3] && (a[2] != "" || x.Current.ControlType == ControlType.ListItem)) { one = x; n++; } // an entry of a page has no id: then only a row of a list
        if (n != 1) throw new Exception(n + " controls with this id and this name");
        var t = one.Current.ControlType; if (t != ControlType.ListItem && t != ControlType.Button && t != ControlType.Hyperlink) throw new Exception("refused: a " + t.ProgrammaticName);
        object o; foreach (var p in new AutomationPattern[] { TogglePattern.Pattern, RangeValuePattern.Pattern, ExpandCollapsePattern.Pattern, ValuePattern.Pattern }) if (one.TryGetCurrentPattern(p, out o)) throw new Exception("refused: it has " + p.ProgrammaticName);
        if (!one.Current.IsEnabled || !one.TryGetCurrentPattern(InvokePattern.Pattern, out o)) throw new Exception("refused: nothing to invoke");
        ((InvokePattern)o).Invoke(); Console.WriteLine("{\"pressed\":" + Q(a[3]) + "}");
    }
    [MTAThread] static int Main(string[] a) {
        try {
            Console.OutputEncoding = new UTF8Encoding(false); SetProcessDpiAwarenessContext(new IntPtr(-4));
            switch (a.Length > 0 ? a[0] : "") {
                case "run": return Run(a);
                case "wins": { On(a[1]); var p = Pids(a[2]); var s = new List<string>(); EnumWindows((h, l) => { if (p.Contains(Pid(h))) s.Add(Row(h)); return true; }, IntPtr.Zero); Console.WriteLine("[" + string.Join(",", s) + "]"); return 0; }
                case "shot": Shot(a); return 0;
                case "watch": Watch(); return 0;
                case "green": using (var b = Load(a[1])) { int g = 0, all = 0; for (int y = 3; y < b.Height; y += 11) for (int x = 3; x < b.Width; x += 11) { var c = b.GetPixel(x, y); all++; if (Math.Abs(c.R - 18) < 14 && Math.Abs(c.G - 171) < 14 && Math.Abs(c.B - 52) < 14) g++; } Console.WriteLine("{\"green\":" + (g / (double)all).ToString("0.00", System.Globalization.CultureInfo.InvariantCulture) + ",\"w\":" + b.Width + ",\"h\":" + b.Height + "}"); } return 0;
                case "blank": using (var b = Load(a[1])) { using (var g = Graphics.FromImage(b)) foreach (var r in a[2].Split(';')) { var n = Array.ConvertAll(r.Split(','), int.Parse); g.FillRectangle(Brushes.Gray, n[0], n[1], n[2], n[3]); } b.Save(a[1], ImageFormat.Png); } return 0;
                case "memory": { double sum = 0; foreach (var p in Pids(a[1])) try { using (var q = Process.GetProcessById(p)) sum += q.PrivateMemorySize64; } catch { } Console.WriteLine((sum / 1073741824).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture)); return 0; }
                case "screens": Console.WriteLine("{\"x\":" + GetSystemMetrics(76) + ",\"y\":" + GetSystemMetrics(77) + ",\"w\":" + GetSystemMetrics(78) + ",\"h\":" + GetSystemMetrics(79) + "}"); return 0;
                case "idle": Console.WriteLine(((uint)Environment.TickCount - LastInput()) / 1000); return 0;
                case "settings": { var s = new List<string>(); foreach (var h in SettingsWindows()) s.Add(Row(h)); Console.WriteLine("[" + string.Join(",", s) + "]"); return 0; }
                case "open-settings": if (!a[1].StartsWith("ms-settings:")) throw new Exception("only ms-settings:"); Process.Start(new ProcessStartInfo(a[1]) { UseShellExecute = true }); return 0;
                case "invoke": Invoke(a); return 0;
                case "close": { var h = H(a[1]); if (!SettingsWindows().Contains(h)) throw new Exception("not a window of Settings"); PostMessageW(h, 0x10, IntPtr.Zero, IntPtr.Zero); return 0; }
                default: Console.Error.WriteLine("see the head of launch.cs"); return 2;
            }
        } catch (Exception e) { Console.Error.WriteLine(e.Message); return 1; }
    }
}
