$ErrorActionPreference='Stop'
$excel=$null
$result=@()
try {
 $excel=New-Object -ComObject Excel.Application
 $excel.Visible=$false
 $excel.DisplayAlerts=$false
 $excel.AutomationSecurity=3
 foreach($f in Get-ChildItem F:\Hotelops2\output\final -Filter *.xlsx){
  $b=$excel.Workbooks.Open($f.FullName,0,$true)
  $result += [pscustomobject]@{file=$f.Name; opened=$true; worksheets=$b.Worksheets.Count; saved=$false; recalculated=$false}
  Write-Output ($f.Name + ': opened read-only')
  $b.Close($false)
  [void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($b)
 }
 $result | ConvertTo-Json -Depth 5 | Set-Content F:\Hotelops2\output\audit\excel-open-verification.json -Encoding UTF8
}finally{if($excel){$excel.Quit();[void][Runtime.InteropServices.Marshal]::FinalReleaseComObject($excel)}}
