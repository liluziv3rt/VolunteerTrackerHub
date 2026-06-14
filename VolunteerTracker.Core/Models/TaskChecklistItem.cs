namespace VolunteerTracker.Core.Models;

public class TaskChecklistItem
{
    public int Id { get; set; }
    public int TaskId { get; set; }
    public string Text { get; set; } = null!;
    public bool IsDone { get; set; }
    public int SortOrder { get; set; }

    public virtual ProjectTask Task { get; set; } = null!;
}
