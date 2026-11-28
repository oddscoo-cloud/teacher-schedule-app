namespace backend.Tests.Integration;

using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Core.Entities;

public sealed class DashboardApiTests : IClassFixture<StudentManagementApiFactory>, IAsyncLifetime
{
    private readonly StudentManagementApiFactory _factory;

    public DashboardApiTests(StudentManagementApiFactory factory) => _factory = factory;

    public Task InitializeAsync() => _factory.SeedAsync();
    public Task DisposeAsync() => Task.CompletedTask;

    [Fact]
    public async Task DashboardRequiresAuthentication()
    {
        using var client = _factory.CreateClient();
        var response = await client.GetAsync("/api/dashboard/today");
        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }

    [Fact]
    public async Task DashboardReturnsExpectedSectionsForTeacher()
    {
        using var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.UserIdHeader, "2");
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.RoleHeader, nameof(UserRole.Teacher));
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.MembershipHeader, "101");

        var response = await client.GetAsync("/api/dashboard/today");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);

        using var json = JsonDocument.Parse(await response.Content.ReadAsStringAsync());
        Assert.True(json.RootElement.TryGetProperty("todaysLessons", out _));
        Assert.True(json.RootElement.TryGetProperty("submissionsToReview", out _));
        Assert.True(json.RootElement.TryGetProperty("studentFinancialReport", out _));
        Assert.True(json.RootElement.TryGetProperty("stats", out _));
    }

    [Fact]
    public async Task DashboardRejectsStudentRole()
    {
        using var client = _factory.CreateClient();
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.UserIdHeader, "4");
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.RoleHeader, nameof(UserRole.Student));
        client.DefaultRequestHeaders.Add(TestAuthenticationHandler.MembershipHeader, "103");

        var response = await client.GetAsync("/api/dashboard/today");
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}
