#!/usr/bin/env bash
# Test the release guard against a disposable local bare git remote.
set -euo pipefail
source_dir="$(cd "$(dirname "$0")/../.." && pwd)"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git init --quiet --bare "$tmp/remote.git"
git init --quiet --initial-branch=main "$tmp/work"
cd "$tmp/work"
git config user.name 'Task Tie CI tests'
git config user.email 'tests@example.invalid'
mkdir -p .github/scripts
cp "$source_dir/.github/scripts/release.py" "$source_dir/.github/scripts/release-tag.sh" .github/scripts/
git add . && git commit --quiet -m initial
git remote add origin "$tmp/remote.git"
git push --quiet -u origin main

export RELEASE_SHA="$(git rev-parse HEAD)" RELEASE_TAG=v0.1.0 RELEASE_EVENT=workflow_dispatch RELEASE_REF=refs/heads/main
first="$RELEASE_SHA"
guard=.github/scripts/release-tag.sh

expect_failure() {
  if "$@" >/dev/null 2>&1; then
    echo "Expected failure: $*"; exit 1
  fi
}

bash "$guard" check
test -z "$(git ls-remote --tags origin refs/tags/v0.1.0)"
expect_failure env RELEASE_REF=refs/heads/feature/unapproved bash "$guard" ensure
expect_failure env RELEASE_TAG=v01.1.0 bash "$guard" check
bash "$guard" ensure
test "$(git cat-file -t refs/tags/v0.1.0)" = tag
test "$(git rev-parse refs/tags/v0.1.0^{commit})" = "$first"
bash "$guard" ensure
env RELEASE_EVENT=push RELEASE_REF=refs/tags/v0.1.0 bash "$guard" check
expect_failure env RELEASE_EVENT=push RELEASE_REF=refs/tags/v0.2.0 RELEASE_TAG=v0.2.0 bash "$guard" ensure

# Existing tags keep their original commit even after main has advanced.
git commit --quiet --allow-empty -m followup
git push --quiet origin main
second=$(git rev-parse HEAD)
expect_failure env RELEASE_SHA="$second" bash "$guard" ensure
git checkout --quiet "$first"
bash "$guard" ensure
expect_failure env RELEASE_TAG=v0.2.0 bash "$guard" ensure
test -z "$(git ls-remote --tags origin refs/tags/v0.2.0)"
echo "Release guard tests passed: main-only dispatch, SemVer, pre-CI no tag, annotation, retry, tag push, conflicts, and stale-main rejection."
