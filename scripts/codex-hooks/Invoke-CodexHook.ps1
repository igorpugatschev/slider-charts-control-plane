param(
    [ValidateSet("pre-task", "pre-edit", "pre-commit", "post-task")]
    [string]$Phase = "pre-task",

    [string]$ConfigPath = "",

    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$RunnerArgs = @()
)

$ErrorActionPreference = "Stop"
$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RepoRoot = Resolve-Path (Join-Path $ScriptDir "..\..")
$Runner = Join-Path $ScriptDir "run-codex-hook.js"

if ([string]::IsNullOrWhiteSpace($ConfigPath)) {
    node $Runner --phase $Phase @RunnerArgs
} else {
    node $Runner --phase $Phase --config $ConfigPath @RunnerArgs
}
exit $LASTEXITCODE
