[CmdletBinding()]
param(
    [string]$EnvPath = (Join-Path (Resolve-Path (Join-Path $PSScriptRoot "..")).Path ".env"),
    [string]$VariableName = "GITLAB_PERSONAL_TOKEN",
    [string]$HostName = "gitlab.example.internal",
    [string]$UserName = "oauth2"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Read-DotEnvValue {
    param(
        [Parameter(Mandatory = $true)]
        [string]$Path,
        [Parameter(Mandatory = $true)]
        [string]$Name
    )

    if (-not (Test-Path -LiteralPath $Path)) {
        throw "Файл .env не найден: $Path"
    }

    foreach ($line in Get-Content -LiteralPath $Path) {
        if ($line -match "^\s*#") {
            continue
        }

        if ($line -match "^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$") {
            if ($matches[1] -ne $Name) {
                continue
            }

            $value = $matches[2].Trim()
            if (
                ($value.StartsWith('"') -and $value.EndsWith('"')) -or
                ($value.StartsWith("'") -and $value.EndsWith("'"))
            ) {
                $value = $value.Substring(1, $value.Length - 2)
            }

            return $value
        }
    }

    throw "Переменная $Name не найдена в $Path"
}

$token = Read-DotEnvValue -Path $EnvPath -Name $VariableName
if ([string]::IsNullOrWhiteSpace($token)) {
    throw "Переменная $VariableName пуста"
}

$git = Get-Command git -ErrorAction Stop

& $git.Source config --global --unset-all "credential.https://$HostName.helper" 2>$null
& $git.Source config --global "credential.https://$HostName.helper" manager
& $git.Source config --global "credential.https://$HostName.provider" generic
& $git.Source config --global "credential.https://$HostName.username" $UserName

$credential = @(
    "protocol=https"
    "host=$HostName"
    "username=$UserName"
    "password=$token"
    ""
) -join "`n"

$credential | & $git.Source credential approve
if ($LASTEXITCODE -ne 0) {
    throw "Не удалось сохранить credential для https://$HostName"
}

Write-Host "Git credential для https://$HostName сохранен через Git Credential Manager."
