# Makes the app's private signing key on this computer, keeps a backup in Documents and gives it to GitHub as two
# secrets that only the main branch can use. Run it once (double-click "Make signing key.bat"). Running it again
# reuses the key it made before. The key and its password are never shown.
param([string]$TestFolder)   # tests only: make a key in this folder and stop
$ErrorActionPreference = 'Stop'
$repo = 'clk1408-byte/bike-trainer'
$folder = if ($TestFolder) { $TestFolder } else { Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'GPX Ride World signing key' }
$keyFile = Join-Path $folder 'signing-key.p12'
$passFile = Join-Path $folder 'password.txt'

if ((Test-Path $keyFile) -and (Test-Path $passFile)) {
    Write-Host "Using the key already in $folder"
} else {
    New-Item -ItemType Directory -Force $folder | Out-Null
    $bytes = New-Object byte[] 24
    [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
    $password = [Convert]::ToBase64String($bytes).Replace('+', 'A').Replace('/', 'B')
    $cert = New-SelfSignedCertificate -Type Custom -Subject 'CN=GPX Ride World' -KeyAlgorithm RSA -KeyLength 4096 `
        -HashAlgorithm SHA256 -KeyUsage DigitalSignature -KeyExportPolicy Exportable `
        -CertStoreLocation Cert:\CurrentUser\My -NotAfter (Get-Date).AddYears(40)
    try {
        Export-PfxCertificate -Cert $cert -FilePath $keyFile -Password (ConvertTo-SecureString $password -AsPlainText -Force) | Out-Null
    } finally {
        Remove-Item -Path "Cert:\CurrentUser\My\$($cert.Thumbprint)" -DeleteKey
    }
    Set-Content -Path $passFile -Value $password -NoNewline -Encoding ascii
    Write-Host "Made a new key in $folder"
}
if ($TestFolder) { exit 0 }

$key = [Convert]::ToBase64String([IO.File]::ReadAllBytes($keyFile))
$password = (Get-Content -Raw $passFile).Trim()

$done = $false
if (Get-Command gh -ErrorAction SilentlyContinue) {
    $ErrorActionPreference = 'Continue'
    gh auth status *> $null
    if ($LASTEXITCODE -eq 0) {
        '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}' | gh api -X PUT "repos/$repo/environments/release" --input - | Out-Null
        if ($LASTEXITCODE -eq 0) {
            gh api -X POST "repos/$repo/environments/release/deployment-branch-policies" -f name=main *> $null
            $key | gh secret set BIKETRAINER_KEYSTORE_B64 --env release --repo $repo
            $first = $LASTEXITCODE
            $password | gh secret set BIKETRAINER_KEYSTORE_PASS --env release --repo $repo
            $done = ($first -eq 0 -and $LASTEXITCODE -eq 0)
        }
    }
    $ErrorActionPreference = 'Stop'
}

if (-not $done) {
    Write-Host ''
    Write-Host 'A GitHub page will open. On it:'
    Write-Host '  1. Press "New environment", type  release  and press "Configure environment".'
    Write-Host '  2. Under "Deployment branches and tags" choose "Selected branches and tags",'
    Write-Host '     press "Add deployment branch or tag rule", type  main  and save it.'
    Write-Host '  3. Under "Environment secrets" press "Add environment secret".'
    Start-Process "https://github.com/$repo/settings/environments"
    Read-Host 'Press Enter here when you are at the box for the first secret'
    Set-Clipboard -Value 'BIKETRAINER_KEYSTORE_B64'
    Read-Host 'The NAME is copied: paste it into "Name", then press Enter here'
    Set-Clipboard -Value $key
    Read-Host 'The VALUE is copied: paste it into "Value", press "Add secret", then press Enter here'
    Set-Clipboard -Value 'BIKETRAINER_KEYSTORE_PASS'
    Read-Host 'Press "Add environment secret" again. Paste the second NAME, then press Enter here'
    Set-Clipboard -Value $password
    Read-Host 'Paste the VALUE, press "Add secret", then press Enter here'
    Set-Clipboard -Value ' '
}

Write-Host ''
Write-Host 'Done. Now copy this folder to a USB stick or a password manager. Without it the app can never be updated again:'
Write-Host "  $folder"
Start-Process $folder
