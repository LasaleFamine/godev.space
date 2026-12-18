#!/usr/bin/env bash
set -euo pipefail

# GitHub serializes this job. An older run can still finish CI after a newer run.
current_master() {
  gh api "repos/$GITHUB_REPOSITORY/git/ref/heads/master" --jq '.object.sha'
}
head_sha=$(current_master)
if [[ "$head_sha" != "$GITHUB_SHA" ]]; then
  echo "Skipping superseded commit $GITHUB_SHA"
  exit 0
fi
[[ "$(git rev-parse HEAD)" == "$GITHUB_SHA" ]]

notes="$RUNNER_TEMP/release-notes.md"
tag=$(git tag --points-at HEAD --list 'v[0-9]*' | head -1)
if [[ -n "$tag" ]]; then
  # A retry may find the tag from a previous release attempt.
  if gh release view "$tag" --json isDraft --jq '.isDraft' | grep -qx false; then
    echo "Already published $tag"
    exit 0
  fi
  git-cliff --current --strip all --output "$notes"
else
  # The first release starts at the migration, excluding the retired starter.
  if [[ -z "$(git tag --merged HEAD --list 'v[0-9]*')" ]]; then
    tag=v0.1.0
    git-cliff f310b47d3ac3fa84ee64779775f0448dc44c5664..HEAD --tag "$tag" --strip all --output "$notes"
  else
    tag=$(git-cliff --bumped-version)
    git-cliff --unreleased --tag "$tag" --strip all --output "$notes"
  fi
fi
[[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ && -s "$notes" ]]

site=https://godev.space
# The Git integration builds master independently. Publish notes only for the live commit.
for ((attempt = 1; attempt <= 60; attempt++)); do
  head_sha=$(current_master)
  if [[ "$head_sha" != "$GITHUB_SHA" ]]; then
    echo "Skipping superseded commit $GITHUB_SHA"
    exit 0
  fi
  if [[ "$(curl --fail --silent --max-time 5 "$site/release.txt?commit=$GITHUB_SHA")" == "$GITHUB_SHA" ]]; then
    printf '\n[Production site](%s)\n' "$site" >> "$notes"
    gh release create "$tag" --target "$GITHUB_SHA" --title "$tag" --notes-file "$notes"
    exit 0
  fi
  sleep 10
done

echo "::error::The production domain did not serve commit $GITHUB_SHA. Check the Vercel Git deployment and its required checks before retrying."
exit 1
