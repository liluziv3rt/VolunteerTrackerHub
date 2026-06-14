using System;

namespace VolunteerTracker.Core.Models;

public partial class SyncLog
{
    public int Id { get; set; }
    public string IntegrationName { get; set; } = null!;
    public string SyncType { get; set; } = null!;
    public string Status { get; set; } = null!;
    public int? RecordsProcessed { get; set; }
    public int? RecordsFailed { get; set; }
    public string? ErrorMessage { get; set; }
    public DateTime? StartedAt { get; set; }
    public DateTime? CompletedAt { get; set; }
}
