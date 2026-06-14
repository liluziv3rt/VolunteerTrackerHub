using Microsoft.EntityFrameworkCore;

namespace VolunteerTracker.Core.Models;

public partial class AppDbContext : DbContext
{
    public AppDbContext() { }

    public AppDbContext(DbContextOptions<AppDbContext> options) : base(options) { }

    public virtual DbSet<Achievement> Achievements { get; set; }
    public virtual DbSet<ActivityLog> ActivityLogs { get; set; }
    public virtual DbSet<IntegrationSetting> IntegrationSettings { get; set; }
    public virtual DbSet<Project> Projects { get; set; }
    public virtual DbSet<ProjectAssignment> ProjectAssignments { get; set; }
    public virtual DbSet<RefreshToken> RefreshTokens { get; set; }
    public virtual DbSet<Rental> Rentals { get; set; }
    public virtual DbSet<Resource> Resources { get; set; }
    public virtual DbSet<StudentPortfolio> StudentPortfolios { get; set; }
    public virtual DbSet<StudentRanking> StudentRankings { get; set; }
    public virtual DbSet<SyncLog> SyncLogs { get; set; }
    public virtual DbSet<User> Users { get; set; }
    public virtual DbSet<UserAchievement> UserAchievements { get; set; }
    public virtual DbSet<UserPoint> UserPoints { get; set; }
    public virtual DbSet<VolunteerHour>       VolunteerHours       { get; set; }
    public virtual DbSet<ProjectTask>         ProjectTasks         { get; set; }
    public virtual DbSet<TaskChecklistItem>   TaskChecklistItems   { get; set; }
    public virtual DbSet<ProjectMessage>      ProjectMessages      { get; set; }
    public virtual DbSet<ProjectFile>         ProjectFiles         { get; set; }
    public virtual DbSet<ProjectRating>       ProjectRatings       { get; set; }
    public virtual DbSet<DailyTask>           DailyTasks           { get; set; }
    public virtual DbSet<UserDailyTask>       UserDailyTasks       { get; set; }
    public virtual DbSet<Skill>               Skills               { get; set; }
    public virtual DbSet<ProjectSkill>        ProjectSkills        { get; set; }
    public virtual DbSet<UserSkill>           UserSkills           { get; set; }
    public virtual DbSet<ActivitySeason>      ActivitySeasons      { get; set; }
    public virtual DbSet<SeasonPoint>         SeasonPoints         { get; set; }
    public virtual DbSet<CalendarEvent>       CalendarEvents       { get; set; }
    public virtual DbSet<UserThanks>          UserThanks           { get; set; }
    public virtual DbSet<DailyCheckin>        DailyCheckins        { get; set; }
    public virtual DbSet<EngagementScore>     EngagementScores     { get; set; }
    public virtual DbSet<ActivityStreak>      ActivityStreaks       { get; set; }
    public virtual DbSet<UserNotification>    UserNotifications    { get; set; }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<Achievement>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("achievements_pkey");
            entity.ToTable("achievements");
            entity.HasIndex(e => new { e.TriggerType, e.ThresholdValue }, "idx_achievements_trigger");
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.BadgeColor).HasMaxLength(20).HasColumnName("badge_color");
            entity.Property(e => e.BadgeIcon).HasMaxLength(255).HasColumnName("badge_icon");
            entity.Property(e => e.BonusPoints).HasDefaultValue(0).HasColumnName("bonus_points");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.Description).HasColumnName("description");
            entity.Property(e => e.Name).HasMaxLength(255).HasColumnName("name");
            entity.Property(e => e.Rarity).HasMaxLength(50).HasDefaultValueSql("'common'::character varying").HasColumnName("rarity");
            entity.Property(e => e.ThresholdValue).HasColumnName("threshold_value");
            entity.Property(e => e.TriggerType).HasMaxLength(50).HasColumnName("trigger_type");
        });

        modelBuilder.Entity<ActivityLog>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("activity_log_pkey");
            entity.ToTable("activity_log");
            entity.HasIndex(e => e.CreatedAt, "idx_activity_log_date");
            entity.HasIndex(e => e.ActivityType, "idx_activity_log_type");
            entity.HasIndex(e => e.UserId, "idx_activity_log_user");
            entity.HasIndex(e => new { e.UserId, e.CreatedAt }, "idx_activity_log_user_date").IsDescending(false, true);
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.ActivityType).HasMaxLength(50).HasColumnName("activity_type");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.Description).HasColumnName("description");
            entity.Property(e => e.HoursChange).HasPrecision(5, 2).HasColumnName("hours_change");
            entity.Property(e => e.PointsChange).HasDefaultValue(0).HasColumnName("points_change");
            entity.Property(e => e.ReferenceId).HasColumnName("reference_id");
            entity.Property(e => e.Title).HasMaxLength(255).HasColumnName("title");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.HasOne(d => d.User).WithMany(p => p.ActivityLogs).HasForeignKey(d => d.UserId).HasConstraintName("activity_log_user_id_fkey");
        });

        modelBuilder.Entity<IntegrationSetting>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("integration_settings_pkey");
            entity.ToTable("integration_settings");
            entity.HasIndex(e => e.IntegrationName, "idx_integration_name");
            entity.HasIndex(e => e.IntegrationName, "integration_settings_integration_name_key").IsUnique();
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.IntegrationName).HasMaxLength(100).HasColumnName("integration_name");
            entity.Property(e => e.IsEnabled).HasDefaultValue(false).HasColumnName("is_enabled");
            entity.Property(e => e.LastSyncAt).HasColumnType("timestamp without time zone").HasColumnName("last_sync_at");
            entity.Property(e => e.LastSyncError).HasColumnName("last_sync_error");
            entity.Property(e => e.LastSyncStatus).HasMaxLength(50).HasColumnName("last_sync_status");
            entity.Property(e => e.Settings).HasColumnType("jsonb").HasColumnName("settings");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("updated_at");
        });

        modelBuilder.Entity<Project>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("projects_pkey");
            entity.ToTable("projects");
            entity.HasIndex(e => e.Category, "idx_projects_category");
            entity.HasIndex(e => new { e.StartDate, e.EndDate }, "idx_projects_dates");
            entity.HasIndex(e => e.LeaderId, "idx_projects_leader");
            entity.HasIndex(e => e.Status, "idx_projects_status");
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.Category).HasMaxLength(100).HasColumnName("category");
            entity.Property(e => e.CompletedAt).HasColumnType("timestamp without time zone").HasColumnName("completed_at");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.Description).HasColumnName("description");
            entity.Property(e => e.EndDate).HasColumnName("end_date");
            entity.Property(e => e.LeaderId).HasColumnName("leader_id");
            entity.Property(e => e.MaxPoints).HasDefaultValue(100).HasColumnName("max_points");
            entity.Property(e => e.PointsPerHour).HasDefaultValue(10).HasColumnName("points_per_hour");
            entity.Property(e => e.RegistrationDeadline).HasColumnName("registration_deadline");
            entity.Property(e => e.ShortDescription).HasMaxLength(500).HasColumnName("short_description");
            entity.Property(e => e.StartDate).HasColumnName("start_date");
            entity.Property(e => e.Status).HasMaxLength(50).HasDefaultValueSql("'draft'::character varying").HasColumnName("status");
            entity.Property(e => e.Title).HasMaxLength(255).HasColumnName("title");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("updated_at");
            entity.HasOne(d => d.Leader).WithMany(p => p.Projects).HasForeignKey(d => d.LeaderId).OnDelete(DeleteBehavior.Restrict).HasConstraintName("projects_leader_id_fkey");
        });

        modelBuilder.Entity<ProjectAssignment>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("project_assignments_pkey");
            entity.ToTable("project_assignments");
            entity.HasIndex(e => e.ProjectId, "idx_project_assignments_project");
            entity.HasIndex(e => e.Status, "idx_project_assignments_status");
            entity.HasIndex(e => e.UserId, "idx_project_assignments_user");
            entity.HasIndex(e => new { e.ProjectId, e.UserId }, "project_assignments_project_id_user_id_key").IsUnique();
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CompletedAt).HasColumnType("timestamp without time zone").HasColumnName("completed_at");
            entity.Property(e => e.JoinedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("joined_at");
            entity.Property(e => e.PointsEarned).HasDefaultValue(0).HasColumnName("points_earned");
            entity.Property(e => e.ProjectId).HasColumnName("project_id");
            entity.Property(e => e.RequestStatus).HasMaxLength(50).HasDefaultValueSql("'pending'::character varying").HasColumnName("request_status");
            entity.Property(e => e.RoleInProject).HasMaxLength(100).HasColumnName("role_in_project");
            entity.Property(e => e.Status).HasMaxLength(50).HasDefaultValueSql("'pending'::character varying").HasColumnName("status");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.HasOne(d => d.Project).WithMany(p => p.ProjectAssignments).HasForeignKey(d => d.ProjectId).HasConstraintName("project_assignments_project_id_fkey");
            entity.HasOne(d => d.User).WithMany(p => p.ProjectAssignments).HasForeignKey(d => d.UserId).HasConstraintName("project_assignments_user_id_fkey");
        });

        modelBuilder.Entity<RefreshToken>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("refresh_tokens_pkey");
            entity.ToTable("refresh_tokens");
            entity.HasIndex(e => e.Token, "idx_refresh_tokens_token");
            entity.HasIndex(e => e.UserId, "idx_refresh_tokens_user");
            entity.HasIndex(e => e.Token, "refresh_tokens_token_key").IsUnique();
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.ExpiresAt).HasColumnType("timestamp without time zone").HasColumnName("expires_at");
            entity.Property(e => e.Revoked).HasDefaultValue(false).HasColumnName("revoked");
            entity.Property(e => e.Token).HasMaxLength(512).HasColumnName("token");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.HasOne(d => d.User).WithMany(p => p.RefreshTokens).HasForeignKey(d => d.UserId).HasConstraintName("refresh_tokens_user_id_fkey");
        });

        modelBuilder.Entity<Rental>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("rentals_pkey");
            entity.ToTable("rentals");
            entity.HasIndex(e => new { e.UserId, e.ResourceId, e.Status }, "idx_rentals_active").HasFilter("((status)::text = 'active'::text)");
            entity.HasIndex(e => e.ResourceId, "idx_rentals_resource");
            entity.HasIndex(e => e.Status, "idx_rentals_status");
            entity.HasIndex(e => e.UserId, "idx_rentals_user");
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.DurationMinutes).HasColumnName("duration_minutes");
            entity.Property(e => e.EndTime).HasColumnType("timestamp without time zone").HasColumnName("end_time");
            entity.Property(e => e.ResourceId).HasColumnName("resource_id");
            entity.Property(e => e.StartTime).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("start_time");
            entity.Property(e => e.Status).HasMaxLength(50).HasDefaultValueSql("'active'::character varying").HasColumnName("status");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.HasOne(d => d.Resource).WithMany(p => p.Rentals).HasForeignKey(d => d.ResourceId).HasConstraintName("rentals_resource_id_fkey");
            entity.HasOne(d => d.User).WithMany(p => p.Rentals).HasForeignKey(d => d.UserId).HasConstraintName("rentals_user_id_fkey");
        });

        modelBuilder.Entity<Resource>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("resources_pkey");
            entity.ToTable("resources");
            entity.HasIndex(e => e.IsAvailable, "idx_resources_available");
            entity.HasIndex(e => e.Type, "idx_resources_type");
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.Description).HasColumnName("description");
            entity.Property(e => e.IsAvailable).HasDefaultValue(true).HasColumnName("is_available");
            entity.Property(e => e.Location).HasMaxLength(255).HasColumnName("location");
            entity.Property(e => e.Name).HasMaxLength(255).HasColumnName("name");
            entity.Property(e => e.SerialNumber).HasMaxLength(100).HasColumnName("serial_number");
            entity.Property(e => e.Type).HasMaxLength(100).HasColumnName("type");
        });

        modelBuilder.Entity<StudentPortfolio>(entity =>
        {
            entity.HasNoKey().ToView("student_portfolio");
            entity.Property(e => e.ActivityType).HasMaxLength(50).HasColumnName("activity_type");
            entity.Property(e => e.CreatedAt).HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.Description).HasColumnName("description");
            entity.Property(e => e.FirstName).HasMaxLength(100).HasColumnName("first_name");
            entity.Property(e => e.GroupName).HasMaxLength(50).HasColumnName("group_name");
            entity.Property(e => e.HoursChange).HasPrecision(5, 2).HasColumnName("hours_change");
            entity.Property(e => e.LastName).HasMaxLength(100).HasColumnName("last_name");
            entity.Property(e => e.PointsChange).HasColumnName("points_change");
            entity.Property(e => e.Title).HasMaxLength(255).HasColumnName("title");
            entity.Property(e => e.UserId).HasColumnName("user_id");
        });

        modelBuilder.Entity<StudentRanking>(entity =>
        {
            entity.HasNoKey().ToView("student_ranking");
            entity.Property(e => e.BadgesCount).HasColumnName("badges_count");
            entity.Property(e => e.FirstName).HasMaxLength(100).HasColumnName("first_name");
            entity.Property(e => e.GroupName).HasMaxLength(50).HasColumnName("group_name");
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.LastName).HasMaxLength(100).HasColumnName("last_name");
            entity.Property(e => e.Rank).HasColumnName("rank");
            entity.Property(e => e.TotalHours).HasColumnName("total_hours");
            entity.Property(e => e.TotalPoints).HasColumnName("total_points");
        });

        modelBuilder.Entity<SyncLog>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("sync_log_pkey");
            entity.ToTable("sync_log");
            entity.HasIndex(e => e.StartedAt, "idx_sync_log_date");
            entity.HasIndex(e => e.IntegrationName, "idx_sync_log_integration");
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.CompletedAt).HasColumnType("timestamp without time zone").HasColumnName("completed_at");
            entity.Property(e => e.ErrorMessage).HasColumnName("error_message");
            entity.Property(e => e.IntegrationName).HasMaxLength(100).HasColumnName("integration_name");
            entity.Property(e => e.RecordsFailed).HasDefaultValue(0).HasColumnName("records_failed");
            entity.Property(e => e.RecordsProcessed).HasDefaultValue(0).HasColumnName("records_processed");
            entity.Property(e => e.StartedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("started_at");
            entity.Property(e => e.Status).HasMaxLength(50).HasColumnName("status");
            entity.Property(e => e.SyncType).HasMaxLength(50).HasColumnName("sync_type");
        });

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("users_pkey");
            entity.ToTable("users");
            entity.HasIndex(e => e.AmoCrmId, "idx_users_amo_crm_id");
            entity.HasIndex(e => e.Email, "idx_users_email");
            entity.HasIndex(e => e.GroupName, "idx_users_group");
            entity.HasIndex(e => e.Role, "idx_users_role");
            entity.HasIndex(e => e.Email, "users_email_key").IsUnique();
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.AmoCrmId).HasColumnName("amo_crm_id");
            entity.Property(e => e.AvatarUrl).HasColumnName("avatar_url");
            entity.Property(e => e.Bio).HasColumnName("bio");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.Email).HasMaxLength(255).HasColumnName("email");
            entity.Property(e => e.ExternalApiId).HasMaxLength(100).HasColumnName("external_api_id");
            entity.Property(e => e.FirstName).HasMaxLength(100).HasColumnName("first_name");
            entity.Property(e => e.Github).HasMaxLength(100).HasColumnName("github");
            entity.Property(e => e.GroupName).HasMaxLength(50).HasColumnName("group_name");
            entity.Property(e => e.IsActive).HasDefaultValue(true).HasColumnName("is_active");
            entity.Property(e => e.LastLoginAt).HasColumnType("timestamp without time zone").HasColumnName("last_login_at");
            entity.Property(e => e.LastName).HasMaxLength(100).HasColumnName("last_name");
            entity.Property(e => e.MiddleName).HasMaxLength(100).HasColumnName("middle_name");
            entity.Property(e => e.PasswordHash).HasMaxLength(255).HasColumnName("password_hash");
            entity.Property(e => e.Phone).HasMaxLength(20).HasColumnName("phone");
            entity.Property(e => e.PhoneVisible).HasDefaultValue(false).HasColumnName("phone_visible");
            entity.Property(e => e.Role).HasMaxLength(50).HasDefaultValueSql("'student'::character varying").HasColumnName("role");
            entity.Property(e => e.Telegram).HasMaxLength(100).HasColumnName("telegram");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("updated_at");
            entity.Property(e => e.Vk).HasMaxLength(100).HasColumnName("vk");
            entity.Property(e => e.SelectedBadgeIcon).HasMaxLength(50).HasColumnName("selected_badge_icon");
            entity.Property(e => e.SelectedBadgeColor).HasMaxLength(20).HasColumnName("selected_badge_color");
            entity.Property(e => e.SelectedBadgeName).HasMaxLength(100).HasColumnName("selected_badge_name");
        });

        modelBuilder.Entity<UserAchievement>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("user_achievements_pkey");
            entity.ToTable("user_achievements");
            entity.HasIndex(e => e.EarnedAt, "idx_user_achievements_earned");
            entity.HasIndex(e => e.UserId, "idx_user_achievements_user");
            entity.HasIndex(e => new { e.UserId, e.AchievementId }, "user_achievements_user_id_achievement_id_key").IsUnique();
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.AchievementId).HasColumnName("achievement_id");
            entity.Property(e => e.EarnedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("earned_at");
            entity.Property(e => e.NotificationSent).HasDefaultValue(false).HasColumnName("notification_sent");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.HasOne(d => d.Achievement).WithMany(p => p.UserAchievements).HasForeignKey(d => d.AchievementId).HasConstraintName("user_achievements_achievement_id_fkey");
            entity.HasOne(d => d.User).WithMany(p => p.UserAchievements).HasForeignKey(d => d.UserId).HasConstraintName("user_achievements_user_id_fkey");
        });

        modelBuilder.Entity<UserPoint>(entity =>
        {
            entity.HasKey(e => e.UserId).HasName("user_points_pkey");
            entity.ToTable("user_points");
            entity.Property(e => e.UserId).ValueGeneratedNever().HasColumnName("user_id");
            entity.Property(e => e.CurrentStreakDays).HasDefaultValue(0).HasColumnName("current_streak_days");
            entity.Property(e => e.MaxStreakDays).HasDefaultValue(0).HasColumnName("max_streak_days");
            entity.Property(e => e.TotalPoints).HasDefaultValue(0).HasColumnName("total_points");
            entity.Property(e => e.TotalProjectsCompleted).HasDefaultValue(0).HasColumnName("total_projects_completed");
            entity.Property(e => e.TotalRentalMinutes).HasDefaultValue(0).HasColumnName("total_rental_minutes");
            entity.Property(e => e.TotalVolunteerHours).HasPrecision(8, 2).HasDefaultValueSql("0").HasColumnName("total_volunteer_hours");
            entity.Property(e => e.UpdatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("updated_at");
            entity.HasOne(d => d.User).WithOne(p => p.UserPoint).HasForeignKey<UserPoint>(d => d.UserId).HasConstraintName("user_points_user_id_fkey");
        });

        modelBuilder.Entity<VolunteerHour>(entity =>
        {
            entity.HasKey(e => e.Id).HasName("volunteer_hours_pkey");
            entity.ToTable("volunteer_hours");
            entity.HasIndex(e => e.StartTime, "idx_volunteer_hours_date");
            entity.HasIndex(e => e.ProjectId, "idx_volunteer_hours_project");
            entity.HasIndex(e => e.Status, "idx_volunteer_hours_status");
            entity.HasIndex(e => e.UserId, "idx_volunteer_hours_user");
            entity.HasIndex(e => new { e.UserId, e.Status }, "idx_volunteer_hours_user_status");
            entity.Property(e => e.Id).HasColumnName("id");
            entity.Property(e => e.ConfirmedAt).HasColumnType("timestamp without time zone").HasColumnName("confirmed_at");
            entity.Property(e => e.ConfirmedBy).HasColumnName("confirmed_by");
            entity.Property(e => e.CreatedAt).HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnType("timestamp without time zone").HasColumnName("created_at");
            entity.Property(e => e.Description).HasColumnName("description");
            entity.Property(e => e.EndTime).HasColumnType("timestamp without time zone").HasColumnName("end_time");
            entity.Property(e => e.Hours).HasPrecision(5, 2).HasColumnName("hours");
            entity.Property(e => e.PointsAwarded).HasDefaultValue(0).HasColumnName("points_awarded");
            entity.Property(e => e.ProjectId).HasColumnName("project_id");
            entity.Property(e => e.StartTime).HasColumnType("timestamp without time zone").HasColumnName("start_time");
            entity.Property(e => e.Status).HasMaxLength(50).HasDefaultValueSql("'pending'::character varying").HasColumnName("status");
            entity.Property(e => e.UserId).HasColumnName("user_id");
            entity.HasOne(d => d.ConfirmedByNavigation).WithMany(p => p.VolunteerHourConfirmedByNavigations).HasForeignKey(d => d.ConfirmedBy).OnDelete(DeleteBehavior.SetNull).HasConstraintName("volunteer_hours_confirmed_by_fkey");
            entity.HasOne(d => d.Project).WithMany(p => p.VolunteerHours).HasForeignKey(d => d.ProjectId).OnDelete(DeleteBehavior.SetNull).HasConstraintName("volunteer_hours_project_id_fkey");
            entity.HasOne(d => d.User).WithMany(p => p.VolunteerHourUsers).HasForeignKey(d => d.UserId).HasConstraintName("volunteer_hours_user_id_fkey");
        });

        // ── New tables ──────────────────────────────────────────────────────────

        modelBuilder.Entity<Project>(e =>
        {
            e.Property(p => p.MaxParticipants).HasColumnName("max_participants");
            e.Property(p => p.KanbanColumn).HasMaxLength(50).HasDefaultValueSql("'planning'::character varying").HasColumnName("kanban_column");
            e.Property(p => p.RatingAvg).HasPrecision(3, 2).HasDefaultValue(0m).HasColumnName("rating_avg");
            e.Property(p => p.RatingCount).HasDefaultValue(0).HasColumnName("rating_count");
        });

        modelBuilder.Entity<ProjectTask>(e =>
        {
            e.ToTable("project_tasks");
            e.HasKey(t => t.Id);
            e.Property(t => t.Id).HasColumnName("id");
            e.Property(t => t.ProjectId).HasColumnName("project_id");
            e.Property(t => t.Title).HasMaxLength(500).HasColumnName("title");
            e.Property(t => t.Description).HasColumnName("description");
            e.Property(t => t.Status).HasMaxLength(50).HasDefaultValueSql("'todo'::character varying").HasColumnName("status");
            e.Property(t => t.AssignedTo).HasColumnName("assigned_to");
            e.Property(t => t.CreatedBy).HasColumnName("created_by");
            e.Property(t => t.DueDate).HasColumnName("due_date");
            e.Property(t => t.PointsValue).HasColumnName("points_value");
            e.Property(t => t.SortOrder).HasColumnName("sort_order");
            e.Property(t => t.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
            e.Property(t => t.UpdatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("updated_at");
            e.HasOne(t => t.Project).WithMany(p => p.Tasks).HasForeignKey(t => t.ProjectId).HasConstraintName("project_tasks_project_id_fkey");
            e.HasOne(t => t.AssignedUser).WithMany().HasForeignKey(t => t.AssignedTo).OnDelete(DeleteBehavior.SetNull).HasConstraintName("project_tasks_assigned_to_fkey");
            e.HasOne(t => t.Creator).WithMany().HasForeignKey(t => t.CreatedBy).OnDelete(DeleteBehavior.SetNull).HasConstraintName("project_tasks_created_by_fkey");
        });

        modelBuilder.Entity<TaskChecklistItem>(e =>
        {
            e.ToTable("task_checklist_items");
            e.HasKey(c => c.Id);
            e.Property(c => c.Id).HasColumnName("id");
            e.Property(c => c.TaskId).HasColumnName("task_id");
            e.Property(c => c.Text).HasMaxLength(500).HasColumnName("text");
            e.Property(c => c.IsDone).HasColumnName("is_done");
            e.Property(c => c.SortOrder).HasColumnName("sort_order");
            e.HasOne(c => c.Task).WithMany(t => t.ChecklistItems).HasForeignKey(c => c.TaskId);
        });

        modelBuilder.Entity<ProjectMessage>(e =>
        {
            e.ToTable("project_messages");
            e.HasKey(m => m.Id);
            e.Property(m => m.Id).HasColumnName("id");
            e.Property(m => m.ProjectId).HasColumnName("project_id");
            e.Property(m => m.UserId).HasColumnName("user_id");
            e.Property(m => m.Content).HasColumnName("content");
            e.Property(m => m.MessageType).HasMaxLength(50).HasDefaultValueSql("'text'::character varying").HasColumnName("message_type");
            e.Property(m => m.FileUrl).HasColumnName("file_url");
            e.Property(m => m.FileName).HasMaxLength(255).HasColumnName("file_name");
            e.Property(m => m.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
            e.HasOne(m => m.Project).WithMany(p => p.Messages).HasForeignKey(m => m.ProjectId);
            e.HasOne(m => m.User).WithMany().HasForeignKey(m => m.UserId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<ProjectFile>(e =>
        {
            e.ToTable("project_files");
            e.HasKey(f => f.Id);
            e.Property(f => f.Id).HasColumnName("id");
            e.Property(f => f.ProjectId).HasColumnName("project_id");
            e.Property(f => f.UserId).HasColumnName("user_id");
            e.Property(f => f.FileUrl).HasColumnName("file_url");
            e.Property(f => f.FileName).HasMaxLength(255).HasColumnName("file_name");
            e.Property(f => f.FileType).HasMaxLength(100).HasColumnName("file_type");
            e.Property(f => f.Comment).HasColumnName("comment");
            e.Property(f => f.Status).HasMaxLength(50).HasDefaultValueSql("'pending'::character varying").HasColumnName("status");
            e.Property(f => f.ReviewedBy).HasColumnName("reviewed_by");
            e.Property(f => f.ReviewedAt).HasColumnType("timestamp without time zone").HasColumnName("reviewed_at");
            e.Property(f => f.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
            e.HasOne(f => f.Project).WithMany(p => p.Files).HasForeignKey(f => f.ProjectId);
            e.HasOne(f => f.User).WithMany().HasForeignKey(f => f.UserId);
            e.HasOne(f => f.Reviewer).WithMany().HasForeignKey(f => f.ReviewedBy).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<ProjectRating>(e =>
        {
            e.ToTable("project_ratings");
            e.HasKey(r => r.Id);
            e.Property(r => r.Id).HasColumnName("id");
            e.Property(r => r.ProjectId).HasColumnName("project_id");
            e.Property(r => r.UserId).HasColumnName("user_id");
            e.Property(r => r.Rating).HasColumnName("rating");
            e.Property(r => r.Review).HasColumnName("review");
            e.Property(r => r.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
            e.HasIndex(r => new { r.ProjectId, r.UserId }).IsUnique().HasDatabaseName("project_ratings_project_id_user_id_key");
            e.HasOne(r => r.Project).WithMany(p => p.Ratings).HasForeignKey(r => r.ProjectId);
            e.HasOne(r => r.User).WithMany().HasForeignKey(r => r.UserId);
        });

        modelBuilder.Entity<DailyTask>(e =>
        {
            e.ToTable("daily_tasks");
            e.HasKey(d => d.Id);
            e.Property(d => d.Id).HasColumnName("id");
            e.Property(d => d.Title).HasMaxLength(255).HasColumnName("title");
            e.Property(d => d.Description).HasColumnName("description");
            e.Property(d => d.TaskType).HasMaxLength(50).HasColumnName("task_type");
            e.Property(d => d.BonusPoints).HasColumnName("bonus_points");
            e.Property(d => d.IsActive).HasColumnName("is_active");
        });

        modelBuilder.Entity<UserDailyTask>(e =>
        {
            e.ToTable("user_daily_tasks");
            e.HasKey(u => u.Id);
            e.Property(u => u.Id).HasColumnName("id");
            e.Property(u => u.UserId).HasColumnName("user_id");
            e.Property(u => u.DailyTaskId).HasColumnName("daily_task_id");
            e.Property(u => u.Date).HasColumnName("date");
            e.Property(u => u.Completed).HasColumnName("completed");
            e.Property(u => u.CompletedAt).HasColumnType("timestamp without time zone").HasColumnName("completed_at");
            e.HasIndex(u => new { u.UserId, u.DailyTaskId, u.Date }).IsUnique().HasDatabaseName("user_daily_tasks_user_id_daily_task_id_date_key");
            e.HasOne(u => u.User).WithMany().HasForeignKey(u => u.UserId);
            e.HasOne(u => u.DailyTask).WithMany(d => d.UserDailyTasks).HasForeignKey(u => u.DailyTaskId);
        });

        // ── Extension tables ─────────────────────────────────────────────────────

        modelBuilder.Entity<Project>(e => {
            e.Property(p => p.Latitude).HasColumnName("latitude").HasPrecision(10,8);
            e.Property(p => p.Longitude).HasColumnName("longitude").HasPrecision(11,8);
            e.Property(p => p.Address).HasColumnName("address");
        });

        modelBuilder.Entity<Skill>(e => {
            e.ToTable("skills"); e.HasKey(s => s.Id);
            e.Property(s => s.Id).HasColumnName("id");
            e.Property(s => s.Name).HasMaxLength(100).HasColumnName("name");
            e.Property(s => s.Category).HasMaxLength(50).HasColumnName("category");
            e.Property(s => s.Description).HasColumnName("description");
            e.Property(s => s.Icon).HasMaxLength(50).HasColumnName("icon");
            e.Property(s => s.Color).HasMaxLength(20).HasColumnName("color");
        });

        modelBuilder.Entity<ProjectSkill>(e => {
            e.ToTable("project_skills"); e.HasKey(ps => new { ps.ProjectId, ps.SkillId });
            e.Property(ps => ps.ProjectId).HasColumnName("project_id");
            e.Property(ps => ps.SkillId).HasColumnName("skill_id");
            e.Property(ps => ps.DifficultyLevel).HasColumnName("difficulty_level");
            e.HasOne(ps => ps.Project).WithMany(p => p.ProjectSkills).HasForeignKey(ps => ps.ProjectId);
            e.HasOne(ps => ps.Skill).WithMany().HasForeignKey(ps => ps.SkillId);
        });

        modelBuilder.Entity<UserSkill>(e => {
            e.ToTable("user_skills"); e.HasKey(us => us.Id);
            e.Property(us => us.Id).HasColumnName("id");
            e.Property(us => us.UserId).HasColumnName("user_id");
            e.Property(us => us.SkillId).HasColumnName("skill_id");
            e.Property(us => us.ExperiencePoints).HasColumnName("experience_points");
            e.Property(us => us.Level).HasColumnName("level");
            e.Property(us => us.LastUpdated).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("last_updated");
            e.HasIndex(us => new { us.UserId, us.SkillId }).IsUnique().HasDatabaseName("user_skills_user_id_skill_id_key");
            e.HasOne(us => us.User).WithMany().HasForeignKey(us => us.UserId);
            e.HasOne(us => us.Skill).WithMany(s => s.UserSkills).HasForeignKey(us => us.SkillId);
        });

        modelBuilder.Entity<ActivitySeason>(e => {
            e.ToTable("activity_seasons"); e.HasKey(s => s.Id);
            e.Property(s => s.Id).HasColumnName("id");
            e.Property(s => s.Name).HasMaxLength(100).HasColumnName("name");
            e.Property(s => s.StartDate).HasColumnName("start_date");
            e.Property(s => s.EndDate).HasColumnName("end_date");
            e.Property(s => s.IsActive).HasColumnName("is_active");
            e.Property(s => s.Description).HasColumnName("description");
            e.Property(s => s.BadgeIcon).HasMaxLength(50).HasColumnName("badge_icon");
            e.Property(s => s.BadgeColor).HasMaxLength(20).HasColumnName("badge_color");
            e.Property(s => s.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
        });

        modelBuilder.Entity<SeasonPoint>(e => {
            e.ToTable("season_points"); e.HasKey(sp => sp.Id);
            e.Property(sp => sp.Id).HasColumnName("id");
            e.Property(sp => sp.SeasonId).HasColumnName("season_id");
            e.Property(sp => sp.UserId).HasColumnName("user_id");
            e.Property(sp => sp.Points).HasColumnName("points");
            e.HasIndex(sp => new { sp.SeasonId, sp.UserId }).IsUnique().HasDatabaseName("season_points_season_id_user_id_key");
            e.HasOne(sp => sp.Season).WithMany(s => s.SeasonPoints).HasForeignKey(sp => sp.SeasonId);
            e.HasOne(sp => sp.User).WithMany().HasForeignKey(sp => sp.UserId);
        });

        modelBuilder.Entity<CalendarEvent>(e => {
            e.ToTable("calendar_events"); e.HasKey(c => c.Id);
            e.Property(c => c.Id).HasColumnName("id");
            e.Property(c => c.UserId).HasColumnName("user_id");
            e.Property(c => c.ProjectId).HasColumnName("project_id");
            e.Property(c => c.Title).HasMaxLength(255).HasColumnName("title");
            e.Property(c => c.Description).HasColumnName("description");
            e.Property(c => c.EventType).HasMaxLength(50).HasDefaultValueSql("'event'::character varying").HasColumnName("event_type");
            e.Property(c => c.StartDate).HasColumnType("timestamp without time zone").HasColumnName("start_date");
            e.Property(c => c.EndDate).HasColumnType("timestamp without time zone").HasColumnName("end_date");
            e.Property(c => c.Color).HasMaxLength(20).HasColumnName("color");
            e.Property(c => c.IsAllDay).HasColumnName("is_all_day");
            e.Property(c => c.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
            e.HasOne(c => c.User).WithMany().HasForeignKey(c => c.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(c => c.Project).WithMany(p => p.CalendarEvents).HasForeignKey(c => c.ProjectId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<UserThanks>(e => {
            e.ToTable("user_thanks"); e.HasKey(t => t.Id);
            e.Property(t => t.Id).HasColumnName("id");
            e.Property(t => t.FromUserId).HasColumnName("from_user_id");
            e.Property(t => t.ToUserId).HasColumnName("to_user_id");
            e.Property(t => t.Message).HasColumnName("message");
            e.Property(t => t.Category).HasMaxLength(50).HasDefaultValueSql("'general'::character varying").HasColumnName("category");
            e.Property(t => t.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
            e.HasOne(t => t.FromUser).WithMany().HasForeignKey(t => t.FromUserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(t => t.ToUser).WithMany().HasForeignKey(t => t.ToUserId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<DailyCheckin>(e => {
            e.ToTable("daily_checkins");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.ProjectId).HasColumnName("project_id");
            e.Property(x => x.CheckinDate).HasColumnName("checkin_date");
            e.Property(x => x.Hours).HasColumnType("decimal(4,2)").HasColumnName("hours");
            e.Property(x => x.Comment).HasColumnName("comment");
            e.Property(x => x.Latitude).HasColumnType("decimal(10,8)").HasColumnName("latitude");
            e.Property(x => x.Longitude).HasColumnType("decimal(11,8)").HasColumnName("longitude");
            e.Property(x => x.GeoDistance).HasColumnType("decimal(10,2)").HasColumnName("geo_distance");
            e.Property(x => x.GeoVerified).HasDefaultValue(false).HasColumnName("geo_verified");
            e.Property(x => x.Status).HasMaxLength(20).HasDefaultValueSql("'pending'").HasColumnName("status");
            e.Property(x => x.ReviewedBy).HasColumnName("reviewed_by");
            e.Property(x => x.ReviewedAt).HasColumnType("timestamp without time zone").HasColumnName("reviewed_at");
            e.Property(x => x.ApprovedHours).HasColumnType("decimal(4,2)").HasColumnName("approved_hours");
            e.Property(x => x.MediaPaths).HasColumnName("media_paths");
            e.Property(x => x.AutoApproved).HasDefaultValue(false).HasColumnName("auto_approved");
            e.Property(x => x.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Project).WithMany().HasForeignKey(x => x.ProjectId).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Reviewer).WithMany().HasForeignKey(x => x.ReviewedBy).OnDelete(DeleteBehavior.SetNull);
            e.HasIndex(x => new { x.UserId, x.ProjectId, x.CheckinDate }).IsUnique();
        });

        modelBuilder.Entity<EngagementScore>(e => {
            e.ToTable("engagement_scores");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.TotalScore).HasColumnType("decimal(5,2)").HasColumnName("total_score");
            e.Property(x => x.RegularityScore).HasColumnType("decimal(5,2)").HasColumnName("regularity_score");
            e.Property(x => x.TaskCompletionScore).HasColumnType("decimal(5,2)").HasColumnName("task_completion_score");
            e.Property(x => x.ChatActivityScore).HasColumnType("decimal(5,2)").HasColumnName("chat_activity_score");
            e.Property(x => x.HoursScore).HasColumnType("decimal(5,2)").HasColumnName("hours_score");
            e.Property(x => x.ThanksScore).HasColumnType("decimal(5,2)").HasColumnName("thanks_score");
            e.Property(x => x.SeasonScore).HasColumnType("decimal(5,2)").HasColumnName("season_score");
            e.Property(x => x.TrustScore).HasColumnType("decimal(5,2)").HasDefaultValueSql("50").HasColumnName("trust_score");
            e.Property(x => x.LastCalculated).HasColumnType("timestamp without time zone").HasColumnName("last_calculated");
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.UserId).IsUnique();
        });

        modelBuilder.Entity<ActivityStreak>(e => {
            e.ToTable("activity_streaks");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.CurrentStreak).HasColumnName("current_streak");
            e.Property(x => x.MaxStreak).HasColumnName("max_streak");
            e.Property(x => x.LastActiveDate).HasColumnName("last_active_date");
            e.Property(x => x.StreakStart).HasColumnName("streak_start");
            e.Property(x => x.TotalActiveDays).HasColumnName("total_active_days");
            e.Property(x => x.UpdatedAt).HasColumnType("timestamp without time zone").HasColumnName("updated_at");
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
            e.HasIndex(x => x.UserId).IsUnique();
        });

        modelBuilder.Entity<UserNotification>(e => {
            e.ToTable("user_notifications");
            e.HasKey(x => x.Id);
            e.Property(x => x.Id).HasColumnName("id");
            e.Property(x => x.UserId).HasColumnName("user_id");
            e.Property(x => x.Type).HasMaxLength(50).HasColumnName("type");
            e.Property(x => x.Title).HasMaxLength(255).HasColumnName("title");
            e.Property(x => x.Message).HasColumnName("message");
            e.Property(x => x.Link).HasMaxLength(255).HasColumnName("link");
            e.Property(x => x.IsRead).HasDefaultValue(false).HasColumnName("is_read");
            e.Property(x => x.CreatedAt).HasColumnType("timestamp without time zone").HasDefaultValueSql("CURRENT_TIMESTAMP").HasColumnName("created_at");
            e.HasOne(x => x.User).WithMany().HasForeignKey(x => x.UserId).OnDelete(DeleteBehavior.Cascade);
        });

        // Project — new columns
        modelBuilder.Entity<Project>(e => {
            e.Property(x => x.TotalHoursEstimate).HasColumnName("total_hours_estimate");
            e.Property(x => x.MaxHoursPerDay).HasColumnName("max_hours_per_day");
            e.Property(x => x.ProjectFormat).HasMaxLength(20).HasColumnName("project_format");
            e.Property(x => x.RequiresDailyCheckin).HasColumnName("requires_daily_checkin");
            e.Property(x => x.GeoRadius).HasColumnName("geo_radius");
        });

        OnModelCreatingPartial(modelBuilder);
    }

    partial void OnModelCreatingPartial(ModelBuilder modelBuilder);
}
