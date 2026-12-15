param([string]$ManifestPath = (Join-Path $PSScriptRoot 'photos.json'))
$ErrorActionPreference = 'Stop'

function Test-PhotoUrl([string]$Url) {
    try {
        $u = [Uri]$Url
        return $u.IsAbsoluteUri -and $u.Scheme -ceq 'https' -and $u.IsDefaultPort -and
            $u.DnsSafeHost -cmatch '^cdn-[0-9]+\.unidyna\.com$' -and !$u.UserInfo -and !$u.Query -and !$u.Fragment -and
            $u.AbsolutePath -cmatch '^/ttl/public/uploads/pic/survey/ttl/[A-Za-z0-9_/%.-]+\.(?i:png|jpe?g|webp)$' -and
            $Url -notmatch '(?i)%2e|%2f|%5c' -and $Url -notmatch '\\'
    } catch { return $false }
}
function Get-ImageKind([byte[]]$Bytes) {
    if ($Bytes.Length -ge 8 -and $Bytes[0] -eq 137 -and $Bytes[1] -eq 80 -and $Bytes[2] -eq 78 -and $Bytes[3] -eq 71 -and $Bytes[4] -eq 13 -and $Bytes[5] -eq 10 -and $Bytes[6] -eq 26 -and $Bytes[7] -eq 10) { return 'png' }
    if ($Bytes.Length -ge 3 -and $Bytes[0] -eq 255 -and $Bytes[1] -eq 216 -and $Bytes[2] -eq 255) { return 'jpeg' }
    if ($Bytes.Length -ge 12 -and [Text.Encoding]::ASCII.GetString($Bytes,0,4) -eq 'RIFF' -and [Text.Encoding]::ASCII.GetString($Bytes,8,4) -eq 'WEBP') { return 'webp' }
    return ''
}
function Get-PhotoHash([string]$Path) {
    $hash = [Security.Cryptography.SHA256]::Create()
    $stream = [IO.File]::OpenRead($Path)
    try { return [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-','') }
    finally { $stream.Dispose(); $hash.Dispose() }
}
function Get-RemotePhoto($Client, [string]$Url) {
    $response = $null; $stream = $null; $memory = $null
    $deadline = New-Object Threading.CancellationTokenSource
    $deadline.CancelAfter(60000)
    try {
        $response = $Client.GetAsync($Url, [Net.Http.HttpCompletionOption]::ResponseHeadersRead, $deadline.Token).GetAwaiter().GetResult()
        if (!$response.IsSuccessStatusCode) { throw ('HTTP ' + [int]$response.StatusCode) }
        $mime = [string]$response.Content.Headers.ContentType.MediaType
        if ($mime -notmatch '^image/(png|jpeg|webp)$') { throw ('Unexpected content type: ' + $mime + ' (possibly a login or block page)') }
        if ($response.Content.Headers.ContentLength -gt 20971520) { throw 'Image exceeds 20 MB' }
        $stream = $response.Content.ReadAsStreamAsync().GetAwaiter().GetResult()
        $memory = New-Object IO.MemoryStream
        $buffer = New-Object byte[] 65536
        while (($n = $stream.ReadAsync($buffer,0,$buffer.Length,$deadline.Token).GetAwaiter().GetResult()) -gt 0) {
            if ($memory.Length + $n -gt 20971520) { throw 'Image exceeds 20 MB' }
            $memory.Write($buffer,0,$n)
        }
        $bytes = $memory.ToArray()
        if (!(Get-ImageKind $bytes)) { throw 'Invalid image signature (not a supported original image)' }
        return ,$bytes
    } finally {
        if ($stream) { $stream.Dispose() }; if ($memory) { $memory.Dispose() }; if ($response) { $response.Dispose() }; $deadline.Dispose()
    }
}
function Invoke-PhotoDownload([string]$InputPath, [scriptblock]$Transport) {
    $inputFile = Get-Item -LiteralPath $InputPath
    $root = $inputFile.DirectoryName
    $manifest = [IO.File]::ReadAllText($inputFile.FullName, [Text.Encoding]::UTF8) | ConvertFrom-Json
    if ($manifest.schema -ne 1 -or !$manifest.photos -or @($manifest.photos).Count -gt 10000) { throw 'Invalid photo manifest' }
    $seen = @{}; $items = @($manifest.photos)
    foreach ($item in $items) {
        $name = [string]$item.name
        if (!(Test-PhotoUrl ([string]$item.url))) { throw 'Manifest contains an unsupported photo URL' }
        if (!$name -or $name.Length -gt 190 -or $name -match '[\x00-\x1f<>:"/\\|?*]' -or $name -match '[. ]$' -or $name -match '^(?i:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(?:\.|$)' -or $name -notmatch '\.(?i:png|jpe?g|webp)$' -or $seen.ContainsKey($name)) { throw 'Manifest contains an unsafe or duplicate file name' }
        $seen[$name] = $true
    }
    $dest = Join-Path $root 'Photos'
    [IO.Directory]::CreateDirectory($dest) | Out-Null
    if ((Get-Item -LiteralPath $dest).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Photos folder must not be a link' }
    $receiptPath = Join-Path $root 'download-receipts.json'
    $previous = @{}
    if (Test-Path -LiteralPath $receiptPath) { try { foreach ($r in @((Get-Content -Raw -LiteralPath $receiptPath -Encoding UTF8 | ConvertFrom-Json))) { $previous[[string]$r.name] = $r } } catch {} }
    $receipts = New-Object 'Collections.Generic.List[object]'
    $failed = New-Object 'Collections.Generic.List[object]'
    $done = New-Object 'Collections.Generic.List[string]'
    $index = 0
    foreach ($item in $items) {
        $index++; $file = Join-Path $dest $item.name
        Write-Host ('[{0}/{1}] {2}' -f $index,$items.Count,$item.name)
        if ((Test-Path -LiteralPath $file) -and ((Get-Item -LiteralPath $file).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Photo destination must not be a link' }
        $old = $previous[[string]$item.name]
        if ($old -and $old.url -ceq $item.url -and (Test-Path -LiteralPath $file) -and (Get-PhotoHash $file) -ceq $old.sha256) {
            $receipts.Add($old); $done.Add($file); Write-Host '  Already verified; skipped.'; continue
        }
        $success = $false; $message = ''
        for ($attempt = 1; $attempt -le 3; $attempt++) {
            try {
                [byte[]]$bytes = & $Transport ([string]$item.url)
                if (!$bytes.Length -or $bytes.Length -gt 20971520 -or !(Get-ImageKind $bytes)) { throw 'Invalid image bytes' }
                $part = $file + '.part'
                if ((Test-Path -LiteralPath $part) -and ((Get-Item -LiteralPath $part).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Temporary destination must not be a link' }
                [IO.File]::WriteAllBytes($part, $bytes)
                Move-Item -LiteralPath $part -Destination $file -Force
                $receipt = [pscustomobject]@{name=$item.name;url=$item.url;sha256=(Get-PhotoHash $file)}
                $receipts.Add($receipt); $done.Add($file); $success = $true
                break
            } catch {
                $messages = New-Object 'Collections.Generic.List[string]'
                $errorItem = $_.Exception
                while ($errorItem) { $messages.Add($errorItem.Message); $errorItem = $errorItem.InnerException }
                $message = $messages -join ' -> '
                Write-Host ('  Attempt {0}: {1}' -f $attempt,$message)
                if ($attempt -lt 3) { Start-Sleep -Seconds $attempt }
            }
        }
        if (!$success) { $failed.Add([pscustomobject]@{name=$item.name;url=$item.url;reason=$message}) }
        [IO.File]::WriteAllText($receiptPath, (ConvertTo-Json -InputObject @($receipts.ToArray()) -Depth 5), (New-Object Text.UTF8Encoding($false)))
    }
    [IO.File]::WriteAllText($receiptPath, (ConvertTo-Json -InputObject @($receipts.ToArray()) -Depth 5), (New-Object Text.UTF8Encoding($false)))
    $report = [pscustomobject]@{project=$manifest.project;completed=$done.Count;failed=$failed.Count;finishedAt=(Get-Date).ToString('o');failures=@($failed.ToArray())}
    [IO.File]::WriteAllText((Join-Path $root 'download-result.json'),($report | ConvertTo-Json -Depth 6),(New-Object Text.UTF8Encoding($false)))
    if (!$done.Count) { throw 'All downloads failed. See download-result.json for HTTP/network errors. No empty ZIP was created.' }
    Add-Type -AssemblyName System.IO.Compression
    $zipPath = Join-Path $root 'ProjectPhotos.zip'
    if ((Test-Path -LiteralPath $zipPath) -and ((Get-Item -LiteralPath $zipPath).Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'ZIP destination must not be a link' }
    $zipFile = [IO.File]::Open($zipPath,[IO.FileMode]::Create)
    $zip = New-Object IO.Compression.ZipArchive($zipFile, [IO.Compression.ZipArchiveMode]::Create, $false)
    try {
        foreach ($file in $done) {
            $entry = $zip.CreateEntry([IO.Path]::GetFileName($file), [IO.Compression.CompressionLevel]::NoCompression)
            $outputStream = $entry.Open(); $inputStream = [IO.File]::OpenRead($file)
            try { $inputStream.CopyTo($outputStream) } finally { $inputStream.Dispose(); $outputStream.Dispose() }
        }
        if ($failed.Count) {
            $entry = $zip.CreateEntry('download-failures.json'); $writer = New-Object IO.StreamWriter($entry.Open(), [Text.Encoding]::UTF8)
            try { $writer.Write(($report | ConvertTo-Json -Depth 6)) } finally { $writer.Dispose() }
        }
    } finally { $zip.Dispose(); $zipFile.Dispose() }
    Write-Host ('Completed: {0}; failed: {1}. ZIP: {2}' -f $done.Count,$failed.Count,$zipPath)
    if ($failed.Count) { Write-Host 'Run again to retry failed photos. Verified photos will be skipped.' }
    return $report
}

if ($MyInvocation.InvocationName -ne '.') {
    $client = $null
    try {
        Add-Type -AssemblyName System.Net.Http
        [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
        $handler = New-Object Net.Http.HttpClientHandler
        $handler.AllowAutoRedirect = $false
        $handler.DefaultProxyCredentials = [Net.CredentialCache]::DefaultCredentials
        $client = New-Object Net.Http.HttpClient($handler)
        $client.Timeout = [TimeSpan]::FromSeconds(60)
        $client.DefaultRequestHeaders.UserAgent.ParseAdd('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36')
        $client.DefaultRequestHeaders.Accept.ParseAdd('image/png,image/jpeg,image/webp')
        Invoke-PhotoDownload $ManifestPath { param($url) Get-RemotePhoto $client $url } | Out-Null
    } catch { Write-Host ('Download stopped: ' + $_.Exception.Message) -ForegroundColor Red; exit 1 }
    finally { if ($client) { $client.Dispose() } }
}


