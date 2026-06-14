namespace VolunteerTracker.Core.Models;

public class ActivityStreak
{
    public int      Id              { get; set; }
    public int      UserId          { get; set; }
    public int      CurrentStreak   { get; set; }
    public int      MaxStreak       { get; set; }
    public DateOnly? LastActiveDate { get; set; }
    public DateOnly? StreakStart    { get; set; }
    public int      TotalActiveDays { get; set; }
    public DateTime? UpdatedAt      { get; set; }

    public virtual User User { get; set; } = null!;
}
