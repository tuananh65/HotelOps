$w=$null
try{
 $w=New-Object -ComObject Word.Application
 $w.Visible=$false;$w.DisplayAlerts=0;$w.AutomationSecurity=3;$w.Options.UpdateLinksAtOpen=$false
 $d=$w.Documents.Open('F:\Hotelops2\output\audit\Document_Update_Summary.docx',$false,$true,$false)
 Write-Output 'Document_Update_Summary.docx: opened read-only without repair mode'
 $d.Close(0)
}finally{if($w){$w.Quit()}}
