using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace TbhHelperShell
{
    internal static class Program
    {
        [DllImport("user32.dll")]
        private static extern IntPtr SetProcessDpiAwarenessContext(IntPtr value);

        [STAThread]
        private static void Main(string[] args)
        {
            try
            {
                SetProcessDpiAwarenessContext(new IntPtr(-4));
            }
            catch
            {
            }
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            int left;
            int top;
            int width;
            int height;
            if (args.Length < 6 ||
                !int.TryParse(args[1], out left) ||
                !int.TryParse(args[2], out top) ||
                !int.TryParse(args[3], out width) ||
                !int.TryParse(args[4], out height))
            {
                return;
            }
            string iconPath = args.Length > 6 ? args[6] : "";
            Application.Run(new ShellForm(args[0], left, top, width, height, args[5], iconPath));
        }
    }

    internal sealed class ShellForm : Form
    {
        private const int GWL_STYLE = -16;
        private const int WS_CAPTION = 0x00C00000;
        private const int CS_DROPSHADOW = 0x00020000;
        private const int WM_NCCALCSIZE = 0x0083;
        private const int WM_NCHITTEST = 0x0084;
        private const int HTCLIENT = 1;
        private const int HTLEFT = 10;
        private const int HTRIGHT = 11;
        private const int HTTOP = 12;
        private const int HTTOPLEFT = 13;
        private const int HTTOPRIGHT = 14;
        private const int HTBOTTOM = 15;
        private const int HTBOTTOMLEFT = 16;
        private const int HTBOTTOMRIGHT = 17;
        private const int DWMWA_WINDOW_CORNER_PREFERENCE = 33;
        private const int DWMWCP_ROUND = 2;
        private const int MONITOR_DEFAULTTONEAREST = 2;
        private const uint SWP_NOSIZE = 0x0001;
        private const uint SWP_NOMOVE = 0x0002;
        private const uint SWP_NOZORDER = 0x0004;
        private const uint SWP_NOACTIVATE = 0x0010;
        private const uint SWP_FRAMECHANGED = 0x0020;

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct NCCALCSIZE_PARAMS
        {
            public RECT rgrc0;
            public RECT rgrc1;
            public RECT rgrc2;
            public IntPtr lppos;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct MONITORINFO
        {
            public int cbSize;
            public RECT rcMonitor;
            public RECT rcWork;
            public uint dwFlags;
        }

        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
        private static extern IntPtr GetWindowLongPtr(IntPtr window, int index);

        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
        private static extern IntPtr SetWindowLongPtr(IntPtr window, int index, IntPtr value);

        [DllImport("user32.dll")]
        private static extern bool SetWindowPos(
            IntPtr window, IntPtr insertAfter, int x, int y, int width, int height, uint flags);

        [DllImport("user32.dll")]
        private static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint dwFlags);

        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern bool GetMonitorInfo(IntPtr hMonitor, ref MONITORINFO lpmi);

        [DllImport("gdi32.dll")]
        private static extern IntPtr CreateRoundRectRgn(
            int left, int top, int right, int bottom, int widthEllipse, int heightEllipse);

        [DllImport("user32.dll")]
        private static extern int SetWindowRgn(IntPtr hwnd, IntPtr hRgn, bool redraw);

        [DllImport("gdi32.dll")]
        private static extern bool DeleteObject(IntPtr hObject);

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(
            IntPtr hwnd, int attr, ref int attrValue, int attrSize);

        private readonly string url;
        private readonly int startLeft;
        private readonly int startTop;
        private readonly int startWidth;
        private readonly int startHeight;
        private readonly string profileFolder;
        private WebView2 webView;

        protected override CreateParams CreateParams
        {
            get
            {
                CreateParams cp = base.CreateParams;
                cp.ClassStyle |= CS_DROPSHADOW;
                return cp;
            }
        }

        public ShellForm(
            string url,
            int left,
            int top,
            int width,
            int height,
            string profileFolder,
            string iconPath)
        {
            this.url = url;
            this.startLeft = left;
            this.startTop = top;
            this.startWidth = width;
            this.startHeight = height;
            this.profileFolder = profileFolder;
            this.Text = "TBH 助手 · 控制中心";
            this.AutoScaleMode = AutoScaleMode.None;
            this.BackColor = Color.FromArgb(5, 5, 12);
            this.FormBorderStyle = FormBorderStyle.Sizable;
            this.MinimizeBox = true;
            this.MaximizeBox = true;
            this.ShowInTaskbar = true;
            this.SizeGripStyle = SizeGripStyle.Hide;
            this.StartPosition = FormStartPosition.Manual;
            this.Location = new Point(left, top);
            this.Size = new Size(width, height);
            this.MinimumSize = new Size(1100, 720);
            if (!String.IsNullOrEmpty(iconPath) && File.Exists(iconPath))
            {
                try
                {
                    this.Icon = new Icon(iconPath);
                }
                catch
                {
                }
            }
            this.webView = new WebView2();
            this.webView.Dock = DockStyle.Fill;
            this.webView.DefaultBackgroundColor = Color.FromArgb(255, 5, 5, 12);
            this.Controls.Add(this.webView);
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            RemoveNativeCaption();
            ApplyWindowCorners();
        }

        protected override void OnShown(EventArgs e)
        {
            base.OnShown(e);
            RemoveNativeCaption();
            ApplyWindowCorners();
            InitializeWebView();
        }

        protected override void OnSizeChanged(EventArgs e)
        {
            base.OnSizeChanged(e);
            ApplyWindowCorners();
        }

        protected override void WndProc(ref Message m)
        {
            if (m.Msg == WM_NCCALCSIZE && m.WParam != IntPtr.Zero)
            {
                if (this.WindowState == FormWindowState.Maximized)
                {
                    NCCALCSIZE_PARAMS ncParams = (NCCALCSIZE_PARAMS)Marshal.PtrToStructure(
                        m.LParam, typeof(NCCALCSIZE_PARAMS));
                    IntPtr monitor = MonitorFromWindow(this.Handle, MONITOR_DEFAULTTONEAREST);
                    if (monitor != IntPtr.Zero)
                    {
                        MONITORINFO info = new MONITORINFO();
                        info.cbSize = Marshal.SizeOf(typeof(MONITORINFO));
                        if (GetMonitorInfo(monitor, ref info))
                        {
                            ncParams.rgrc0 = info.rcWork;
                            Marshal.StructureToPtr(ncParams, m.LParam, false);
                        }
                    }
                }
                m.Result = IntPtr.Zero;
                return;
            }
            if (m.Msg == WM_NCHITTEST && this.WindowState == FormWindowState.Normal)
            {
                base.WndProc(ref m);
                if ((int)m.Result == HTCLIENT)
                {
                    int x = (short)(m.LParam.ToInt64() & 0xFFFF);
                    int y = (short)((m.LParam.ToInt64() >> 16) & 0xFFFF);
                    Point pt = this.PointToClient(new Point(x, y));
                    const int grip = 6;
                    bool left = pt.X < grip;
                    bool right = pt.X >= this.ClientSize.Width - grip;
                    bool top = pt.Y < grip;
                    bool bottom = pt.Y >= this.ClientSize.Height - grip;
                    if (top && left) m.Result = (IntPtr)HTTOPLEFT;
                    else if (top && right) m.Result = (IntPtr)HTTOPRIGHT;
                    else if (bottom && left) m.Result = (IntPtr)HTBOTTOMLEFT;
                    else if (bottom && right) m.Result = (IntPtr)HTBOTTOMRIGHT;
                    else if (left) m.Result = (IntPtr)HTLEFT;
                    else if (right) m.Result = (IntPtr)HTRIGHT;
                    else if (top) m.Result = (IntPtr)HTTOP;
                    else if (bottom) m.Result = (IntPtr)HTBOTTOM;
                }
                return;
            }
            base.WndProc(ref m);
        }

        private void ApplyWindowCorners()
        {
            if (!this.IsHandleCreated) return;
            try
            {
                if (Environment.OSVersion.Version.Build >= 22000)
                {
                    int pref = DWMWCP_ROUND;
                    DwmSetWindowAttribute(
                        this.Handle, DWMWA_WINDOW_CORNER_PREFERENCE, ref pref, sizeof(int));
                    return;
                }
                if (this.WindowState == FormWindowState.Maximized)
                {
                    SetWindowRgn(this.Handle, IntPtr.Zero, true);
                    return;
                }
                int w = this.Width;
                int h = this.Height;
                if (w <= 0 || h <= 0) return;
                int radius = Math.Max(14, (int)Math.Round(16.0 * this.DeviceDpi / 96.0));
                int diameter = radius * 2;
                IntPtr rgn = CreateRoundRectRgn(0, 0, w + 1, h + 1, diameter, diameter);
                if (rgn != IntPtr.Zero)
                {
                    if (SetWindowRgn(this.Handle, rgn, true) == 0)
                    {
                        DeleteObject(rgn);
                    }
                }
            }
            catch
            {
            }
        }

        protected override void OnFormClosed(FormClosedEventArgs e)
        {
            try
            {
                if (this.webView != null)
                {
                    this.webView.Dispose();
                }
            }
            catch
            {
            }
            base.OnFormClosed(e);
        }

        private void RemoveNativeCaption()
        {
            try
            {
                IntPtr style = GetWindowLongPtr(this.Handle, GWL_STYLE);
                long value = style.ToInt64();
                if ((value & WS_CAPTION) != 0)
                {
                    SetWindowLongPtr(this.Handle, GWL_STYLE, new IntPtr(value & ~WS_CAPTION));
                    SetWindowPos(
                        this.Handle,
                        IntPtr.Zero,
                        0,
                        0,
                        0,
                        0,
                        SWP_NOSIZE | SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED);
                }
            }
            catch
            {
            }
        }

        private async void InitializeWebView()
        {
            try
            {
                if (!Directory.Exists(this.profileFolder))
                {
                    Directory.CreateDirectory(this.profileFolder);
                }
                CoreWebView2Environment environment = await CoreWebView2Environment.CreateAsync(
                    null, this.profileFolder);
                await this.webView.EnsureCoreWebView2Async(environment);
                CoreWebView2Settings settings = this.webView.CoreWebView2.Settings;
                settings.AreDefaultContextMenusEnabled = false;
                settings.AreDevToolsEnabled = false;
                settings.IsStatusBarEnabled = false;
                this.webView.CoreWebView2.NewWindowRequested += this.OnNewWindowRequested;
                this.webView.CoreWebView2.Navigate(this.url);
            }
            catch (Exception error)
            {
                this.WriteFailureLog(error);
                Environment.Exit(2);
            }
        }

        private void OnNewWindowRequested(object sender, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;
            try
            {
                Process.Start(new ProcessStartInfo(e.Uri) { UseShellExecute = true });
            }
            catch
            {
            }
        }

        private void WriteFailureLog(Exception error)
        {
            try
            {
                string logFolder = Path.Combine(
                    Path.GetDirectoryName(this.profileFolder), "logs");
                if (!Directory.Exists(logFolder))
                {
                    Directory.CreateDirectory(logFolder);
                }
                string logPath = Path.Combine(logFolder, "webview-shell.log");
                string line =
                    DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss") + " " +
                    error.GetType().FullName + ": " + error.Message + Environment.NewLine;
                File.AppendAllText(logPath, line);
            }
            catch
            {
            }
        }

    }
}
