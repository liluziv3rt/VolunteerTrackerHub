namespace VolunteerTracker.Core.Models;

public class EngagementScore
{
    public int      Id                   { get; set; }
    public int      UserId               { get; set; }
    public decimal  TotalScore           { get; set; }
    public decimal  RegularityScore      { get; set; }
    public decimal  TaskCompletionScore  { get; set; }
    public decimal  ChatActivityScore    { get; set; }
    public decimal  HoursScore           { get; set; }
    public decimal  ThanksScore          { get; set; }
    public decimal  SeasonScore          { get; set; }
    public decimal  TrustScore           { get; set; } = 50;
    public DateTime? LastCalculated      { get; set; }

    public virtual User User { get; set; } = null!;
}
