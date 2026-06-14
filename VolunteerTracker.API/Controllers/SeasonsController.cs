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
public class SeasonsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public SeasonsController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet("current")]
    public async Task<IActionResult> GetCurrent()
    {
        var userId = _jwt.GetUserId(User);
        var today  = DateOnly.FromDateTime(DateTime.Today);
        var season = await _db.ActivitySeasons.FirstOrDefaultAsync(s => s.IsActive && s.EndDate >= today);
        if (season == null) return Ok(null);

        var rankings = await _db.SeasonPoints
            .Where(sp => sp.SeasonId == season.Id)
            .Include(sp => sp.User)
            .OrderByDescending(sp => sp.Points)
            .Take(20)
            .ToListAsync();

        var myPoints = await _db.SeasonPoints
            .FirstOrDefaultAsync(sp => sp.SeasonId == season.Id && sp.UserId == userId);

        int daysLeft = season.EndDate.DayNumber - today.DayNumber;
        int totalDays = season.EndDate.DayNumber - season.StartDate.DayNumber;
        double progress = totalDays > 0 ? Math.Min(100, (totalDays - daysLeft) * 100.0 / totalDays) : 0;

        return Ok(new
        {
            season.Id, season.Name, season.Description, season.BadgeIcon, season.BadgeColor,
            endDate = season.EndDate.ToString("dd.MM.yyyy"),
            daysLeft, progress = Math.Round(progress),
            myPoints = myPoints?.Points ?? 0,
            rankings = rankings.Select((sp, idx) => new
            {
                rank = idx + 1,
                sp.UserId,
                sp.Points,
                fullName = $"{sp.User.LastName} {sp.User.FirstName}",
                initials = $"{sp.User.FirstName?[0]}{sp.User.LastName?[0]}".ToUpper(),
                isCurrentUser = sp.UserId == userId,
                medal = idx == 0 ? "🥇" : idx == 1 ? "🥈" : idx == 2 ? "🥉" : ""
            })
        });
    }

    [HttpGet("all")]
    public async Task<IActionResult> GetAll()
    {
        var seasons = await _db.ActivitySeasons.OrderByDescending(s => s.StartDate).ToListAsync();
        return Ok(seasons.Select(s => new
        {
            s.Id, s.Name, s.IsActive, s.BadgeIcon, s.BadgeColor,
            startDate = s.StartDate.ToString("dd.MM.yyyy"),
            endDate   = s.EndDate.ToString("dd.MM.yyyy"),
            s.Description
        }));
    }

    // Добавить очки сезона при активности пользователя (вызывается автоматически)
    public static async Task AddSeasonPoints(AppDbContext db, int userId, int points)
    {
        var today  = DateOnly.FromDateTime(DateTime.Today);
        var season = await db.ActivitySeasons.FirstOrDefaultAsync(s => s.IsActive && s.EndDate >= today);
        if (season == null) return;

        var existing = await db.SeasonPoints.FirstOrDefaultAsync(sp => sp.SeasonId == season.Id && sp.UserId == userId);
        if (existing == null)
        {
            db.SeasonPoints.Add(new SeasonPoint { SeasonId = season.Id, UserId = userId, Points = points });
        }
        else
        {
            existing.Points += points;
        }
        await db.SaveChangesAsync();
    }
}
