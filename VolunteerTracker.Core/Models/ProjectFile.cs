using System;

namespace VolunteerTracker.Core.Models;

public class ProjectFile
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public int UserId { get; set; }
    public string FileUrl { get; set; } = null!;
    public string FileName { get; set; } = null!;
    public string? FileType { get; set; }
    public string? Comment { get; set; }
    public string Status { get; set; } = "pending";
    public int? ReviewedBy { get; set; }
    public DateTime? ReviewedAt { get; set; }
    public DateTime? CreatedAt { get; set; }

    public virtual Project Project { get; set; } = null!;
    public virtual User User { get; set; } = null!;
    public virtual User? Reviewer { get; set; }
}
