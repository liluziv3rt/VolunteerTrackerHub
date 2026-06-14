using System;

namespace VolunteerTracker.Core.Models;

public class UserSkill
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public int SkillId { get; set; }
    public int ExperiencePoints { get; set; }
    public int Level { get; set; } = 1;
    public DateTime? LastUpdated { get; set; }

    public virtual User User { get; set; } = null!;
    public virtual Skill Skill { get; set; } = null!;
}
