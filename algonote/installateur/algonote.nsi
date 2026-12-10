; Algonote, installateur Windows (NSIS 3).
; Pour le fabriquer : sh construire.sh  (il faut le paquet nsis)
;
; L'installateur :
;  - copie Algonote dans Program Files ;
;  - crée les raccourcis Bureau et menu Démarrer. Le raccourci ouvre Algonote
;    dans sa propre fenêtre (Edge ou Chrome en mode application), sans barre
;    d'adresse ; à défaut, dans le navigateur par défaut ;
;  - ajoute Algonote à « Ajouter ou supprimer des programmes ».
; Aucune connexion internet n'est nécessaire.

Unicode true
SetCompressor /SOLID lzma

!define NOM "Algonote"
!define VERSION "1.0"
!define EDITEUR "R-MOSLEH"
!define CLE_DESINSTALL "Software\Microsoft\Windows\CurrentVersion\Uninstall\Algonote"

Name "${NOM}"
OutFile "Installer-Algonote-${VERSION}.exe"
InstallDir "$PROGRAMFILES64\Algonote"
InstallDirRegKey HKLM "Software\Algonote" "Dossier"
RequestExecutionLevel admin
BrandingText "${NOM} ${VERSION}"

VIProductVersion "1.0.0.0"
VIAddVersionKey /LANG=1036 "ProductName" "${NOM}"
VIAddVersionKey /LANG=1036 "FileDescription" "Installation d'Algonote"
VIAddVersionKey /LANG=1036 "FileVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "ProductVersion" "${VERSION}"
VIAddVersionKey /LANG=1036 "CompanyName" "${EDITEUR}"
VIAddVersionKey /LANG=1036 "LegalCopyright" "${EDITEUR}"

!include "MUI2.nsh"
!include "LogicLib.nsh"
!include "WordFunc.nsh"

!define MUI_ICON "algonote.ico"
!define MUI_UNICON "algonote.ico"
!define MUI_ABORTWARNING
!define MUI_WELCOMEPAGE_TITLE "Installation d'Algonote"
!define MUI_WELCOMEPAGE_TEXT "Algonote sert à écrire des algorithmes en pseudo-code et à les exécuter ligne par ligne, en voyant les variables et la mémoire.$\r$\n$\r$\nIl fonctionne sans connexion internet.$\r$\n$\r$\nCliquez sur Suivant pour continuer."
!define MUI_FINISHPAGE_RUN
!define MUI_FINISHPAGE_RUN_TEXT "Ouvrir Algonote"
!define MUI_FINISHPAGE_RUN_FUNCTION OuvrirAlgonote

Var Navigateur
Var Adresse

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "French"

; Cherche Edge, puis Chrome, pour ouvrir Algonote dans sa propre fenêtre.
Function TrouverNavigateur
  StrCpy $Navigateur ""
  ${If} ${FileExists} "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
    StrCpy $Navigateur "$PROGRAMFILES32\Microsoft\Edge\Application\msedge.exe"
  ${ElseIf} ${FileExists} "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe"
    StrCpy $Navigateur "$PROGRAMFILES64\Microsoft\Edge\Application\msedge.exe"
  ${ElseIf} ${FileExists} "$PROGRAMFILES64\Google\Chrome\Application\chrome.exe"
    StrCpy $Navigateur "$PROGRAMFILES64\Google\Chrome\Application\chrome.exe"
  ${ElseIf} ${FileExists} "$PROGRAMFILES32\Google\Chrome\Application\chrome.exe"
    StrCpy $Navigateur "$PROGRAMFILES32\Google\Chrome\Application\chrome.exe"
  ${EndIf}
  ; Adresse du fichier : C:\Program Files\Algonote\index.html -> file:///C:/Program%20Files/Algonote/index.html
  ${WordReplace} "$INSTDIR\index.html" "\" "/" "+" $Adresse
  ${WordReplace} $Adresse " " "%20" "+" $Adresse
  StrCpy $Adresse "file:///$Adresse"
FunctionEnd

!macro Raccourci FICHIER
  ${If} $Navigateur != ""
    CreateShortcut "${FICHIER}" "$Navigateur" "--app=$Adresse" "$INSTDIR\algonote.ico" 0
  ${Else}
    CreateShortcut "${FICHIER}" "$INSTDIR\index.html" "" "$INSTDIR\algonote.ico" 0
  ${EndIf}
!macroend

Function OuvrirAlgonote
  ExecShell "open" "$INSTDIR\Algonote.lnk"
FunctionEnd

Section "Algonote" SecPrincipale
  SectionIn RO
  SetShellVarContext all
  SetOutPath "$INSTDIR"
  File "..\index.html"
  File "..\icone.png"
  File "algonote.ico"
  SetOutPath "$INSTDIR\css"
  File "..\css\style.css"
  SetOutPath "$INSTDIR\fonts"
  File "..\fonts\*.woff2"
  SetOutPath "$INSTDIR\js"
  File "..\js\lexer.js"
  File "..\js\parser.js"
  File "..\js\interpreter.js"
  File "..\js\examples.js"
  File "..\js\memoire.js"
  File "..\js\ui.js"

  ; Raccourcis
  Call TrouverNavigateur
  !insertmacro Raccourci "$INSTDIR\Algonote.lnk"
  !insertmacro Raccourci "$DESKTOP\Algonote.lnk"
  CreateDirectory "$SMPROGRAMS\Algonote"
  !insertmacro Raccourci "$SMPROGRAMS\Algonote\Algonote.lnk"
  CreateShortcut "$SMPROGRAMS\Algonote\Désinstaller Algonote.lnk" "$INSTDIR\Desinstaller.exe"

  ; Désinstallation
  WriteUninstaller "$INSTDIR\Desinstaller.exe"
  WriteRegStr HKLM "Software\Algonote" "Dossier" "$INSTDIR"
  WriteRegStr HKLM "${CLE_DESINSTALL}" "DisplayName" "${NOM}"
  WriteRegStr HKLM "${CLE_DESINSTALL}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKLM "${CLE_DESINSTALL}" "Publisher" "${EDITEUR}"
  WriteRegStr HKLM "${CLE_DESINSTALL}" "DisplayIcon" "$INSTDIR\algonote.ico"
  WriteRegStr HKLM "${CLE_DESINSTALL}" "UninstallString" '"$INSTDIR\Desinstaller.exe"'
  WriteRegDWORD HKLM "${CLE_DESINSTALL}" "NoModify" 1
  WriteRegDWORD HKLM "${CLE_DESINSTALL}" "NoRepair" 1
SectionEnd

Section "Uninstall"
  SetShellVarContext all
  Delete "$DESKTOP\Algonote.lnk"
  RMDir /r "$SMPROGRAMS\Algonote"
  RMDir /r "$INSTDIR\css"
  RMDir /r "$INSTDIR\fonts"
  RMDir /r "$INSTDIR\js"
  Delete "$INSTDIR\index.html"
  Delete "$INSTDIR\icone.png"
  Delete "$INSTDIR\algonote.ico"
  Delete "$INSTDIR\Algonote.lnk"
  Delete "$INSTDIR\Desinstaller.exe"
  RMDir "$INSTDIR"
  DeleteRegKey HKLM "${CLE_DESINSTALL}"
  DeleteRegKey HKLM "Software\Algonote"
SectionEnd
