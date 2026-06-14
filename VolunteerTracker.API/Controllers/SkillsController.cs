using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class SkillsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public SkillsController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    // ── Все навыки (справочник) ─────────────────────────────────────────────────
    [HttpGet]
    public async Task<IActionResult> GetAll()
    {
        var skills = await _db.Skills.OrderBy(s => s.Category).ThenBy(s => s.Name).ToListAsync();
        return Ok(skills.Select(s => new { s.Id, s.Name, s.Category, s.Description, s.Icon, s.Color }));
    }

    // ── Навыки конкретного пользователя ─────────────────────────────────────────
    [HttpGet("user/{userId}")]
    public async Task<IActionResult> GetUserSkills(int userId)
    {
        var userSkills = await _db.UserSkills
            .Where(us => us.UserId == userId)
            .Include(us => us.Skill)
            .OrderByDescending(us => us.ExperiencePoints)
            .ToListAsync();

        return Ok(userSkills.Select(us => new
        {
            us.SkillId,
            us.Skill.Name,
            us.Skill.Category,
            us.Skill.Icon,
            us.Skill.Color,
            us.ExperiencePoints,
            us.Level,
            levelName = GetLevelName(us.Level),
            nextLevelXp = GetNextLevelXp(us.Level),
            progressToNext = GetProgressPct(us.ExperiencePoints, us.Level),
            us.LastUpdated
        }));
    }

    // ── Навыки проекта ──────────────────────────────────────────────────────────
    [HttpGet("project/{projectId}")]
    public async Task<IActionResult> GetProjectSkills(int projectId)
    {
        var skills = await _db.ProjectSkills
            .Where(ps => ps.ProjectId == projectId)
            .Include(ps => ps.Skill)
            .ToListAsync();
        return Ok(skills.Select(ps => new
        {
            ps.SkillId, ps.DifficultyLevel,
            ps.Skill.Name, ps.Skill.Category, ps.Skill.Icon, ps.Skill.Color
        }));
    }

    // ── Установить навыки проекта (лидер/админ) ──────────────────────────────────
    [HttpPut("project/{projectId}")]
    public async Task<IActionResult> SetProjectSkills(int projectId, [FromBody] List<ProjectSkillRequest> skills)
    {
        var userId  = _jwt.GetUserId(User);
        var isAdmin = User.FindFirstValue(ClaimTypes.Role) == "admin";
        var project = await _db.Projects.FindAsync(projectId);
        if (project == null) return NotFound();
        if (!isAdmin && project.LeaderId != userId) return Forbid();

        var existing = await _db.ProjectSkills.Where(ps => ps.ProjectId == projectId).ToListAsync();
        _db.ProjectSkills.RemoveRange(existing);

        foreach (var s in skills)
            _db.ProjectSkills.Add(new ProjectSkill { ProjectId = projectId, SkillId = s.SkillId, DifficultyLevel = s.DifficultyLevel });

        await _db.SaveChangesAsync();
        return Ok();
    }

    // ── Начислить XP за завершённый проект ──────────────────────────────────────
    [HttpPost("award/{userId}/{projectId}")]
    public async Task<IActionResult> AwardSkillXp(int userId, int projectId)
    {
        var isAdmin = User.FindFirstValue(ClaimTypes.Role) == "admin";
        if (!isAdmin) return Forbid();

        var projectSkills = await _db.ProjectSkills
            .Where(ps => ps.ProjectId == projectId)
            .ToListAsync();

        foreach (var ps in projectSkills)
        {
            var xpGain = ps.DifficultyLevel * 30;
            var existing = await _db.UserSkills.FirstOrDefaultAsync(us => us.UserId == userId && us.SkillId == ps.SkillId);
            if (existing == null)
            {
                existing = new UserSkill { UserId = userId, SkillId = ps.SkillId, ExperiencePoints = 0, Level = 1 };
                _db.UserSkills.Add(existing);
            }
            existing.ExperiencePoints += xpGain;
            existing.Level = GetLevel(existing.ExperiencePoints);
            existing.LastUpdated = DateTime.Now;
        }

        await _db.SaveChangesAsync();
        return Ok(new { message = "XP начислен" });
    }

    // ── Helpers ─────────────────────────────────────────────────────────────────
    public static int GetLevel(int xp) => xp switch
    {
        >= 600 => 4,
        >= 300 => 3,
        >= 100 => 2,
        _      => 1
    };
    public static string GetLevelName(int level) => level switch
    {
        4 => "Эксперт",
        3 => "Специалист",
        2 => "Практик",
        _ => "Новичок"
    };
    private static int GetNextLevelXp(int level) => level switch { 1 => 100, 2 => 300, 3 => 600, _ => 600 };
    private static int GetProgressPct(int xp, int level)
    {
        if (level >= 4) return 100;
        var prev = level switch { 1 => 0, 2 => 100, _ => 300 };
        var next = GetNextLevelXp(level);
        return (int)((xp - prev) * 100.0 / (next - prev));
    }

    public record ProjectSkillRequest(int SkillId, int DifficultyLevel);
}
