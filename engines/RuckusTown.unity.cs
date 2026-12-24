// Put this on an object in your scene, give it your player and, if you like, prefabs for people and cars.
// It needs Jint.dll and Acornima.dll (NuGet, netstandard2.1) in Assets/Plugins.
// Importers of .glb files turn the x axis around for Unity, so this does the same: town (x, z) is Unity (-x, z).
using System.Collections.Generic;
using UnityEngine;

public class RuckusTown : MonoBehaviour
{
    public Transform player;
    public GameObject person, car;
    public TextAsset town, engine;
    public string options = "{\"hour\":14,\"cars\":12}";
    /// <summary>Name, place and details as JSON of everything that happens.</summary>
    public event System.Action<string, Vector3, string> Happened;
    public Ruckus.LiveTown Live { get; private set; }
    readonly Dictionary<string, GameObject> drawn = new Dictionary<string, GameObject>();
    bool told;

    void Start() { var at = player ? player.position : Vector3.zero; Live = new Ruckus.LiveTown(engine.text, town.text, options, -at.x, at.z); }
    void OnDestroy() { Live?.Dispose(); }

    void Update()
    {
        if (Live.Error != null) { if (!told) Debug.LogError("ruckus: " + Live.Error); told = true; return; }
        if (!Live.Ready) return;
        if (player) Live.Move(-player.position.x, player.position.z, (180 - player.eulerAngles.y) * Mathf.Deg2Rad);
        Ruckus.LiveTown.Picture now = Live.Now, before = Live.Before; var mix = (float)Live.Mix; var seen = new HashSet<string>();
        Draw(now.People, before.People, person, mix, seen); Draw(now.Cars, before.Cars, car, mix, seen);
        foreach (var id in new List<string>(drawn.Keys)) if (!seen.Contains(id)) { Destroy(drawn[id]); drawn.Remove(id); }
        while (Live.Next(out var e)) Happened?.Invoke(e.Name, new Vector3(-(float)e.X, 0, (float)e.Z), e.Data);
    }
    void Draw(Dictionary<string, Ruckus.Thing> now, Dictionary<string, Ruckus.Thing> before, GameObject prefab, float mix, HashSet<string> seen)
    {
        if (!prefab) return;
        foreach (var q in now.Values)
        {
            seen.Add(q.Id);
            if (!drawn.TryGetValue(q.Id, out var o)) { o = Instantiate(prefab, transform); o.name = q.Id; drawn[q.Id] = o; }
            var old = before.TryGetValue(q.Id, out var b) ? b : q;
            o.transform.position = Vector3.Lerp(Spot(old), Spot(q), mix);
            o.transform.rotation = Quaternion.Slerp(Turn(old), Turn(q), mix);
        }
    }
    static Vector3 Spot(Ruckus.Thing q) => new Vector3(-(float)q.X, (float)q.Y, (float)q.Z);
    static Quaternion Turn(Ruckus.Thing q) => Quaternion.Euler(0, 180 - (float)q.Angle * Mathf.Rad2Deg, 0);
}
