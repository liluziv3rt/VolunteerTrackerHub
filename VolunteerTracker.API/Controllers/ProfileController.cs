using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class ProfileController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService _jwt;

    public ProfileController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet("{userId}")]
    public async Task<IActionResult> GetProfile(int userId)
    {
        var currentUserId = _jwt.GetUserId(User);
        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        var isOwnProfile   = user.Id == currentUserId;
        var userPoints     = await _db.UserPoints.FirstOrDefaultAsync(up => up.UserId == userId);
        var badgesCount    = await _db.UserAchievements.CountAsync(ua => ua.UserId == userId);
        var projectsJoined = await _db.ProjectAssignments.CountAsync(pa => pa.UserId == userId && (pa.Status == "approved" || pa.Status == null));

        var allIds = await _db.UserPoints
            .Where(up => up.TotalPoints > 0)
            .OrderByDescending(up => up.TotalPoints)
            .Select(up => up.UserId)
            .ToListAsync();
        var rank = allIds.IndexOf(userId) + 1;
        if (rank == 0) rank = allIds.Count + 1;

        var activities = await _db.ActivityLogs
            .Where(al => al.UserId == userId)
            .OrderByDescending(al => al.CreatedAt)
            .Take(10)
            .Select(a => new
            {
                title        = a.Title ?? a.ActivityType ?? "Действие",
                activityType = a.ActivityType,
                pointsChange = a.PointsChange > 0 ? $"+{a.PointsChange} баллов" : (string?)null,
                createdAt    = a.CreatedAt
            })
            .ToListAsync();

        return Ok(new
        {
            user.Id, user.FirstName, user.LastName, user.MiddleName,
            user.GroupName, user.Bio, user.Telegram, user.Vk, user.Github,
            phone      = (isOwnProfile || user.PhoneVisible == true) ? user.Phone : null,
            user.PhoneVisible, user.AvatarUrl, user.Email,
            role       = user.Role switch
            {
                "student"        => "Студент",
                "project_leader" => "Руководитель проектов",
                "admin"          => "Администратор",
                _                => "Пользователь"
            },
            rawRole    = user.Role,
            totalPoints    = userPoints?.TotalPoints ?? 0,
            volunteerHours = userPoints?.TotalVolunteerHours ?? 0,
            projectsCount  = userPoints?.TotalProjectsCompleted ?? 0,
            projectsJoined,
            currentStreak = userPoints?.CurrentStreakDays ?? 0,
            badgesCount, rank, isOwnProfile, activities,
            selectedBadgeIcon  = user.SelectedBadgeIcon,
            selectedBadgeColor = user.SelectedBadgeColor,
            selectedBadgeName  = user.SelectedBadgeName
        });
    }

    [HttpPut("{userId}")]
    public async Task<IActionResult> UpdateProfile(int userId, [FromBody] UpdateProfileRequest req)
    {
        var currentUserId = _jwt.GetUserId(User);
        if (currentUserId != userId) return Forbid();

        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        user.GroupName   = string.IsNullOrWhiteSpace(req.GroupName) ? null : req.GroupName;
        user.Bio         = string.IsNullOrWhiteSpace(req.Bio)       ? null : req.Bio;
        user.Telegram    = string.IsNullOrWhiteSpace(req.Telegram)  ? null : req.Telegram;
        user.Vk          = string.IsNullOrWhiteSpace(req.Vk)        ? null : req.Vk;
        user.Github      = string.IsNullOrWhiteSpace(req.Github)    ? null : req.Github;
        user.Phone       = string.IsNullOrWhiteSpace(req.Phone)     ? null : req.Phone;
        user.PhoneVisible = req.PhoneVisible;
        user.UpdatedAt   = DateTime.Now;

        await _db.SaveChangesAsync();
        return Ok(new { message = "Профиль обновлён" });
    }

    [HttpPost("{userId}/avatar")]
    [RequestSizeLimit(5_000_000)]
    public async Task<IActionResult> UploadAvatar(int userId, IFormFile file)
    {
        var currentUserId = _jwt.GetUserId(User);
        if (currentUserId != userId) return Forbid();

        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        var ext = Path.GetExtension(file.FileName).ToLower();
        if (ext is not (".jpg" or ".jpeg" or ".png" or ".gif" or ".webp"))
            return BadRequest(new { message = "Поддерживаются форматы: jpg, png, gif, webp" });

        var dir = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "avatars");
        Directory.CreateDirectory(dir);

        // Удаляем старый файл аватара если он существует
        if (!string.IsNullOrEmpty(user.AvatarUrl))
        {
            var oldFile = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot",
                user.AvatarUrl.TrimStart('/').Replace('/', Path.DirectorySeparatorChar));
            if (System.IO.File.Exists(oldFile))
                System.IO.File.Delete(oldFile);
        }

        // Уникальное имя файла при каждой загрузке чтобы избежать кеширования браузером
        var fileName = $"{userId}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}{ext}";
        var path     = Path.Combine(dir, fileName);

        await using var stream = new FileStream(path, FileMode.Create);
        await file.CopyToAsync(stream);

        user.AvatarUrl = $"/avatars/{fileName}";
        user.UpdatedAt = DateTime.Now;
        await _db.SaveChangesAsync();

        return Ok(new { avatarUrl = user.AvatarUrl });
    }

    // ── Выбор отображаемого значка ──────────────────────────────────────────────
    [HttpGet("{userId}/badges")]
    public async Task<IActionResult> GetAvailableBadges(int userId)
    {
        // Значки из завершённых сезонов где пользователь участвовал (есть очки)
        var seasonBadges = await _db.SeasonPoints
            .Where(sp => sp.UserId == userId && sp.Points > 0)
            .Join(_db.ActivitySeasons, sp => sp.SeasonId, s => s.Id,
                  (sp, s) => new { s.Name, s.BadgeIcon, s.BadgeColor, sp.Points })
            .ToListAsync();

        // Значки из достижений пользователя
        var achievementBadges = await _db.UserAchievements
            .Where(ua => ua.UserId == userId)
            .Join(_db.Achievements, ua => ua.AchievementId, a => a.Id,
                  (ua, a) => new { a.Name, Icon = a.BadgeIcon, Color = a.BadgeColor })
            .Where(x => x.Icon != null)
            .ToListAsync();

        return Ok(new
        {
            seasons      = seasonBadges.Select(s => new { s.Name, icon = s.BadgeIcon, color = s.BadgeColor, s.Points }),
            achievements = achievementBadges.Select(a => new { a.Name, icon = a.Icon, color = a.Color })
        });
    }

    [HttpPut("{userId}/badge")]
    public async Task<IActionResult> SelectBadge(int userId, [FromBody] SelectBadgeRequest req)
    {
        var currentUserId = _jwt.GetUserId(User);
        if (currentUserId != userId) return Forbid();

        var user = await _db.Users.FindAsync(userId);
        if (user == null) return NotFound();

        user.SelectedBadgeIcon  = req.Icon;
        user.SelectedBadgeColor = req.Color;
        user.SelectedBadgeName  = req.Name;
        user.UpdatedAt = DateTime.Now;
        await _db.SaveChangesAsync();
        return Ok(new { message = "Значок обновлён" });
    }

    public record UpdateProfileRequest(string? GroupName, string? Bio, string? Telegram, string? Vk, string? Github, string? Phone, bool? PhoneVisible);
    public record SelectBadgeRequest(string? Icon, string? Color, string? Name);
}
