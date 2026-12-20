// Build against native/WidgetCapture.cs. Use synthetic pixels, never the real clipboard.
using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using System.Linq;
class WidgetCaptureTest {
    static void Check(bool ok,string label){if(!ok) throw new Exception(label);}
    static void Mouse(Control c,string ev,int x,int y) {
        typeof(Control).GetMethod("OnMouse"+ev,BindingFlags.Instance|BindingFlags.NonPublic)
            .Invoke(c,new object[]{new MouseEventArgs(MouseButtons.Left,1,x,y,0)});
    }
    [STAThread]
    static void Main() {
        Application.EnableVisualStyles();
        using(var picker=new Picker()){
            picker.Show();Application.DoEvents();
            Check(picker.Bounds==SystemInformation.VirtualScreen,"virtual screen");
            Mouse(picker,"Down",220,175);Mouse(picker,"Move",20,25);Mouse(picker,"Up",20,25);
            var area=picker.Area;
            Check(area.Width==200 && area.Height==150,"drag backwards");
            picker.Hide();
        }
        using(var source=new Bitmap(320,180,PixelFormat.Format24bppRgb)) {
            using(var g=Graphics.FromImage(source)) g.Clear(Color.White);
            source.SetPixel(10,10,Color.Red);
            using(var editor=new Editor(source)) {
                editor.Show();Application.DoEvents();
                var canvas=editor.Controls.OfType<Panel>().Single(p=>p.Dock==DockStyle.Fill);
                var bar=editor.Controls.OfType<FlowLayoutPanel>().Single();
                Func<string,Button> button=name=>bar.Controls.OfType<Button>().Single(b=>b.Text==name);
                int x=(canvas.Width-source.Width)/2,y=(canvas.Height-source.Height)/2;
                Action<int,int,int,int> draw=(a,b,c,d)=>{
                    Mouse(canvas,"Down",x+a,y+b);Mouse(canvas,"Move",x+c,y+d);Mouse(canvas,"Up",x+c,y+d);
                };
                draw(0,0,40,40);
                button("화살표").PerformClick();draw(100,110,170,110);
                button("가리기").PerformClick();draw(50,50,80,80);
                using(var image=editor.Render()) {
                    Check(image.GetPixel(10,10).G==255,"mosaic");
                    Check(image.GetPixel(130,110).G<150,"arrow");
                    Check(image.GetPixel(60,60).G==0,"cover");
                    using(var output=new MemoryStream()){
                        image.Save(output,ImageFormat.Png);
                        output.Position=0;
                        using(var reopened=new Bitmap(output)) Check(reopened.GetPixel(60,60).G==0,"export");
                    }
                }
                button("실행 취소").PerformClick();
                using(var image=editor.Render()) Check(image.GetPixel(60,60).G==255,"undo");
                editor.Close();
            }
        }
        Console.WriteLine("CAPTURE PASS");
    }
}
