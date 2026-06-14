namespace VolunteerTracker.Core.Models;

public class SeasonPoint
{
    public int Id { get; set; }
    public int SeasonId { get; set; }
    public int UserId { get; set; }
    public int Points { get; set; }

    public virtual ActivitySeason Season { get; set; } = null!;
    public virtual User User { get; set; } = null!;
}
