param([string]$InputFile,[string]$OutputFile)
$word=$null; $doc=$null
try {
 $word=New-Object -ComObject Word.Application
 $word.Visible=$false
 $word.DisplayAlerts=0
 $word.AutomationSecurity=3
 $doc=$word.Documents.Open((Resolve-Path $InputFile).Path,$false,$true)
 $doc.ExportAsFixedFormat([IO.Path]::GetFullPath($OutputFile),17)
 Write-Output ('PDF: '+$OutputFile)
 Write-Output ('Pages: '+$doc.ComputeStatistics(2))
} finally {
 if($doc){$doc.Close(0);[void][Runtime.InteropServices.Marshal]::ReleaseComObject($doc)}
 if($word){$word.Quit();[void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)}
}
