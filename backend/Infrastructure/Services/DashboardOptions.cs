namespace backend.Infrastructure.Services;

public sealed class DashboardOptions
{
    public const string SectionName = "Dashboard";
    public int LowBalanceThreshold { get; set; } = 2;
    public int HighDebtThreshold { get; set; } = 2000;
    public int RefreshIntervalSeconds { get; set; } = 30;
}
