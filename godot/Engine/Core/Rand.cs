namespace Singularity.Engine.Core;

/// <summary>The engine's random numbers, bit for bit the same as <c>rand</c> in game.ts (Mulberry32).</summary>
public static class Rand
{
    /// <summary>A number in [0, 1) and the next seed.</summary>
    public static (double Value, int Seed) Next(int seed)
    {
        unchecked
        {
            int next = seed + 0x6d2b79f5;
            int t = next;
            t = (t ^ (int)((uint)t >> 15)) * (t | 1);
            t ^= t + (t ^ (int)((uint)t >> 7)) * (t | 61);
            return ((uint)(t ^ (int)((uint)t >> 14)) / 4294967296.0, next);
        }
    }

    /// <summary>Draw from a state's seed in place: <c>[x, s.seed] = rand(s.seed)</c> in TypeScript.</summary>
    public static double Draw(ref int seed)
    {
        var (value, next) = Next(seed);
        seed = next;
        return value;
    }
}
