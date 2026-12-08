# setup.ps1 - CuJi Taro 一键初始化脚本
# Usage: .\setup.ps1

$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$pnpmVersion = ((Get-Content "$root\package.json" -Raw | ConvertFrom-Json).packageManager -split '@')[-1]
$npmRegistry = 'https://packagefeedproxy.microsoft.io/npm/'

function Log($msg) { Write-Host "[setup] $msg" -ForegroundColor Cyan }
function Ok($msg)  { Write-Host "[ok]    $msg" -ForegroundColor Green }
function Warn($msg){ Write-Host "[warn]  $msg" -ForegroundColor Yellow }
function Fail($msg){ Write-Host "[fail]  $msg" -ForegroundColor Red; exit 1 }
function Invoke-Native($failureMessage, [scriptblock]$command) {
    & $command
    if ($LASTEXITCODE -ne 0) { Fail $failureMessage }
}
function Invoke-WithMicrosoftRegistry($failureMessage, [scriptblock]$command) {
    $hadRegistry = Test-Path Env:npm_config_registry
    $previousRegistry = $env:npm_config_registry
    try {
        $env:npm_config_registry = $npmRegistry
        Invoke-Native $failureMessage $command
    } finally {
        if ($hadRegistry) { $env:npm_config_registry = $previousRegistry }
        else { Remove-Item Env:npm_config_registry -ErrorAction SilentlyContinue }
    }
}

Log "CuJi Taro 项目初始化"
Log "================================"

# ── 1. 检查 pnpm ──
Log "检查 pnpm..."
$currentPnpmVersion = if (Get-Command pnpm -ErrorAction SilentlyContinue) { (pnpm --version).Trim() }
if ($currentPnpmVersion -ne $pnpmVersion) {
    $displayPnpmVersion = if ($currentPnpmVersion) { $currentPnpmVersion } else { '未安装' }
    Warn "需要 pnpm $pnpmVersion，当前版本: $displayPnpmVersion"
    if (-not (Get-Command npm -ErrorAction SilentlyContinue)) { Fail "npm 未安装，无法安装 pnpm" }

    Invoke-WithMicrosoftRegistry "pnpm $pnpmVersion 安装失败" { npm install -g "pnpm@$pnpmVersion" }

    $currentPnpmVersion = (pnpm --version).Trim()
    if ($LASTEXITCODE -ne 0 -or $currentPnpmVersion -ne $pnpmVersion) {
        Fail "pnpm 版本校验失败，期望 $pnpmVersion，实际 $currentPnpmVersion"
    }
}
Ok "pnpm $pnpmVersion 已就绪"

# ── 2. 安装 workspace 依赖 ──
Log "安装 workspace 依赖 (app/server/admin)..."
Set-Location $root
Invoke-WithMicrosoftRegistry "workspace 依赖安装失败" { pnpm install }
Ok "workspace 依赖安装完成"

# ── 3. 检查 server/.env ──
Log "检查 server 环境变量..."
Set-Location "$root\server"
if (-not (Test-Path ".env")) {
    if (Test-Path ".env.example") {
        Copy-Item ".env.example" ".env"
        Warn ".env 不存在，已从 .env.example 复制"
        Warn "请编辑 server/.env 填写真实配置后重新运行"
        Write-Host ""
        Write-Host "  需要配置的关键字段：" -ForegroundColor Yellow
        Write-Host "    DATABASE_URL   - MySQL 连接字符串" -ForegroundColor Yellow
        Write-Host "    JWT_SECRET     - JWT 密钥" -ForegroundColor Yellow
        Write-Host "    WECHAT_APPID   - 微信小程序 AppID" -ForegroundColor Yellow
        Write-Host "    WECHAT_SECRET  - 微信小程序 Secret" -ForegroundColor Yellow
        Write-Host ""
        exit 0
    } else {
        Fail "server/.env 和 .env.example 都不存在，无法继续"
    }
} else {
    Ok ".env 已存在"
}

