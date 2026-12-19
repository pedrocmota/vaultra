<p align="center">
  <img src="docs/banner.png" alt="Vaultra main window" width="640">
</p>

# Vaultra

FTP, FTPS and SFTP client for Windows.

Two panels, one local and one remote. Drag files from one side to the other and that's it.

## Features

- FTP, FTPS (explicit and implicit) and SFTP
- Site manager, with passwords stored in Windows Credential Manager
- Import your sites from FileZilla and WinSCP
- Several connections at once, in tabs
- Drag files out to the desktop or Explorer, and Ctrl+C / Ctrl+V everywhere, Explorer included
- Transfer queue with pause, resume, priorities and automatic retries
- Edit remote files in your usual program and upload them when you save
- Folder synchronization between local and remote
- SFTP through the OpenSSH that ships with Windows, so your SSH keys, FIDO2 security keys and config work as they are
- Dark and light themes, in English and Brazilian Portuguese

## Download

Get the installer from the [Releases](../../releases/latest) page. The `setup.exe` installs for your user only, without administrator rights.

## Getting started

1. Fill in host, username and password in the bar at the top and click **Quick connect**.
2. To save the server, open the **Site manager** (Ctrl+S) and create a new site.
3. Drag files between the two panels. Transfers show up in the queue at the bottom.

## Requirements

- Windows 10 or 11
- For SFTP: OpenSSH Client (Settings > Apps > Optional features)
