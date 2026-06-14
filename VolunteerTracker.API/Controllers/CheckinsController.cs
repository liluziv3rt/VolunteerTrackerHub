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
public class CheckinsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public CheckinsController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    // ── Отправить отметку ─────────────────────────────────────────────────────
    [HttpPost]
    public async Task<IActionResult> Submit([FromBody] CheckinRequest req)
    {
        var userId  = _jwt.GetUserId(User);
        var today   = DateOnly.FromDateTime(DateTime.Today);

        // Проверяем участие в проекте
        var isMember = await _db.ProjectAssignments
            .AnyAsync(pa => pa.ProjectId == req.ProjectId && pa.UserId == userId
                         && (pa.Status == "approved" || pa.Status == null));
        if (!isMember) return Forbid();

        // Нельзя отмечаться дважды в день
        var exists = await _db.DailyCheckins
            .AnyAsync(c => c.UserId == userId && c.ProjectId == req.ProjectId && c.CheckinDate == today);
        if (exists) return BadRequest(new { message = "Вы уже отметили участие сегодня" });

        var project = await _db.Projects.FindAsync(req.ProjectId);
        if (project == null) return NotFound();

        // Проверяем лимит часов
        var maxHours = project.MaxHoursPerDay ?? 24;
        if (req.Hours > maxHours)
            return BadRequest(new { message = $"Максимум {maxHours} часов в день для этого проекта" });

        // Определяем auto-approve по trust score
        var engagement = await _db.EngagementScores.FirstOrDefaultAsync(e => e.UserId == userId);
        bool autoApprove = engagement?.TrustScore >= 75;

        var checkin = new DailyCheckin
        {
            UserId      = userId,
            ProjectId   = req.ProjectId,
            CheckinDate = today,
            Hours       = req.Hours,
            Comment     = req.Comment,
            GeoVerified = true,
            Status      = autoApprove ? "approved" : "pending",
            ApprovedHours = autoApprove ? req.Hours : null,
            AutoApproved  = autoApprove,
            CreatedAt   = DateTime.Now
        };
        _db.DailyCheckins.Add(checkin);

        // Обновляем streak
        await UpdateStreak(userId);

        // Запись в activity_log
        _db.ActivityLogs.Add(new ActivityLog
        {
            UserId       = userId,
            ActivityType = "volunteer_hours",
            Title        = $"Отметка в проекте «{project.Title}» — {req.Hours} ч.",
            PointsChange = 0,
            CreatedAt    = DateTime.Now
        });

        // Если автоподтверждение — сразу обновляем статистику
        if (autoApprove) await ApplyApprovedHours(userId, req.Hours);

        // Уведомляем руководителя (если не авто)
        if (!autoApprove)
        {
            _db.UserNotifications.Add(new UserNotification
            {
                UserId    = project.LeaderId,
                Type      = "checkin_pending",
                Title     = "Новая отметка требует проверки",
                Message   = $"Пользователь подал отметку {req.Hours} ч. в проекте «{project.Title}»",
                Link      = $"/hours/admin",
                IsRead    = false,
                CreatedAt = DateTime.Now
            });
        }

        await _db.SaveChangesAsync();

        // Начисляем сезонные очки если активность
        await SeasonsController.AddSeasonPoints(_db, userId, 5);

        return Ok(new
        {
            id = checkin.Id,
            status = checkin.Status,
            autoApproved = checkin.AutoApproved,
            message = autoApprove ? "Участие подтверждено автоматически (высокий рейтинг доверия)" : "Отметка отправлена на проверку"
        });
    }

    // ── Загрузить медиа к отметке ─────────────────────────────────────────────
    [HttpPost("{id}/media")]
    public async Task<IActionResult> UploadMedia(int id, IFormFile file)
    {
        var userId  = _jwt.GetUserId(User);
        var checkin = await _db.DailyCheckins.FindAsync(id);
        if (checkin == null || checkin.UserId != userId) return NotFound();

        var dir  = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "checkins");
        Directory.CreateDirectory(dir);
        var name = $"{id}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}{Path.GetExtension(file.FileName)}";
        await using var s = new FileStream(Path.Combine(dir, name), FileMode.Create);
        await file.CopyToAsync(s);

        var existing = checkin.MediaPaths ?? "[]";
        var list = System.Text.Json.JsonSerializer.Deserialize<List<string>>(existing) ?? new();
        list.Add($"/checkins/{name}");
        checkin.MediaPaths = System.Text.Json.JsonSerializer.Serialize(list);
        await _db.SaveChangesAsync();

        return Ok(new { path = $"/checkins/{name}" });
    }

    // ── Мои отметки ───────────────────────────────────────────────────────────
    [HttpGet("my")]
    public async Task<IActionResult> GetMy([FromQuery] int? projectId, [FromQuery] int page = 1)
    {
        var userId = _jwt.GetUserId(User);
        var q = _db.DailyCheckins.Where(c => c.UserId == userId);
        if (projectId.HasValue) q = q.Where(c => c.ProjectId == projectId.Value);

        var total = await q.CountAsync();
        var items = await q.OrderByDescending(c => c.CheckinDate)
            .Skip((page - 1) * 20).Take(20)
            .Include(c => c.Project)
            .ToListAsync();

        return Ok(new
        {
            total, page,
            items = items.Select(c => MapCheckin(c, includeProject: true))
        });
    }

    // ── Сегодняшний чекин по проекту ─────────────────────────────────────────
    [HttpGet("today/{projectId}")]
    public async Task<IActionResult> GetToday(int projectId)
    {
        var userId = _jwt.GetUserId(User);
        var today  = DateOnly.FromDateTime(DateTime.Today);
        var c = await _db.DailyCheckins
            .FirstOrDefaultAsync(x => x.UserId == userId && x.ProjectId == projectId && x.CheckinDate == today);
        return Ok(c == null ? null : MapCheckin(c));
    }

    // ── Статистика пользователя ───────────────────────────────────────────────
    [HttpGet("stats/{userId}")]
    public async Task<IActionResult> GetStats(int userId)
    {
        var currentId = _jwt.GetUserId(User);
        var isAdmin   = User.FindFirstValue(ClaimTypes.Role) == "admin";
        if (currentId != userId && !isAdmin) return Forbid();

        var now   = DateTime.Now;
        var month = now.AddDays(-30);
        var today = DateOnly.FromDateTime(DateTime.Today);

        var all = await _db.DailyCheckins.Where(c => c.UserId == userId).ToListAsync();
        var approved   = all.Where(c => c.Status == "approved").ToList();
        var pending    = all.Where(c => c.Status == "pending").ToList();

        // Часы по проектам
        var hoursByProject = approved
            .GroupBy(c => c.ProjectId)
            .Select(g => new { projectId = g.Key, hours = g.Sum(c => c.ApprovedHours ?? c.Hours) })
            .OrderByDescending(x => x.hours).ToList();

        var projectIds   = hoursByProject.Select(x => x.projectId).ToList();
        var projectTitles = await _db.Projects.Where(p => projectIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id, p => p.Title);

        // Активность по дням (последние 90 дней — для heatmap)
        var since = today.AddDays(-90);
        var dayMap = all
            .Where(c => c.CheckinDate >= since)
            .GroupBy(c => c.CheckinDate)
            .ToDictionary(g => g.Key.ToString("yyyy-MM-dd"), g => g.Sum(c => (double)(c.ApprovedHours ?? c.Hours)));

        // Streak
        var streak = await _db.ActivityStreaks.FirstOrDefaultAsync(s => s.UserId == userId);

        // Engagement
        var eng = await _db.EngagementScores.FirstOrDefaultAsync(e => e.UserId == userId);

        // Monthly chart (last 6 months)
        var monthly = Enumerable.Range(0, 6).Select(i => {
            var d = now.AddMonths(-(5 - i));
            var hrs = approved.Where(c => c.CheckinDate.Month == d.Month && c.CheckinDate.Year == d.Year)
                              .Sum(c => (double)(c.ApprovedHours ?? c.Hours));
            return new { month = new[]{"Янв","Фев","Мар","Апр","Май","Июн","Июл","Авг","Сен","Окт","Ноя","Дек"}[d.Month-1], hours = Math.Round(hrs,1) };
        }).ToList();

        return Ok(new
        {
            totalCheckins    = all.Count,
            approvedCheckins = approved.Count,
            pendingCheckins  = pending.Count,
            totalHours       = Math.Round((double)approved.Sum(c => c.ApprovedHours ?? c.Hours), 1),
            monthHours       = Math.Round((double)approved.Where(c => c.CreatedAt >= month).Sum(c => c.ApprovedHours ?? c.Hours), 1),
            currentStreak    = streak?.CurrentStreak ?? 0,
            maxStreak        = streak?.MaxStreak ?? 0,
            totalActiveDays  = streak?.TotalActiveDays ?? 0,
            engagementScore  = Math.Round((double)(eng?.TotalScore ?? 0), 1),
            trustScore       = Math.Round((double)(eng?.TrustScore ?? 50), 1),
            hoursByProject   = hoursByProject.Select(x => new { x.projectId, hours = x.hours, title = projectTitles.GetValueOrDefault(x.projectId, "—") }),
            heatmap          = dayMap,
            monthlyChart     = monthly
        });
    }

    // ── Отметки для проекта (лидер/admin) ────────────────────────────────────
    [HttpGet("project/{projectId}")]
    public async Task<IActionResult> GetProjectCheckins(int projectId, [FromQuery] string? status)
    {
        var userId  = _jwt.GetUserId(User);
        var isAdmin = User.FindFirstValue(ClaimTypes.Role) == "admin";
        var project = await _db.Projects.FindAsync(projectId);
        if (project == null) return NotFound();
        if (!isAdmin && project.LeaderId != userId) return Forbid();

        var q = _db.DailyCheckins.Where(c => c.ProjectId == projectId);
        if (!string.IsNullOrEmpty(status)) q = q.Where(c => c.Status == status);

        var items = await q.OrderByDescending(c => c.CheckinDate)
            .Include(c => c.User).Take(100).ToListAsync();

        return Ok(items.Select(c => new
        {
            c.Id, c.CheckinDate, c.Hours, c.Comment, c.Status,
            c.ApprovedHours, c.AutoApproved,
            c.MediaPaths, c.CreatedAt,
            userName = $"{c.User.LastName} {c.User.FirstName}",
            userId   = c.UserId
        }));
    }

    // ── Сводка часов по участникам проекта (лидер/admin) ─────────────────────
    [HttpGet("project/{projectId}/summary")]
    public async Task<IActionResult> GetProjectSummary(int projectId)
    {
        var userId  = _jwt.GetUserId(User);
        var isAdmin = User.FindFirstValue(ClaimTypes.Role) == "admin";
        var project = await _db.Projects.FindAsync(projectId);
        if (project == null) return NotFound();
        if (!isAdmin && project.LeaderId != userId) return Forbid();

        var participants = await _db.ProjectAssignments
            .Where(pa => pa.ProjectId == projectId && (pa.Status == "approved" || pa.Status == null))
            .Include(pa => pa.User)
            .ToListAsync();

        var approvedHours = await _db.DailyCheckins
            .Where(c => c.ProjectId == projectId && c.Status == "approved")
            .GroupBy(c => c.UserId)
            .Select(g => new { userId = g.Key, hours = g.Sum(c => c.ApprovedHours ?? c.Hours) })
            .ToListAsync();

        var pendingCount = await _db.DailyCheckins
            .Where(c => c.ProjectId == projectId && c.Status == "pending")
            .GroupBy(c => c.UserId)
            .Select(g => new { userId = g.Key, count = g.Count() })
            .ToListAsync();

        var hoursDict   = approvedHours.ToDictionary(x => x.userId, x => (double)x.hours);
        var pendingDict = pendingCount.ToDictionary(x => x.userId, x => x.count);
        var hourLimit   = project.TotalHoursEstimate ?? 0;

        return Ok(new {
            hourLimit,
            participants = participants.Select(pa => new
            {
                userId        = pa.UserId,
                userName      = $"{pa.User.LastName} {pa.User.FirstName}",
                approvedHours = Math.Round(hoursDict.GetValueOrDefault(pa.UserId, 0), 1),
                pendingCount  = pendingDict.GetValueOrDefault(pa.UserId, 0),
                joinedAt      = pa.JoinedAt
            })
        });
    }

    // ── Начислить часы участнику вручную (лидер/admin) ───────────────────────
    [HttpPost("award")]
    public async Task<IActionResult> AwardHours([FromBody] AwardRequest req)
    {
        var currentId = _jwt.GetUserId(User);
        var isAdmin   = User.FindFirstValue(ClaimTypes.Role) == "admin";
        var project   = await _db.Projects.FindAsync(req.ProjectId);
        if (project == null) return NotFound();
        if (!isAdmin && project.LeaderId != currentId) return Forbid();

        var isMember = await _db.ProjectAssignments
            .AnyAsync(pa => pa.ProjectId == req.ProjectId && pa.UserId == req.UserId
                         && (pa.Status == "approved" || pa.Status == null));
        if (!isMember) return BadRequest(new { message = "Пользователь не является участником проекта" });

        // Проверяем лимит часов проекта
        if (project.TotalHoursEstimate.HasValue && project.TotalHoursEstimate.Value > 0)
        {
            var alreadyApproved = await _db.DailyCheckins
                .Where(c => c.UserId == req.UserId && c.ProjectId == req.ProjectId && c.Status == "approved")
                .SumAsync(c => c.ApprovedHours ?? c.Hours);
            var limit = (decimal)project.TotalHoursEstimate.Value;
            if (alreadyApproved + req.Hours > limit)
                return BadRequest(new { message = $"Превышен лимит: уже начислено {alreadyApproved:F1} ч., лимит {limit} ч. Можно добавить не более {(limit - alreadyApproved):F1} ч." });
        }

        // Находим дату без конфликта (UNIQUE user+project+date)
        var usedDates = await _db.DailyCheckins
            .Where(c => c.UserId == req.UserId && c.ProjectId == req.ProjectId)
            .Select(c => c.CheckinDate).ToListAsync();
        var checkinDate = DateOnly.FromDateTime(DateTime.Today);
        while (usedDates.Contains(checkinDate))
            checkinDate = checkinDate.AddDays(-1);

        var checkin = new DailyCheckin
        {
            UserId        = req.UserId,
            ProjectId     = req.ProjectId,
            CheckinDate   = checkinDate,
            Hours         = req.Hours,
            Comment       = string.IsNullOrWhiteSpace(req.Comment)
                              ? "Часы начислены руководителем" : req.Comment,
            Status        = "approved",
            ApprovedHours = req.Hours,
            ReviewedBy    = currentId,
            ReviewedAt    = DateTime.Now,
            GeoVerified   = true,
            AutoApproved  = false,
            CreatedAt     = DateTime.Now
        };
        _db.DailyCheckins.Add(checkin);
        await ApplyApprovedHours(req.UserId, req.Hours);

        _db.UserNotifications.Add(new UserNotification
        {
            UserId    = req.UserId,
            Type      = "hours_approved",
            Title     = "Часы начислены ✅",
            Message   = $"Руководитель начислил вам {req.Hours} ч. в проекте «{project.Title}»",
            Link      = "/hours",
            IsRead    = false,
            CreatedAt = DateTime.Now
        });

        await _db.SaveChangesAsync();
        await RecalculateEngagement(req.UserId);

        return Ok(new { message = $"Начислено {req.Hours} ч." });
    }

    // ── Approve / Reject (лидер/admin) ────────────────────────────────────────
    [HttpPut("{id}/review")]
    public async Task<IActionResult> Review(int id, [FromBody] ReviewRequest req)
    {
        var userId  = _jwt.GetUserId(User);
        var isAdmin = User.FindFirstValue(ClaimTypes.Role) == "admin";

        var checkin = await _db.DailyCheckins.Include(c => c.Project).FirstOrDefaultAsync(c => c.Id == id);
        if (checkin == null) return NotFound();

        var isLeader = checkin.Project.LeaderId == userId;
        if (!isAdmin && !isLeader) return Forbid();

        checkin.Status      = req.Action == "approve" ? "approved" : "rejected";
        checkin.ReviewedBy  = userId;
        checkin.ReviewedAt  = DateTime.Now;
        checkin.ApprovedHours = req.Action == "approve" ? (req.Hours ?? checkin.Hours) : null;

        if (req.Action == "approve")
            await ApplyApprovedHours(checkin.UserId, checkin.ApprovedHours!.Value);

        // Уведомляем пользователя
        var msg = req.Action == "approve"
            ? $"Ваши {checkin.ApprovedHours} ч. в проекте «{checkin.Project.Title}» подтверждены"
            : $"Ваша отметка в проекте «{checkin.Project.Title}» отклонена";
        _db.UserNotifications.Add(new UserNotification
        {
            UserId    = checkin.UserId,
            Type      = req.Action == "approve" ? "hours_approved" : "hours_rejected",
            Title     = req.Action == "approve" ? "Часы подтверждены ✅" : "Часы отклонены ❌",
            Message   = msg,
            Link      = "/hours",
            IsRead    = false,
            CreatedAt = DateTime.Now
        });

        await _db.SaveChangesAsync();

        // Пересчитываем engagement после подтверждения
        await RecalculateEngagement(checkin.UserId);

        return Ok(new { message = req.Action == "approve" ? "Подтверждено" : "Отклонено" });
    }

    // ── Admin: все pending для подтверждения ─────────────────────────────────
    [HttpGet("admin/pending")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> GetAllPending()
    {
        var items = await _db.DailyCheckins
            .Where(c => c.Status == "pending")
            .Include(c => c.User)
            .Include(c => c.Project)
            .OrderBy(c => c.CheckinDate)
            .Take(100)
            .ToListAsync();

        return Ok(items.Select(c => new
        {
            c.Id, c.CheckinDate, c.Hours, c.Comment, c.Status, c.MediaPaths, c.CreatedAt,
            userName    = $"{c.User.LastName} {c.User.FirstName}",
            userId      = c.UserId,
            projectTitle = c.Project.Title,
            projectId   = c.ProjectId
        }));
    }

    // ── Admin: сводная аналитика часов ────────────────────────────────────────
    [HttpGet("admin/analytics")]
    [Authorize(Roles = "admin")]
    public async Task<IActionResult> GetAdminAnalytics()
    {
        var now      = DateTime.Now;
        var month    = now.AddDays(-30);
        var allApproved = await _db.DailyCheckins.Where(c => c.Status == "approved").ToListAsync();
        var recentApproved = allApproved.Where(c => c.CreatedAt >= month).ToList();

        var totalHours   = allApproved.Sum(c => (double)(c.ApprovedHours ?? c.Hours));
        var monthHours   = recentApproved.Sum(c => (double)(c.ApprovedHours ?? c.Hours));
        var pendingCount = await _db.DailyCheckins.CountAsync(c => c.Status == "pending");
        var autoApproved = allApproved.Count(c => c.AutoApproved == true);

        // Топ пользователей по часам за месяц
        var topUsers = recentApproved
            .GroupBy(c => c.UserId)
            .Select(g => new { userId = g.Key, hours = g.Sum(c => (double)(c.ApprovedHours ?? c.Hours)) })
            .OrderByDescending(x => x.hours).Take(5).ToList();
        var userIds  = topUsers.Select(x => x.userId).ToList();
        var userDict = await _db.Users.Where(u => userIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id);

        // Топ проектов по часам
        var topProjects = recentApproved
            .GroupBy(c => c.ProjectId)
            .Select(g => new { projectId = g.Key, hours = g.Sum(c => (double)(c.ApprovedHours ?? c.Hours)) })
            .OrderByDescending(x => x.hours).Take(5).ToList();
        var pids     = topProjects.Select(x => x.projectId).ToList();
        var projDict = await _db.Projects.Where(p => pids.Contains(p.Id)).ToDictionaryAsync(p => p.Id);

        // Активность по дням (30 дней)
        var byDay = Enumerable.Range(0, 30).Select(i => {
            var d   = DateOnly.FromDateTime(now.AddDays(-29 + i));
            var hrs = recentApproved.Where(c => c.CheckinDate == d).Sum(c => (double)(c.ApprovedHours ?? c.Hours));
            return new { date = d.ToString("dd.MM"), hours = Math.Round(hrs, 1) };
        }).ToList();

        // Средний engagement
        var engagements = await _db.EngagementScores.ToListAsync();
        var avgEngagement = engagements.Count > 0 ? engagements.Average(e => (double)e.TotalScore) : 0;

        // AI-инсайты
        var insights = GenerateAdminInsights(totalHours, monthHours, pendingCount, autoApproved, (int)allApproved.Count);

        return Ok(new
        {
            totalHours   = Math.Round(totalHours, 1),
            monthHours   = Math.Round(monthHours, 1),
            pendingCount,
            autoApprovedRatio = allApproved.Count > 0 ? Math.Round(autoApproved * 100.0 / allApproved.Count, 1) : 0,
            avgEngagement    = Math.Round(avgEngagement, 1),
            byDay,
            topStudents = topUsers.Select(u => new {
                u.userId, u.hours,
                name = userDict.TryGetValue(u.userId, out var us) ? $"{us.LastName} {us.FirstName}" : "—"
            }),
            topProjects = topProjects.Select(p => new {
                p.projectId, p.hours,
                title = projDict.TryGetValue(p.projectId, out var pr) ? pr.Title : "—"
            }),
            insights
        });
    }

    // ── Пересчёт engagement ────────────────────────────────────────────────────
    [HttpPost("engagement/{userId}/calculate")]
    public async Task<IActionResult> CalculateEngagement(int userId)
    {
        var currentId = _jwt.GetUserId(User);
        var isAdmin   = User.FindFirstValue(ClaimTypes.Role) == "admin";
        if (currentId != userId && !isAdmin) return Forbid();

        var score = await RecalculateEngagement(userId);
        return Ok(score);
    }

    // ── Helpers ────────────────────────────────────────────────────────────────
    private async Task UpdateStreak(int userId)
    {
        var today = DateOnly.FromDateTime(DateTime.Today);
        var streak = await _db.ActivityStreaks.FirstOrDefaultAsync(s => s.UserId == userId);
        if (streak == null)
        {
            streak = new ActivityStreak { UserId = userId, CurrentStreak = 1, MaxStreak = 1,
                LastActiveDate = today, StreakStart = today, TotalActiveDays = 1, UpdatedAt = DateTime.Now };
            _db.ActivityStreaks.Add(streak);
        }
        else
        {
            var daysSince = streak.LastActiveDate.HasValue ? (today.DayNumber - streak.LastActiveDate.Value.DayNumber) : 999;
            if (daysSince == 0) return; // уже отмечен сегодня
            if (daysSince == 1)
            {
                streak.CurrentStreak++;
                if (streak.CurrentStreak > streak.MaxStreak) streak.MaxStreak = streak.CurrentStreak;
            }
            else
            {
                streak.CurrentStreak = 1;
                streak.StreakStart   = today;
            }
            streak.LastActiveDate = today;
            streak.TotalActiveDays++;
            streak.UpdatedAt = DateTime.Now;
        }

        // Бонусы за серии
        int[] bonusAt = { 7, 14, 30, 60 };
        int[] bonusPts = { 15, 35, 75, 150 };
        for (int i = 0; i < bonusAt.Length; i++)
        {
            if (streak.CurrentStreak == bonusAt[i])
            {
                var up = await _db.UserPoints.FirstOrDefaultAsync(x => x.UserId == userId);
                if (up != null) { up.TotalPoints = (up.TotalPoints ?? 0) + bonusPts[i]; up.UpdatedAt = DateTime.Now; }
                _db.ActivityLogs.Add(new ActivityLog {
                    UserId = userId, ActivityType = "achievement",
                    Title = $"🔥 Серия {bonusAt[i]} дней! Бонус +{bonusPts[i]} баллов",
                    PointsChange = bonusPts[i], CreatedAt = DateTime.Now
                });
                _db.UserNotifications.Add(new UserNotification {
                    UserId = userId, Type = "streak_bonus",
                    Title  = $"🔥 {bonusAt[i]} дней подряд!",
                    Message = $"Вы получаете бонус {bonusPts[i]} баллов за серию активности!",
                    Link = "/hours", IsRead = false, CreatedAt = DateTime.Now
                });
            }
        }
    }

    private async Task ApplyApprovedHours(int userId, decimal hours)
    {
        var up = await _db.UserPoints.FirstOrDefaultAsync(x => x.UserId == userId);
        if (up == null) return;
        up.TotalVolunteerHours = (up.TotalVolunteerHours ?? 0) + hours;
        up.UpdatedAt = DateTime.Now;
    }

    private async Task<object> RecalculateEngagement(int userId)
    {
        var now   = DateTime.Now;
        var month = now.AddDays(-30);

        // Regularity: check-ins in last 30 days vs active project days
        var checkins30 = await _db.DailyCheckins.CountAsync(c => c.UserId == userId && c.CreatedAt >= month);
        var regularity = Math.Min(checkins30 * 100.0 / 20.0, 100); // 20 дней = 100%

        // Task completion
        var totalTasks = await _db.ProjectTasks.CountAsync(t =>
            _db.ProjectAssignments.Any(pa => pa.UserId == userId && pa.ProjectId == t.ProjectId && pa.Status == "approved"));
        var doneTasks = await _db.ProjectTasks.CountAsync(t => t.Status == "done" &&
            _db.ProjectAssignments.Any(pa => pa.UserId == userId && pa.ProjectId == t.ProjectId && pa.Status == "approved"));
        var taskCompletion = totalTasks > 0 ? doneTasks * 100.0 / totalTasks : 0;

        // Chat activity
        var messages30 = await _db.ProjectMessages.CountAsync(m => m.UserId == userId && m.CreatedAt >= month);
        var chatActivity = Math.Min(messages30 * 100.0 / 15.0, 100); // 15 сообщений = 100%

        // Hours
        var approvedHours = await _db.DailyCheckins
            .Where(c => c.UserId == userId && c.Status == "approved" && c.CreatedAt >= month)
            .SumAsync(c => (double)(c.ApprovedHours ?? c.Hours));
        var hoursScore = Math.Min(approvedHours * 100.0 / 20.0, 100); // 20 часов = 100%

        // Thanks received
        var thanks = await _db.UserThanks.CountAsync(t => t.ToUserId == userId);
        var thanksScore = Math.Min(thanks * 100.0 / 10.0, 100);

        // Season participation
        var today      = DateOnly.FromDateTime(DateTime.Today);
        var activeSeason = await _db.ActivitySeasons.FirstOrDefaultAsync(s => s.IsActive && s.EndDate >= today);
        double seasonScore = 0;
        if (activeSeason != null)
        {
            var pts = await _db.SeasonPoints.FirstOrDefaultAsync(sp => sp.SeasonId == activeSeason.Id && sp.UserId == userId);
            seasonScore = pts?.Points > 0 ? 100 : 0;
        }

        var totalScore = regularity * 0.35 + taskCompletion * 0.25 + chatActivity * 0.15
                       + hoursScore * 0.10 + thanksScore * 0.10 + seasonScore * 0.05;

        // Trust score
        var allCheckins = await _db.DailyCheckins.CountAsync(c => c.UserId == userId);
        var approvedCheckins = await _db.DailyCheckins.CountAsync(c => c.UserId == userId && c.Status == "approved");
        var approvedRatio = allCheckins > 0 ? approvedCheckins * 100.0 / allCheckins : 50;
        var achievements  = await _db.UserAchievements.CountAsync(ua => ua.UserId == userId);
        var trustScore    = Math.Min(approvedRatio * 0.7 + achievements * 3 + Math.Min(checkins30 * 2, 20), 100);

        var eng = await _db.EngagementScores.FirstOrDefaultAsync(e => e.UserId == userId);
        if (eng == null)
        {
            eng = new EngagementScore { UserId = userId };
            _db.EngagementScores.Add(eng);
        }
        eng.TotalScore          = (decimal)Math.Round(totalScore, 2);
        eng.RegularityScore     = (decimal)Math.Round(regularity, 2);
        eng.TaskCompletionScore = (decimal)Math.Round(taskCompletion, 2);
        eng.ChatActivityScore   = (decimal)Math.Round(chatActivity, 2);
        eng.HoursScore          = (decimal)Math.Round(hoursScore, 2);
        eng.ThanksScore         = (decimal)Math.Round(thanksScore, 2);
        eng.SeasonScore         = (decimal)Math.Round(seasonScore, 2);
        eng.TrustScore          = (decimal)Math.Round(trustScore, 2);
        eng.LastCalculated      = DateTime.Now;
        await _db.SaveChangesAsync();

        return new {
            totalScore = eng.TotalScore, regularity = eng.RegularityScore,
            taskCompletion = eng.TaskCompletionScore, chatActivity = eng.ChatActivityScore,
            hoursScore = eng.HoursScore, thanksScore = eng.ThanksScore,
            seasonScore = eng.SeasonScore, trustScore = eng.TrustScore
        };
    }

    private static object MapCheckin(DailyCheckin c, bool includeProject = false) => new
    {
        c.Id, date = c.CheckinDate.ToString("dd.MM.yyyy"),
        c.Hours, c.Comment, c.Status, c.ApprovedHours,
        c.MediaPaths, c.AutoApproved, createdAt = c.CreatedAt,
        projectTitle = includeProject ? c.Project?.Title : null,
        projectId    = c.ProjectId
    };

    private static List<string> GenerateAdminInsights(double total, double month, int pending, int auto, int allCount)
    {
        var list = new List<string>();
        if (month > 100)  list.Add($"✅ За месяц отработано {month:F1} ч. — отличный показатель вовлечённости.");
        else if (month > 0) list.Add($"📊 За месяц зафиксировано {month:F1} ч. Есть потенциал роста активности.");
        else list.Add("⚠️ В этом месяце отметок участия не зафиксировано.");
        if (pending > 10) list.Add($"⏳ {pending} отметок ожидают подтверждения — рекомендуется проверить.");
        if (allCount > 0) list.Add($"🤖 {Math.Round(auto * 100.0 / allCount, 0)}% отметок подтверждены автоматически (высокий рейтинг доверия).");
        list.Add($"📈 Суммарно подтверждено {total:F0} волонтёрских часов с начала работы системы.");
        return list;
    }

    public record CheckinRequest(int ProjectId, decimal Hours, string? Comment);
    public record ReviewRequest(string Action, decimal? Hours);
    public record AwardRequest(int ProjectId, int UserId, decimal Hours, string? Comment);
}
