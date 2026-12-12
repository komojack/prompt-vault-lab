param([switch]$InstallAwsCli, [switch]$InstallStrands, [switch]$SkipAppInstall)

$ErrorActionPreference = 'Stop'
$projectRoot = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$taskTemp = Join-Path $projectRoot '.task_tmp'
$toolRoot = Join-Path $projectRoot '.tools'
New-Item -ItemType Directory -Path $taskTemp,$toolRoot -Force | Out-Null
$env:TEMP = $taskTemp
$env:TMP = $taskTemp
$env:NEXT_TELEMETRY_DISABLED = '1'
$env:AWS_AMPLIFY_TELEMETRY = '0'
$env:AWS_PAGER = ''
$env:npm_config_cache = Join-Path $taskTemp 'npm-cache'
New-Item -ItemType Directory -Path $env:npm_config_cache -Force | Out-Null

$nodeCommand = Get-Command node -ErrorAction Stop
$nodeVersion = (& $nodeCommand.Source --version).TrimStart('v')
if ([version]$nodeVersion -lt [version]'22.12.0') { throw '需要 Node.js 22.12 或更新版本。' }
$npmCommand = Get-Command npm.cmd -ErrorAction Stop

Push-Location $projectRoot
try {
  if (-not $SkipAppInstall) {
    & $npmCommand.Source ci --no-audit --no-fund
    if ($LASTEXITCODE -ne 0) { throw '应用依赖安装失败。' }
  }

  $stateFile = Join-Path $toolRoot 'state.json'
  $toolState = if (Test-Path -LiteralPath $stateFile) { Get-Content -LiteralPath $stateFile -Raw | ConvertFrom-Json -AsHashtable } else { @{} }

  if ($InstallAwsCli) {
    $existingAws = Get-Command aws -ErrorAction SilentlyContinue
    if ($existingAws) { $toolState.aws = $existingAws.Source }
    elseif ($toolState.aws -and (Test-Path -LiteralPath $toolState.aws)) { Write-Host '复用项目已准备的 Amazon CLI。' }
    else {
      $installerPath = Join-Path $taskTemp 'AWSCLIV2.msi'
      $extractPath = Join-Path $toolRoot 'aws-cli'
      $installerLog = Join-Path $taskTemp 'aws-cli-extract.log'
      Write-Host '下载官方 Amazon CLI 安装包到项目临时目录。'
      Invoke-WebRequest -Uri 'https://awscli.amazonaws.com/AWSCLIV2.msi' -OutFile $installerPath
      New-Item -ItemType Directory -Path $extractPath -Force | Out-Null
      Write-Host '将 Amazon CLI 提取到项目工具目录。'
      $installerArguments = @('/a',('"' + $installerPath + '"'),'/qn',('TARGETDIR="' + $extractPath + '"'),'/l*v',('"' + $installerLog + '"'))
      $installerProcess = Start-Process -FilePath 'msiexec.exe' -ArgumentList $installerArguments -WindowStyle Hidden -Wait -PassThru
      if ($installerProcess.ExitCode -ne 0) { throw ('Amazon CLI 提取失败，退出码 ' + $installerProcess.ExitCode + '。请查看 ' + $installerLog) }
      $awsExecutable = Get-ChildItem -LiteralPath $extractPath -Filter aws.exe -File -Recurse | Select-Object -First 1
      if (-not $awsExecutable) { throw '提取结果未找到 aws.exe。' }
      $toolState.aws = $awsExecutable.FullName
    }
  }

  if ($InstallStrands) {
    $strandsRoot = Join-Path $toolRoot 'strands'
    New-Item -ItemType Directory -Path $strandsRoot -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path $projectRoot 'tools\strands\package.json') -Destination (Join-Path $strandsRoot 'package.json')
    Copy-Item -LiteralPath (Join-Path $projectRoot 'tools\strands\package-lock.json') -Destination (Join-Path $strandsRoot 'package-lock.json')
    Push-Location $strandsRoot
    try {
      & $npmCommand.Source ci --no-audit --no-fund
      if ($LASTEXITCODE -ne 0) { throw 'Strands CLI 安装失败。' }
    } finally { Pop-Location }
    $toolState.strands = Join-Path $strandsRoot 'node_modules\@strands-agents\cli\bin\strands.js'
  }

  $toolState | ConvertTo-Json | Set-Content -LiteralPath $stateFile -Encoding utf8
  if ($toolState.aws -and -not (Test-Path -LiteralPath (Join-Path $projectRoot 'amplify.local.json'))) {
    & $toolState.aws amplifygen3 local init --type fullstack --skip-install
    if ($LASTEXITCODE -ne 0) { throw '本地 Backend 初始化失败。' }
  }
  Write-Host '准备完成。运行 npm run doctor 查看各阶段环境状态。'
} finally { Pop-Location }
