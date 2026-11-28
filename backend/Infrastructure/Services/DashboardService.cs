namespace backend.Infrastructure.Services;

using backend.Core.Entities;
using backend.Data;
using backend.Presentation.DTOs;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

public sealed class DashboardService
{
    private readonly AppDbContext _db;
    private readonly StudentWorkspaceAccessService _workspaceAccess;
    private readonly LessonService _lessons;
    private readonly TimeProvider _clock;
    private readonly DashboardOptions _options;

    public DashboardService(
        AppDbContext db,
        StudentWorkspaceAccessService workspaceAccess,
        LessonService lessons,
        TimeProvider clock,
        IOptions<DashboardOptions> options)
    {
        _db = db;
        _workspaceAccess = workspaceAccess;
        _lessons = lessons;
        _clock = clock;
        _options = options.Value;
    }

    public async Task<DashboardViewModel?> GetTodaysDashboardAsync(
        int userId,
        UserRole role,
        int membershipId,
        TimeZoneInfo zone)
    {
        if (role == UserRole.Student)
            return null;

        var access = await _workspaceAccess.ResolveAsync(userId, role, membershipId);
        if (access == null)
            return null;

        var now = _clock.GetUtcNow();
        var today = TimeZoneInfo.ConvertTime(now, zone).Date;
        var from = LessonService.LocalToUtc(today, zone);
        var to = LessonService.LocalToUtc(today.AddDays(1), zone);

        var lessonEntities = await _lessons.GetLessonsAsync(
            userId, role, membershipId, from, to);
        var todaysLessons = (lessonEntities ?? Array.Empty<LessonEntity>())
            .OrderBy(item => item.ScheduledAtUtc)
            .ThenBy(item => item.Id)
            .Select(item => new DashboardLessonDto
            {
                Id = item.Id,
                StudentName = $"{item.Student.FirstName} {item.Student.LastName}".Trim(),
                StartTime = new DateTimeOffset(DateTime.SpecifyKind(item.ScheduledAtUtc, DateTimeKind.Utc)),
                Duration = XmlDuration(item.Duration),
                Status = item.Status.ToString(),
                CourseTitle = item.Course?.Name
            })
            .ToArray();

        var visibleStudents = _workspaceAccess.VisibleStudents(access);
        var visibleStudentIds = await visibleStudents
            .AsNoTracking()
            .Where(item => item.Status == AccountStatus.Active)
            .Select(item => item.Id)
            .ToListAsync();

        var submissions = visibleStudentIds.Count == 0
            ? new List<DashboardSubmissionDto>()
            : await _db.HomeworkSubmissions
                .AsNoTracking()
                .Include(item => item.Homework)
                .ThenInclude(item => item.Student)
                .Where(item => item.Grade == null &&
                               visibleStudentIds.Contains(item.Homework.StudentId))
                .OrderByDescending(item => item.SubmittedAt)
                .ThenByDescending(item => item.Id)
                .Select(item => new DashboardSubmissionDto
                {
                    Id = item.Id,
                    StudentName = item.Homework.Student.FirstName + " " + item.Homework.Student.LastName,
                    HomeworkTitle = item.Homework.Title,
                    SubmittedAt = new DateTimeOffset(DateTime.SpecifyKind(item.SubmittedAt, DateTimeKind.Utc)),
                    IsLate = item.Homework.DueAt.HasValue &&
                             item.SubmittedAt > item.Homework.DueAt.Value
                })
                .ToListAsync();

        var studentEntities = visibleStudentIds.Count == 0
            ? new List<StudentEntity>()
            : await visibleStudents
                .AsNoTracking()
                .Where(item => item.Status == AccountStatus.Active)
                .Include(item => item.Payments)
                    .ThenInclude(payment => payment.Adjustments)
                .Include(item => item.LessonCharges)
                .OrderBy(item => item.LastName)
                .ThenBy(item => item.FirstName)
                .ToListAsync();

        var financialReport = studentEntities.Select(student =>
        {
            var paidLessons = student.Payments.Sum(payment =>
                payment.PaidLessonCount +
                payment.Adjustments.Sum(adjustment => adjustment.PaidLessonCountDelta));
            var chargedLessons = student.LessonCharges.Count;
            var lessonBalance = paidLessons - chargedLessons;

            var paymentsTotal = student.Payments.Sum(payment =>
                payment.Amount +
                payment.Adjustments.Sum(adjustment => adjustment.AmountDelta));
            var chargedAmount = student.LessonCharges.Sum(charge => charge.Amount);
            var moneyBalance = chargedAmount - paymentsTotal;

            var warningLevel = moneyBalance >= _options.HighDebtThreshold
                ? "high_debt"
                : lessonBalance <= _options.LowBalanceThreshold
                    ? "low_balance"
                    : "none";

            return new DashboardFinancialStudentDto
            {
                StudentId = student.Id,
                StudentName = $"{student.FirstName} {student.LastName}".Trim(),
                LessonBalance = lessonBalance,
                MoneyBalance = moneyBalance,
                WarningLevel = warningLevel
            };
        }).ToArray();

        return new DashboardViewModel
        {
            TodaysLessons = todaysLessons,
            SubmissionsToReview = submissions,
            StudentFinancialReport = financialReport,
            Stats = new DashboardStatsDto
            {
                TodaysLessonCount = todaysLessons.Length,
                SubmissionsCount = submissions.Count,
                LowBalanceCount = financialReport.Count(item => item.WarningLevel == "low_balance"),
                HighDebtCount = financialReport.Count(item => item.WarningLevel == "high_debt")
            }
        };
    }

    private static string XmlDuration(TimeSpan duration)
    {
        var days = duration.Days;
        var time = duration - TimeSpan.FromDays(days);
        var value = time == TimeSpan.Zero
            ? $"P{days}D"
            : $"P{(days > 0 ? $"{days}D" : "")}T";

        if (time == TimeSpan.Zero)
            return days == 0 ? "PT0S" : value;

        var hours = time.Hours;
        var minutes = time.Minutes;
        var seconds = time.Seconds;
        if (hours > 0) value += $"{hours}H";
        if (minutes > 0) value += $"{minutes}M";
        if (seconds > 0) value += $"{seconds}S";
        return value == "PT" ? "PT0S" : value;
    }
}
