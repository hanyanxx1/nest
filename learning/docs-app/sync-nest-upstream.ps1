# Sync this fork with nestjs/nest.
# Usage:
#   .\sync-nest-upstream.ps1
#   .\sync-nest-upstream.ps1 -Upstream upstream -MainBranch master -LearningBranch learning/nest-source
[CmdletBinding()]
param(
    [string]$Upstream = 'upstream',
    [string]$MainBranch = 'master',
    [string]$LearningBranch = 'learning/nest-source'
)

$ErrorActionPreference = 'Stop'

function Invoke-Git {
    param([string[]]$GitArgs)
    & git @GitArgs
    if ($LASTEXITCODE -ne 0) {
        throw "git $($GitArgs -join ' ') failed (exit $LASTEXITCODE)"
    }
}

# 1. Safety checks: no tracked local changes, no merge in progress.
$dirty = git status --porcelain --untracked-files=no
if ($dirty) {
    throw 'Tracked files have uncommitted changes. Commit or stash them first.'
}

$mergeHead = git rev-parse --verify -q MERGE_HEAD
if ($mergeHead) {
    throw 'A merge is already in progress. Finish it (git commit) or abort it (git merge --abort) first.'
}

# 2. Fetch latest upstream commits.
Invoke-Git @('fetch', $Upstream, '--prune')

# 3. Fast-forward the main branch and push it.
Invoke-Git @('checkout', $MainBranch)
Invoke-Git @('merge', '--ff-only', "$Upstream/$MainBranch")
Invoke-Git @('push', 'origin', $MainBranch)

# 4. Merge upstream into the learning branch.
Invoke-Git @('checkout', $LearningBranch)
& git merge --no-edit "$Upstream/$MainBranch"
if ($LASTEXITCODE -ne 0) {
    Write-Host ''
    Write-Host 'Merge stopped. Resolve conflicts, then:'
    Write-Host '  git add <files>'
    Write-Host '  git commit'
    Write-Host "  git push origin $LearningBranch"
    exit 1
}

Invoke-Git @('push', 'origin', $LearningBranch)

Write-Host ''
Write-Host "Sync complete: $LearningBranch is up to date with $Upstream/$MainBranch."
