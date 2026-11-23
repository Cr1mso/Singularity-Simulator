using System.Reflection;

namespace Singularity.Engine.State;

public static class StateCopy
{
    static readonly PropertyInfo[] Props = typeof(GameState).GetProperties(BindingFlags.Public | BindingFlags.Instance).Where(p => p.CanRead && p.CanWrite).ToArray();

    /// <summary><c>Object.assign(target, source)</c>: every field of source onto target.</summary>
    public static void Assign(GameState target, GameState source)
    {
        if (ReferenceEquals(target, source)) return;
        foreach (var p in Props) p.SetValue(target, p.GetValue(source));
    }
}
