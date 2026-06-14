using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class CalendarController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService  _jwt;

    public CalendarController(AppDbContext db, JwtService jwt) { _db = db; _jwt = jwt; }

    [HttpGet]
    public async Task<IActionResult> GetEvents([FromQuery] int year, [FromQuery] int month)
    {
        var userId   = _jwt.GetUserId(User);
        var from     = new DateTime(year, month, 1);
        var to       = from.AddMonths(1).AddSeconds(-1);

        // Пользовательские события
        var userEvents = await _db.CalendarEvents
            .Where(e => e.UserId == userId && e.StartDate >= from && e.StartDate <= to)
            .ToListAsync();

        // Дедлайны проектов где участвует пользователь
        var myProjects = await _db.ProjectAssignments
            .Where(pa => pa.UserId == userId && (pa.Status == "approved" || pa.Status == null))
            .Include(pa => pa.Project)
            .Select(pa => pa.Project)
            .Where(p => p.Status != "closed")
            .ToListAsync();

        var myLeadProjects = await _db.Projects
            .Where(p => p.LeaderId == userId && p.Status != "closed")
            .ToListAsync();

        var allProjects = myProjects.Union(myLeadProjects).DistinctBy(p => p.Id).ToList();

        var deadlines = allProjects
            .Where(p => p.EndDate.Year == year && p.EndDate.Month == month)
            .Select(p => new
            {
                id        = $"deadline_{p.Id}",
                title     = $"📅 Дедлайн: {p.Title}",
                startDate = p.EndDate.ToDateTime(TimeOnly.MinValue),
                eventType = "deadline",
                color     = "#EA4335",
                isAllDay  = true,
                projectId = p.Id
            });

        // Задачи с дедлайном
        var taskIds = await _db.ProjectAssignments
            .Where(pa => pa.UserId == userId && (pa.Status == "approved" || pa.Status == null))
            .Select(pa => pa.ProjectId).ToListAsync();

        var tasks = await _db.ProjectTasks
            .Where(t => taskIds.Contains(t.ProjectId) && t.DueDate.HasValue
                && t.DueDate.Value.Year == year && t.DueDate.Value.Month == month
                && t.Status != "done")
            .ToListAsync();

        var taskEvents = tasks.Select(t => new
        {
            id        = $"task_{t.Id}",
            title     = $"✅ {t.Title}",
            startDate = t.DueDate!.Value.ToDateTime(TimeOnly.MinValue),
            eventType = "task",
            color     = "#1A73E8",
            isAllDay  = true,
            projectId = t.ProjectId
        });

        var userEventsDto = userEvents.Select(e => new
        {
            id        = $"event_{e.Id}",
            e.Title,
            startDate = e.StartDate,
            eventType = e.EventType,
            color     = e.Color ?? "#1A73E8",
            isAllDay  = e.IsAllDay,
            projectId = e.ProjectId,
            e.Description
        });

        return Ok(new
        {
            events = userEventsDto.Cast<object>()
                .Concat(deadlines.Cast<object>())
                .Concat(taskEvents.Cast<object>())
                .OrderBy(e => ((dynamic)e).startDate)
        });
    }

    [HttpPost]
    public async Task<IActionResult> CreateEvent([FromBody] CreateEventRequest req)
    {
        var userId = _jwt.GetUserId(User);
        var ev = new CalendarEvent
        {
            UserId      = userId,
            Title       = req.Title,
            Description = req.Description,
            EventType   = req.EventType ?? "event",
            StartDate   = req.StartDate,
            EndDate     = req.EndDate,
            Color       = req.Color ?? "#1A73E8",
            IsAllDay    = req.IsAllDay,
            CreatedAt   = DateTime.Now
        };
        _db.CalendarEvents.Add(ev);
        await _db.SaveChangesAsync();
        return Ok(new { ev.Id, ev.Title, ev.StartDate, ev.EventType, ev.Color });
    }

    [HttpDelete("{id}")]
    public async Task<IActionResult> DeleteEvent(int id)
    {
        var userId = _jwt.GetUserId(User);
        var ev = await _db.CalendarEvents.FindAsync(id);
        if (ev == null || ev.UserId != userId) return NotFound();
        _db.CalendarEvents.Remove(ev);
        await _db.SaveChangesAsync();
        return Ok();
    }

    public record CreateEventRequest(string Title, string? Description, string? EventType, DateTime StartDate, DateTime? EndDate, string? Color, bool IsAllDay);
}
