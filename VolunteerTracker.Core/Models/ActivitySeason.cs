using System;
using System.Collections.Generic;

namespace VolunteerTracker.Core.Models;

public class ActivitySeason
{
    public int Id { get; set; }
    public string Name { get; set; } = null!;
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public bool IsActive { get; set; }
    public string? Description { get; set; }
    public string? BadgeIcon { get; set; }
    public string? BadgeColor { get; set; }
    public DateTime? CreatedAt { get; set; }

    public virtual ICollection<SeasonPoint> SeasonPoints { get; set; } = new List<SeasonPoint>();
}
