using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

#pragma warning disable CA1814 // Prefer jagged arrays over multidimensional

namespace backend.Migrations
{
    /// <inheritdoc />
    public partial class RemoveLegacyDemoAccounts : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.Sql("""
                DELETE FROM Users
                WHERE (Id = 1 AND Login = 'admin' AND Password = 'admin' AND Role = 'admin' AND TeacherId IS NULL)
                   OR (Id = 2 AND Login = 'teacher1' AND Password = '123' AND Role = 'teacher' AND TeacherId = 1)
                   OR (Id = 3 AND Login = 'teacher2' AND Password = '1234' AND Role = 'teacher' AND TeacherId = 2);

                DELETE t FROM Teachers AS t
                WHERE ((t.Id = 1 AND t.Name = 'John Doe') OR (t.Id = 2 AND t.Name = 'Jane Smith'))
                  AND NOT EXISTS (SELECT 1 FROM Lessons AS l WHERE l.TeacherId = t.Id)
                  AND NOT EXISTS (SELECT 1 FROM Users AS u WHERE u.TeacherId = t.Id);
                """);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            // Removed demo credentials cannot be reconstructed reliably when legacy IDs were reused.
        }
    }
}
