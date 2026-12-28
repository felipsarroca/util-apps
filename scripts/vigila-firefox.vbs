' Executa la vigilancia sense obrir cap finestra
Set fso = CreateObject("Scripting.FileSystemObject")
ruta = fso.GetParentFolderName(WScript.ScriptFullName) & "\vigila-firefox.ps1"
WScript.Quit CreateObject("WScript.Shell").Run("powershell.exe -NoProfile -NonInteractive -ExecutionPolicy Bypass -File """ & ruta & """", 0, True)
