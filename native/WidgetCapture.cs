// On-demand region capture. The editor retains one source bitmap and vector undo steps.
using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Collections.Generic;
using System.Windows.Forms;
using System.Runtime.InteropServices;

static class WidgetCapture {
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("dwmapi.dll")] static extern int DwmFlush();
    public static Rectangle Box(Point a,Point b) {
        return Rectangle.FromLTRB(Math.Min(a.X,b.X),Math.Min(a.Y,b.Y),Math.Max(a.X,b.X),Math.Max(a.Y,b.Y));
    }
    [STAThread]
    static int Main() {
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            while(true) {
                Rectangle r;
                using(var picker=new Picker()) {
                    if(picker.ShowDialog()!=DialogResult.OK) return 0;
                    r=picker.Area;
                }
                if((long)r.Width*r.Height>24000000) {
                    MessageBox.Show("조금 더 작은 영역을 선택하세요.","위젯고치");
                    continue;
                }
                DwmFlush();
                using(var source=new Bitmap(r.Width,r.Height,PixelFormat.Format24bppRgb)) {
                    using(Graphics g=Graphics.FromImage(source))
                        g.CopyFromScreen(r.Location,Point.Empty,r.Size,CopyPixelOperation.SourceCopy);
                    using(var editor=new Editor(source))
                        if(editor.ShowDialog()!=DialogResult.Retry) return 0;
                }
            }
        } catch(Exception) {return 1;}
    }
}

sealed class Picker : Form {
    Point start;
    bool dragging;
    public Rectangle Area;
    public Picker() {
        Text="영역 선택 · 드래그하여 캡처 · Esc 취소";
        BackColor=Color.Black; Opacity=.32; Cursor=Cursors.Cross;
        FormBorderStyle=FormBorderStyle.None; TopMost=true; ShowInTaskbar=false;
        StartPosition=FormStartPosition.Manual; Bounds=SystemInformation.VirtualScreen;
        Shown+=delegate {Bounds=SystemInformation.VirtualScreen; Activate();};
        KeyDown+=(s,e)=>{if(e.KeyCode==Keys.Escape) Close();};
        MouseDown+=(s,e)=>{
            if(e.Button!=MouseButtons.Left) {Close();return;}
            dragging=true; Capture=true; start=e.Location;
        };
        MouseMove+=(s,e)=>{
            if(!dragging) return;
            Rectangle old=Area;
            Area=WidgetCapture.Box(start,e.Location);
            Invalidate(Rectangle.Inflate(Rectangle.Union(old,Area),4,4));
        };
        MouseUp+=(s,e)=>{
            if(!dragging) return;
            Capture=false;dragging=false;
            Rectangle rect=WidgetCapture.Box(start,e.Location);
            if(rect.Width<3 || rect.Height<3) {Area=Rectangle.Empty;Invalidate();return;}
            Area=RectangleToScreen(rect); DialogResult=DialogResult.OK;
        };
    }
    protected override void OnPaint(PaintEventArgs e) {
        base.OnPaint(e);
        if(dragging) {
            using(var pen=new Pen(Color.White,3)) e.Graphics.DrawRectangle(pen,Area);
        } else {
            Rectangle r=RectangleToClient(Screen.FromPoint(Cursor.Position).WorkingArea);
            TextRenderer.DrawText(e.Graphics,Text,SystemFonts.MessageBoxFont,r,Color.White,
                TextFormatFlags.HorizontalCenter|TextFormatFlags.VerticalCenter);
        }
    }
}

sealed class Mark {
    public Point A,B;
    public string Kind;
    public void Draw(Graphics g,Bitmap source) {
        Rectangle r=WidgetCapture.Box(A,B);
        if(A==B) return;
        if(Kind=="화살표") {
            using(var pen=new Pen(Color.FromArgb(232,48,72),Math.Max(3,source.Width/350f)))
            using(var arrow=new AdjustableArrowCap(5,6)) {
                pen.CustomEndCap=arrow;
                g.SmoothingMode=SmoothingMode.AntiAlias;
                g.DrawLine(pen,A,B);
                g.SmoothingMode=SmoothingMode.None;
            }
        } else if(Kind=="가리기") g.FillRectangle(Brushes.Black,r);
        else {
            // Solid pixel blocks on integer edges, without blending original pixels.
            int step=Math.Max(12,source.Width/120);
            using(var brush=new SolidBrush(Color.Black)) {
                for(int y=r.Y;y<r.Bottom;y+=step)
                    for(int x=r.X;x<r.Right;x+=step) {
                        int w=Math.Min(step,r.Right-x),h=Math.Min(step,r.Bottom-y);
                        brush.Color=source.GetPixel(x+w/2,y+h/2);
                        g.FillRectangle(brush,x,y,w,h);
                    }
            }
        }
    }
}

