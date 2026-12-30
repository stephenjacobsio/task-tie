#!/usr/bin/env bash
# Verify or create an annotated immutable release tag at the CI-verified commit.
set -euo pipefail
mode="$1"
[[ "$mode" == check || "$mode" == ensure ]]
python3 .github/scripts/release.py validate >/dev/null
[[ "$(git rev-parse HEAD)" == "$RELEASE_SHA" ]]
case "$RELEASE_EVENT" in
  workflow_dispatch)
    [[ "$RELEASE_REF" == refs/heads/main ]] || { echo "Release dispatches must select main."; exit 1; }
    ;;
  push)
    [[ "$RELEASE_REF" == "refs/tags/$RELEASE_TAG" ]] || { echo "Not the selected release tag."; exit 1; }
    ;;
  *) echo "Unsupported release trigger."; exit 1 ;;
esac

git fetch --quiet origin +refs/heads/main:refs/remotes/origin/main --tags
git merge-base --is-ancestor "$RELEASE_SHA" origin/main

# Use the remote's peeled commit for annotated tags, or the direct SHA for
# historical lightweight tags. Never assume a failed network request means absent.
remote_tag_commit() {
  local refs
  refs=$(git ls-remote --tags origin "refs/tags/$RELEASE_TAG" "refs/tags/$RELEASE_TAG^{}") || return 1
  printf '%s\n' "$refs" | awk '$2 ~ /\^\{\}$/ { peeled=$1; next } NF { direct=$1 } END { print peeled ? peeled : direct }'
}

existing=$(remote_tag_commit)
if [[ -n "$existing" ]]; then
  [[ "$existing" == "$RELEASE_SHA" ]] || { echo "Existing release tag points at a different commit; refusing to move it."; exit 1; }
  echo "Verified existing release tag $RELEASE_TAG."
  exit 0
fi

[[ "$RELEASE_EVENT" == workflow_dispatch ]] || { echo "Release tag does not exist."; exit 1; }
[[ "$(git rev-parse origin/main)" == "$RELEASE_SHA" ]] || { echo "main advanced since this release was selected; run a new dispatch."; exit 1; }
[[ "$mode" == ensure ]] || { echo "New tag is available; CI must pass before creation."; exit 0; }

git -c user.name='github-actions[bot]' -c user.email='41898282+github-actions[bot]@users.noreply.github.com' tag -a "$RELEASE_TAG" "$RELEASE_SHA" -m "Task Tie $RELEASE_TAG"
# Standard non-forced push rejects concurrent conflicting tag creation.
git push origin "refs/tags/$RELEASE_TAG:refs/tags/$RELEASE_TAG"
[[ "$(remote_tag_commit)" == "$RELEASE_SHA" ]]
