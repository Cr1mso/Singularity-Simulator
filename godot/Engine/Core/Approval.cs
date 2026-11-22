namespace Singularity.Engine.Core;

/// <summary>Approval moves (game.ts: approvalResistance, moveApproval).</summary>
public static class Approval
{
    static double ClampPct(double x) => Math.Max(0, Math.Min(100, x));

    /// <summary>How easily approval moves further from 50: freely near the middle, barely past 30 or 70.</summary>
    public static double Resistance(double approval) => 1 / (1 + Math.Pow(Math.Abs(approval - 50) / 15, 4));

    /// <summary>Change approval by delta; moves away from 50 shrink the further out it already is.</summary>
    public static double Move(double approval, double delta)
    {
        double a = approval, left = delta;
        while (Math.Abs(left) > 1e-9)
        {
            double step = Js.Sign(left) * Math.Min(1, Math.Abs(left));
            bool away = (a - 50) * step >= 0;
            a = ClampPct(a + step * (away ? Resistance(a) : 1));
            left -= step;
        }
        return a;
    }
}
