// (agy) compileNotes v1 — Windows 기본 .NET Framework 컴파일러로 빌드한다.
const path = require('path');
const {execFileSync} = require('child_process');
const compiler = path.join(process.env.SystemRoot, 'Microsoft.NET/Framework64/v4.0.30319/csc.exe');
for (const name of ['WidgetNotes','WidgetCapture']) execFileSync(compiler, ['/nologo','/target:winexe','/optimize+','/platform:x64','/codepage:65001',
  '/r:System.Windows.Forms.dll','/r:System.Drawing.dll','/out:'+path.join('build',name+'.exe'),path.join('native',name+'.cs')],
  {cwd:path.resolve(__dirname,'..'), stdio:'inherit', windowsHide:true});