# ── 4. 确保本地 MySQL (cuji-mysql) 运行中 ──
Log "检查本地 MySQL 容器 (cuji-mysql)..."
if (Get-Command docker -ErrorAction SilentlyContinue) {
    $existing = (docker ps -a --filter "name=^/cuji-mysql$" --format "{{.Names}}" 2>$null)
    if ($existing -eq 'cuji-mysql') {
        $running = (docker ps --filter "name=^/cuji-mysql$" --format "{{.Names}}" 2>$null)
        if ($running -eq 'cuji-mysql') {
            Ok "cuji-mysql 已在运行"
        } else {
            Log "  启动已存在的 cuji-mysql..."
            docker start cuji-mysql | Out-Null
            if ($LASTEXITCODE -ne 0) { Fail "cuji-mysql 启动失败（端口 3306 可能被占用，或容器损坏）" }
            Ok "cuji-mysql 已启动"
        }
    } else {
        Log "  创建并启动 cuji-mysql (mysql:8, 端口 3306)..."
        docker run -d --name cuji-mysql `
            -e MYSQL_ROOT_PASSWORD=cuji_root_2024 `
            -e MYSQL_DATABASE=cuji `
            -e MYSQL_USER=cuji_app `
            -e MYSQL_PASSWORD=cuji_app_2024 `
            -p 3306:3306 `
            -v cuji_mysql_data:/var/lib/mysql `
            mysql:8 | Out-Null
        if ($LASTEXITCODE -ne 0) { Fail "cuji-mysql 创建失败（端口 3306 可能被占用，或 docker 未运行）" }
        Ok "cuji-mysql 已创建"
    }

    # 等待 MySQL 端口就绪（首次创建会执行 initdb，端口在初始化完成前不可用）
    Log "  等待 MySQL 就绪 (localhost:3306)..."
    $ready = $false
    foreach ($i in 1..60) {
        if ((Test-NetConnection -ComputerName 127.0.0.1 -Port 3306 -WarningAction SilentlyContinue -InformationLevel Quiet)) {
            $ready = $true; break
        }
        Start-Sleep -Seconds 2
    }
    if ($ready) { Ok "  MySQL 已就绪" } else { Warn "  MySQL 端口 3306 未在 120s 内就绪，后续 Prisma 步骤可能失败" }

    Warn "注意：本地开发请勿使用 docker-compose 的 mysql 服务（仅用于生产，会创建空的重复容器）"
} else {
    Warn "未检测到 docker，跳过 cuji-mysql 检查。请确保 MySQL 监听 localhost:3306"
}

# ── 5. Prisma generate + migrate + seed ──
Log "初始化数据库..."
Log "  生成 Prisma Client..."
Invoke-Native "Prisma Client 生成失败" { npx prisma generate }
Ok "  Prisma Client 生成完成"

Log "  执行数据库迁移..."
Invoke-Native "数据库迁移失败" { npx prisma migrate deploy }
Ok "  迁移完成"

Log "  写入初始数据..."
Invoke-Native "Seed 失败" { pnpm run db:seed }
Ok "  Seed 完成"

# ── 6. 检测局域网 IP ──
$ip = (Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
        $_.IPAddress -notlike '127.*' -and
        $_.IPAddress -notlike '169.*' -and
        $_.IPAddress -notlike '172.*' -and
        $_.PrefixOrigin -eq 'Dhcp'
    } | Select-Object -First 1).IPAddress

if (-not $ip) {
    $ip = (Get-NetIPAddress -AddressFamily IPv4 |
        Where-Object { $_.IPAddress -notlike '127.*' -and $_.IPAddress -notlike '169.*' } |
        Sort-Object PrefixLength | Select-Object -First 1).IPAddress
}

# ── 7. 更新前端 BASE_URL ──
if ($ip) {
    Log "更新前端 BASE_URL -> http://${ip}:3000/api/v1"
    $requestFile = "$root\app\src\utils\request.ts"
    $content = Get-Content $requestFile -Raw -Encoding UTF8
    $newContent = $content -replace "http://[\d.]+:3000/api/v1", "http://${ip}:3000/api/v1"
    [System.IO.File]::WriteAllText($requestFile, $newContent, [System.Text.UTF8Encoding]::new($false))
    Ok "BASE_URL 已更新"
} else {
    Warn "无法检测局域网 IP，BASE_URL 未更新"
}

# ── 完成 ──
Set-Location $root
Write-Host ""
Write-Host "================================" -ForegroundColor Green
Write-Host " 初始化完成！" -ForegroundColor Green
Write-Host "================================" -ForegroundColor Green
Write-Host ""
Write-Host "  安装依赖:  pnpm install"
Write-Host "  启动后端:  pnpm dev:server"
Write-Host "  启动小程序: pnpm dev:weapp"
Write-Host "  启动 H5:   pnpm dev:h5"
Write-Host "  启动管理端: pnpm dev:admin"
if ($ip) {
    Write-Host "  手机访问:  http://${ip}:3000/api/v1"
}
Write-Host ""
