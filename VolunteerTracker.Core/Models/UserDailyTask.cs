using System;

namespace VolunteerTracker.Core.Models;

public class UserDailyTask
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int DailyTaskId { get; set; }
    public DateOnly Date { get; set; }
    public bool Completed { get; set; }
    public DateTime? CompletedAt { get; set; }

    public virtual User User { get; set; } = null!;
    public virtual DailyTask DailyTask { get; set; } = null!;
}
