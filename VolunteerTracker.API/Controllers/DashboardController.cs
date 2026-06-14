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
public class DashboardController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService _jwt;

    public DashboardController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet]
    public async Task<IActionResult> GetDashboard()
    {
        var userId = _jwt.GetUserId(User);

        var userPoints = await _db.UserPoints.FirstOrDefaultAsync(up => up.UserId == userId);
        if (userPoints == null)
        {
            userPoints = new UserPoint { UserId = userId, TotalPoints = 0, TotalVolunteerHours = 0, TotalProjectsCompleted = 0, UpdatedAt = DateTime.Now };
            _db.UserPoints.Add(userPoints);
            await _db.SaveChangesAsync();
        }

        var oneWeekAgo = DateTime.Now.AddDays(-7);
        var weeklyPoints = await _db.ActivityLogs
            .Where(al => al.UserId == userId && al.CreatedAt >= oneWeekAgo)
            .SumAsync(al => al.PointsChange ?? 0);

        var nextAchievement = await _db.Achievements
            .Where(a => a.TriggerType == "points" && a.ThresholdValue > (userPoints.TotalPoints ?? 0))
            .OrderBy(a => a.ThresholdValue)
            .FirstOrDefaultAsync();

        string nextAchievementText;
        double achievementProgress;

        if (nextAchievement != null)
        {
            var remaining = nextAchievement.ThresholdValue - (userPoints.TotalPoints ?? 0);
            nextAchievementText = $"До достижения \"{nextAchievement.Name}\": {remaining} баллов";
            var prevThreshold = await _db.Achievements
                .Where(a => a.TriggerType == "points" && a.ThresholdValue <= (userPoints.TotalPoints ?? 0))
                .OrderByDescending(a => a.ThresholdValue)
                .Select(a => a.ThresholdValue)
                .FirstOrDefaultAsync();
            var totalNeeded = nextAchievement.ThresholdValue - prevThreshold;
            var earned = (userPoints.TotalPoints ?? 0) - prevThreshold;
            achievementProgress = totalNeeded > 0 ? (double)earned / totalNeeded * 100 : 0;
        }
        else
        {
            nextAchievementText = "Все достижения получены!";
            achievementProgress = 100;
        }

        var recentActivities = await _db.ActivityLogs
            .Where(al => al.UserId == userId)
            .OrderByDescending(al => al.CreatedAt)
            .Take(10)
            .Select(a => new
            {
                title = a.Title ?? a.ActivityType ?? "Действие",
                activityType = a.ActivityType ?? "other",
                pointsChange = a.PointsChange > 0 ? $"+{a.PointsChange}" : null,
                createdAt = a.CreatedAt
            })
            .ToListAsync();

        return Ok(new
        {
            totalPoints = userPoints.TotalPoints ?? 0,
            totalHours = userPoints.TotalVolunteerHours ?? 0,
            completedProjects = userPoints.TotalProjectsCompleted ?? 0,
            weeklyPoints,
            nextAchievementText,
            achievementProgress,
            recentActivities
        });
    }
}
