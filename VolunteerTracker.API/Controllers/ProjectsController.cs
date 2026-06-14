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
public class ProjectsController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService _jwt;

    public ProjectsController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet("available")]
    public async Task<IActionResult> GetAvailable()
    {
        var userId = _jwt.GetUserId(User);
        var today = DateOnly.FromDateTime(DateTime.Now);

        var projects = await _db.Projects
            .Where(p => p.Status == "open" && p.EndDate >= today)
            .Include(p => p.Leader)
            .OrderBy(p => p.EndDate)
            .ToListAsync();

        var userRequests = await _db.ProjectAssignments
            .Where(pa => pa.UserId == userId)
            .ToDictionaryAsync(pa => pa.ProjectId, pa => pa.Status ?? "approved");

        var participantCounts = await _db.ProjectAssignments
            .Where(pa => pa.Status == "approved" || pa.Status == null)
            .GroupBy(pa => pa.ProjectId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count);

        var result = projects.Select(p => new
        {
            p.Id,
            p.Title,
            shortDescription = p.ShortDescription ?? (p.Description != null && p.Description.Length > 100 ? p.Description[..100] + "..." : p.Description),
            p.Description,
            endDate = p.EndDate.ToString("dd.MM.yyyy"),
            maxPoints = p.MaxPoints ?? 100,
            status = GetStatusText(p),
            statusColor = GetStatusColor(p),
            canSendRequest = !userRequests.ContainsKey(p.Id) && p.LeaderId != userId,
            requestStatus = userRequests.GetValueOrDefault(p.Id),
            isLeader = p.LeaderId == userId,
            participantsCount = participantCounts.GetValueOrDefault(p.Id, 0),
            leaderId = p.LeaderId,
            leaderName = $"{p.Leader.LastName} {p.Leader.FirstName}"
        });

        return Ok(result);
    }

    [HttpGet("my")]
    public async Task<IActionResult> GetMy([FromQuery] int page = 1, [FromQuery] int pageSize = 10)
    {
        var userId  = _jwt.GetUserId(User);
        var role    = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;
        var isAdmin = role == "admin";

        var assignments = await _db.ProjectAssignments
            .Where(pa => pa.UserId == userId)
            .Include(pa => pa.Project).ThenInclude(p => p.Leader)
            .ToListAsync();

        var result = new List<(DateTime sortKey, object item)>();

        foreach (var pa in assignments)
        {
            var p = pa.Project;
            if (p == null) continue;
            var participants = await GetParticipants(p.Id);

            result.Add((p.CreatedAt ?? DateTime.MinValue, new
            {
                p.Id, p.Title,
                shortDescription = p.ShortDescription ?? (p.Description != null && p.Description.Length > 100 ? p.Description[..100] + "..." : p.Description),
                endDate = p.EndDate.ToString("dd.MM.yyyy"),
                maxPoints = p.MaxPoints ?? 100,
                pointsEarned = pa.PointsEarned ?? 0,
                status = GetStatusText(p), statusColor = GetStatusColor(p),
                isLeader = p.LeaderId == userId,
                requestStatus = pa.Status ?? "approved",
                progressPercent = p.MaxPoints > 0 ? (int)((pa.PointsEarned ?? 0) * 100 / p.MaxPoints) : 0,
                progressText = $"Прогресс: {pa.PointsEarned ?? 0}/{p.MaxPoints ?? 100} баллов",
                participants, leaderId = p.LeaderId,
                leaderName = $"{p.Leader.LastName} {p.Leader.FirstName}",
                p.Address, p.Latitude, p.Longitude, p.TotalHoursEstimate, p.MaxHoursPerDay,
                canCloseProject = isAdmin, canManageParticipants = isAdmin || p.LeaderId == userId
            }));
        }

        if (isAdmin)
        {
            var processedIds = assignments.Select(a => a.ProjectId).ToHashSet();
            var allProjects = await _db.Projects
                .Where(p => !processedIds.Contains(p.Id))
                .Include(p => p.Leader)
                .ToListAsync();

            foreach (var p in allProjects)
            {
                var participants = await GetParticipants(p.Id);
                result.Add((p.CreatedAt ?? DateTime.MinValue, new
                {
                    p.Id, p.Title,
                    shortDescription = p.ShortDescription ?? (p.Description != null && p.Description.Length > 100 ? p.Description[..100] + "..." : p.Description),
                    endDate = p.EndDate.ToString("dd.MM.yyyy"),
                    maxPoints = p.MaxPoints ?? 100,
                    pointsEarned = 0,
                    status = GetStatusText(p), statusColor = GetStatusColor(p),
                    isLeader = p.LeaderId == userId,
                    requestStatus = (string?)null,
                    progressPercent = 0, progressText = "",
                    participants, leaderId = p.LeaderId,
                    leaderName = $"{p.Leader.LastName} {p.Leader.FirstName}",
                    p.Address, p.Latitude, p.Longitude, p.TotalHoursEstimate, p.MaxHoursPerDay,
                    canCloseProject = true, canManageParticipants = true
                }));
            }
        }

        var sorted = result.OrderByDescending(x => x.sortKey).Select(x => x.item).ToList();
        var total  = sorted.Count;
        var items  = sorted.Skip((page - 1) * pageSize).Take(pageSize).ToList();

        return Ok(new { total, page, pageSize, items });
    }

    [HttpGet("{id}/participants")]
    public async Task<IActionResult> GetParticipantsList(int id)
    {
        var participants = await GetParticipants(id);
        return Ok(participants);
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateProjectRequest req)
    {
        var userId = _jwt.GetUserId(User);

        var project = new Project
        {
            Title = req.Title,
            ShortDescription = req.ShortDescription,
            Description = req.Description,
            LeaderId = userId,
            StartDate = DateOnly.FromDateTime(req.StartDate),
            EndDate = DateOnly.FromDateTime(req.EndDate),
            MaxPoints       = req.MaxPoints,
            Category        = req.Category,
            MaxParticipants = req.MaxParticipants,
            Latitude             = req.Latitude,
            Longitude            = req.Longitude,
            Address              = req.Address,
            TotalHoursEstimate   = req.TotalHoursEstimate,
            MaxHoursPerDay       = req.MaxHoursPerDay,
            ProjectFormat        = req.ProjectFormat ?? "mixed",
            RequiresDailyCheckin = req.RequiresDailyCheckin ?? false,
            GeoRadius            = req.GeoRadius ?? 500,
            KanbanColumn         = "planning",
            Status          = "open",
            CreatedAt = DateTime.Now,
            UpdatedAt = DateTime.Now
        };
        _db.Projects.Add(project);
        await _db.SaveChangesAsync();

        _db.ProjectAssignments.Add(new ProjectAssignment
        {
            ProjectId = project.Id,
            UserId = userId,
            JoinedAt = DateTime.Now,
            Status = "approved"
        });
        await _db.SaveChangesAsync();

        return Ok(new { project.Id, project.Title });
    }

    [HttpPost("{id}/join")]
    public async Task<IActionResult> Join(int id)
    {
        var userId = _jwt.GetUserId(User);

        if (await _db.ProjectAssignments.AnyAsync(pa => pa.ProjectId == id && pa.UserId == userId))
            return BadRequest(new { message = "Вы уже в этом проекте" });

        _db.ProjectAssignments.Add(new ProjectAssignment
        {
            ProjectId = id,
            UserId = userId,
            JoinedAt = DateTime.Now,
            Status = "pending"
        });
        await _db.SaveChangesAsync();
        return Ok(new { message = "Заявка отправлена" });
    }

    [HttpPost("{id}/close")]
    public async Task<IActionResult> Close(int id)
    {
        var role = User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value;
        if (role != "admin") return Forbid();

        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound();
        if (project.Status == "closed") return BadRequest(new { message = "Проект уже закрыт" });

        project.Status = "closed";
        project.CompletedAt = DateTime.Now;

        var assignments = await _db.ProjectAssignments
            .Where(pa => pa.ProjectId == id && (pa.Status == "approved" || pa.Status == null))
            .ToListAsync();

        foreach (var pa in assignments)
        {
            pa.PointsEarned = project.MaxPoints;
            var userPoints = await _db.UserPoints.FirstOrDefaultAsync(up => up.UserId == pa.UserId);
            if (userPoints == null) { userPoints = new UserPoint { UserId = pa.UserId }; _db.UserPoints.Add(userPoints); }
            userPoints.TotalPoints = (userPoints.TotalPoints ?? 0) + project.MaxPoints;
            userPoints.TotalProjectsCompleted = (userPoints.TotalProjectsCompleted ?? 0) + 1;

            _db.ActivityLogs.Add(new ActivityLog
            {
                UserId = pa.UserId,
                ActivityType = "project_completed",
                Title = $"Проект \"{project.Title}\" завершён",
                PointsChange = project.MaxPoints,
                CreatedAt = DateTime.Now
            });
        }

        await _db.SaveChangesAsync();

        // Начисляем сезонные очки всем участникам
        foreach (var pa in assignments)
            await SeasonsController.AddSeasonPoints(_db, pa.UserId, project.MaxPoints ?? 0);

        return Ok(new { message = "Проект закрыт" });
    }

    [HttpPut("assignments/{assignmentId}/accept")]
    public async Task<IActionResult> AcceptUser(int assignmentId)
    {
        var assignment = await _db.ProjectAssignments.FindAsync(assignmentId);
        if (assignment == null) return NotFound();
        assignment.Status = "approved";
        await _db.SaveChangesAsync();
        return Ok(new { message = "Принят" });
    }

    [HttpDelete("assignments/{assignmentId}")]
    public async Task<IActionResult> RemoveUser(int assignmentId)
    {
        var assignment = await _db.ProjectAssignments.FindAsync(assignmentId);
        if (assignment == null) return NotFound();
        _db.ProjectAssignments.Remove(assignment);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Удалён" });
    }

    private async Task<List<object>> GetParticipants(int projectId)
    {
        var list = await _db.ProjectAssignments
            .Where(pa => pa.ProjectId == projectId)
            .Include(pa => pa.User)
            .OrderByDescending(pa => pa.Status == "pending")
            .ThenBy(pa => pa.JoinedAt)
            .ToListAsync();

        return list.Select(pa => (object)new
        {
            assignmentId = pa.Id,
            userId = pa.User.Id,
            fullName = $"{pa.User.LastName} {pa.User.FirstName}",
            initials = pa.User.FirstName != null && pa.User.LastName != null
                ? $"{pa.User.FirstName[0]}{pa.User.LastName[0]}".ToUpper() : "??",
            pointsEarned = pa.PointsEarned ?? 0,
            joinedAt = pa.JoinedAt,
            status = pa.Status ?? "approved"
        }).ToList();
    }

    private static string GetStatusText(Project p)
    {
        var today = DateOnly.FromDateTime(DateTime.Now);
        if (p.Status == "closed") return "Закрыт";
        if (p.Status == "open" && p.EndDate >= today) return "Открыт";
        if (p.EndDate < today) return "Просрочен";
        return p.Status ?? "Черновик";
    }

    private static string GetStatusColor(Project p)
    {
        var today = DateOnly.FromDateTime(DateTime.Now);
        if (p.Status == "closed") return "#5F6368";
        if (p.Status == "open" && p.EndDate >= today) return "#34A853";
        if (p.EndDate < today) return "#EA4335";
        return "#FB8C00";
    }

    // ── Exchange (Биржа проектов) ──────────────────────────────────────────────
    [HttpGet("exchange")]
    public async Task<IActionResult> GetExchange(
        [FromQuery] string? category,
        [FromQuery] int? minPoints,
        [FromQuery] int? maxPoints,
        [FromQuery] string? sort)
    {
        var userId = _jwt.GetUserId(User);
        var today  = DateOnly.FromDateTime(DateTime.Now);
        var soon   = today.AddDays(3);

        var query = _db.Projects
            .Where(p => p.Status == "open" && p.EndDate >= today)
            .Include(p => p.Leader)
            .AsQueryable();

        if (!string.IsNullOrWhiteSpace(category)) query = query.Where(p => p.Category == category);
        if (minPoints.HasValue) query = query.Where(p => p.MaxPoints >= minPoints);
        if (maxPoints.HasValue) query = query.Where(p => p.MaxPoints <= maxPoints);

        query = sort switch
        {
            "deadline" => query.OrderBy(p => p.EndDate),
            "points"   => query.OrderByDescending(p => p.MaxPoints),
            "rating"   => query.OrderByDescending(p => p.RatingAvg),
            _          => query.OrderByDescending(p => p.CreatedAt)
        };

        var projects = await query.Take(50).ToListAsync();

        var userRequests = await _db.ProjectAssignments
            .Where(pa => pa.UserId == userId)
            .ToDictionaryAsync(pa => pa.ProjectId, pa => pa.Status);

        var participantCounts = await _db.ProjectAssignments
            .Where(pa => pa.Status == "approved" || pa.Status == null)
            .GroupBy(pa => pa.ProjectId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count);

        var categories = await _db.Projects
            .Where(p => p.Category != null && p.Status == "open")
            .Select(p => p.Category!).Distinct().ToListAsync();

        return Ok(new
        {
            projects = projects.Select(p =>
            {
                var pCount  = participantCounts.GetValueOrDefault(p.Id, 0);
                var reqStatus = userRequests.GetValueOrDefault(p.Id);
                var isFull  = p.MaxParticipants.HasValue && pCount >= p.MaxParticipants.Value;
                var isHot   = p.EndDate <= soon;
                return new
                {
                    p.Id, p.Title,
                    shortDescription = p.ShortDescription ?? (p.Description != null && p.Description.Length > 120 ? p.Description[..120] + "…" : p.Description),
                    endDate   = p.EndDate.ToString("dd.MM.yyyy"),
                    maxPoints = p.MaxPoints ?? 100,
                    p.Category,
                    ratingAvg   = p.RatingAvg,
                    ratingCount = p.RatingCount,
                    participantsCount  = pCount,
                    maxParticipants    = p.MaxParticipants,
                    isFull, isHot,
                    canJoin    = reqStatus == null && !isFull && p.LeaderId != userId,
                    requestStatus = reqStatus,
                    leaderId   = p.LeaderId,
                    leaderName = $"{p.Leader.LastName} {p.Leader.FirstName}",
                    isCurrentUserLeader = p.LeaderId == userId
                };
            }),
            categories
        });
    }

    // ── Kanban ─────────────────────────────────────────────────────────────────
    [HttpPut("{id}/kanban")]
    public async Task<IActionResult> UpdateKanban(int id, [FromBody] KanbanRequest req)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound();
        project.KanbanColumn = req.Column;
        await _db.SaveChangesAsync();
        return Ok();
    }

    // ── Rating ─────────────────────────────────────────────────────────────────
    [HttpPost("{id}/rating")]
    public async Task<IActionResult> RateProject(int id, [FromBody] RatingRequest req)
    {
        var userId  = _jwt.GetUserId(User);
        var project = await _db.Projects.FindAsync(id);
        if (project == null || project.Status != "closed") return BadRequest(new { message = "Можно оценивать только завершённые проекты" });

        var participated = await _db.ProjectAssignments
            .AnyAsync(pa => pa.ProjectId == id && pa.UserId == userId && (pa.Status == "approved" || pa.Status == null));
        if (!participated) return Forbid();

        var existing = await _db.ProjectRatings.FirstOrDefaultAsync(r => r.ProjectId == id && r.UserId == userId);
        if (existing != null)
        {
            existing.Rating = req.Rating;
            existing.Review = req.Review;
        }
        else
        {
            _db.ProjectRatings.Add(new ProjectRating { ProjectId = id, UserId = userId, Rating = req.Rating, Review = req.Review, CreatedAt = DateTime.Now });
        }

        await _db.SaveChangesAsync();

        var avg = await _db.ProjectRatings.Where(r => r.ProjectId == id).AverageAsync(r => (double)r.Rating);
        var cnt = await _db.ProjectRatings.CountAsync(r => r.ProjectId == id);
        project.RatingAvg   = (decimal)Math.Round(avg, 2);
        project.RatingCount = cnt;
        await _db.SaveChangesAsync();

        return Ok(new { avg = project.RatingAvg, count = project.RatingCount });
    }

    [HttpGet("{id}/rating")]
    public async Task<IActionResult> GetRatings(int id)
    {
        var userId  = _jwt.GetUserId(User);
        var ratings = await _db.ProjectRatings.Where(r => r.ProjectId == id).Include(r => r.User).ToListAsync();
        var myRating = ratings.FirstOrDefault(r => r.UserId == userId);

        return Ok(new
        {
            ratings = ratings.Select(r => new
            {
                r.Rating, r.Review,
                userName = $"{r.User.LastName} {r.User.FirstName}",
                createdAt = r.CreatedAt
            }),
            myRating = myRating?.Rating,
            avg = ratings.Count > 0 ? Math.Round(ratings.Average(r => (double)r.Rating), 1) : 0,
            count = ratings.Count
        });
    }

    // ── Proof files ────────────────────────────────────────────────────────────
    [HttpPost("{id}/files")]
    [RequestSizeLimit(20_000_000)]
    public async Task<IActionResult> UploadProof(int id, IFormFile file, [FromForm] string? comment)
    {
        var userId  = _jwt.GetUserId(User);
        var isAdmin = User.FindFirstValue(ClaimTypes.Role) == "admin";

        // Только участники проекта (approved) могут загружать доказательства
        if (!isAdmin)
        {
            var project    = await _db.Projects.FindAsync(id);
            var isLeader   = project?.LeaderId == userId;
            var isMember   = await _db.ProjectAssignments.AnyAsync(pa =>
                pa.ProjectId == id && pa.UserId == userId &&
                (pa.Status == "approved" || pa.Status == null));

            if (!isLeader && !isMember)
                return Forbid();
        }

        var ext = Path.GetExtension(file.FileName).ToLower();
        var dir    = Path.Combine(Directory.GetCurrentDirectory(), "wwwroot", "proofs");
        Directory.CreateDirectory(dir);
        var fileName = $"{id}_{userId}_{DateTimeOffset.UtcNow.ToUnixTimeSeconds()}{ext}";
        var path     = Path.Combine(dir, fileName);
        await using var stream = new FileStream(path, FileMode.Create);
        await file.CopyToAsync(stream);

        var pf = new ProjectFile
        {
            ProjectId = id, UserId = userId,
            FileUrl   = $"/proofs/{fileName}",
            FileName  = file.FileName,
            FileType  = file.ContentType,
            Comment   = comment,
            CreatedAt = DateTime.Now
        };
        _db.ProjectFiles.Add(pf);
        await _db.SaveChangesAsync();
        return Ok(new { pf.Id, pf.FileUrl, pf.FileName, pf.Status });
    }

    [HttpGet("{id}/files")]
    public async Task<IActionResult> GetFiles(int id)
    {
        var files = await _db.ProjectFiles.Where(f => f.ProjectId == id)
            .Include(f => f.User)
            .OrderByDescending(f => f.CreatedAt)
            .ToListAsync();

        return Ok(files.Select(f => new
        {
            f.Id, f.FileUrl, f.FileName, f.FileType, f.Comment, f.Status,
            uploaderName = $"{f.User.LastName} {f.User.FirstName}",
            f.CreatedAt
        }));
    }

    [HttpPut("{id}/files/{fileId}/review")]
    public async Task<IActionResult> ReviewFile(int id, int fileId, [FromBody] ReviewRequest req)
    {
        var userId  = _jwt.GetUserId(User);
        var isAdmin = User.FindFirstValue(ClaimTypes.Role) == "admin";

        var project = await _db.Projects.FindAsync(id);
        var isLeader = project?.LeaderId == userId;

        // Администратор — может подтверждать любые доказательства
        // Лидер проекта — только доказательства своего проекта
        if (!isAdmin && !isLeader)
            return Forbid();

        var file = await _db.ProjectFiles.FindAsync(fileId);
        if (file == null || file.ProjectId != id) return NotFound();

        // Лидер НЕ может подтверждать свои собственные файлы
        if (!isAdmin && isLeader && file.UserId == userId)
            return BadRequest(new { message = "Нельзя подтверждать собственные доказательства" });

        file.Status     = req.Approved ? "approved" : "rejected";
        file.ReviewedBy = userId;
        file.ReviewedAt = DateTime.Now;
        await _db.SaveChangesAsync();
        return Ok();
    }

    public record CreateProjectRequest(
        string Title, string? ShortDescription, string? Description,
        DateTime StartDate, DateTime EndDate, int MaxPoints,
        string? Category, int? MaxParticipants,
        decimal? Latitude, decimal? Longitude, string? Address,
        int? TotalHoursEstimate, int? MaxHoursPerDay,
        string? ProjectFormat, bool? RequiresDailyCheckin, int? GeoRadius);
    public record KanbanRequest(string Column);
    public record RatingRequest(int Rating, string? Review);
    public record ReviewRequest(bool Approved);
}
