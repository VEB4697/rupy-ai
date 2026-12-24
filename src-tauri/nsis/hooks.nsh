; Rupy.AI NSIS installer hooks (Windows)
; - Upgrades preserve user data automatically in %APPDATA%\ai.rupy.workbench
; - Uninstall asks before deleting local user data / database backups

!macro NSIS_HOOK_PREINSTALL
  ; Placeholder: create timestamped backup of %APPDATA%\ai.rupy.workbench before migration
  CreateDirectory "$APPDATA\ai.rupy.workbench\backups"
!macroend

!macro NSIS_HOOK_PREUNINSTALL
  MessageBox MB_YESNO|MB_ICONQUESTION "Do you also want to delete your local Rupy.AI workspace data (parts, projects, invoices, and downloaded models)?$\r$\n$\r$\nChoose No to keep your data for future upgrades." IDNO keep_user_data
    RMDir /r "$APPDATA\ai.rupy.workbench"
  keep_user_data:
!macroend
