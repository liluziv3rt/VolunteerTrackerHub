using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class DailyTasksController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public DailyTasksController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet]
    public async Task<IActionResult> GetTodayTasks()
    {
        var userId = _jwt.GetUserId(User);
        var today  = DateOnly.FromDateTime(DateTime.Today);

        var templates = await _db.DailyTasks.Where(d => d.IsActive).ToListAsync();
        var completions = await _db.UserDailyTasks
            .Where(u => u.UserId == userId && u.Date == today)
            .ToDictionaryAsync(u => u.DailyTaskId);

        // Auto-complete "login" task
        var loginTask = templates.FirstOrDefault(t => t.TaskType == "login");
        if (loginTask != null && !completions.ContainsKey(loginTask.Id))
        {
            var loginCompletion = new UserDailyTask { UserId = userId, DailyTaskId = loginTask.Id, Date = today, Completed = true, CompletedAt = DateTime.Now };
            _db.UserDailyTasks.Add(loginCompletion);
            var up = await _db.UserPoints.FirstOrDefaultAsync(u => u.UserId == userId);
            if (up != null) { up.TotalPoints = (up.TotalPoints ?? 0) + loginTask.BonusPoints; up.UpdatedAt = DateTime.Now; }
            _db.ActivityLogs.Add(new ActivityLog { UserId = userId, ActivityType = "points_earned", Title = "Ежедневное задание: вход в систему", PointsChange = loginTask.BonusPoints, CreatedAt = DateTime.Now });
            await _db.SaveChangesAsync();
            completions[loginTask.Id] = loginCompletion;
        }

        var totalBonus = templates.Sum(t => t.BonusPoints);
        var earnedBonus = templates.Where(t => completions.TryGetValue(t.Id, out var c) && c.Completed).Sum(t => t.BonusPoints);
        var completedCount = completions.Values.Count(c => c.Completed);

        return Ok(new
        {
            tasks = templates.Select(t => new
            {
                t.Id, t.Title, t.Description, t.TaskType, t.BonusPoints,
                completed    = completions.TryGetValue(t.Id, out var c) && c.Completed,
                completedAt  = completions.TryGetValue(t.Id, out var c2) ? c2.CompletedAt : null
            }),
            totalBonus, earnedBonus,
            completedCount, totalCount = templates.Count,
            progress = templates.Count > 0 ? (double)completedCount / templates.Count * 100 : 0
        });
    }
}
