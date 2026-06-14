using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using VolunteerTracker.API.Services;
using VolunteerTracker.Core.Models;

namespace VolunteerTracker.API.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly JwtService _jwt;

    public AuthController(AppDbContext db, JwtService jwt)
    {
        _db = db;
        _jwt = jwt;
    }

    public record LoginRequest(string Email, string Password);
    public record RegisterRequest(string Email, string Password, string FirstName, string LastName, string? MiddleName, string? GroupName, string? Phone);

    [HttpPost("login")]
    public async Task<IActionResult> Login([FromBody] LoginRequest req)
    {
        var user = await _db.Users.FirstOrDefaultAsync(u => u.Email == req.Email && u.IsActive == true);
        if (user == null) return Unauthorized(new { message = "Пользователь с таким email не найден" });
        if (!BCrypt.Net.BCrypt.Verify(req.Password, user.PasswordHash))
            return Unauthorized(new { message = "Неверный пароль" });

        user.LastLoginAt = DateTime.Now;
        await _db.SaveChangesAsync();

        var token = _jwt.GenerateToken(user);
        return Ok(new
        {
            token,
            user = new
            {
                user.Id, user.Email, user.FirstName, user.LastName,
                user.Role, user.GroupName, user.AvatarUrl
            }
        });
    }

    [HttpPost("register")]
    public async Task<IActionResult> Register([FromBody] RegisterRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.FirstName)) return BadRequest(new { message = "Введите имя" });
        if (string.IsNullOrWhiteSpace(req.LastName)) return BadRequest(new { message = "Введите фамилию" });
        if (string.IsNullOrWhiteSpace(req.Email)) return BadRequest(new { message = "Введите email" });
        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 3)
            return BadRequest(new { message = "Пароль должен содержать минимум 3 символа" });

        if (await _db.Users.AnyAsync(u => u.Email == req.Email))
            return Conflict(new { message = "Пользователь с таким email уже существует" });

        var user = new User
        {
            Email = req.Email,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
            FirstName = req.FirstName,
            LastName = req.LastName,
            MiddleName = string.IsNullOrWhiteSpace(req.MiddleName) ? null : req.MiddleName,
            GroupName = string.IsNullOrWhiteSpace(req.GroupName) ? null : req.GroupName,
            Phone = string.IsNullOrWhiteSpace(req.Phone) ? null : req.Phone,
            Role = "student",
            IsActive = true,
            CreatedAt = DateTime.Now,
            UpdatedAt = DateTime.Now
        };

        _db.Users.Add(user);
        await _db.SaveChangesAsync();

        _db.UserPoints.Add(new UserPoint { UserId = user.Id, TotalPoints = 0, UpdatedAt = DateTime.Now });
        await _db.SaveChangesAsync();

        return Ok(new { message = "Регистрация успешна" });
    }
}
