# Als Administrator auf der Steele ausführen. Stellt Energie, Benachrichtigungen und Bildschirmsperre ab.
# Ändert nichts am Netzwerk. Rückgängig: siehe Runbook, Abschnitt Abbau.
powercfg /change monitor-timeout-ac 0
powercfg /change standby-timeout-ac 0
powercfg /change hibernate-timeout-ac 0
powercfg /change disk-timeout-ac 0
# Bildschirmschoner und Sperrbildschirm aus
reg add "HKCU\Control Panel\Desktop" /v ScreenSaveActive /t REG_SZ /d 0 /f
reg add "HKLM\SOFTWARE\Policies\Microsoft\Windows\Personalization" /v NoLockScreen /t REG_DWORD /d 1 /f
# Benachrichtigungen (Toasts) aus
reg add "HKCU\Software\Microsoft\Windows\CurrentVersion\PushNotifications" /v ToastEnabled /t REG_DWORD /d 0 /f
# Edge-Wischgesten (Kanten-Wischen) aus
reg add "HKLM\SOFTWARE\Policies\Microsoft\Windows\EdgeUI" /v AllowEdgeSwipe /t REG_DWORD /d 0 /f
# Bildschirmtastatur nicht automatisch einblenden (es gibt keine Texteingaben)
reg add "HKCU\Software\Microsoft\TabletTip\1.7" /v EnableDesktopModeAutoInvoke /t REG_DWORD /d 0 /f
Write-Host "Fertig. Windows-Updates bis nach der Feier pausieren: Einstellungen > Windows Update > Updates aussetzen."
