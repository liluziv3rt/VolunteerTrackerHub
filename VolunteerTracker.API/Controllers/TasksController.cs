using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using System.Security.Claims;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/projects/{projectId}/tasks")]
[Authorize]
public class TasksController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public TasksController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    // ── Helpers ────────────────────────────────────────────────────────────────

    private async Task<(bool isLeader, bool isAdmin, bool isMember)> GetProjectRole(int projectId, int userId)
    {
        var project  = await _db.Projects.FindAsync(projectId);
        var isAdmin  = User.FindFirstValue(ClaimTypes.Role) == "admin";
        var isLeader = project?.LeaderId == userId;
        var isMember = await _db.ProjectAssignments.AnyAsync(pa =>
            pa.ProjectId == projectId && pa.UserId == userId &&
            (pa.Status == "approved" || pa.Status == null));
        return (isLeader, isAdmin, isMember);
    }

    private static DateOnly? ParseDate(string? raw)
    {
        if (string.IsNullOrWhiteSpace(raw)) return null;
        if (DateOnly.TryParseExact(raw, "yyyy-MM-dd", null, System.Globalization.DateTimeStyles.None, out var d1)) return d1;
        if (DateOnly.TryParseExact(raw, "dd.MM.yyyy", null, System.Globalization.DateTimeStyles.None, out var d2)) return d2;
        if (DateTime.TryParse(raw, out var dt)) return DateOnly.FromDateTime(dt);
        return null;
    }

    private static object MapTask(ProjectTask t) => new
    {
        t.Id, t.ProjectId, t.Title, t.Description, t.Status,
        t.AssignedTo, t.PointsValue, t.SortOrder,
        dueDate        = t.DueDate?.ToString("yyyy-MM-dd"),   // ISO — безопасный round-trip
        dueDateDisplay = t.DueDate?.ToString("dd.MM.yyyy"),   // для отображения
        assignedName     = t.AssignedUser != null ? $"{t.AssignedUser.LastName} {t.AssignedUser.FirstName}" : null,
        assignedInitials = t.AssignedUser != null ? $"{t.AssignedUser.FirstName?[0]}{t.AssignedUser.LastName?[0]}".ToUpper() : null,
        checklist = t.ChecklistItems.OrderBy(c => c.SortOrder).Select(c => new { c.Id, c.Text, c.IsDone }),
        createdAt = t.CreatedAt
    };

    // ── GET ────────────────────────────────────────────────────────────────────

    [HttpGet]
    public async Task<IActionResult> GetTasks(int projectId)
    {
        var tasks = await _db.ProjectTasks
            .Where(t => t.ProjectId == projectId)
            .Include(t => t.AssignedUser)
            .Include(t => t.ChecklistItems)
            .OrderBy(t => t.SortOrder).ThenBy(t => t.CreatedAt)
            .ToListAsync();

        return Ok(tasks.Select(t => MapTask(t)));
    }

    // ── CREATE — только лидер / админ ────────────────────────────────────────

    [HttpPost]
    public async Task<IActionResult> CreateTask(int projectId, [FromBody] TaskRequest req)
    {
        var userId = _jwt.GetUserId(User);
        var (isLeader, isAdmin, _) = await GetProjectRole(projectId, userId);

        if (!isLeader && !isAdmin)
            return Forbid(); // 403

        var task = new ProjectTask
        {
            ProjectId   = projectId,
            Title       = req.Title,
            Description = req.Description,
            Status      = "todo",
            AssignedTo  = req.AssignedTo,
            CreatedBy   = userId,
            DueDate     = ParseDate(req.DueDate),
            PointsValue = req.PointsValue,
            CreatedAt   = DateTime.Now,
            UpdatedAt   = DateTime.Now
        };
        _db.ProjectTasks.Add(task);
        await _db.SaveChangesAsync();
        return Ok(MapTask(task));
    }

    // ── UPDATE — лидер/админ меняют всё; участник меняет только свой статус ──

    [HttpPut("{taskId}")]
    public async Task<IActionResult> UpdateTask(int projectId, int taskId, [FromBody] TaskRequest req)
    {
        var userId = _jwt.GetUserId(User);
        var (isLeader, isAdmin, isMember) = await GetProjectRole(projectId, userId);

        if (!isLeader && !isAdmin && !isMember)
            return Forbid();

        var task = await _db.ProjectTasks.FindAsync(taskId);
        if (task == null || task.ProjectId != projectId) return NotFound();

        var wasDone = task.Status == "done";

        if (isLeader || isAdmin)
        {
            // Полное редактирование
            task.Title       = req.Title;
            task.Description = req.Description;
            task.AssignedTo  = req.AssignedTo;
            task.DueDate     = ParseDate(req.DueDate);
            task.PointsValue = req.PointsValue;
        }

        // Статус меняет любой участник
        if (req.Status != null)
            task.Status = req.Status;

        task.UpdatedAt = DateTime.Now;
        await _db.SaveChangesAsync();

        if (!wasDone && task.Status == "done")
            await CompleteDailyTask(userId, "complete_task");

        return Ok(MapTask(task));
    }

    // ── DELETE — только лидер / админ ────────────────────────────────────────

    [HttpDelete("{taskId}")]
    public async Task<IActionResult> DeleteTask(int projectId, int taskId)
    {
        var userId = _jwt.GetUserId(User);
        var (isLeader, isAdmin, _) = await GetProjectRole(projectId, userId);
        if (!isLeader && !isAdmin) return Forbid();

        var task = await _db.ProjectTasks.FindAsync(taskId);
        if (task == null || task.ProjectId != projectId) return NotFound();
        _db.ProjectTasks.Remove(task);
        await _db.SaveChangesAsync();
        return Ok();
    }

    // ── Checklist ──────────────────────────────────────────────────────────────

    [HttpPost("{taskId}/checklist")]
    public async Task<IActionResult> AddChecklist(int projectId, int taskId, [FromBody] ChecklistRequest req)
    {
        var userId = _jwt.GetUserId(User);
        var (isLeader, isAdmin, _) = await GetProjectRole(projectId, userId);
        if (!isLeader && !isAdmin) return Forbid();

        var item = new TaskChecklistItem { TaskId = taskId, Text = req.Text };
        _db.TaskChecklistItems.Add(item);
        await _db.SaveChangesAsync();
        return Ok(new { item.Id, item.Text, item.IsDone });
    }

    [HttpPut("{taskId}/checklist/{itemId}")]
    public async Task<IActionResult> ToggleChecklist(int projectId, int taskId, int itemId)
    {
        var item = await _db.TaskChecklistItems.FindAsync(itemId);
        if (item == null) return NotFound();
        item.IsDone = !item.IsDone;
        await _db.SaveChangesAsync();
        return Ok(new { item.Id, item.IsDone });
    }

    [HttpDelete("{taskId}/checklist/{itemId}")]
    public async Task<IActionResult> DeleteChecklist(int projectId, int taskId, int itemId)
    {
        var userId = _jwt.GetUserId(User);
        var (isLeader, isAdmin, _) = await GetProjectRole(projectId, userId);
        if (!isLeader && !isAdmin) return Forbid();

        var item = await _db.TaskChecklistItems.FindAsync(itemId);
        if (item == null) return NotFound();
        _db.TaskChecklistItems.Remove(item);
        await _db.SaveChangesAsync();
        return Ok();
    }

    // ── Daily task helper ──────────────────────────────────────────────────────

    private async Task CompleteDailyTask(int userId, string type)
    {
        var today   = DateOnly.FromDateTime(DateTime.Today);
        var dailyId = await _db.DailyTasks.Where(d => d.TaskType == type && d.IsActive)
                              .Select(d => d.Id).FirstOrDefaultAsync();
        if (dailyId == 0) return;
        var udt = await _db.UserDailyTasks.FirstOrDefaultAsync(u => u.UserId == userId && u.DailyTaskId == dailyId && u.Date == today);
        if (udt == null) { udt = new UserDailyTask { UserId = userId, DailyTaskId = dailyId, Date = today }; _db.UserDailyTasks.Add(udt); }
        if (!udt.Completed)
        {
            udt.Completed   = true;
            udt.CompletedAt = DateTime.Now;
            var bonus = await _db.DailyTasks.Where(d => d.Id == dailyId).Select(d => d.BonusPoints).FirstAsync();
            var up    = await _db.UserPoints.FirstOrDefaultAsync(u => u.UserId == userId);
            if (up != null) { up.TotalPoints = (up.TotalPoints ?? 0) + bonus; up.UpdatedAt = DateTime.Now; }
            _db.ActivityLogs.Add(new ActivityLog { UserId = userId, ActivityType = "points_earned", Title = "Ежедневное задание выполнено", PointsChange = bonus, CreatedAt = DateTime.Now });
            await _db.SaveChangesAsync();
        }
    }

    // DueDate — string чтобы безопасно принимать "yyyy-MM-dd", "dd.MM.yyyy" и DateTime
    public record TaskRequest(string Title, string? Description, string? Status, int? AssignedTo, string? DueDate, int PointsValue);
    public record ChecklistRequest(string Text);
}
