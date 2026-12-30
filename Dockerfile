FROM --platform=$BUILDPLATFORM node:22-alpine AS frontend
WORKDIR /src
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM --platform=$BUILDPLATFORM mcr.microsoft.com/dotnet/sdk:10.0 AS backend
ARG TARGETARCH
ARG VERSION=0.0.0-dev
WORKDIR /src
COPY api/TaskTie.Api.csproj ./
RUN dotnet restore -a "$TARGETARCH"
COPY api/ ./
RUN dotnet publish -a "$TARGETARCH" --no-restore -c Release -o /out /p:UseAppHost=false /p:Version="$VERSION"
COPY --from=frontend /src/dist /out/wwwroot

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
USER root
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY --from=backend /out ./
RUN mkdir -p /app/keys && chown "$APP_UID:$APP_UID" /app/keys
USER $APP_UID
EXPOSE 8080
ENV ASPNETCORE_HTTP_PORTS=8080
ENTRYPOINT ["dotnet", "TaskTie.Api.dll"]
