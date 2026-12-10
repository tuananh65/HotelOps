Add-Type @"
using System; using System.Text; using System.Runtime.InteropServices; public class DocWindows {public delegate bool Callback(IntPtr h,IntPtr l); [DllImport("user32.dll")] public static extern bool EnumWindows(Callback c,IntPtr l); [DllImport("user32.dll")] public static extern int GetWindowText(IntPtr h,StringBuilder s,int n); [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr h,out uint p); }
"@
[DocWindows]::EnumWindows({param($h,$l) $p=0;[void][DocWindows]::GetWindowThreadProcessId($h,[ref]$p);if($p -in @(3288,4052,36600,36824)){ $s=New-Object Text.StringBuilder 512;[void][DocWindows]::GetWindowText($h,$s,512);if($s.Length){Write-Host "$p $s"}};$true},[IntPtr]::Zero)
