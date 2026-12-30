param([string]$file, [switch]$words)
$src = @'
using System; using System.Runtime.InteropServices; using System.Collections.Generic;
[ComImport, Guid("B7C82D61-FBE8-4B47-9B27-6C0D2E0DE0A3"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface ISpellingError { uint StartIndex { get; } uint Length { get; } int CorrectiveAction { get; } string Replacement { [return: MarshalAs(UnmanagedType.LPWStr)] get; } }
[ComImport, Guid("803E3BD4-2828-4410-8290-418D1D73C762"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface IEnumSpellingError { [PreserveSig] int Next([MarshalAs(UnmanagedType.Interface)] out ISpellingError e); }
[ComImport, Guid("B6FD0B71-E2BC-4653-8D05-F197E412770B"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface ISpellChecker { string LanguageTag { [return: MarshalAs(UnmanagedType.LPWStr)] get; } IEnumSpellingError Check([MarshalAs(UnmanagedType.LPWStr)] string text); }
[ComImport, Guid("8E018A9D-2415-4677-BF08-794EA61F94BB"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] public interface ISpellCheckerFactory { object SupportedLanguages { [return: MarshalAs(UnmanagedType.IUnknown)] get; } [return: MarshalAs(UnmanagedType.Bool)] bool IsSupported([MarshalAs(UnmanagedType.LPWStr)] string tag); ISpellChecker CreateSpellChecker([MarshalAs(UnmanagedType.LPWStr)] string tag); }
[ComImport, Guid("7AB36653-1796-484B-BDFA-E74F1DB7C1DC")] public class SpellCheckerFactoryClass {}
public static class Sp { public static string[] Bad(string l,string t){ var c=((ISpellCheckerFactory)new SpellCheckerFactoryClass()).CreateSpellChecker(l); var e=c.Check(t); var r=new List<string>(); ISpellingError x; while(e.Next(out x)==0 && x!=null) r.Add(t.Substring((int)x.StartIndex,(int)x.Length)); return r.ToArray(); } }
'@
Add-Type -TypeDefinition $src
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$rows = [IO.File]::ReadAllText($file) | ConvertFrom-Json
foreach ($g in ($rows | Group-Object c)) {
  $w = 0; $cjk = 0; $bad = @(); $with = 0
  foreach ($x in $g.Group) { $w += ([regex]::Matches($x.text, "\p{L}+")).Count; $k = ([regex]::Matches($x.text, "[\u3400-\u9fff\u3040-\u30ff\uac00-\ud7af\u0400-\u04ff]")).Count; $cjk += $k; $b = @([Sp]::Bad('fr-FR', ($x.text -replace '[*#_>]',' '))); if ($b.Count + $k) { $with++ }; $bad += $b }
  "{0,-11} {1} texts, {2} words, {3} flagged = {4:N1} per 1000, {5} foreign letters, {6} texts with one{7}" -f $g.Name, $g.Count, $w, $bad.Count, (1000*$bad.Count/[Math]::Max(1,$w)), $cjk, $with, $(if ($words) { ': ' + (($bad | Select-Object -Unique) -join ', ') })
}
