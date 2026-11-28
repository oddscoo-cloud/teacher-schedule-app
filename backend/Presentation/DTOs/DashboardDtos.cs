namespace backend.Presentation.DTOs;

public sealed class DashboardViewModel
{
    public IReadOnlyList<DashboardLessonDto> TodaysLessons { get; init; } = Array.Empty<DashboardLessonDto>();
    public IReadOnlyList<DashboardSubmissionDto> SubmissionsToReview { get; init; } = Array.Empty<DashboardSubmissionDto>();
    public IReadOnlyList<DashboardFinancialStudentDto> StudentFinancialReport { get; init; } = Array.Empty<DashboardFinancialStudentDto>();
    public DashboardStatsDto Stats { get; init; } = new();
}

public sealed class DashboardLessonDto
{
    public int Id { get; init; }
    public string StudentName { get; init; } = "";
    public DateTimeOffset StartTime { get; init; }
    public string Duration { get; init; } = "PT0S";
    public string Status { get; init; } = "Scheduled";
    public string? CourseTitle { get; init; }
}

public sealed class DashboardSubmissionDto
{
    public int Id { get; init; }
    public string StudentName { get; init; } = "";
    public string HomeworkTitle { get; init; } = "";
    public DateTimeOffset SubmittedAt { get; init; }
    public bool IsLate { get; init; }
}

public sealed class DashboardFinancialStudentDto
{
    public int StudentId { get; init; }
    public string StudentName { get; init; } = "";
    public int LessonBalance { get; init; }
    public decimal MoneyBalance { get; init; }
    public string WarningLevel { get; init; } = "none";
}

public sealed class DashboardStatsDto
{
    public int TodaysLessonCount { get; init; }
    public int SubmissionsCount { get; init; }
    public int LowBalanceCount { get; init; }
    public int HighDebtCount { get; init; }
}
