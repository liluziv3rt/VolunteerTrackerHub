using System;

namespace VolunteerTracker.Core.Models;

public class CalendarEvent
{
    public int Id { get; set; }
    public int? UserId { get; set; }
    public int? ProjectId { get; set; }
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public string EventType { get; set; } = "event";
    public DateTime StartDate { get; set; }
    public DateTime? EndDate { get; set; }
    public string? Color { get; set; }
    public bool IsAllDay { get; set; }
    public DateTime? CreatedAt { get; set; }

    public virtual User? User { get; set; }
    public virtual Project? Project { get; set; }
}
