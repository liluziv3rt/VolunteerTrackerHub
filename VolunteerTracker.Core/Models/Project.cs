using System;
using System.Collections.Generic;

namespace VolunteerTracker.Core.Models;

public partial class Project
{
    public int Id { get; set; }
    public string Title { get; set; } = null!;
    public string? Description { get; set; }
    public string? ShortDescription { get; set; }
    public int LeaderId { get; set; }
    public DateOnly StartDate { get; set; }
    public DateOnly EndDate { get; set; }
    public DateOnly? RegistrationDeadline { get; set; }
    public int? MaxPoints { get; set; }
    public int? PointsPerHour { get; set; }
    public string? Status { get; set; }
    public string? Category { get; set; }
    public DateTime? CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public DateTime? CompletedAt { get; set; }

    public int? MaxParticipants { get; set; }
    public string KanbanColumn { get; set; } = "planning";
    public decimal? Latitude { get; set; }
    public decimal? Longitude { get; set; }
    public string? Address { get; set; }
    public decimal? RatingAvg { get; set; }
    public int? RatingCount { get; set; }
    public int?     TotalHoursEstimate   { get; set; }
    public int?     MaxHoursPerDay       { get; set; }
    public string?  ProjectFormat        { get; set; }
    public bool?    RequiresDailyCheckin { get; set; }
    public int?     GeoRadius            { get; set; }

    public virtual User Leader { get; set; } = null!;
    public virtual ICollection<ProjectAssignment> ProjectAssignments { get; set; } = new List<ProjectAssignment>();
    public virtual ICollection<VolunteerHour>     VolunteerHours      { get; set; } = new List<VolunteerHour>();
    public virtual ICollection<ProjectTask>       Tasks               { get; set; } = new List<ProjectTask>();
    public virtual ICollection<ProjectMessage>    Messages            { get; set; } = new List<ProjectMessage>();
    public virtual ICollection<ProjectFile>       Files               { get; set; } = new List<ProjectFile>();
    public virtual ICollection<ProjectRating>     Ratings             { get; set; } = new List<ProjectRating>();
    public virtual ICollection<ProjectSkill>     ProjectSkills       { get; set; } = new List<ProjectSkill>();
    public virtual ICollection<CalendarEvent>    CalendarEvents      { get; set; } = new List<CalendarEvent>();
}
