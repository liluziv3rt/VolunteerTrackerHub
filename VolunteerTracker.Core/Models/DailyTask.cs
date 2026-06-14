using System.Collections.Generic;

namespace VolunteerTracker.Core.Models;

public class DailyTask
{
    public int Id { get; set; }
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public string TaskType { get; set; } = null!;
    public int BonusPoints { get; set; }
    public bool IsActive { get; set; } = true;

    public virtual ICollection<UserDailyTask> UserDailyTasks { get; set; } = new List<UserDailyTask>();
}
