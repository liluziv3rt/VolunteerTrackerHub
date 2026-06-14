using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/projects/{projectId}/chat")]
[Authorize]
public class ChatController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public ChatController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    // ── Проверка: состоит ли пользователь в проекте ────────────────────────────
    private async Task<bool> IsMember(int projectId, int userId)
    {
        var isAdmin  = User.FindFirstValue(ClaimTypes.Role) == "admin";
        if (isAdmin) return true;

        var project  = await _db.Projects.FindAsync(projectId);
        if (project?.LeaderId == userId) return true;

        return await _db.ProjectAssignments.AnyAsync(pa =>
            pa.ProjectId == projectId && pa.UserId == userId &&
            (pa.Status == "approved" || pa.Status == null));
    }

    [HttpGet]
    public async Task<IActionResult> GetMessages(int projectId, [FromQuery] int? after)
    {
        var userId = _jwt.GetUserId(User);
        if (!await IsMember(projectId, userId))
            return Forbid();

        var query = _db.ProjectMessages.Where(m => m.ProjectId == projectId);
        if (after.HasValue) query = query.Where(m => m.Id > after.Value);

        var messages = await query
            .Include(m => m.User)
            .OrderBy(m => m.CreatedAt)
            .Take(100)
            .ToListAsync();

        return Ok(messages.Select(m => new
        {
            m.Id, m.Content, m.MessageType, m.FileUrl, m.FileName,
            userId       = m.UserId,
            userName     = m.User != null ? $"{m.User.FirstName} {m.User.LastName}" : "Система",
            userInitials = m.User != null
                ? $"{m.User.FirstName?[0]}{m.User.LastName?[0]}".ToUpper() : "СС",
            createdAt = m.CreatedAt
        }));
    }

    [HttpPost]
    public async Task<IActionResult> SendMessage(int projectId, [FromBody] SendMessageRequest req)
    {
        var userId = _jwt.GetUserId(User);

        if (!await IsMember(projectId, userId))
            return Forbid(); // 403 — не участник

        if (string.IsNullOrWhiteSpace(req.Content))
            return BadRequest(new { message = "Сообщение не может быть пустым" });

        var msg = new ProjectMessage
        {
            ProjectId   = projectId,
            UserId      = userId,
            Content     = req.Content.Trim(),
            MessageType = "text",
            CreatedAt   = DateTime.Now
        };
        _db.ProjectMessages.Add(msg);
        await _db.SaveChangesAsync();

        await CompleteDailyTask(userId, "send_message");

        var user = await _db.Users.FindAsync(userId);
        return Ok(new
        {
            msg.Id, msg.Content, msg.MessageType,
            userId       = userId,
            userName     = user != null ? $"{user.FirstName} {user.LastName}" : "",
            userInitials = user != null ? $"{user.FirstName?[0]}{user.LastName?[0]}".ToUpper() : "??",
            createdAt    = msg.CreatedAt
        });
    }

    [HttpPost("system")]
    public async Task<IActionResult> PostSystemMessage(int projectId, [FromBody] SystemMessageRequest req)
    {
        var msg = new ProjectMessage
        {
            ProjectId   = projectId,
            UserId      = null,
            Content     = req.Content,
            MessageType = "system",
            CreatedAt   = DateTime.Now
        };
        _db.ProjectMessages.Add(msg);
        await _db.SaveChangesAsync();
        return Ok();
    }

    private async Task CompleteDailyTask(int userId, string type)
    {
        var today   = DateOnly.FromDateTime(DateTime.Today);
        var dailyId = await _db.DailyTasks.Where(d => d.TaskType == type && d.IsActive).Select(d => d.Id).FirstOrDefaultAsync();
        if (dailyId == 0) return;
        var udt = await _db.UserDailyTasks.FirstOrDefaultAsync(u => u.UserId == userId && u.DailyTaskId == dailyId && u.Date == today);
        if (udt == null) { udt = new UserDailyTask { UserId = userId, DailyTaskId = dailyId, Date = today }; _db.UserDailyTasks.Add(udt); }
        if (!udt.Completed)
        {
            udt.Completed = true; udt.CompletedAt = DateTime.Now;
            var bonus = await _db.DailyTasks.Where(d => d.Id == dailyId).Select(d => d.BonusPoints).FirstAsync();
            var up = await _db.UserPoints.FirstOrDefaultAsync(u => u.UserId == userId);
            if (up != null) { up.TotalPoints = (up.TotalPoints ?? 0) + bonus; up.UpdatedAt = DateTime.Now; }
            _db.ActivityLogs.Add(new ActivityLog { UserId = userId, ActivityType = "points_earned", Title = "Ежедневное задание: сообщение в чат", PointsChange = bonus, CreatedAt = DateTime.Now });
            await _db.SaveChangesAsync();
        }
    }

    public record SendMessageRequest(string Content);
    public record SystemMessageRequest(string Content);
}
