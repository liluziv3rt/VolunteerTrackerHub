using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize(Roles = "admin")]
public class AdminController : ControllerBase
{
    private readonly AppDbContext _db;

    public AdminController(AppDbContext db) => _db = db;

    [HttpGet("users")]
    public async Task<IActionResult> GetUsers([FromQuery] string? search)
    {
        var query = _db.Users.AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(u => u.FirstName.Contains(search) || u.LastName.Contains(search)
                                  || u.Email.Contains(search)
                                  || (u.GroupName != null && u.GroupName.Contains(search)));

        var users = await query.OrderBy(u => u.LastName).ThenBy(u => u.FirstName).ToListAsync();
        var points = await _db.UserPoints.ToDictionaryAsync(p => p.UserId);

        return Ok(users.Select(u => new
        {
            u.Id,
            fullName = $"{u.LastName} {u.FirstName}",
            u.FirstName,
            u.LastName,
            u.Email,
            groupName = u.GroupName ?? "",
            u.Role,
            isActive = u.IsActive ?? true,
            initials = u.FirstName != null && u.LastName != null
                ? $"{u.FirstName[0]}{u.LastName[0]}".ToUpper() : "??",
            totalPoints = points.GetValueOrDefault(u.Id)?.TotalPoints ?? 0,
            completedProjects = points.GetValueOrDefault(u.Id)?.TotalProjectsCompleted ?? 0,
            totalVolunteerHours = (double)(points.GetValueOrDefault(u.Id)?.TotalVolunteerHours ?? 0)
        }));
    }

    [HttpPut("users")]
    public async Task<IActionResult> SaveUsers([FromBody] List<SaveUserRequest> requests)
    {
        foreach (var req in requests)
        {
            var user = await _db.Users.FindAsync(req.Id);
            if (user == null) continue;

            if (!string.IsNullOrWhiteSpace(req.FirstName)) user.FirstName = req.FirstName.Trim();
            if (!string.IsNullOrWhiteSpace(req.LastName))  user.LastName  = req.LastName.Trim();
            user.Role      = req.Role;
            user.GroupName = string.IsNullOrWhiteSpace(req.GroupName) ? null : req.GroupName.Trim();
            user.IsActive  = req.IsActive;

            var userPoints = await _db.UserPoints.FirstOrDefaultAsync(p => p.UserId == req.Id);
            if (userPoints == null)
            {
                userPoints = new UserPoint { UserId = req.Id };
                _db.UserPoints.Add(userPoints);
            }
            userPoints.TotalPoints             = req.TotalPoints;
            userPoints.TotalProjectsCompleted  = req.CompletedProjects;
            userPoints.TotalVolunteerHours     = (decimal)req.TotalVolunteerHours;
            userPoints.UpdatedAt               = DateTime.Now;
        }
        await _db.SaveChangesAsync();
        return Ok(new { message = "Сохранено" });
    }

    [HttpGet("projects")]
    public async Task<IActionResult> GetProjects([FromQuery] string? search)
    {
        var query = _db.Projects.Include(p => p.Leader).AsQueryable();
        if (!string.IsNullOrWhiteSpace(search))
            query = query.Where(p => p.Title.Contains(search)
                                  || (p.Category != null && p.Category.Contains(search))
                                  || (p.Description != null && p.Description.Contains(search)));

        var projects = await query.OrderByDescending(p => p.CreatedAt).ToListAsync();

        var participantCounts = await _db.ProjectAssignments
            .Where(pa => pa.Status == "approved" || pa.Status == null)
            .GroupBy(pa => pa.ProjectId)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(x => x.Key, x => x.Count);

        return Ok(projects.Select(p => new
        {
            p.Id,
            p.Title,
            shortDescription = p.ShortDescription ?? "",
            description = p.Description ?? "",
            category = p.Category ?? "",
            status = p.Status ?? "open",
            maxPoints = p.MaxPoints ?? 100,
            endDate = p.EndDate.ToDateTime(TimeOnly.MinValue),
            startDate = p.StartDate.ToDateTime(TimeOnly.MinValue),
            leaderId = p.LeaderId,
            leaderName = p.Leader != null ? $"{p.Leader.LastName} {p.Leader.FirstName}" : "—",
            participantsCount = participantCounts.GetValueOrDefault(p.Id, 0),
            createdAt = p.CreatedAt
        }));
    }

    [HttpPut("projects")]
    public async Task<IActionResult> SaveProjects([FromBody] List<SaveProjectRequest> requests)
    {
        foreach (var req in requests)
        {
            var project = await _db.Projects.FindAsync(req.Id);
            if (project == null) continue;
            project.Title            = req.Title;
            project.ShortDescription = string.IsNullOrWhiteSpace(req.ShortDescription) ? null : req.ShortDescription;
            project.Description      = string.IsNullOrWhiteSpace(req.Description)      ? null : req.Description;
            project.Category         = req.Category;
            project.Status           = req.Status;
            project.MaxPoints        = req.MaxPoints;
            project.EndDate          = DateOnly.FromDateTime(req.EndDate);
            if (req.StartDate.HasValue && req.StartDate.Value != default)
                project.StartDate = DateOnly.FromDateTime(req.StartDate.Value);
            if (req.LeaderId.HasValue && await _db.Users.AnyAsync(u => u.Id == req.LeaderId.Value))
                project.LeaderId = req.LeaderId.Value;
            project.UpdatedAt = DateTime.Now;
        }
        await _db.SaveChangesAsync();
        return Ok(new { message = "Сохранено" });
    }

    [HttpDelete("projects/{id}")]
    public async Task<IActionResult> DeleteProject(int id)
    {
        var project = await _db.Projects.FindAsync(id);
        if (project == null) return NotFound();
        _db.Projects.Remove(project);
        await _db.SaveChangesAsync();
        return Ok(new { message = "Проект удалён" });
    }

    public record SaveUserRequest(
        int Id, string Role, string? GroupName, bool IsActive,
        int TotalPoints, int CompletedProjects, double TotalVolunteerHours,
        string? FirstName, string? LastName
    );
    public record SaveProjectRequest(
        int Id, string Title, string? ShortDescription, string? Description,
        string? Category, string Status, int MaxPoints,
        DateTime EndDate, DateTime? StartDate, int? LeaderId
    );
}
