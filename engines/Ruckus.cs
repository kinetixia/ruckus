// The ruckus town for C#. It runs the same engine file as the browser, through the free interpreter Jint (NuGet, version 4).
// Works in Unity, Godot with .NET, MonoGame, Stride and any other .NET program. Metres, y up, an angle of 0 looks along -z.
using System;
using System.Collections.Generic;
using Jint;
using Jint.Native;

namespace Ruckus
{
    /// <summary>A person, a car or a fire at this moment. Does says what a person is doing, or what a car is.</summary>
    public struct Thing { public string Id, Does, Top, Bottom; public double X, Y, Z, Angle, Speed, Tall; }
    /// <summary>Something the player can do here. Pass Id to Begin. Text is ready to show.</summary>
    public struct Offer { public string Id, Text; public bool Ready; public double X, Z; }
    public struct Status { public double X, Z, Money, Health, Part, Hour; public int Heat; public string Search, Car, Doing; }
    /// <summary>What just happened. Data holds the details as JSON.</summary>
    public struct News { public string Name, Data; public double Time, X, Z; }

    public sealed class Town
    {
        readonly Engine engine = new Engine();
        readonly JsValue host;

        /// <param name="script">The text of ruckus.js.</param>
        /// <param name="town">The text of town.json, written by the command "bake".</param>
        /// <param name="options">JSON, for example {"seed":3,"hour":14,"cars":12,"lang":"pl"}.</param>
        public Town(string script, string town, string options = "{}")
        {
            engine.Execute(script);
            engine.SetValue("townText", town).SetValue("townOptions", options);
            host = engine.Evaluate("new Ruckus.Host(townText, townOptions)");
            engine.Execute("townText = townOptions = null");
        }

        JsValue Call(string name, params object[] args)
        {
            var values = new JsValue[args.Length];
            for (var i = 0; i < args.Length; i++) values[i] = JsValue.FromObject(engine, args[i]);
            return engine.Call(host.Get(name), host, values);
        }

        public string AddPlayer(double x, double z) => Call("addPlayer", x, z).AsString();
        public string AddCar(double x, double z, double angle, string model, string color) => Call("addCar", x, z, angle, model, color).AsString();
        /// <summary>Tells the town where your player is. While the player drives, it moves the car.</summary>
        public void Move(string id, double x, double z, double angle) => Call("move", id, x, z, angle);
        public void Step(double seconds) => Call("step", seconds);
        public bool Begin(string player, string offer) => Call("begin", player, offer).AsBoolean();
        public void Stop(string player) => Call("stop", player);
        /// <summary>Reports a crime of your own, for example a shot: level 1 to 5, and how far it can be seen and heard in metres.</summary>
        public void Crime(string player, string kind, int level, double sight, double noise) => Call("crime", player, kind, level, sight, noise);
        public void Impact(double x, double z, double kilonewtons, string by) => Call("impact", x, z, kilonewtons, by ?? "");
        public string Save() => Call("save").AsString();
        public void Load(string text) => Call("load", text);

        public List<Thing> People() => Things("people");
        public List<Thing> Cars() => Things("cars");
        public List<Thing> Fires() => Things("fires");
        List<Thing> Things(string what)
        {
            var list = new List<Thing>();
            foreach (var v in Call(what).AsArray())
                list.Add(new Thing { Id = Text(v, "id"), Does = Text(v, "does"), Top = Text(v, "top"), Bottom = Text(v, "bottom"), X = Number(v, "x"), Y = Number(v, "y"), Z = Number(v, "z"), Angle = Number(v, "a"), Speed = Number(v, "speed"), Tall = Number(v, "tall") });
            return list;
        }
        public List<Offer> Offers(string player)
        {
            var list = new List<Offer>();
            foreach (var v in Call("offers", player).AsArray())
                list.Add(new Offer { Id = Text(v, "id"), Text = Text(v, "text"), Ready = v.Get("ready").AsBoolean(), X = Number(v, "x"), Z = Number(v, "z") });
            return list;
        }
        public Status Status(string player)
        {
            var v = Call("status", player);
            return new Status { X = Number(v, "x"), Z = Number(v, "z"), Money = Number(v, "money"), Health = Number(v, "health"), Heat = (int)Number(v, "heat"), Search = Text(v, "search"), Car = Text(v, "car"), Doing = Text(v, "doing"), Part = Number(v, "part"), Hour = Number(v, "hour") };
        }
        /// <summary>Everything that happened since the last call: alarm, noticed, report, dispatch, spotted, lost, arrested, blast and more.</summary>
        public List<News> Events()
        {
            var list = new List<News>();
            foreach (var v in Call("events").AsArray())
                list.Add(new News { Name = Text(v, "name"), Data = Text(v, "data"), Time = Number(v, "time"), X = Number(v, "x"), Z = Number(v, "z") });
            return list;
        }
        static string Text(JsValue v, string key) { var t = v.Get(key); return t.IsString() ? t.AsString() : ""; }
        static double Number(JsValue v, string key) { var n = v.Get(key); return n.IsNumber() ? n.AsNumber() : 0; }
    }

