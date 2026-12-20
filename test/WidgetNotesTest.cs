// Compile with native/WidgetNotes.cs and /main:WidgetNotesTest. No user data.
using System;
using System.Text;
using System.Linq;
using System.Drawing;
using System.Windows.Forms;
class WidgetNotesTest {
    static void Check(bool condition,string name) { if(!condition) throw new Exception(name); }
    [STAThread]
    static void Main() {
        Application.EnableVisualStyles();
        string text="학교 일정\n회의 🐾";
        var note=new Note(new[]{"open","nsample1","100","140","240","240","pink",Convert.ToBase64String(Encoding.UTF8.GetBytes(text)),"1"});
        note.Show();
        Application.DoEvents();
        var bar=note.Controls.Cast<Panel>().Single(p=>p.Dock==DockStyle.Top);
        var pad=note.Controls.Cast<Panel>().Single(p=>p.Dock==DockStyle.Fill);
        var edit=pad.Controls.OfType<TextBox>().Single();
        var grip=pad.Controls.OfType<Label>().Single();
        Check(edit.Text.Replace("\r\n","\n")==text,"unicode");
        Check(grip.Right==pad.Width && grip.Bottom==pad.Height,"resize grip");
        Check(edit.Height>120,"text area");
        Func<string,Button> button=name=>bar.Controls.OfType<Button>().Single(b=>b.AccessibleName==name);
        var color=edit.BackColor;
        button("색 바꾸기").PerformClick();
        Check(color!=edit.BackColor,"color");
        edit.Text="수정한 내용\r\n다음 줄";
        note.Bounds=new Rectangle(130,100,300,315);
        Application.DoEvents();
        Check(note.Width==300 && edit.Height>200,"resize");
        Check(note.Left==130 && note.Top==100,"move");
        Check(grip.Right==pad.Width && grip.Bottom==pad.Height,"grip after resize");
        button("새 포스트잇").PerformClick();
        button("삭제").PerformClick();
        Check(button("삭제").Text=="삭제?","confirm");
        button("삭제").PerformClick();
        button("숨기기").PerformClick();
        Check(note.IsDisposed,"hide");
        Console.WriteLine("UI PASS");
    }
}
