Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue | % { Stop-Process -Id $_.OwningProcess -Force }
Start-Sleep 2
Start-Process python -ArgumentList "-m","uvicorn","backend.main:app","--port","8000" -WorkingDirectory "d:\Code Base\2026\HProjects\tTechH" -RedirectStandardError "d:\Code Base\2026\HProjects\tTechH\data\server.log" -RedirectStandardOutput "d:\Code Base\2026\HProjects\tTechH\data\server.out" -WindowStyle Hidden
for($i=0;$i -lt 40;$i++){ Start-Sleep 1; try{ $null=Invoke-RestMethod localhost:8000/api/meta; break }catch{} }
