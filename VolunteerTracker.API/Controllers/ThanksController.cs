using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ThanksController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;
    private const int DailyLimit = 5;

    public ThanksController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet("received/{userId}")]
    public async Task<IActionResult> GetReceived(int userId)
    {
        var thanks = await _db.UserThanks
            .Where(t => t.ToUserId == userId)
            .Include(t => t.FromUser)
            .OrderByDescending(t => t.CreatedAt)
            .Take(50)
            .ToListAsync();

        var total = await _db.UserThanks.CountAsync(t => t.ToUserId == userId);

        return Ok(new
        {
            total,
            items = thanks.Select(t => new
            {
                t.Id, t.Message, t.Category, t.CreatedAt,
                fromUserId   = t.FromUserId,
                fromUserName = $"{t.FromUser.LastName} {t.FromUser.FirstName}",
                fromInitials = $"{t.FromUser.FirstName?[0]}{t.FromUser.LastName?[0]}".ToUpper()
            })
        });
    }

    [HttpGet("sent/{userId}")]
    public async Task<IActionResult> GetSent(int userId)
    {
        var currentUserId = _jwt.GetUserId(User);
        if (currentUserId != userId) return Forbid();

        var today = DateTime.Today;
        var sentToday = await _db.UserThanks
            .CountAsync(t => t.FromUserId == userId && t.CreatedAt >= today);

        return Ok(new { sentToday, dailyLimit = DailyLimit, remaining = Math.Max(0, DailyLimit - sentToday) });
    }

    [HttpPost]
    public async Task<IActionResult> Send([FromBody] SendThanksRequest req)
    {
        var userId = _jwt.GetUserId(User);
        if (req.ToUserId == userId) return BadRequest(new { message = "Нельзя отправить благодарность самому себе" });

        var today     = DateTime.Today;
        var sentToday = await _db.UserThanks.CountAsync(t => t.FromUserId == userId && t.CreatedAt >= today);
        if (sentToday >= DailyLimit)
            return BadRequest(new { message = $"Лимит {DailyLimit} благодарностей в день исчерпан" });

        _db.UserThanks.Add(new UserThanks
        {
            FromUserId = userId,
            ToUserId   = req.ToUserId,
            Message    = req.Message,
            Category   = req.Category ?? "general",
            CreatedAt  = DateTime.Now
        });

        // Бонус 2 балла получателю за благодарность
        var up = await _db.UserPoints.FirstOrDefaultAsync(u => u.UserId == req.ToUserId);
        if (up != null) { up.TotalPoints = (up.TotalPoints ?? 0) + 2; up.UpdatedAt = DateTime.Now; }

        _db.ActivityLogs.Add(new ActivityLog
        {
            UserId       = req.ToUserId,
            ActivityType = "points_earned",
            Title        = "Получена благодарность",
            PointsChange = 2,
            CreatedAt    = DateTime.Now
        });

        await _db.SaveChangesAsync();
        return Ok(new { message = "Благодарность отправлена!" });
    }

    [HttpGet("leaderboard")]
    public async Task<IActionResult> GetLeaderboard()
    {
        var result = await _db.UserThanks
            .GroupBy(t => t.ToUserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .OrderByDescending(x => x.Count)
            .Take(10)
            .ToListAsync();

        var ids = result.Select(r => r.UserId).ToList();
        var users = await _db.Users.Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id);

        return Ok(result.Select((r, i) => new
        {
            rank     = i + 1,
            r.UserId,
            r.Count,
            fullName = users.TryGetValue(r.UserId, out var u) ? $"{u.LastName} {u.FirstName}" : "",
            initials = users.TryGetValue(r.UserId, out var u2)
                ? $"{u2.FirstName?[0]}{u2.LastName?[0]}".ToUpper() : "??"
        }));
    }

    public record SendThanksRequest(int ToUserId, string? Message, string? Category);
}
