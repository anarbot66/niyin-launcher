<div align="center">
  <img src="public/niyin-mark.svg" alt="Niyin Launcher" width="112" height="112" />
  <h1>Niyin Launcher</h1>
  <p><strong>Your apps. One home.</strong></p>
  <p>A calm, customizable desktop library for the games and tools you use every day.</p>
</div>

## Overview

Niyin Launcher brings scattered Windows apps together in one searchable library. Add programs from their executable files or discover installed apps, organize them your way, and launch your favorites without hunting through folders and shortcuts.

Built with **React, TypeScript, Tauri 2, and Rust**, Niyin pairs a lightweight desktop interface with native Windows features such as installed app discovery, launch tracking, and startup controls.

## Features

- **One searchable library** — browse apps by category, favorites, or recent activity.
- **Quick launch** — pin up to five everyday apps in the sidebar.
- **Find installed apps** — scan the system or add an `.exe` manually.
- **Make it yours** — edit names, descriptions, categories, icons, and backgrounds.
- **See what you use** — track launch activity, active sessions, and time in apps.
- **Choose your look** — switch between dark and light themes and set an accent color.
- **Start when Windows starts** — optionally enable startup for the launcher or individual apps.

## Get Niyin Launcher

Download the latest Windows installer from the repository’s **Releases** page. Choose the `.exe` setup for a standard installation or the `.msi` package if that fits your workflow better.

## Development

### Requirements

- Windows 10 or later
- Node.js and npm
- Rust toolchain and the [Tauri Windows prerequisites](https://v2.tauri.app/start/prerequisites/)

### Run locally

```bash
npm install
npm run tauri dev
```

### Build installers

```bash
npm run tauri build
```

Tauri writes the Windows installers to `src-tauri/target/release/bundle/`.

## Project structure

```text
src/
  components/        Sidebar, settings, window controls, and branding
  features/library/  App types, categories, and formatting helpers
  hooks/             Window lifecycle hooks
  App.tsx            Screen composition and feature orchestration
src-tauri/
  src/               Native commands and Windows integration
  icons/             Generated desktop application icons
  tauri.conf.json    Desktop window and bundle configuration
```

## Русский

**Niyin Launcher** — библиотека игр и приложений для Windows. Добавляйте программы вручную или находите установленные приложения, раскладывайте их по категориям, закрепляйте избранное и запускайте из одного места. Настраивайте внешний вид, отслеживайте активные сессии и при желании включайте автозапуск.

Интерфейс построен на React и TypeScript, настольная часть — на Tauri 2 и Rust.
