$word=$null; $doc=$null
try {
 $word=New-Object -ComObject Word.Application
 $word.Visible=$false
 $word.DisplayAlerts=0
 $word.AutomationSecurity=3
 $path=(Resolve-Path 'docs/srs-revised/HotelOps-SRS-Revised-2026-11-27.docx').Path
 $doc=$word.Documents.Open($path,$false,$false)
 Write-Output ('TOCs: '+$doc.TablesOfContents.Count)
 $doc.Repaginate()
 foreach($toc in $doc.TablesOfContents){$toc.UpdatePageNumbers()}
 $doc.Save()
 $doc.ExportAsFixedFormat([IO.Path]::ChangeExtension($path,'.pdf'),17)
 Write-Output ('Pages: '+$doc.ComputeStatistics(2))
} finally {
 if($doc){$doc.Close(0);[void][Runtime.InteropServices.Marshal]::ReleaseComObject($doc)}
 if($word){$word.Quit();[void][Runtime.InteropServices.Marshal]::ReleaseComObject($word)}
}
