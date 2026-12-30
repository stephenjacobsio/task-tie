using Microsoft.EntityFrameworkCore;
using Npgsql;
using TaskTie.Api;

var builder = WebApplication.CreateBuilder(args);
var connection = builder.Configuration.GetConnectionString("TaskTie")
    ?? throw new InvalidOperationException("ConnectionStrings:TaskTie must be configured.");
// A separate password value avoids escaping secrets into a connection string.
var password = builder.Configuration["Database:Password"];
if (!string.IsNullOrEmpty(password))
    connection = new NpgsqlConnectionStringBuilder(connection) { Password = password }.ConnectionString;
builder.Services.AddDbContext<TaskTieDb>(options => options.UseNpgsql(connection));
builder.AddTaskTieAuthentication();
var app = builder.Build();

// Initialize or upgrade the existing schema without assigning legacy data.
await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<TaskTieDb>();
    await SchemaUpgrade.InitializeAsync(db);
}

// Container builds package Vite in wwwroot. Local developers can still run Vite.
var packagedFrontend = File.Exists(Path.Combine(app.Environment.ContentRootPath, "wwwroot", "index.html"));
if (packagedFrontend)
{
    app.UseDefaultFiles();
    app.UseStaticFiles();
}
app.UseTaskTieSecurity();
app.MapAuthEndpoints();
app.MapWorkspaceEndpoints();
if (packagedFrontend)
{
    app.MapFallback("/api/{*path}", (HttpContext context) => Results.NotFound().ExecuteAsync(context));
    app.MapFallbackToFile("index.html");
}
app.Run();
