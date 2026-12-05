// Records what the default speakers play (WASAPI loopback) to a WAV file, until a stop file
// appears: how the accessibility video captures NVDA's speech. Silence is written out too (the
// loopback stream sends nothing while nothing plays), so the audio stays in step with the video.
//
//   LoopbackRecorder.exe out.wav out.wav.stop
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

[ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")]
class MMDeviceEnumeratorCom { }

[Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDeviceEnumerator
{
    int EnumAudioEndpoints(int dataFlow, int stateMask, out IntPtr devices);
    [PreserveSig] int GetDefaultAudioEndpoint(int dataFlow, int role, out IMMDevice device);
}

[Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IMMDevice
{
    [PreserveSig] int Activate(ref Guid iid, int clsCtx, IntPtr activationParams, [MarshalAs(UnmanagedType.IUnknown)] out object instance);
}

[Guid("1CB9AD4C-DBFA-4c32-B178-C2F568A703B2"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioClient
{
    [PreserveSig] int Initialize(int shareMode, int streamFlags, long bufferDuration, long periodicity, IntPtr format, IntPtr sessionGuid);
    [PreserveSig] int GetBufferSize(out uint frames);
    [PreserveSig] int GetStreamLatency(out long latency);
    [PreserveSig] int GetCurrentPadding(out uint frames);
    [PreserveSig] int IsFormatSupported(int shareMode, IntPtr format, out IntPtr closest);
    [PreserveSig] int GetMixFormat(out IntPtr format);
    [PreserveSig] int GetDevicePeriod(out long defaultPeriod, out long minimumPeriod);
    [PreserveSig] int Start();
    [PreserveSig] int Stop();
    [PreserveSig] int Reset();
    [PreserveSig] int SetEventHandle(IntPtr handle);
    [PreserveSig] int GetService(ref Guid iid, [MarshalAs(UnmanagedType.IUnknown)] out object service);
}

[Guid("C8ADBD64-E71E-48a0-A4DE-185C395CD317"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface IAudioCaptureClient
{
    [PreserveSig] int GetBuffer(out IntPtr data, out uint frames, out uint flags, out ulong devicePosition, out ulong qpcPosition);
    [PreserveSig] int ReleaseBuffer(uint frames);
    [PreserveSig] int GetNextPacketSize(out uint frames);
}

static class LoopbackRecorder
{
    const int RENDER = 0, CONSOLE = 0, SHARED = 0, LOOPBACK = 0x00020000, CLSCTX_ALL = 23, SILENT = 0x2;

    static void Check(int hr, string what)
    {
        if (hr != 0) throw new Exception(what + " failed: 0x" + hr.ToString("X8"));
    }

    static int Main(string[] args)
    {
        if (args.Length < 2) { Console.Error.WriteLine("usage: LoopbackRecorder out.wav stopfile"); return 2; }
        var enumerator = (IMMDeviceEnumerator)new MMDeviceEnumeratorCom();
        IMMDevice device;
        Check(enumerator.GetDefaultAudioEndpoint(RENDER, CONSOLE, out device), "GetDefaultAudioEndpoint");
        var audioClientId = typeof(IAudioClient).GUID;
        object o;
        Check(device.Activate(ref audioClientId, CLSCTX_ALL, IntPtr.Zero, out o), "Activate");
        var client = (IAudioClient)o;
        IntPtr format;
        Check(client.GetMixFormat(out format), "GetMixFormat");
        int formatSize = 18 + Marshal.ReadInt16(format, 16); // WAVEFORMATEX + cbSize extra bytes
        var formatBytes = new byte[formatSize];
        Marshal.Copy(format, formatBytes, 0, formatSize);
        int channels = BitConverter.ToInt16(formatBytes, 2);
        int rate = BitConverter.ToInt32(formatBytes, 4);
        int blockAlign = BitConverter.ToInt16(formatBytes, 12);
        Check(client.Initialize(SHARED, LOOPBACK, 10000000, 0, format, IntPtr.Zero), "Initialize");
        var captureId = typeof(IAudioCaptureClient).GUID;
        Check(client.GetService(ref captureId, out o), "GetService");
        var capture = (IAudioCaptureClient)o;

        using (var file = new FileStream(args[0], FileMode.Create, FileAccess.Write))
        using (var w = new BinaryWriter(file))
        {
            // RIFF header (sizes filled in at the end), then the device's own format.
            w.Write(new[] { (byte)'R', (byte)'I', (byte)'F', (byte)'F' }); w.Write(0);
            w.Write(new[] { (byte)'W', (byte)'A', (byte)'V', (byte)'E' });
            w.Write(new[] { (byte)'f', (byte)'m', (byte)'t', (byte)' ' }); w.Write(formatSize); w.Write(formatBytes);
            w.Write(new[] { (byte)'d', (byte)'a', (byte)'t', (byte)'a' }); w.Write(0);
            long dataStart = file.Position;

            Check(client.Start(), "Start");
            var started = DateTime.UtcNow;
            long written = 0;
            var buffer = new byte[rate * blockAlign];
            Console.WriteLine("recording " + channels + " ch " + rate + " Hz");
            while (!File.Exists(args[1]))
            {
                Thread.Sleep(10);
                uint packet;
                Check(capture.GetNextPacketSize(out packet), "GetNextPacketSize");
                while (packet > 0)
                {
                    IntPtr data; uint frames, flags; ulong pos, qpc;
                    Check(capture.GetBuffer(out data, out frames, out flags, out pos, out qpc), "GetBuffer");
                    int bytes = (int)frames * blockAlign;
                    if (bytes > buffer.Length) buffer = new byte[bytes];
                    if ((flags & SILENT) != 0) Array.Clear(buffer, 0, bytes);
                    else Marshal.Copy(data, buffer, 0, bytes);
                    w.Write(buffer, 0, bytes);
                    written += frames;
                    capture.ReleaseBuffer(frames);
                    Check(capture.GetNextPacketSize(out packet), "GetNextPacketSize");
                }
                // Nothing playing: no packets come, so write the silence that has passed.
                long due = (long)((DateTime.UtcNow - started).TotalSeconds * rate) - rate / 20;
                if (due > written)
                {
                    int frames = (int)Math.Min(due - written, rate);
                    Array.Clear(buffer, 0, frames * blockAlign);
                    w.Write(buffer, 0, frames * blockAlign);
                    written += frames;
                }
            }
            client.Stop();
            long dataBytes = file.Position - dataStart;
            file.Position = 4; w.Write((int)(file.Length - 8));
            file.Position = dataStart - 4; w.Write((int)dataBytes);
            Console.WriteLine("wrote " + (written / (double)rate).ToString("0.0") + " s");
        }
        return 0;
    }
}
