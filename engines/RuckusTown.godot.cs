// Put this node into your scene, give it your player and, if you like, scenes for people and cars.
// It needs Godot with .NET and the package Jint (version 4) in the project file.
using Godot;
using System.Collections.Generic;

public partial class RuckusTown : Node3D
{
    [Export] public Node3D Player;
    /// <summary>The scene of a passer-by or officer. Its look can read the metadata does, top and bottom.</summary>
    [Export] public PackedScene Person;
    [Export] public PackedScene Car;
    [Export(PropertyHint.File, "*.json")] public string Town = "res://ruckus/town.json";
    [Export(PropertyHint.File, "*.js")] public string Engine = "res://ruckus/ruckus.js";
    [Export] public string Options = "{\"hour\":14,\"cars\":12}";
    [Signal] public delegate void HappenedEventHandler(string name, Vector3 at, string data);
    /// <summary>The player was moved, for example to the police station after an arrest.</summary>
    [Signal] public delegate void MovedEventHandler(Vector3 to);

    public Ruckus.LiveTown Live { get; private set; }
    readonly Dictionary<string, Node3D> drawn = new();
    bool told;

    public override void _Ready()
    {
        var at = Player?.GlobalPosition ?? Vector3.Zero;
        Live = new Ruckus.LiveTown(FileAccess.GetFileAsString(Engine), FileAccess.GetFileAsString(Town), Options, at.X, at.Z);
    }
    public override void _ExitTree() => Live?.Dispose();

    public override void _Process(double delta)
    {
        if (Live.Error != null) { if (!told) GD.PushError("ruckus: " + Live.Error); told = true; return; }
        if (!Live.Ready) return;
        if (Player != null) { var p = Player.GlobalPosition; Live.Move(p.X, p.Z, Player.GlobalRotation.Y); }
        Ruckus.LiveTown.Picture now = Live.Now, before = Live.Before; var mix = Live.Mix; var seen = new HashSet<string>();
        Draw(now.People, before.People, Person, mix, seen); Draw(now.Cars, before.Cars, Car, mix, seen);
        foreach (var id in new List<string>(drawn.Keys)) if (!seen.Contains(id)) { drawn[id].QueueFree(); drawn.Remove(id); }
        while (Live.Next(out var e))
        {
            var at = new Vector3((float)e.X, 0, (float)e.Z);
            if (e.Name == "arrested" || e.Name == "patched") EmitSignal(SignalName.Moved, at);
            EmitSignal(SignalName.Happened, e.Name, at, e.Data);
        }
    }
    void Draw(Dictionary<string, Ruckus.Thing> now, Dictionary<string, Ruckus.Thing> before, PackedScene scene, double mix, HashSet<string> seen)
    {
        if (scene == null) return;
        foreach (var q in now.Values)
        {
            seen.Add(q.Id);
            if (!drawn.TryGetValue(q.Id, out var node)) { node = scene.Instantiate<Node3D>(); node.Name = q.Id; AddChild(node); drawn[q.Id] = node; node.SetMeta("top", q.Top); node.SetMeta("bottom", q.Bottom); }
            var old = before.TryGetValue(q.Id, out var b) ? b : q;
            node.SetMeta("does", q.Does); node.SetMeta("speed", q.Speed);
            node.GlobalPosition = new Vector3((float)Mathf.Lerp(old.X, q.X, mix), (float)Mathf.Lerp(old.Y, q.Y, mix), (float)Mathf.Lerp(old.Z, q.Z, mix));
            node.GlobalRotation = new Vector3(0, (float)Mathf.LerpAngle(old.Angle, q.Angle, mix), 0);
        }
    }
}
