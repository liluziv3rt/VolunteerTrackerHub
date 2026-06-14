using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class RatingController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService _jwt;

    public RatingController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet]
    public async Task<IActionResult> GetLeaderboard([FromQuery] string period = "alltime")
    {
        var currentUserId = _jwt.GetUserId(User);

        List<(int UserId, int Points)> userPointsList;

        // Include ALL active users (students, leaders, admins) in the leaderboard
        var allUsers = await _db.Users.Where(u => u.IsActive == true).ToListAsync();

        if (period == "month")
        {
            var oneMonthAgo = DateTime.Now.AddMonths(-1);
            var monthlyPoints = await _db.ActivityLogs
                .Where(al => al.CreatedAt >= oneMonthAgo && al.PointsChange > 0)
                .GroupBy(al => al.UserId)
                .Select(g => new { UserId = g.Key, Points = g.Sum(x => x.PointsChange ?? 0) })
                .ToDictionaryAsync(x => x.UserId, x => x.Points);

            userPointsList = allUsers.Select(u => (u.Id, monthlyPoints.GetValueOrDefault(u.Id, 0))).ToList();
        }
        else
        {
            var pointsDict = await _db.UserPoints
                .ToDictionaryAsync(up => up.UserId, up => up.TotalPoints ?? 0);
            userPointsList = allUsers.Select(u => (u.Id, pointsDict.GetValueOrDefault(u.Id, 0))).ToList();
        }

        var badgesCount = await _db.UserAchievements
            .GroupBy(ua => ua.UserId)
            .Select(g => new { UserId = g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.UserId, x => x.Count);

        var usersInfo = allUsers.ToDictionary(u => u.Id, u => u);

        var leaderboard = userPointsList
            .OrderByDescending(x => x.Points)
            .Take(20)
            .Select((x, idx) =>
            {
                var u = usersInfo.GetValueOrDefault(x.UserId);
                if (u == null) return null;
                int rank = idx + 1;
                return (object)new
                {
                    userId = x.UserId,
                    rank,
                    fullName = $"{u.LastName} {u.FirstName}",
                    initials = u.FirstName != null && u.LastName != null
                        ? $"{u.FirstName[0]}{u.LastName[0]}".ToUpper() : "??",
                    groupName = u.GroupName ?? "Факультет",
                    role = u.Role,
                    points = x.Points,
                    badgesCount = badgesCount.GetValueOrDefault(x.UserId, 0),
                    medal = rank == 1 ? "🥇" : rank == 2 ? "🥈" : rank == 3 ? "🥉" : "",
                    rankColor = rank == 1 ? "#FFD700" : rank == 2 ? "#C0C0C0" : rank == 3 ? "#CD7F32" : "#5F6368",
                    isCurrentUser = x.UserId == currentUserId
                };
            })
            .Where(x => x != null)
            .ToList();

        return Ok(leaderboard);
    }

    [HttpGet("achievements")]
    public async Task<IActionResult> GetAchievements()
    {
        var userId = _jwt.GetUserId(User);

        var allAchievements = await _db.Achievements.OrderBy(a => a.ThresholdValue).ToListAsync();
        var earned = await _db.UserAchievements
            .Where(ua => ua.UserId == userId)
            .Select(ua => ua.AchievementId)
            .ToListAsync();

        var earnedList = allAchievements.Where(a => earned.Contains(a.Id)).Select(a => new
        {
            a.Name,
            description = a.Description ?? GetAchievementDescription(a),
            icon = a.BadgeIcon ?? "🏅",
            isEarned = true
        });

        var lockedList = allAchievements.Where(a => !earned.Contains(a.Id)).Select(a => new
        {
            a.Name,
            description = a.Description ?? GetAchievementDescription(a),
            icon = a.BadgeIcon ?? "🔒",
            isEarned = false
        });

        return Ok(new
        {
            earned = earnedList,
            locked = lockedList,
            count = $"{earned.Count}/{allAchievements.Count}"
        });
    }

    [HttpPost("check-achievements")]
    public async Task<IActionResult> CheckAchievements()
    {
        var userId = _jwt.GetUserId(User);
        var userPoints = await _db.UserPoints.FirstOrDefaultAsync(up => up.UserId == userId);
        if (userPoints == null) return Ok(new { awarded = 0 });

        var allAchievements = await _db.Achievements.ToListAsync();
        var earnedIds = await _db.UserAchievements.Where(ua => ua.UserId == userId).Select(ua => ua.AchievementId).ToListAsync();

        int totalPoints = userPoints.TotalPoints ?? 0;
        decimal totalHours = userPoints.TotalVolunteerHours ?? 0;
        int totalProjects = userPoints.TotalProjectsCompleted ?? 0;
        int totalRentals = userPoints.TotalRentalMinutes ?? 0;

        // Дополнительные показатели для новых достижений
        var monthStart = DateTime.Now.AddDays(-30);
        var thanksReceived = await _db.UserThanks.CountAsync(t => t.ToUserId == userId);

        // Место в месячном рейтинге (по activity_logs за месяц)
        var monthlyRankings = await _db.ActivityLogs
            .Where(al => al.CreatedAt >= monthStart && al.PointsChange > 0)
            .GroupBy(al => al.UserId)
            .Select(g => new { UserId = g.Key, Pts = g.Sum(x => x.PointsChange ?? 0) })
            .OrderByDescending(x => x.Pts)
            .ToListAsync();
        var monthlyRank = monthlyRankings.FindIndex(x => x.UserId == userId) + 1;
        if (monthlyRank == 0) monthlyRank = 9999;

        // Победа в сезоне (место 1 в season_points для любого завершённого сезона)
        var wonSeason = await _db.SeasonPoints
            .Where(sp => sp.UserId == userId)
            .AnyAsync(sp => _db.SeasonPoints.Count(o => o.SeasonId == sp.SeasonId && o.Points > sp.Points) == 0 && sp.Points > 0);

        bool anyNew = false;
        foreach (var a in allAchievements)
        {
            if (earnedIds.Contains(a.Id)) continue;
            bool earned = a.TriggerType switch
            {
                "points"           => totalPoints >= a.ThresholdValue,
                "hours"            => totalHours >= a.ThresholdValue,
                "projects"         => totalProjects >= a.ThresholdValue,
                "rentals"          => totalRentals >= a.ThresholdValue,
                "thanks_received"  => thanksReceived >= a.ThresholdValue,
                "monthly_rank_top" => monthlyRank != 9999 && monthlyRank <= a.ThresholdValue,
                "season_winner"    => wonSeason,
                _                  => false
            };
            if (!earned) continue;

            _db.UserAchievements.Add(new UserAchievement { UserId = userId, AchievementId = a.Id, EarnedAt = DateTime.Now });
            if (a.BonusPoints > 0) userPoints.TotalPoints = (userPoints.TotalPoints ?? 0) + a.BonusPoints;
            _db.ActivityLogs.Add(new ActivityLog
            {
                UserId = userId,
                ActivityType = "achievement",
                Title = $"Получено достижение \"{a.Name}\"",
                PointsChange = a.BonusPoints,
                CreatedAt = DateTime.Now
            });
            anyNew = true;
        }

        if (anyNew) await _db.SaveChangesAsync();
        return Ok(new { awarded = anyNew ? 1 : 0 });
    }

    private static string GetAchievementDescription(Achievement a) => a.TriggerType switch
    {
        "points"           => $"Набрать {a.ThresholdValue} баллов",
        "hours"            => $"Отработать {a.ThresholdValue} волонтёрских часов",
        "projects"         => $"Завершить {a.ThresholdValue} проектов",
        "rentals"          => $"Взять в аренду ресурс {a.ThresholdValue} раз",
        "thanks_received"  => $"Получить {a.ThresholdValue} благодарностей",
        "monthly_rank_top" => $"Войти в топ-{a.ThresholdValue} рейтинга за месяц",
        "season_winner"    => "Занять 1-е место в сезоне активности",
        _                  => $"Достичь {a.ThresholdValue}"
    };
}
