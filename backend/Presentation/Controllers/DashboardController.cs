namespace backend.Presentation.Controllers;

using backend.Core.Entities;
using backend.Infrastructure.Services;
using backend.Presentation.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

[ApiController]
[Authorize(Roles = "Teacher,SchoolAdmin")]
[Route("api/dashboard")]
public sealed class DashboardController : AuthorizedWorkspaceControllerBase
{
    private readonly DashboardService _dashboard;

    public DashboardController(DashboardService dashboard)
    {
        _dashboard = dashboard;
    }

    [HttpGet("today")]
    public async Task<ActionResult<DashboardViewModel>> GetToday()
    {
        if (!TryGetRequester(out var requester))
            return Unauthorized();

        var result = await _dashboard.GetTodaysDashboardAsync(
            requester.UserId, requester.Role, requester.MembershipId);
        return result == null ? Forbid() : Ok(result);
    }
}
