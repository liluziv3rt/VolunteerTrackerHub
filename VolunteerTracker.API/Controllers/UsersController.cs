using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class UsersController : ControllerBase
{
    private readonly AppDbContext _db;

    public UsersController(AppDbContext db) => _db = db;

    [HttpGet("search")]
    public async Task<IActionResult> Search([FromQuery] string? q)
    {
        if (string.IsNullOrWhiteSpace(q) || q.Length < 2)
            return Ok(Array.Empty<object>());

        var ql = q.ToLower();
        var users = await _db.Users
            .Where(u => u.IsActive == true && (
                u.Email.ToLower().Contains(ql) ||
                u.FirstName.ToLower().Contains(ql) ||
                u.LastName.ToLower().Contains(ql) ||
                (u.MiddleName != null && u.MiddleName.ToLower().Contains(ql)) ||
                (u.GroupName  != null && u.GroupName.ToLower().Contains(ql))
            ))
            .OrderBy(u => u.LastName).ThenBy(u => u.FirstName)
            .Take(20)
            .ToListAsync();

        var ids = users.Select(u => u.Id).ToList();
        var points = await _db.UserPoints
            .Where(p => ids.Contains(p.UserId))
            .ToDictionaryAsync(p => p.UserId);

        return Ok(users.Select(u => new
        {
            u.Id,
            u.FirstName,
            u.LastName,
            u.MiddleName,
            u.Email,
            u.GroupName,
            u.AvatarUrl,
            u.Role,
            totalPoints = points.GetValueOrDefault(u.Id)?.TotalPoints ?? 0
        }));
    }
}