sealed class Editor : Form {
    readonly Bitmap source;
    readonly List<Mark> marks=new List<Mark>();
    readonly Panel canvas=new Panel();
    readonly FlowLayoutPanel bar=new FlowLayoutPanel();
    readonly Label status=new Label();
    Mark current;
    string mode="모자이크";
    Rectangle ImageRect {
        get {
            float scale=Math.Min(1f,Math.Min((float)canvas.Width/source.Width,(float)canvas.Height/source.Height));
            int w=Math.Max(1,(int)(scale*source.Width)),h=Math.Max(1,(int)(scale*source.Height));
            return new Rectangle((canvas.Width-w)/2,(canvas.Height-h)/2,w,h);
        }
    }
    Point ToPixel(Point p) {
        Rectangle r=ImageRect;
        return new Point(Math.Max(0,Math.Min(source.Width,(int)Math.Round((p.X-r.X)*(double)source.Width/r.Width))),
            Math.Max(0,Math.Min(source.Height,(int)Math.Round((p.Y-r.Y)*(double)source.Height/r.Height))));
    }
    void Add(string text,Action action) {
        var b=new Button {AutoSize=true,Text=text,FlatStyle=FlatStyle.Flat,BackColor=Color.White,Padding=new Padding(2,4,2,4)};
        b.Click+=delegate {action();};
        bar.Controls.Add(b);
    }
    void SelectTool(string name) {
        mode=name;
        foreach(Button b in bar.Controls) b.BackColor=b.Text==name?Color.FromArgb(255,228,156):Color.White;
        status.Text=source.Width+" × "+source.Height+"     "+mode+" · 드래그로 표시합니다. 민감한 정보는 가리기를 사용하세요.";
    }
    void Undo() {
        if(marks.Count>0) marks.RemoveAt(marks.Count-1);
        canvas.Invalidate();
    }
    public Bitmap Render() {
        Bitmap image=(Bitmap)source.Clone();
        using(Graphics g=Graphics.FromImage(image)) foreach(var mark in marks) mark.Draw(g,source);
        return image;
    }
    void Copy() {
        try {
            using(var image=Render()) Clipboard.SetImage(image);
            DialogResult=DialogResult.OK;
        } catch {status.Text="클립보드를 사용할 수 없어요. 잠시 후 다시 복사하세요.";}
    }
    void Save() {
        using(var d=new SaveFileDialog {FileName="위젯고치_"+DateTime.Now.ToString("yyyyMMdd_HHmmss")+".png",Filter="PNG 이미지|*.png"}) {
            if(d.ShowDialog(this)!=DialogResult.OK) return;
            try {
                using(var image=Render()) image.Save(d.FileName,ImageFormat.Png);
                status.Text="저장했어요. "+d.FileName;
            } catch {status.Text="저장 위치와 권한을 확인하세요.";}
        }
    }
    public Editor(Bitmap bitmap) {
        source=bitmap;
        Text="위젯고치 · 화면 캡처";
        StartPosition=FormStartPosition.CenterScreen;
        var wa=Screen.FromPoint(Cursor.Position).WorkingArea;
        Size=new Size(Math.Min(wa.Width,Math.Max(790,source.Width+50)),Math.Min(wa.Height,Math.Max(360,source.Height+160)));
        MinimumSize=new Size(440,310);
        BackColor=Color.FromArgb(255,249,236); ForeColor=Color.FromArgb(55,44,73);
        bar.Dock=DockStyle.Top;bar.AutoSize=true;bar.Padding=new Padding(6);
        canvas.Dock=DockStyle.Fill; canvas.BackColor=Color.FromArgb(53,48,65);canvas.Cursor=Cursors.Cross;
        status.Dock=DockStyle.Bottom;status.Height=32;status.TextAlign=ContentAlignment.MiddleLeft;
        Controls.Add(canvas);Controls.Add(bar);Controls.Add(status);
        foreach(string name in new[]{"모자이크","화살표","가리기"}) {string local=name;Add(local,()=>SelectTool(local));}
        Add("실행 취소",Undo); Add("다시 캡처",()=>{DialogResult=DialogResult.Retry;});
        Add("PNG 저장",Save);Add("복사",Copy);
        SelectTool(mode);
        canvas.Resize+=delegate {canvas.Invalidate();};
        canvas.Paint+=(s,e)=>{
            var r=ImageRect;var g=e.Graphics;
            g.DrawImage(source,r);
            g.SetClip(r);
            g.TranslateTransform(r.X,r.Y);g.ScaleTransform((float)r.Width/source.Width,(float)r.Height/source.Height);
            foreach(var mark in marks) mark.Draw(g,source);
            if(current!=null) current.Draw(g,source);
        };
        canvas.MouseDown+=(s,e)=>{
            if(e.Button!=MouseButtons.Left||!ImageRect.Contains(e.Location)) return;
            canvas.Capture=true;
            current=new Mark {A=ToPixel(e.Location),B=ToPixel(e.Location),Kind=mode};
        };
        canvas.MouseMove+=(s,e)=>{if(current!=null){current.B=ToPixel(e.Location);canvas.Invalidate();}};
        canvas.MouseUp+=(s,e)=>{
            if(current==null) return;
            current.B=ToPixel(e.Location);
            if(current.A!=current.B) marks.Add(current);
            current=null;canvas.Capture=false;canvas.Invalidate();
        };
        KeyPreview=true;
        KeyDown+=(s,e)=>{
            if(e.KeyCode==Keys.Escape) Close();
            else if(e.Control && e.KeyCode==Keys.Z) Undo();
            else if(e.Control && e.KeyCode==Keys.C) Copy();
            else if(e.Control && e.KeyCode==Keys.S) Save();
        };
    }
}
