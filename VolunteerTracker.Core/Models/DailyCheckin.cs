namespace VolunteerTracker.Core.Models;

public class DailyCheckin
{
    public int         Id            { get; set; }
    public int         UserId        { get; set; }
    public int         ProjectId     { get; set; }
    public DateOnly    CheckinDate   { get; set; }
    public decimal     Hours         { get; set; }
    public string?     Comment       { get; set; }
    public decimal?    Latitude      { get; set; }
    public decimal?    Longitude     { get; set; }
    public decimal?    GeoDistance   { get; set; }
    public bool?       GeoVerified   { get; set; }
    public string      Status        { get; set; } = "pending"; // pending|approved|rejected
    public int?        ReviewedBy    { get; set; }
    public DateTime?   ReviewedAt    { get; set; }
    public decimal?    ApprovedHours { get; set; }
    public string?     MediaPaths    { get; set; } // JSON
    public bool?       AutoApproved  { get; set; }
    public DateTime?   CreatedAt     { get; set; }

    public virtual User    User    { get; set; } = null!;
    public virtual Project Project { get; set; } = null!;
    public virtual User?   Reviewer { get; set; }
}
