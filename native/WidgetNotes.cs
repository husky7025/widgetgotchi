// WidgetNotes — all sticky notes share one UI thread. Persistence belongs to Electron.
using System;
using System.IO;
using System.Text;
using System.Drawing;
using System.Windows.Forms;
using System.Collections.Generic;
using System.Runtime.InteropServices;

static class Host {
    static readonly Dictionary<string,Note> notes = new Dictionary<string,Note>();
    static readonly StreamWriter output = new StreamWriter(Console.OpenStandardOutput(),new UTF8Encoding(false)) { AutoFlush=true };
    static readonly Timer poll = new Timer { Interval=1200 };
    static bool? lastFull;
    static bool stopping;
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern bool IsZoomed(IntPtr hwnd);
    [DllImport("user32.dll")] static extern int GetClassName(IntPtr hwnd,StringBuilder name,int length);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd,out Rect rect);
    [StructLayout(LayoutKind.Sequential)] struct Rect { public int left,top,right,bottom; }
    static bool Fullscreen() {
        IntPtr w=GetForegroundWindow();
        Rect r;
        if (w==IntPtr.Zero || IsZoomed(w) || !GetWindowRect(w,out r)) return false;
        var name=new StringBuilder(256);
        GetClassName(w,name,256);
        return name.ToString()!="Progman" && name.ToString()!="WorkerW" &&
            Rectangle.FromLTRB(r.left,r.top,r.right,r.bottom)==Screen.FromHandle(w).Bounds;
    }
    public static void Send(params object[] parts) {
        if (stopping) return;
        try { output.WriteLine(string.Join("\t",parts)); }
        catch(IOException) { Shutdown(); }
    }
    static void Shutdown() { stopping=true; Application.Exit(); }
    public static void Closed(string id) { notes.Remove(id); }
    static void Receive(string line) {
        string[] a=line.Split('\t');
        if(a[0]=="stop") { Shutdown(); return; }
        if(a[0]=="watch") { lastFull=null; poll.Enabled=a[1]=="1"; return; }
        if(a[0]=="sync") { Send("synced",a[1]); return; }
        string id=a[1];
        Note n;
        if(a[0]=="open" && !notes.ContainsKey(id)) {
            n=new Note(a);
            notes.Add(id,n);
            n.Show();
            if(a[8]=="1") n.Activate();
            Send("opened",id,n.Handle.ToInt64());
        } else if(notes.TryGetValue(id,out n)) {
            if(a[0]=="removed") n.Remove();
            if(a[0]=="failed") n.Failed();
        }
    }
    [STAThread]
    static void Main() {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        using(var dispatcher=new Control()) {
            dispatcher.CreateControl();
            poll.Tick+=delegate {
                bool value=Fullscreen();
                if(lastFull!=value) Send("full",value?1:0);
                lastFull=value;
            };
            var thread=new System.Threading.Thread(delegate() {
                using(var input=new StreamReader(Console.OpenStandardInput(),Encoding.UTF8)) {
                    try {
                        string line;
                        while((line=input.ReadLine())!=null)
                            dispatcher.BeginInvoke(new Action<string>(Receive),line);
                    } catch(IOException) {} catch(InvalidOperationException) { return; }
                    try { dispatcher.BeginInvoke(new Action(Shutdown)); } catch(InvalidOperationException) {}
                }
            });
            thread.IsBackground=true;
            thread.Start();
            Send("ready");
            Application.Run();
        }
    }
}

