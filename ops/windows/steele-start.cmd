@echo off
rem Startet die Tarot-Steele im Edge-Kiosk. In den Autostart des Steele-Kontos legen
rem (Win+R, shell:startup, Verknüpfung auf diese Datei) oder als Kiosk-App über
rem "Zugewiesener Zugriff" einrichten (siehe Runbook).
rem SERVER-ADRESSE ersetzen, z. B. http://10.0.0.5:8790/
set STEELE_URL=SERVER-ADRESSE
rem Bei Absturz des Browsers sofort neu starten
:loop
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --kiosk "%STEELE_URL%" --edge-kiosk-type=fullscreen --kiosk-idle-timeout-minutes=10 --no-first-run --disable-pinch --overscroll-history-navigation=0 --disable-features=TouchpadOverscrollHistoryNavigation
timeout /t 2 /nobreak >nul
goto loop
