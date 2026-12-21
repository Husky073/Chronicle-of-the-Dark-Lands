using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Text;

[assembly: AssemblyTitle("Chronicle of the Dark Lands")]

internal static class ChronicleLauncher
{
    private static int Main(string[] args)
    {
        Console.OutputEncoding = Encoding.UTF8;
        if (args.Length > 1 || (args.Length == 1 && args[0] != "--no-open"))
        {
            return Fail("Использование: Chronicle.exe [--no-open]", 1);
        }

        string game = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "game");
        string runtime = Path.Combine(game, "runtime", "node.exe");
        string server = Path.Combine(game, "serve-game.cjs");
        if (!File.Exists(runtime) || !File.Exists(server))
        {
            return Fail("Распакуйте весь архив и снова запустите Chronicle.exe.", 1);
        }

        var start = new ProcessStartInfo
        {
            FileName = runtime,
            Arguments = "\"" + server + "\" portable" + (args.Length == 1 ? " --no-open" : ""),
            WorkingDirectory = game,
            UseShellExecute = false
        };

        try
        {
            using (Process process = Process.Start(start))
            {
                process.WaitForExit();
                int exitCode = process.ExitCode;
                return exitCode == 0 ? 0 : Fail("Лаунчер завершился с ошибкой.", exitCode);
            }
        }
        catch (Win32Exception error)
        {
            return Fail("Не удалось запустить игру. " + error.Message, 1);
        }
    }

    private static int Fail(string message, int exitCode)
    {
        Console.Error.WriteLine(message);
        if (!Console.IsInputRedirected)
        {
            Console.WriteLine("Нажмите любую клавишу, чтобы закрыть окно.");
            Console.ReadKey(true);
        }
        return exitCode;
    }
}
