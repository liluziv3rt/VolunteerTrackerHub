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
public class AnalyticsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public AnalyticsController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    // ── Общая аналитика (только admin) ──────────────────────────────────────────
    [HttpGet("admin")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> GetAdminStats()
    {
        var now     = DateTime.Now;
        var month   = now.AddDays(-30);
        var week    = now.AddDays(-7);
        var prevMonth = now.AddDays(-60);

        var totalUsers    = await _db.Users.CountAsync(u => u.IsActive == true);
        var totalProjects = await _db.Projects.CountAsync();
        var activeProjects = await _db.Projects.CountAsync(p => p.Status == "open");
        var closedProjects = await _db.Projects.CountAsync(p => p.Status == "closed");

        var totalHours = await _db.UserPoints.SumAsync(up => up.TotalVolunteerHours ?? 0);
        var totalPoints = await _db.UserPoints.SumAsync(up => up.TotalPoints ?? 0);

        // Активность по дням (последние 30 дней)
        var allLogs = await _db.ActivityLogs
            .Where(al => al.CreatedAt >= month)
            .ToListAsync();

        var activityByDay = Enumerable.Range(0, 30).Select(i =>
        {
            var d   = now.AddDays(-29 + i).Date;
            var cnt = allLogs.Count(al => al.CreatedAt?.Date == d);
            return new { date = d.ToString("dd.MM"), count = cnt };
        }).ToList();

        // Активные пользователи за неделю
        var activeUsersWeek = allLogs.Where(al => al.CreatedAt >= week)
            .Select(al => al.UserId).Distinct().Count();

        // Новые пользователи за месяц
        var newUsersMonth = await _db.Users.CountAsync(u => u.CreatedAt >= month);

        // Категории проектов
        var categories = await _db.Projects
            .Where(p => p.Category != null)
            .GroupBy(p => p.Category!)
            .Select(g => new { category = g.Key, count = g.Count() })
            .OrderByDescending(x => x.count)
            .ToListAsync();

        // Топ активных студентов за месяц
        var topStudents = await _db.ActivityLogs
            .Where(al => al.CreatedAt >= month)
            .GroupBy(al => al.UserId)
            .Select(g => new { UserId = g.Key, Actions = g.Count() })
            .OrderByDescending(x => x.Actions)
            .Take(5)
            .ToListAsync();

        var topIds   = topStudents.Select(t => t.UserId).ToList();
        var topUsers = await _db.Users.Where(u => topIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id);

        // Баллы по неделям (последние 8 недель)
        var pointsByWeek = Enumerable.Range(0, 8).Select(i =>
        {
            var weekStart = now.AddDays(-7 * (7 - i)).Date;
            var weekEnd   = weekStart.AddDays(7);
            var pts = allLogs.Where(al => al.CreatedAt >= weekStart && al.CreatedAt < weekEnd).Sum(al => al.PointsChange ?? 0);
            return new { week = weekStart.ToString("dd.MM"), points = pts };
        }).ToList();

        // AI-инсайты
        var insights = GenerateInsights(allLogs, totalUsers, activeUsersWeek, newUsersMonth, prevMonth, now);

        return Ok(new
        {
            totalUsers, totalProjects, activeProjects, closedProjects,
            totalHours = Math.Round(totalHours, 1), totalPoints,
            activeUsersWeek, newUsersMonth,
            activityByDay, pointsByWeek, categories,
            topStudents = topStudents.Select(t => new
            {
                t.UserId, t.Actions,
                name = topUsers.TryGetValue(t.UserId, out var u) ? $"{u.LastName} {u.FirstName}" : "—"
            }),
            insights
        });
    }

    // ── Персональная аналитика (AI-insights) ────────────────────────────────────
    [HttpGet("user/{userId}")]
    public async Task<IActionResult> GetUserInsights(int userId)
    {
        var currentUserId = _jwt.GetUserId(User);
        var isAdmin = User.FindFirstValue(ClaimTypes.Role) == "admin";
        if (currentUserId != userId && !isAdmin) return Forbid();

        var now     = DateTime.Now;
        var month   = now.AddDays(-30);
        var prev    = now.AddDays(-60);

        var logs = await _db.ActivityLogs.Where(al => al.UserId == userId).ToListAsync();
        var recentLogs = logs.Where(al => al.CreatedAt >= month).ToList();
        var prevLogs   = logs.Where(al => al.CreatedAt >= prev && al.CreatedAt < month).ToList();

        var points    = await _db.UserPoints.FirstOrDefaultAsync(up => up.UserId == userId);
        var userSkills = await _db.UserSkills.Where(us => us.UserId == userId).Include(us => us.Skill).ToListAsync();
        var projects  = await _db.ProjectAssignments
            .Where(pa => pa.UserId == userId && (pa.Status == "approved" || pa.Status == null))
            .Include(pa => pa.Project)
            .ToListAsync();

        // Топ навыки
        var topSkills = userSkills.OrderByDescending(us => us.ExperiencePoints).Take(3);

        // Категории проектов
        var catGroups = projects.Where(pa => pa.Project?.Category != null)
            .GroupBy(pa => pa.Project!.Category!)
            .OrderByDescending(g => g.Count())
            .FirstOrDefault();

        // Тренд активности
        var recentCount = recentLogs.Count;
        var prevCount   = prevLogs.Count;
        var trend       = recentCount > prevCount ? "рост" : recentCount < prevCount ? "снижение" : "стабильность";
        var trendPct    = prevCount > 0 ? (int)((recentCount - prevCount) * 100.0 / prevCount) : 0;

        // Наиболее продуктивный день недели
        var bestDay = logs.Where(al => al.CreatedAt.HasValue)
            .GroupBy(al => al.CreatedAt!.Value.DayOfWeek)
            .OrderByDescending(g => g.Count())
            .FirstOrDefault();

        string[] daysRu = ["Воскресенье","Понедельник","Вторник","Среда","Четверг","Пятница","Суббота"];
        var bestDayName = bestDay != null ? daysRu[(int)bestDay.Key] : "—";

        // Рекомендуемые проекты (по навыкам)
        var skillIds = userSkills.Select(us => us.SkillId).ToList();
        var today    = DateOnly.FromDateTime(DateTime.Today);
        var projectIds = projects.Select(pa => pa.ProjectId).ToList();

        var recommended = await _db.ProjectSkills
            .Where(ps => skillIds.Contains(ps.SkillId)
                && !projectIds.Contains(ps.ProjectId)
                && ps.Project.Status == "open"
                && ps.Project.EndDate >= today)
            .Include(ps => ps.Project)
            .Select(ps => ps.Project)
            .Distinct()
            .Take(3)
            .ToListAsync();

        // Генерация AI-текста
        var aiText = GeneratePersonalInsight(trend, trendPct, topSkills, catGroups?.Key, bestDayName,
            points?.TotalPoints ?? 0, projects.Count, userSkills.Count);

        return Ok(new
        {
            trend, trendPct,
            totalActions    = logs.Count,
            recentActions   = recentCount,
            bestDay         = bestDayName,
            topSkills       = topSkills.Select(us => new { us.Skill.Name, us.Skill.Icon, us.Skill.Color, us.ExperiencePoints, us.Level }),
            favoriteCategory = catGroups?.Key,
            aiInsight       = aiText,
            recommendations = recommended.Select(p => new
            {
                p.Id, p.Title, p.Category,
                endDate = p.EndDate.ToString("dd.MM.yyyy"),
                maxPoints = p.MaxPoints
            }),
            activityByMonth = Enumerable.Range(0, 6).Select(i =>
            {
                var d   = now.AddMonths(-(5 - i));
                var cnt = logs.Count(al => al.CreatedAt?.Month == d.Month && al.CreatedAt?.Year == d.Year);
                var pts = logs.Where(al => al.CreatedAt?.Month == d.Month && al.CreatedAt?.Year == d.Year).Sum(al => al.PointsChange ?? 0);
                return new { month = new[] {"Янв","Фев","Мар","Апр","Май","Июн","Июл","Авг","Сен","Окт","Ноя","Дек"}[d.Month-1], cnt, pts };
            })
        });
    }

    // ── AI Text generation (template-based) ──────────────────────────────────────
    private static string GeneratePersonalInsight(string trend, int trendPct, IEnumerable<UserSkill> topSkills,
        string? favCat, string bestDay, int totalPts, int projectsCnt, int skillsCnt)
    {
        var parts = new List<string>();
        var skills = topSkills.ToList();

        if (trend == "рост" && trendPct == 0)
            parts.Add("🌱 Ты только начинаешь — первые действия сделаны. Отличный старт!");
        else if (trend == "рост")
            parts.Add($"📈 Твоя активность выросла на {trendPct}% — отличная динамика!");
        else if (trend == "снижение" && trendPct == 0)
            parts.Add("✅ Твоя активность стабильна. Продолжай в том же духе!");
        else if (trend == "снижение")
            parts.Add($"⚠️ За последний месяц активность снизилась на {Math.Abs(trendPct)}%. Самое время вернуться!");
        else
            parts.Add("✅ Твоя активность стабильна. Продолжай в том же духе!");

        if (skills.Any())
            parts.Add($"🎯 Твой ключевой навык — «{skills[0].Skill.Name}» ({SkillsController.GetLevelName(skills[0].Level)}).");

        if (favCat != null)
            parts.Add($"🏆 Ты чаще всего участвуешь в проектах категории «{favCat}».");

        if (bestDay != "—")
            parts.Add($"📅 Самый продуктивный день — {bestDay}.");

        if (totalPts > 1000)
            parts.Add($"⭐ Ты уже набрал {totalPts} баллов. Ты в топе активных участников!");
        else if (totalPts > 500)
            parts.Add($"💪 {totalPts} баллов — хороший результат. До топ-10 совсем немного!");

        return string.Join(" ", parts);
    }

    private static List<string> GenerateInsights(List<ActivityLog> logs, int totalUsers,
        int activeWeek, int newMonth, DateTime prevStart, DateTime now)
    {
        var insights = new List<string>();
        var month    = now.AddDays(-30);

        var weeklyActive = logs.Where(al => al.CreatedAt >= now.AddDays(-7)).Select(al => al.UserId).Distinct().Count();
        var monthlyActive = logs.Where(al => al.CreatedAt >= month).Select(al => al.UserId).Distinct().Count();

        var activePct = totalUsers > 0 ? (int)(monthlyActive * 100.0 / totalUsers) : 0;

        if (activePct >= 60)
            insights.Add($"✅ {activePct}% пользователей активны — очень высокая вовлечённость.");
        else if (activePct >= 30)
            insights.Add($"📊 {activePct}% пользователей активны за месяц. Есть потенциал роста.");
        else
            insights.Add($"⚠️ Только {activePct}% пользователей активны. Рекомендуем стимулирующие акции.");

        if (newMonth > 5)
            insights.Add($"🆕 {newMonth} новых пользователей за месяц — хороший прирост аудитории.");

        var totalPts = logs.Where(al => al.CreatedAt >= month).Sum(al => al.PointsChange ?? 0);
        insights.Add($"⭐ За месяц начислено {totalPts} баллов суммарно.");

        return insights;
    }
}
