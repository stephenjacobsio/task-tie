# Releasing Task Tie

A merge is not a release. `main` is the stable integration branch and only an
explicit annotated Git tag triggers publication. Git tags are the source of truth
for published version numbers.

Use Semantic Versioning: MAJOR for breaking changes, MINOR for backwards-compatible
features, PATCH for backwards-compatible fixes. For multiple changes since the
latest release use the highest increment. The optional prerelease suffix is
supported, for example `v0.1.0-rc.1`. Leading-zero numeric components and SemVer
build metadata (`+...`) are not accepted as release refs: Docker's tag syntax
does not support the plus sign. Keep build provenance in OCI metadata instead.

Task Tie has no published versioned release yet. Once this PR is merged and its
checks pass, the recommended first version is `v0.1.0`: it represents the existing
working MVP and initial deployment package, rather than a claim of final stable
API compatibility.

## Ask the assistant to release

When you explicitly request a release, the assistant reviews the latest tag,
merged changes, and CI; determines the recommended semantic version; updates
the changelog and release notes; verifies tests; creates and pushes the tag;
monitors the workflow; and verifies the GitHub release and Docker Hub images.
It does not publish releases on its own.

## Release manually

Prerequisites (once, no secrets in source):

- Confirm a public repository `rootiovo/task-tie` exists on Docker Hub.
- In the GitHub repo's **Settings → Secrets and variables → Actions**, set
  `DOCKERHUB_USERNAME` and `DOCKERHUB_TOKEN` (a token with permission to write
  to that Docker Hub repository). The optional `DOCKERHUB_IMAGE` repository
  variable overrides the default `rootiovo/task-tie`.
- Enable GitHub Actions and allow CI to run. The release job's temporary
  `GITHUB_TOKEN` has only the required `contents: write` privilege.
- Restrict who can create and change release tags and require successful CI
  for merging into `main` when repo settings permit. Do not manually retag
  published Docker versions. Registry credentials should be restricted to the
  release workflow.

Review the latest tags and changes after the prior release:

```bash
git switch main
git pull --ff-only
git tag --list --sort=-version:refname
git log --oneline
# For subsequent releases: git log v0.1.0..HEAD --oneline
```

Update CHANGELOG.md through a PR with the new version and its actual changes,
merge it after CI passes, pull main, and explicitly tag that commit:

```bash
git switch main
git pull --ff-only
git tag -a v0.1.0 -m "Task Tie v0.1.0"
git push origin v0.1.0
```

An optional RC uses `v0.1.0-rc.1` instead. Confirm the Release workflow at
[GitHub Actions](https://github.com/stephenjacobsio/task-tie/actions) and review
the resulting [GitHub Release](https://github.com/stephenjacobsio/task-tie/releases)
and [Docker Hub tags](https://hub.docker.com/r/rootiovo/task-tie/tags).

```bash
docker pull rootiovo/task-tie:0.1.0
docker buildx imagetools inspect rootiovo/task-tie:0.1.0
```

The tag workflow requires strict SemVer and a commit reachable from main, runs
the same CI inputs as PRs, builds Linux amd64/arm64, applies the tag-derived app
version and OCI source/revision/version/license/description labels, publishes the
exact version, and verifies a clean install of the published image. Only then
does it publish the GitHub release and a pinned Compose bundle. Stable releases
also promote the corresponding `0.1`, `0`, and `latest` aliases if those tags
would move forward. A prerelease publishes only its exact suffix. Existing exact
versions are reused on retry only when their public manifest identity matches
the version and tagged commit; mismatches stop rather than overwrite. Do not move
Git tags or replace exact published tags with another build.

If a release fails, inspect the workflow logs. Fix credentials or transient
issues and rerun the failed release workflow from the same tag. For source
changes create a new PR and choose a new version rather than rewriting a
released Git tag. Consult the README's backup and rollback guidance.

The Render demo is a separate, manual deployment path. Publishing Docker images
and GitHub releases does not deploy external hosts.
