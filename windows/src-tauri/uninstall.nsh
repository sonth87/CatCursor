; What the app may have noted down for itself goes with it. An update keeps it.
!macro NSIS_HOOK_POSTUNINSTALL
  ${If} $UpdateMode <> 1
    DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "Cat Cursor"
  ${EndIf}
!macroend
