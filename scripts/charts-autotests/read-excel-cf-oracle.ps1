param(
    [string]$FixtureRoot = 'C:\work\slider\charts-autotests\artifacts\developer-cf-fixtures'
)
$ErrorActionPreference = 'Stop'
$resolvedRoot = (Resolve-Path -LiteralPath $FixtureRoot).Path
$excel = $null
$book = $null
try {
    # Отдельный экземпляр; книги только для чтения, макросы выключены.
    $excel = New-Object -ComObject Excel.Application
    $excel.Visible = $false
    $excel.DisplayAlerts = $false
    $excel.AutomationSecurity = 3
    foreach ($variant in @('numeric','quoted-numeric','quoted-text','boolean','computed','original','original-rules')) {
        $file = Join-Path $resolvedRoot ($variant + '.xlsx')
        if (-not (Test-Path -LiteralPath $file)) { if ($variant -like 'original*') { continue }; throw "Fixture отсутствует: $variant" }
        $before = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
        $book = $excel.Workbooks.Open($file, 0, $true)
        $excel.CalculateFull()
        $sheetName = if ($variant -eq 'original-rules') { 'Лист1' } else { 'Sheet1' }
        $addresses = if ($variant -eq 'original-rules') { @('D9','C8','D8') } elseif ($variant -eq 'original') { @('C3','C4') } else { @('B2','B3','B4','B5','B6','B7','E2') }
        $sheet = $book.Worksheets.Item($sheetName)
        $cells = @()
        foreach ($address in $addresses) {
            $cell = $sheet.Range($address)
            $color = [long]$cell.DisplayFormat.Interior.Color
            $cells += [ordered]@{
                sheet = $sheetName; address = $address; value = $cell.Value2
                text = $cell.Text
                rgb = @([int]($color -band 255), [int](($color -shr 8) -band 255), [int](($color -shr 16) -band 255))
            }
            [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($cell)
        }
        [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($sheet)
        $book.Close($false)
        [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($book)
        $book = $null
        $after = (Get-FileHash -LiteralPath $file -Algorithm SHA256).Hash
        if ($before -ne $after) { throw "Исходник изменился: $variant" }
        $oracle = [ordered]@{ sourceSha256 = $before.ToLowerInvariant(); basis = 'Microsoft Excel COM DisplayFormat; readonly; macros disabled'; excelVersion = $excel.Version; cells = $cells }
        [IO.File]::WriteAllText($file + '.oracle.json', ($oracle | ConvertTo-Json -Depth 8), [Text.UTF8Encoding]::new($false))
        Write-Output "$variant : oracle записан, исходник неизменён"
    }
}
finally {
    if ($null -ne $book) { $book.Close($false); [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($book) }
    if ($null -ne $excel) { $excel.Quit(); [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($excel) }
}