    /// <summary>
    /// The town on a thread of its own, so that your game never waits for it. Everything you read is the newest finished
    /// picture. Mix is how far the time has gone from the picture before to the newest one, for smooth movement.
    /// </summary>
    public sealed class LiveTown : IDisposable
    {
        public sealed class Picture { public Dictionary<string, Thing> People = new Dictionary<string, Thing>(), Cars = new Dictionary<string, Thing>(), Fires = new Dictionary<string, Thing>(); public List<Offer> Offers = new List<Offer>(); public Status Status; }
        const double Tick = 0.1;
        readonly System.Collections.Concurrent.ConcurrentQueue<Action<Town>> asks = new System.Collections.Concurrent.ConcurrentQueue<Action<Town>>();
        readonly System.Collections.Concurrent.ConcurrentQueue<News> news = new System.Collections.Concurrent.ConcurrentQueue<News>();
        readonly System.Threading.Thread thread;
        readonly System.Diagnostics.Stopwatch clock = System.Diagnostics.Stopwatch.StartNew();
        volatile Picture now = new Picture(), before = new Picture();
        volatile bool stop, ready;
        double shownAt, px, pz, pa; bool placed; readonly object gate = new object();
        public string Player { get; private set; }
        public bool Ready => ready;
        public bool Paused { get; set; }
        /// <summary>Set when the town could not start or broke down.</summary>
        public Exception Error { get; private set; }
        public Picture Now => now;
        public Picture Before => before;
        public double Mix { get { lock (gate) return Math.Min(1, (clock.Elapsed.TotalSeconds - shownAt) / Tick); } }

        public LiveTown(string script, string town, string options, double x, double z)
        {
            thread = new System.Threading.Thread(() => Run(script, town, options, x, z), 16 * 1024 * 1024) { IsBackground = true, Name = "ruckus" };
            thread.Start();
        }
        /// <summary>Call every frame with the place of your player, or of the car the player drives.</summary>
        public void Move(double x, double z, double angle) { lock (gate) { px = x; pz = z; pa = angle; placed = true; } }
        public void Begin(string offer) => asks.Enqueue(t => t.Begin(Player, offer));
        public void Stop() => asks.Enqueue(t => t.Stop(Player));
        /// <summary>Runs anything else on the thread of the town, for example t => t.Impact(x, z, 120, null).</summary>
        public void Ask(Action<Town> what) => asks.Enqueue(what);
        public bool Next(out News e) => news.TryDequeue(out e);

        void Run(string script, string text, string options, double x, double z)
        {
            try
            {
                var town = new Town(script, text, options); Player = town.AddPlayer(x, z); ready = true;
                var due = clock.Elapsed.TotalSeconds;
                while (!stop)
                {
                    if (Paused) { System.Threading.Thread.Sleep(20); due = clock.Elapsed.TotalSeconds; continue; }
                    lock (gate) if (placed) { town.Move(Player, px, pz, pa); placed = false; }
                    while (asks.TryDequeue(out var ask)) ask(town);
                    town.Step(Tick);
                    var p = new Picture { Status = town.Status(Player), Offers = town.Offers(Player) };
                    foreach (var q in town.People()) p.People[q.Id] = q; foreach (var q in town.Cars()) p.Cars[q.Id] = q; foreach (var q in town.Fires()) p.Fires[q.Id] = q;
                    lock (gate) { before = now; now = p; shownAt = clock.Elapsed.TotalSeconds; }
                    foreach (var e in town.Events()) news.Enqueue(e);
                    due += Tick; var wait = due - clock.Elapsed.TotalSeconds; if (wait > 0) System.Threading.Thread.Sleep((int)(wait * 1000)); else if (wait < -1) due = clock.Elapsed.TotalSeconds;
                }
            }
            catch (Exception e) { Error = e; }
        }
        public void Dispose() { stop = true; if (System.Threading.Thread.CurrentThread != thread) thread.Join(2000); }
    }
}
