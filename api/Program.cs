using Microsoft.EntityFrameworkCore;
using TaskTie.Api;

var builder = WebApplication.CreateBuilder(args);
var connection = builder.Configuration.GetConnectionString("TaskTie")
    ?? throw new InvalidOperationException("ConnectionStrings:TaskTie must be configured.");
builder.Services.AddDbContext<TaskTieDb>(options => options.UseNpgsql(connection));
builder.AddTaskTieAuthentication();
var app = builder.Build();

// Initialize or upgrade the existing schema without assigning legacy data.
await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TaskTieDb>();
    await SchemaUpgrade.InitializeAsync(db);
}

app.UseTaskTieSecurity();
app.MapAuthEndpoints();
app.MapWorkspaceEndpoints();
app.Run();
