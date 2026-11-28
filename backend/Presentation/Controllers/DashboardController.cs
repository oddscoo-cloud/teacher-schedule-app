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
    public async Task<ActionResult<DashboardViewModel>> GetToday([FromQuery] string timeZone = "UTC")
    {
        if (!TryGetRequester(out var requester))
            return Unauthorized();

        if (!TimeZoneInfo.TryFindSystemTimeZoneById(timeZone, out var zone))
            return BadRequest(new { message = "Unknown time zone." });

        var result = await _dashboard.GetTodaysDashboardAsync(
            requester.UserId, requester.Role, requester.MembershipId, zone);
        return result == null ? Forbid() : Ok(result);
    }
}
