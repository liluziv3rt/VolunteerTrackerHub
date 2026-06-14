using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class GradebookController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService _jwt;

    public GradebookController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet("{userId}")]
    public async Task<IActionResult> GetGradebook(
        int userId,
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        [FromQuery] string? type)
    {
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        var userPoints  = await _db.UserPoints.FirstOrDefaultAsync(up => up.UserId == userId);
        var badgesCount = await _db.UserAchievements.CountAsync(ua => ua.UserId == userId);

        var query = _db.ActivityLogs.Where(al => al.UserId == userId);
        if (from.HasValue) query = query.Where(al => al.CreatedAt >= from.Value);
        if (to.HasValue)   query = query.Where(al => al.CreatedAt <= to.Value);

        var activities = await query.OrderByDescending(al => al.CreatedAt).ToListAsync();

        var filtered = activities.Where(a =>
        {
            if (type == "volunteer")   return a.ActivityType is "volunteer_hours" or "volunteer";
            if (type == "projects")    return a.ActivityType is "project_completed" or "project_joined";
            if (type == "achievements") return a.ActivityType == "achievement";
            return true;
        }).Select(a => new
        {
            title        = a.Title ?? a.ActivityType ?? "Действие",
            subtitle     = GetSubtitle(a.ActivityType),
            date         = a.CreatedAt?.ToString("dd MMMM yyyy"),
            pointsChange = a.PointsChange > 0 ? $"+{a.PointsChange}" : "",
            icon         = GetIcon(a.ActivityType),
            subtitleColor = GetSubtitleColor(a.ActivityType)
        }).ToList();

        return Ok(new
        {
            userFullName = $"{user.LastName} {user.FirstName}",
            userGroup    = user.GroupName ?? "—",
            joinDate     = user.CreatedAt?.ToString("dd.MM.yyyy") ?? "—",
            totalPoints  = userPoints?.TotalPoints ?? 0,
            totalHours   = userPoints?.TotalVolunteerHours ?? 0,
            totalProjects = userPoints?.TotalProjectsCompleted ?? 0,
            totalBadges  = badgesCount,
            activities   = filtered
        });
    }

    [HttpGet("{userId}/stats")]
    public async Task<IActionResult> GetStats(int userId)
    {
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        var yearAgo = DateTime.Now.AddMonths(-11).Date;
        var logs = await _db.ActivityLogs
            .Where(al => al.UserId == userId && al.CreatedAt >= yearAgo)
            .ToListAsync();

        var allLogs = await _db.ActivityLogs
            .Where(al => al.UserId == userId)
            .ToListAsync();

        string[] monthNames = ["Янв","Фев","Мар","Апр","Май","Июн","Июл","Авг","Сен","Окт","Ноя","Дек"];

        var monthly = Enumerable.Range(0, 12).Select(i =>
        {
            var d = DateTime.Now.AddMonths(-(11 - i));
            var ml = logs.Where(l => l.CreatedAt?.Month == d.Month && l.CreatedAt?.Year == d.Year).ToList();
            return new
            {
                month      = monthNames[d.Month - 1],
                points     = ml.Sum(l => l.PointsChange ?? 0),
                activities = ml.Count
            };
        }).ToList();

        int projPts  = allLogs.Where(l => l.ActivityType is "project_completed" or "project_joined").Sum(l => l.PointsChange ?? 0);
        int volPts   = allLogs.Where(l => l.ActivityType is "volunteer_hours" or "volunteer").Sum(l => l.PointsChange ?? 0);
        int achPts   = allLogs.Where(l => l.ActivityType == "achievement").Sum(l => l.PointsChange ?? 0);
        int total    = allLogs.Sum(l => l.PointsChange ?? 0);
        int otherPts = Math.Max(total - projPts - volPts - achPts, 0);

        var streak = ComputeStreak(allLogs);

        return Ok(new
        {
            monthly,
            byCategory = new object[]
            {
                new { label = "Проекты",      value = projPts,  color = "#1A73E8" },
                new { label = "Волонтёрство", value = volPts,   color = "#34A853" },
                new { label = "Достижения",   value = achPts,   color = "#FB8C00" },
                new { label = "Прочее",       value = otherPts, color = "#9CA3AF" }
            },
            streak,
            totalActivities = allLogs.Count,
            activeDays = allLogs.Select(l => l.CreatedAt?.Date).Distinct().Count()
        });
    }

    private static int ComputeStreak(List<ActivityLog> logs)
    {
        var days = logs
            .Where(l => l.CreatedAt.HasValue)
            .Select(l => l.CreatedAt!.Value.Date)
            .Distinct()
            .OrderByDescending(d => d)
            .ToList();

        if (days.Count == 0) return 0;
        if (days[0] < DateTime.Today.AddDays(-1)) return 0;

        int streak = 1;
        for (int i = 1; i < days.Count; i++)
        {
            if ((days[i - 1] - days[i]).Days == 1) streak++;
            else break;
        }
        return streak;
    }

    private static string GetSubtitle(string? type) => type switch
    {
        "project_completed" => "Завершён проект",
        "project_joined"    => "Присоединился к проекту",
        "volunteer_hours"   => "Подтверждены часы",
        "achievement"       => "Новое достижение",
        "rating_up"         => "Поднялся в рейтинге",
        "points_earned"     => "Начислены баллы",
        _                   => ""
    };

    private static string GetIcon(string? type) => type switch
    {
        "project_completed" => "🎉",
        "project_joined"    => "📋",
        "volunteer_hours"   => "🤲",
        "achievement"       => "🏅",
        "rating_up"         => "📈",
        "points_earned"     => "⭐",
        _                   => "📌"
    };

    private static string GetSubtitleColor(string? type) => type switch
    {
        "project_completed" => "#34A853",
        "project_joined"    => "#1A73E8",
        "volunteer_hours"   => "#5F6368",
        "achievement"       => "#FB8C00",
        _                   => "#5F6368"
    };
}
