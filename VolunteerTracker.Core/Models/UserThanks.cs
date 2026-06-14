using System;

namespace VolunteerTracker.Core.Models;

public class UserThanks
{
    public int Id { get; set; }
    public int FromUserId { get; set; }
    public int ToUserId { get; set; }
    public string? Message { get; set; }
    public string Category { get; set; } = "general";
    public DateTime? CreatedAt { get; set; }

    public virtual User FromUser { get; set; } = null!;
    public virtual User ToUser { get; set; } = null!;
}
