namespace backend.Presentation.DTOs;

using System.ComponentModel.DataAnnotations;

public class LoginRequestDto
{
    [Required, EmailAddress, StringLength(255)]
    public string Email { get; set; } = null!;
    [Required, StringLength(255)]
    public string Password { get; set; } = null!;
}

public class LoginResponseDto
{
    public bool Success { get; set; }
    public string? Message { get; set; }
    public string? Token { get; set; }
    public UserDto? User { get; set; }
    public IEnumerable<WorkspaceDto>? Workspaces { get; set; }
}

public class UserDto
{
    public int Id { get; set; }
    public string Email { get; set; } = null!;
    public string Role { get; set; } = null!;
    public string Status { get; set; } = null!;
}

public class WorkspaceDto
{
    public int Id { get; set; }
    public string Type { get; set; } = null!;
    public int? SchoolId { get; set; }
    public string? SchoolName { get; set; }
    public bool IsDefault { get; set; }
}

public class RegisterRequestDto
{
    [Required, EmailAddress, StringLength(255)]
    public string Email { get; set; } = null!;
    [Required, StringLength(255)]
    public string Password { get; set; } = null!;
    [Required, StringLength(255)]
    public string FirstName { get; set; } = null!;
    [Required, StringLength(255)]
    public string LastName { get; set; } = null!;
    public int? SchoolId { get; set; }
    public int? StandaloneTeacherId { get; set; }
    public string UserType { get; set; } = null!; // "student" или "standalone-teacher"
}

public class RegisterResponseDto
{
    public bool Success { get; set; }
    public string Message { get; set; } = null!;
    public UserDto? User { get; set; }
}

public sealed class AcceptTeacherInvitationDto
{
    [Required, EmailAddress, StringLength(255)]
    public string Email { get; set; } = null!;
    [Required, StringLength(255, MinimumLength = 6)]
    public string Password { get; set; } = null!;
    [Required, StringLength(255)]
    public string FirstName { get; set; } = null!;
    [Required, StringLength(255)]
    public string LastName { get; set; } = null!;
    [Required, StringLength(48, MinimumLength = 48)]
    public string InvitationCode { get; set; } = null!;
}

public class InviteTeacherRequestDto
{
    [Required, EmailAddress, StringLength(255)]
    public string Email { get; set; } = null!;
}

public class ConfirmStudentRequestDto
{
    public int TeacherId { get; set; }
}
