using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class NotificationsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public NotificationsController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery] bool unreadOnly = false)
    {
        var userId = _jwt.GetUserId(User);
        var q = _db.UserNotifications.Where(n => n.UserId == userId);
        if (unreadOnly) q = q.Where(n => !n.IsRead);
        var items = await q.OrderByDescending(n => n.CreatedAt).Take(50).ToListAsync();
        var unreadCount = await _db.UserNotifications.CountAsync(n => n.UserId == userId && !n.IsRead);
        return Ok(new { unreadCount, items = items.Select(n => new { n.Id, n.Type, n.Title, n.Message, n.Link, n.IsRead, n.CreatedAt }) });
    }

    [HttpPut("read-all")]
    public async Task<IActionResult> MarkAllRead()
    {
        var userId = _jwt.GetUserId(User);
        await _db.UserNotifications.Where(n => n.UserId == userId && !n.IsRead)
            .ExecuteUpdateAsync(s => s.SetProperty(n => n.IsRead, true));
        return Ok();
    }

    [HttpPut("{id}/read")]
    public async Task<IActionResult> MarkRead(int id)
    {
        var userId = _jwt.GetUserId(User);
        var n = await _db.UserNotifications.FirstOrDefaultAsync(x => x.Id == id && x.UserId == userId);
        if (n == null) return NotFound();
        n.IsRead = true;
        await _db.SaveChangesAsync();
        return Ok();
    }

    [HttpGet("count")]
    public async Task<IActionResult> GetCount()
    {
        var userId = _jwt.GetUserId(User);
        var count  = await _db.UserNotifications.CountAsync(n => n.UserId == userId && !n.IsRead);
        return Ok(new { count });
    }
}
