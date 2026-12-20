// (agy) desktop v1
const { spawn } = require('child_process');

// 현재 전경 창의 크기만 확인한다.
function watchFullscreen(change) {
  const script = `
Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public class WGWindow {
 [StructLayout(LayoutKind.Sequential)] public struct R { public int left,top,right,bottom; }
 [StructLayout(LayoutKind.Sequential)] public struct MI { public int size; public R screen,work; public uint flags; }
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h,out R r);
 [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h,uint f);
 [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr h,ref MI m);
 [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr h);
 [DllImport("user32.dll")] static extern int GetClassName(IntPtr h,System.Text.StringBuilder b,int n);
 public static bool Full(){
   var h=GetForegroundWindow(); R r; MI m=new MI(); m.size=Marshal.SizeOf(m);
   var b=new System.Text.StringBuilder(256); GetClassName(h,b,256);
   if(b.ToString()=="Progman" || b.ToString()=="WorkerW" || IsZoomed(h))return false;
   return GetWindowRect(h,out r) && GetMonitorInfo(MonitorFromWindow(h,2),ref m)
    && r.left==m.screen.left && r.right==m.screen.right && r.top==m.screen.top && r.bottom==m.screen.bottom;
 }
}
'@
$owner=[System.Diagnostics.Process]::GetProcessById(${process.pid})
while(!$owner.HasExited){ [Console]::WriteLine([WGWindow]::Full()); Start-Sleep -Milliseconds 1200 }
`;
  const child = spawn('powershell.exe',['-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{windowsHide:true});
  child.stdout.on('data', b => change(b.toString().trim().endsWith('True')));
  child.stderr.resume();
  child.on('error',()=>change(false));
  child.on('exit',()=>change(false));
  return () => child.kill();
}
module.exports = { watchFullscreen };
