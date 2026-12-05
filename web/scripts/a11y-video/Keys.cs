// Sends real keystrokes through Windows (SendInput), so a screen reader handles them exactly as it
// does a person's typing, and arranges windows. One command per argument:
//   key:tab   key:shift+tab   key:ctrl+5   key:enter   key:esc   key:down   key:insert+f7
//   text:Hello world   wait:800   focus:<window title part>   move:<title part>,x,y,w,h   list:<title part>
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class Keys
{
    [StructLayout(LayoutKind.Sequential)] struct INPUT { public int type; public InputUnion u; }
    [StructLayout(LayoutKind.Explicit)] struct InputUnion { [FieldOffset(0)] public KEYBDINPUT ki; [FieldOffset(0)] public MOUSEINPUT mi; }
    [StructLayout(LayoutKind.Sequential)] struct KEYBDINPUT { public ushort wVk; public ushort wScan; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
    [StructLayout(LayoutKind.Sequential)] struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
    const uint KEYUP = 0x2, UNICODE = 0x4, EXTENDED = 0x1;

    [DllImport("user32.dll")] static extern uint SendInput(uint n, INPUT[] inputs, int size);
    [DllImport("user32.dll")] static extern uint MapVirtualKey(uint code, uint mapType);
    delegate bool EnumProc(IntPtr hWnd, IntPtr lParam);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc proc, IntPtr lParam);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hWnd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hWnd, StringBuilder s, int max);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int cmd);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hWnd, IntPtr after, int x, int y, int w, int h, uint flags);
    [DllImport("user32.dll")] static extern void keybd_event(byte vk, byte scan, uint flags, UIntPtr extra);

    static readonly Dictionary<string, ushort> VK = new Dictionary<string, ushort>(StringComparer.OrdinalIgnoreCase)
    {
        {"tab",0x09},{"enter",0x0D},{"esc",0x1B},{"space",0x20},{"backspace",0x08},{"left",0x25},{"up",0x26},{"right",0x27},{"down",0x28},
        {"home",0x24},{"end",0x23},{"pageup",0x21},{"pagedown",0x22},{"insert",0x2D},{"delete",0x2E},{"shift",0x10},{"ctrl",0x11},{"alt",0x12},
        {"f1",0x70},{"f2",0x71},{"f5",0x74},{"f6",0x75},{"f7",0x76},{",",0xBC},{"?",0xBF},{"/",0xBF},
    };
    static readonly HashSet<ushort> Extended = new HashSet<ushort> { 0x25, 0x26, 0x27, 0x28, 0x24, 0x23, 0x21, 0x22, 0x2D, 0x2E };

    static INPUT Key(ushort vk, bool up)
    {
        var i = new INPUT { type = 1 };
        i.u.ki.wVk = vk;
        i.u.ki.wScan = (ushort)MapVirtualKey(vk, 0);
        i.u.ki.dwFlags = (up ? KEYUP : 0) | (Extended.Contains(vk) ? EXTENDED : 0);
        return i;
    }

    static ushort ToVk(string name)
    {
        ushort vk;
        if (VK.TryGetValue(name, out vk)) return vk;
        if (name.Length == 1 && char.IsLetterOrDigit(name[0])) return (ushort)char.ToUpperInvariant(name[0]);
        throw new Exception("unknown key " + name);
    }

    static void Press(string combo)
    {
        var parts = combo.Split('+');
        var list = new List<INPUT>();
        foreach (var p in parts) list.Add(Key(ToVk(p), false));
        for (int i = parts.Length - 1; i >= 0; i--) list.Add(Key(ToVk(parts[i]), true));
        SendInput((uint)list.Count, list.ToArray(), Marshal.SizeOf(typeof(INPUT)));
    }

    static void Type(string text)
    {
        foreach (var c in text)
        {
            var down = new INPUT { type = 1 }; down.u.ki.wScan = c; down.u.ki.dwFlags = UNICODE;
            var up = new INPUT { type = 1 }; up.u.ki.wScan = c; up.u.ki.dwFlags = UNICODE | KEYUP;
            SendInput(2, new[] { down, up }, Marshal.SizeOf(typeof(INPUT)));
            Thread.Sleep(45); // a person's pace, so the screen reader keeps up
        }
    }

    static IntPtr Find(string titlePart)
    {
        IntPtr found = IntPtr.Zero;
        EnumWindows((h, l) =>
        {
            if (!IsWindowVisible(h)) return true;
            var sb = new StringBuilder(512);
            GetWindowText(h, sb, 512);
            if (sb.ToString().IndexOf(titlePart, StringComparison.OrdinalIgnoreCase) >= 0) { found = h; return false; }
            return true;
        }, IntPtr.Zero);
        return found;
    }

    static int Main(string[] args)
    {
        foreach (var arg in args)
        {
            int colon = arg.IndexOf(':');
            string cmd = arg.Substring(0, colon), val = arg.Substring(colon + 1);
            switch (cmd)
            {
                case "key": Press(val); Thread.Sleep(60); break;
                case "text": Type(val); break;
                case "wait": Thread.Sleep(int.Parse(val)); break;
                case "list":
                    EnumWindows((h, l) =>
                    {
                        if (!IsWindowVisible(h)) return true;
                        var sb = new StringBuilder(512);
                        GetWindowText(h, sb, 512);
                        if (sb.Length > 0 && (val.Length == 0 || sb.ToString().IndexOf(val, StringComparison.OrdinalIgnoreCase) >= 0)) Console.WriteLine(sb.ToString());
                        return true;
                    }, IntPtr.Zero);
                    break;
                case "focus":
                    {
                        var h = Find(val);
                        if (h == IntPtr.Zero) { Console.Error.WriteLine("no window: " + val); return 1; }
                        // Windows only lets the foreground app hand over focus; a tap of Alt counts as input.
                        keybd_event(0x12, 0, 0, UIntPtr.Zero); keybd_event(0x12, 0, KEYUP, UIntPtr.Zero);
                        ShowWindow(h, 9);
                        SetForegroundWindow(h);
                        Thread.Sleep(200);
                        break;
                    }
                case "move":
                    {
                        var p = val.Split(',');
                        var h = Find(p[0]);
                        if (h == IntPtr.Zero) { Console.Error.WriteLine("no window: " + p[0]); return 1; }
                        ShowWindow(h, 9);
                        SetWindowPos(h, IntPtr.Zero, int.Parse(p[1]), int.Parse(p[2]), int.Parse(p[3]), int.Parse(p[4]), 0x0040);
                        break;
                    }
                default: Console.Error.WriteLine("unknown command " + cmd); return 2;
            }
        }
        return 0;
    }
}
