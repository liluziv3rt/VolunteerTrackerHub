using System;

namespace VolunteerTracker.Core.Models;

public class ProjectRating
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public int UserId { get; set; }
    public int Rating { get; set; }
    public string? Review { get; set; }
    public DateTime? CreatedAt { get; set; }

    public virtual Project Project { get; set; } = null!;
    public virtual User User { get; set; } = null!;
}
