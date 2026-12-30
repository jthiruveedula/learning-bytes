# Releasing

## Versions
- Major: a change to how the course is organised or a break in saved learner data that cannot be migrated.
- Minor: new lessons, new features, reworked lessons.
- Patch: fixes to facts, links, layout or bugs.

## Flow
1. Each piece of work has an issue, labelled by type and roadmap phase, in a milestone named for the release and what it delivers (for example `v1.7.1: lighter lesson pages`).
2. Work goes on a feature branch and a pull request that says `Closes #N` and adds a line under `## [Unreleased]` in CHANGELOG.md.
3. CI builds and tests every pull request. Deploy to GitHub Pages runs only after the build job passes.
4. When every issue in the milestone is closed and merged to `main`:
   - Move the Unreleased entries under a new `## [x.y.z] - YYYY-MM-DD` heading and update the compare links.
   - Merge that change, then tag `main`: `git tag -a vX.Y.Z -m "vX.Y.Z" && git push origin vX.Y.Z`.
   - Publish the release: `gh release create vX.Y.Z --title "vX.Y.Z: <summary>" --notes-file <notes>`. Use the CHANGELOG section as the notes, or `--generate-notes` to group merged pull requests by label (see `.github/release.yml`).
   - Close the milestone.
5. Check the live site after the Pages deploy finishes.

## Hotfix
Branch from the latest tag, fix, pull request to `main`, then release as a patch.
