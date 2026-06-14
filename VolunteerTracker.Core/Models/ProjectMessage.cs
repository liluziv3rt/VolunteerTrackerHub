using System;

namespace VolunteerTracker.Core.Models;

public class ProjectMessage
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public int? UserId { get; set; }
    public string Content { get; set; } = null!;
    public string MessageType { get; set; } = "text";
    public string? FileUrl { get; set; }
    public string? FileName { get; set; }
    public DateTime? CreatedAt { get; set; }

    public virtual Project Project { get; set; } = null!;
    public virtual User? User { get; set; }
}
