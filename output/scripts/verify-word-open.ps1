$ErrorActionPreference='Stop'
$app=$null
$rows=@()
try{
 $app=New-Object -ComObject Word.Application
 $app.Visible=$false;$app.DisplayAlerts=0;$app.AutomationSecurity=3
 $app.Options.UpdateLinksAtOpen=$false
 foreach($f in Get-ChildItem F:\Hotelops2\output\final -Filter *.docx | Where-Object {-not $_.Name.StartsWith('~$')}){
  $doc=$app.Documents.Open($f.FullName,$false,$true,$false)
  $rows += [pscustomobject]@{file=$f.Name;opened=$true;readOnly=$true;repairModeRequested=$false;saved=$false}
  $rows | ConvertTo-Json -Depth 4 | Set-Content F:\Hotelops2\output\audit\word-open-verification.json -Encoding UTF8
  Write-Output ($f.Name+': opened read-only')
  $doc.Close(0)
 }
}finally{if($app){$app.Quit()}}
