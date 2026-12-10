#!/bin/sh
# Fabrique Installer-Algonote-1.0.exe (et Algonote-portable.zip) dans ce dossier.
# Il faut makensis (paquet « nsis » sous Linux, ou NSIS sous Windows) et zip.
set -e
cd "$(dirname "$0")"
makensis -V2 algonote.nsi
# Version portable : à dézipper puis double-cliquer sur index.html
rm -rf Algonote Algonote-portable.zip
mkdir -p Algonote
cp -r ../index.html ../icone.png ../css ../fonts ../js Algonote/
cp algonote.ico Algonote/
zip -qr Algonote-portable.zip Algonote
rm -rf Algonote
ls -la Installer-Algonote-*.exe Algonote-portable.zip
