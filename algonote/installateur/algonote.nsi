; Algonote, installateur Windows (NSIS 3).
; Pour le fabriquer : sh construire.sh  (il faut le paquet nsis)
;
; L'installateur :
;  - copie Algonote dans Program Files ;
;  - demande si les exemples doivent être cachés aux élèves, et le code du professeur ;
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
!include "nsDialogs.nsh"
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

Var Dialogue
Var CaseCacher
Var ChampCode
Var Cacher
Var Code
Var Navigateur
Var Adresse

!insertmacro MUI_PAGE_WELCOME
Page custom PageProfesseur PageProfesseurQuitter
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH

!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES

!insertmacro MUI_LANGUAGE "French"

; Page « Exemples et code du professeur »
Function PageProfesseur
  !insertmacro MUI_HEADER_TEXT "Exemples et code du professeur" "Pour éviter que les élèves recopient les exemples pendant un exercice."
  nsDialogs::Create 1018
  Pop $Dialogue
  ${If} $Dialogue == error
    Abort
  ${EndIf}

  ${NSD_CreateLabel} 0 0 100% 36u "Algonote contient des algorithmes d'exemple. Si vous les cachez, seul le professeur peut les ouvrir, avec son code, depuis le bouton « Professeur »."
  Pop $0

  ${NSD_CreateCheckbox} 0 44u 100% 12u "Cacher les exemples aux élèves (conseillé en salle de classe)"
  Pop $CaseCacher
  ${NSD_Check} $CaseCacher

  ${NSD_CreateLabel} 0 66u 100% 10u "Code du professeur (lettres et chiffres) :"
  Pop $0
  ${NSD_CreatePassword} 0 78u 50% 13u ""
  Pop $ChampCode

  ${NSD_CreateLabel} 0 98u 100% 24u "Notez ce code. Pour le changer plus tard, il suffit de réinstaller Algonote."
  Pop $0

  nsDialogs::Show
FunctionEnd

Function PageProfesseurQuitter
  ${NSD_GetState} $CaseCacher $Cacher
  ${NSD_GetText} $ChampCode $Code
  ${If} $Cacher == ${BST_CHECKED}
    ${If} $Code == ""
      MessageBox MB_ICONEXCLAMATION|MB_OK "Choisissez un code pour le professeur, ou décochez la case."
      Abort
    ${EndIf}
    ; Le code est écrit dans un fichier JavaScript : on refuse l'apostrophe, le guillemet et la barre inverse.
    ClearErrors
    ${WordFind} $Code "'" "E+1" $0
    ${IfNot} ${Errors}
      MessageBox MB_ICONEXCLAMATION|MB_OK "Le code ne doit pas contenir d'apostrophe. Utilisez des lettres et des chiffres."
      Abort
    ${EndIf}
    ClearErrors
    ${WordFind} $Code '"' "E+1" $0
    ${IfNot} ${Errors}
      MessageBox MB_ICONEXCLAMATION|MB_OK "Le code ne doit pas contenir de guillemet. Utilisez des lettres et des chiffres."
      Abort
    ${EndIf}
    ClearErrors
    ${WordFind} $Code "\" "E+1" $0
    ${IfNot} ${Errors}
      MessageBox MB_ICONEXCLAMATION|MB_OK "Le code ne doit pas contenir de barre oblique inverse. Utilisez des lettres et des chiffres."
      Abort
    ${EndIf}
  ${EndIf}
FunctionEnd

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

  ; Réglages du professeur
  FileOpen $0 "$INSTDIR\js\config.js" w
  FileWrite $0 "/* Algonote, réglages écrits par l'installateur. */$\r$\n"
  FileWrite $0 "window.ALGONOTE_CONFIG = {$\r$\n"
  ${If} $Cacher == ${BST_CHECKED}
    FileWrite $0 "  exemples: 'professeur',$\r$\n"
    FileWrite $0 "  codeProfesseur: '$Code'$\r$\n"
  ${Else}
    FileWrite $0 "  exemples: 'ouverts',$\r$\n"
    FileWrite $0 "  codeProfesseur: ''$\r$\n"
  ${EndIf}
  FileWrite $0 "};$\r$\n"
  FileClose $0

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
