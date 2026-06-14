using System;
using System.Collections.Generic;

namespace VolunteerTracker.Core.Models;

public class ProjectTask
{
    public int Id { get; set; }
    public int ProjectId { get; set; }
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public string Status { get; set; } = "todo";
    public int? AssignedTo { get; set; }
    public int? CreatedBy { get; set; }
    public DateOnly? DueDate { get; set; }
    public int PointsValue { get; set; }
    public int SortOrder { get; set; }
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }

    public virtual Project Project { get; set; } = null!;
    public virtual User? AssignedUser { get; set; }
    public virtual User? Creator { get; set; }
    public virtual ICollection<TaskChecklistItem> ChecklistItems { get; set; } = new List<TaskChecklistItem>();
}