sealed class Note : Form {
    const int WM_NCLBUTTONDOWN=0xA1, HTCAPTION=2, HTBOTTOMRIGHT=17;
    [DllImport("user32.dll")] static extern bool ReleaseCapture();
    [DllImport("user32.dll")] static extern IntPtr SendMessage(IntPtr h,int msg,IntPtr w,IntPtr l);
    static readonly string[] colors={"yellow","pink","green","blue","purple"};
    static readonly string[] palette={"#fff3a8","#ffd3e0","#cdf2c8","#cfe6ff","#e3d4ff"};
    readonly string id;
    readonly bool passive;
    readonly TextBox editor=new TextBox();
    readonly Timer confirm=new Timer {Interval=2500};
    readonly Button delete;
    readonly ToolTip tip=new ToolTip();
    readonly Panel bar=new Panel();
    int color;
    bool removed;
    protected override bool ShowWithoutActivation {get {return passive;}}
    void Drag(MouseEventArgs e,int where) {
        if(e.Button!=MouseButtons.Left) return;
        ReleaseCapture();
        SendMessage(Handle,WM_NCLBUTTONDOWN,(IntPtr)where,IntPtr.Zero);
    }
    Button AddButton(string label,string title,DockStyle side,Action action) {
        Button b=new Button { Text=label, AccessibleName=title, Dock=side, Width=bar.Height,
            FlatStyle=FlatStyle.Flat,TabStop=false, BackColor=Color.Transparent };
        b.FlatAppearance.BorderSize=0;
        b.Click+=delegate {action();};
        tip.SetToolTip(b,title);
        bar.Controls.Add(b);
        return b;
    }
    void PaintNote() {
        BackColor=editor.BackColor=ColorTranslator.FromHtml(palette[color]);
        bar.BackColor=Color.FromArgb(BackColor.R*93/100,BackColor.G*93/100,BackColor.B*93/100);
    }
    void ResetDelete() { confirm.Stop(); delete.Text="×"; delete.Width=bar.Height; }
    void Delete() {
        if(!confirm.Enabled && editor.Text.Trim().Length>0) {
            delete.Text="삭제?"; delete.Width=bar.Height*2; confirm.Start(); return;
        }
        ResetDelete();
        Host.Send("delete",id);
    }
    public void Failed() { tip.Show("삭제를 저장하지 못했어요.",delete,2000); }
    public void Remove() { removed=true; Close(); }
    void BoundsChanged() {
        if(WindowState==FormWindowState.Normal) Host.Send("bounds",id,Left,Top,Width,Height);
    }
    protected override void WndProc(ref Message msg) {
        base.WndProc(ref msg);
        if(msg.Msg!=0x84 || msg.Result!=(IntPtr)1) return;
        int xy=unchecked((int)msg.LParam.ToInt64());
        Point p=PointToClient(new Point((short)xy,(short)(xy>>16)));
        bool left=p.X<4, right=p.X>=Width-4, top=p.Y<4, bottom=p.Y>=Height-4;
        if(top) msg.Result=(IntPtr)(left?13:right?14:12);
        else if(bottom) msg.Result=(IntPtr)(left?16:right?17:15);
        else if(left || right) msg.Result=(IntPtr)(left?10:11);
    }
    public Note(string[] a) {
        id=a[1]; passive=a[8]=="0";
        float scale;
        using(Graphics g=Graphics.FromHwnd(IntPtr.Zero)) scale=g.DpiX/96f;
        int unit=(int)Math.Round(28*scale);
        SuspendLayout();
        AutoScaleMode=AutoScaleMode.None;
        FormBorderStyle=FormBorderStyle.None;
        Padding=new Padding(4);
        ShowInTaskbar=false;
        StartPosition=FormStartPosition.Manual;
        Text="포스트잇";
        Font=new Font("Malgun Gothic",10);
        MinimumSize=new Size((int)(160*scale),(int)(120*scale));
        MaximumSize=new Size((int)(800*scale),(int)(900*scale));
        Bounds=new Rectangle(int.Parse(a[2]),int.Parse(a[3]),int.Parse(a[4]),int.Parse(a[5]));
        bar.Height=unit;
        bar.Dock=DockStyle.Top;
        bar.MouseDown+=(s,e)=>Drag(e,HTCAPTION);
        AddButton("＋","새 포스트잇",DockStyle.Left,()=>Host.Send("new",id));
        AddButton("●","색 바꾸기",DockStyle.Left,delegate{
            color=(color+1)%colors.Length; PaintNote(); Host.Send("color",id,colors[color]);
        });
        AddButton("−","숨기기",DockStyle.Right,Close);
        delete=AddButton("×","삭제",DockStyle.Right,Delete);
        confirm.Tick+=delegate{ResetDelete();};
        KeyPreview=true;
        KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape) ResetDelete();};
        Panel pad=new Panel {Dock=DockStyle.Fill,Padding=new Padding(unit/3,unit/4,unit/5,unit/2)};
        Label grip=new Label {Text="◢",AutoSize=false,Size=new Size(unit/2,unit/2),Location=new Point(pad.Width-unit/2,pad.Height-unit/2),
            Anchor=AnchorStyles.Right|AnchorStyles.Bottom,ForeColor=Color.Gray,Cursor=Cursors.SizeNWSE};
        grip.MouseDown+=(s,e)=>Drag(e,HTBOTTOMRIGHT);
        editor.Multiline=true; editor.AcceptsReturn=true; editor.Dock=DockStyle.Fill;
        editor.BorderStyle=BorderStyle.None; editor.MaxLength=20000;
        editor.AccessibleName="메모 내용";
        editor.Text=Encoding.UTF8.GetString(Convert.FromBase64String(a[7])).Replace("\r\n","\n").Replace("\n","\r\n");
        editor.SelectionStart=editor.TextLength;
        editor.TextChanged+=delegate {
            string text=editor.Text.Replace("\r\n","\n");
            if(text.Length>10000) {editor.Text=text.Substring(0,10000).Replace("\n","\r\n"); editor.SelectionStart=editor.TextLength; return;}
            Host.Send("text",id,Convert.ToBase64String(Encoding.UTF8.GetBytes(text)));
        };
        editor.KeyDown+=(s,e)=>{if(e.Control && e.KeyCode==Keys.A) {editor.SelectAll();e.SuppressKeyPress=true;}};
        pad.Controls.Add(editor); pad.Controls.Add(grip);
        Controls.Add(pad); Controls.Add(bar);
        color=Math.Max(0,Array.IndexOf(colors,a[6]));
        PaintNote();
        ResumeLayout(true);
        ActiveControl=editor;
        ResizeEnd+=delegate{BoundsChanged();};
        Shown+=delegate{BoundsChanged();};
        FormClosed+=delegate {
            confirm.Dispose(); tip.Dispose(); Font.Dispose();
            Host.Closed(id);
            if(!removed) Host.Send("hide",id);
        };
    }
}
