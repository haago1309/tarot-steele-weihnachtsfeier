# Server als Windows-Dienst (falls der Server auf einem Windows-Rechner läuft)

Mit [NSSM](https://nssm.cc) (Autostart nach Neustart, automatischer Neustart bei Absturz):

```
nssm install TarotSteele "C:\Program Files\nodejs\node.exe" "node_modules\tsx\dist\cli.mjs --env-file=.env apps\server\src\main.ts"
nssm set TarotSteele AppDirectory C:\tarot-steele
nssm set TarotSteele AppExit Default Restart
nssm set TarotSteele AppRestartDelay 2000
nssm set TarotSteele AppStdout C:\tarot-steele\logs\server.log
nssm set TarotSteele AppStderr C:\tarot-steele\logs\server.log
nssm start TarotSteele
```

Firewall: eingehend nur Port 8790 und nur von der IP der Steele:

```
New-NetFirewallRule -DisplayName "Tarot-Steele" -Direction Inbound -Protocol TCP -LocalPort 8790 -RemoteAddress <STEELE-IP> -Action Allow
```
