namespace backend.Presentation.Controllers;

using backend.Core.Interfaces.Services;
using backend.Core.Interfaces.Repositories;
using backend.Core.Entities;
using backend.Presentation.DTOs;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;

[ApiController]
[Route("api/[controller]")]
[Microsoft.AspNetCore.RateLimiting.EnableRateLimiting("auth")]
public class AuthController : ControllerBase
{
    private readonly IAuthService _authService;
    private readonly IWorkspaceService _workspaceService;
    private readonly IConfiguration _configuration;
    private readonly IUserRepository _userRepository;

    public AuthController(
        IAuthService authService,
        IWorkspaceService workspaceService,
        IConfiguration configuration,
        IUserRepository userRepository)
    {
        _authService = authService;
        _workspaceService = workspaceService;
        _configuration = configuration;
        _userRepository = userRepository;
    }

    [HttpPost("accept-teacher-invitation")]
    public async Task<IActionResult> AcceptTeacherInvitation(AcceptTeacherInvitationDto request,
        [FromServices] backend.Data.AppDbContext db)
    {
        if (request.Password.Length < 6 || string.IsNullOrWhiteSpace(request.FirstName) || string.IsNullOrWhiteSpace(request.LastName))
            return BadRequest(new { message = "A name and a password of at least six characters are required." });

        var email = request.Email.Trim().ToLowerInvariant();
        var pending = db.UserEntities.Where(u => u.Email == email && u.Role == UserRole.Teacher && u.Status == AccountStatus.Pending);
        var account = await pending.AsNoTracking().SingleOrDefaultAsync();
        if (account == null || !_authService.VerifyPassword(request.InvitationCode, account.PasswordHash))
            return BadRequest(new { message = "Invalid invitation." });

        var hash = _authService.HashPassword(request.Password);
        await using var transaction = await db.Database.BeginTransactionAsync();
        var consumed = await pending.Where(u => u.Id == account.Id && u.PasswordHash == account.PasswordHash)
            .ExecuteUpdateAsync(update => update.SetProperty(u => u.PasswordHash, hash)
                .SetProperty(u => u.Status, AccountStatus.Active));
        if (consumed != 1)
            return BadRequest(new { message = "Invalid invitation." });

        await db.TeacherEntities.Where(t => t.UserId == account.Id)
            .ExecuteUpdateAsync(update => update.SetProperty(t => t.FirstName, request.FirstName.Trim())
                .SetProperty(t => t.LastName, request.LastName.Trim()));
        await transaction.CommitAsync();
        return NoContent();
    }

    [HttpPost("login")]
    public async Task<ActionResult<LoginResponseDto>> Login([FromBody] LoginRequestDto request)
    {
        if (!ModelState.IsValid)
            return BadRequest(new LoginResponseDto { Success = false, Message = "Invalid request" });

        var result = await _authService.LoginAsync(request.Email, request.Password);

        if (!result.Success)
            return Unauthorized(new LoginResponseDto { Success = false, Message = result.Message });

        var user = result.User!;
        var workspaces = await _workspaceService.GetUserWorkspacesAsync(user.Id);
        var defaultWorkspace = workspaces.FirstOrDefault(w => w.IsDefault);

        var token = await _authService.GenerateJwtTokenAsync(user, defaultWorkspace?.Id);

        var workspaceDtos = workspaces.Select(w => new WorkspaceDto
        {
            Id = w.Id,
            Type = w.WorkspaceType.ToString(),
            SchoolId = w.SchoolId,
            SchoolName = w.School?.Name,
            IsDefault = w.IsDefault
        }).ToList();

        var userDto = new UserDto
        {
            Id = user.Id,
            Email = user.Email,
            Role = user.Role.ToString(),
            Status = user.Status.ToString()
        };

        return Ok(new LoginResponseDto
        {
            Success = true,
            Token = token,
            User = userDto,
            Workspaces = workspaceDtos
        });
    }

    [HttpPost("register/student")]
    public async Task<ActionResult<RegisterResponseDto>> RegisterStudent([FromBody] RegisterRequestDto request)
    {
        if (!ModelState.IsValid)
            return BadRequest(new RegisterResponseDto { Success = false, Message = "Invalid request" });

        var (success, message) = await _authService.RegisterStudentAsync(
            request.Email,
            request.Password,
            request.FirstName,
            request.LastName, request.SchoolId, request.StandaloneTeacherId);

        if (!success)
            return BadRequest(new RegisterResponseDto { Success = false, Message = message });

        return Ok(new RegisterResponseDto
        {
            Success = true,
            Message = message
        });
    }

    [HttpPost("register/teacher")]
    public async Task<ActionResult<RegisterResponseDto>> RegisterTeacher([FromBody] RegisterRequestDto request)
    {
        if (!ModelState.IsValid)
            return BadRequest(new RegisterResponseDto { Success = false, Message = "Invalid request" });

        var (success, message) = await _authService.RegisterStandaloneTeacherAsync(
            request.Email,
            request.Password,
            request.FirstName,
            request.LastName);

        if (!success)
            return BadRequest(new RegisterResponseDto { Success = false, Message = message });

        return Ok(new RegisterResponseDto
        {
            Success = true,
            Message = message
        });
    }

    [HttpGet("registration-options")]
    [AllowAnonymous]
    public async Task<IActionResult> GetRegistrationOptions([FromServices] backend.Data.AppDbContext db)
    {
        var teachers = await db.TeacherEntities
            .AsNoTracking()
            .Where(teacher => teacher.SchoolId == null)
            .Select(teacher => new
            {
                id = teacher.Id,
                name = teacher.FirstName + " " + teacher.LastName
            })
            .ToListAsync();

        return Ok(new { teachers });
    }

    [Authorize]
    [HttpPost("switch-workspace/{membershipId:int}")]
    public async Task<ActionResult<LoginResponseDto>> SwitchWorkspace(int membershipId)
    {
        var userIdValue = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (!int.TryParse(userIdValue, out var userId))
            return Unauthorized();

        var membership = await _workspaceService.GetWorkspaceMembershipAsync(userId, membershipId);
        if (membership == null)
            return Forbid();

        var user = await _userRepository.GetByIdAsync(userId);
        if (user == null)
            return Unauthorized();

        var workspaces = await _workspaceService.GetUserWorkspacesAsync(userId);
        var token = await _authService.GenerateJwtTokenAsync(user, membershipId);
        var workspaceDtos = workspaces.Select(w => new WorkspaceDto
        {
            Id = w.Id,
            Type = w.WorkspaceType.ToString(),
            SchoolId = w.SchoolId,
            SchoolName = w.School?.Name,
            IsDefault = w.IsDefault
        }).ToList();

        return Ok(new LoginResponseDto
        {
            Success = true,
            Token = token,
            User = new UserDto
            {
                Id = user.Id,
                Email = user.Email,
                Role = user.Role.ToString(),
                Status = user.Status.ToString()
            },
            Workspaces = workspaceDtos
        });
    }
}
