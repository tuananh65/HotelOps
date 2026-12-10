param([string]$NameFilter = '*.docx')
$ErrorActionPreference = 'Stop'
$outputRoot = 'F:\Hotelops2\output'
$renderRoot = Join-Path $outputRoot 'audit\rendered'
New-Item -ItemType Directory -Force -Path $renderRoot | Out-Null
$ownedWord = $null
$results = @()
try {
    $ownedWord = New-Object -ComObject Word.Application
    $ownedWord.Visible = $false
    $ownedWord.DisplayAlerts = 0
    $ownedWord.AutomationSecurity = 3
    $ownedWord.Options.UpdateLinksAtOpen = $false
    $ownedWord.Options.Pagination = $false
    foreach ($file in Get-ChildItem (Join-Path $outputRoot 'final') -Filter $NameFilter | Where-Object { -not $_.Name.StartsWith('~$') }) {
        $document = $null
        try {
            Write-Output ('Opening ' + $file.Name)
            $document = $ownedWord.Documents.Open($file.FullName, $false, $false, $false)
            Write-Output ('Updating fields ' + $file.Name)
            $fieldResult = $document.Fields.Update()
            foreach ($toc in $document.TablesOfContents) { $toc.Update() }
            foreach ($tof in $document.TablesOfFigures) { $tof.Update() }
            foreach ($section in $document.Sections) {
                foreach ($header in $section.Headers) { if ($header.Exists) { [void]$header.Range.Fields.Update() } }
                foreach ($footer in $section.Footers) { if ($footer.Exists) { [void]$footer.Range.Fields.Update() } }
            }
            $document.Repaginate()
            Write-Output ('Repaginated ' + $file.Name)
            $pages = $null
            $pdf = Join-Path $renderRoot ($file.BaseName + '.pdf')
            Write-Output ('Saving ' + $file.Name)
            $document.Save()
            Write-Output ('Exporting ' + $file.Name)
            $document.ExportAsFixedFormat($pdf, 17)
            $results += [pscustomobject]@{ file=$file.Name; opened=$true; fieldUpdateResult=$fieldResult; pages=$pages; pdf=$pdf; error=$null }
            Write-Output ($file.Name + ': ' + $pages + ' pages, exported PDF')
        } catch {
            $results += [pscustomobject]@{ file=$file.Name; opened=$false; error=$_.Exception.Message }
            Write-Output ($file.Name + ': ' + $_.Exception.Message)
        } finally {
            if ($null -ne $document) { $document.Close(0); [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($document) }
        }
        $results | ConvertTo-Json -Depth 5 | Set-Content (Join-Path $outputRoot ('audit\word-render-results-' + ($file.BaseName -replace '[^a-zA-Z0-9.-]', '_') + '.json')) -Encoding UTF8
    }
} finally {
    if ($null -ne $ownedWord) { $ownedWord.Quit(); [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($ownedWord) }
    [GC]::Collect(); [GC]::WaitForPendingFinalizers()
}
