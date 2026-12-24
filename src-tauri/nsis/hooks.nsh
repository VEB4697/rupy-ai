; Rupy.AI NSIS installer hooks (Windows)
; - Upgrades preserve user data automatically in %APPDATA%\ai.rupy.workbench
; - Uninstall asks before deleting local user data / database backups

!macro NSIS_HOOK_PREINSTALL
  ; Back up existing local workspace data before upgrade migrations run (excludes large GGUF models & prior backups)
  IfFileExists "$APPDATA\ai.rupy.workbench\*.*" 0 skip_backup
    CreateDirectory "$APPDATA\ai.rupy.workbench\backups\pre-upgrade"
    nsExec::ExecToLog 'powershell -NoProfile -NonInteractive -Command "Get-ChildItem -Path \"$env:APPDATA\ai.rupy.workbench\" -Exclude backups,models -ErrorAction SilentlyContinue | Copy-Item -Destination \"$env:APPDATA\ai.rupy.workbench\backups\pre-upgrade\" -Recurse -Force -ErrorAction SilentlyContinue"'
  skip_backup:
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  MessageBox MB_YESNO|MB_ICONQUESTION "Do you also want to delete your local Rupy.AI workspace data (parts, projects, invoices, and downloaded models)?$\r$\n$\r$\nChoose No to keep your data for future upgrades." IDNO keep_user_data
    RMDir /r "$APPDATA\ai.rupy.workbench"
  keep_user_data:
!macroend
