namespace VolunteerTracker.Core.Models;

public class ProjectSkill
{
    public int ProjectId { get; set; }
    public int SkillId { get; set; }
    public int DifficultyLevel { get; set; } = 1;

    public virtual Project Project { get; set; } = null!;
    public virtual Skill Skill { get; set; } = null!;
}
