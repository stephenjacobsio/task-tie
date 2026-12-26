using Microsoft.EntityFrameworkCore;
using TaskTie.Api;

var builder = WebApplication.CreateBuilder(args);
var connection = builder.Configuration.GetConnectionString("TaskTie")
    ?? throw new InvalidOperationException("ConnectionStrings:TaskTie must be configured.");
builder.Services.AddDbContext<TaskTieDb>(options => options.UseNpgsql(connection));
var app = builder.Build();

// The first release has a fixed schema. Initialize it once for a new database or volume.
await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TaskTieDb>();
    await db.Database.EnsureCreatedAsync();
}

app.MapWorkspaceEndpoints();
app.Run();
