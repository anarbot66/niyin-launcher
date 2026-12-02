 <div align="center">

  <img src="public/niyin-mark.svg" alt="Niyin Logo" width="100" />

  # Niyin Launcher

  **Your apps. One home.**

  A calm, customizable desktop library for everything you use every day.

  <p>
    <img src="https://img.shields.io/badge/platform-Windows-0078D4?style=flat-square&logo=windows" />
    <img src="https://img.shields.io/badge/Tauri-2-FFC131?style=flat-square&logo=tauri&logoColor=white" />
    <img src="https://img.shields.io/badge/React-TypeScript-3178C6?style=flat-square&logo=react" />
    <img src="https://img.shields.io/badge/Rust-native-000000?style=flat-square&logo=rust" />
    <img src="https://img.shields.io/badge/status-in%20development-orange?style=flat-square" />
  </p>

  [Features](#-features) · [Installation](#-installation) · [Development](#-development) · [Русский](#-русский)

</div>

---

## Overview

**Niyin Launcher** is a lightweight desktop application that brings your games, tools, and everyday programs together in one organized space.

Instead of navigating through folders, desktop shortcuts, and scattered launchers, Niyin gives you a single place to manage everything you have installed.

Discover applications automatically, add your own executables, organize your library, customize its appearance, and keep track of how you use your apps.

No unnecessary complexity. Just your apps, organized your way.

## ✨ Features

| Feature | Description |
|---|---|
| **Unified Library** | Keep all your games and applications in one searchable place. |
| **Quick Access** | Pin up to five frequently used apps to your sidebar. |
| **App Discovery** | Scan Windows for installed applications or add `.exe` files manually. |
| **Custom Organization** | Create a personal library with categories, favorites, and recent activity. |
| **App Customization** | Edit names, descriptions, categories, icons, and backgrounds. |
| **Usage Tracking** | Monitor launches, active sessions, and time spent in applications. |
| **Personalization** | Switch between dark and light themes and choose your accent color. |
| **Startup Management** | Configure automatic startup for Niyin and individual applications. |

## 🖥️ Interface

<!-- Add screenshots here -->
<!--
<div align="center">
  <img src="screenshots/library.png" width="85%" alt="Niyin Library" />
  <br />
  <em>Your entire application library in one place.</em>
</div>
-->

*Application screenshots coming soon.*

## 📦 Installation

Download the latest version from the project's **[GitHub Releases](../../releases)** page.

Choose the installer that suits your needs:

- **`.exe`** — standard Windows installer.
- **`.msi`** — Windows Installer package.

### System requirements

- Windows 10 or later.
- 64-bit Windows environment.

## 🛠️ Development

Niyin is built with a combination of modern web technologies and native Windows integration.

### Tech stack

| Technology | Purpose |
|---|---|
| [React](https://react.dev/) | User interface |
| [TypeScript](https://www.typescriptlang.org/) | Type-safe application logic |
| [Tauri 2](https://v2.tauri.app/) | Desktop application framework |
| [Rust](https://www.rust-lang.org/) | Native functionality and system integration |
| [Vite](https://vite.dev/) | Development server and frontend tooling |

### Prerequisites

Before running the project, make sure you have:

- [Node.js](https://nodejs.org/)
- npm
- [Rust](https://www.rust-lang.org/tools/install)
- [Tauri prerequisites for Windows](https://v2.tauri.app/start/prerequisites/)

### Run locally

Clone the repository:

```bash
git clone <repository-url>
cd niyin
```

Install dependencies:

```bash
npm install
```

Start the development environment:

```bash
npm run tauri dev
```

### Build

Create a production build and Windows installers:

```bash
npm run tauri build
```

The generated installers will be available in:

```text
src-tauri/target/release/bundle/
```

## 📁 Project Structure

```text
niyin/
│
├── public/
│   └── niyin-mark.svg
│
├── src/
│   ├── components/        # UI components and shared elements
│   ├── features/
│   │   └── library/       # Application library logic
│   ├── hooks/             # Reusable React hooks
│   └── App.tsx            # Main application composition
│
├── src-tauri/
│   ├── src/               # Rust commands and native integration
│   ├── icons/             # Application icons
│   └── tauri.conf.json    # Tauri configuration
│
└── package.json
```

## 🗺️ Roadmap

Niyin is an evolving project. The long-term goal is to create a comfortable, unified environment for managing everyday desktop applications.

- [x] Core application library
- [x] Manual application importing
- [x] Application categories and favorites
- [x] Theme customization
- [x] Quick access sidebar
- [x] Application launch tracking
- [ ] Further library customization
- [ ] Additional application discovery options
- [ ] More usage statistics and insights
- [ ] Expanded desktop workflows

## 🇷🇺 Русский

**Niyin Launcher** — минималистичная библиотека игр и приложений для Windows.

Соберите все свои программы в одном месте: находите установленные приложения, добавляйте собственные `.exe`-файлы, распределяйте их по категориям, закрепляйте избранное и запускайте в один клик.

Настраивайте внешний вид библиотеки, отслеживайте время использования приложений и управляйте автозапуском.

**Niyin — это не очередной лаунчер для игр. Это единое пространство для всего, чем вы пользуетесь на компьютере.**

### Основные возможности

- Единая библиотека игр и приложений.
- Автоматический поиск установленных программ.
- Ручное добавление `.exe`-файлов.
- Категории, избранное и быстрый доступ.
- Настройка названий, описаний и оформления приложений.
- Статистика запусков и времени использования.
- Светлая и тёмная темы, настройка акцентного цвета.
- Управление автозапуском.

### Технологии

React · TypeScript · Tauri 2 · Rust · Vite

---

<div align="center">

  **Niyin Launcher**

  *Your apps. One home.*

  Made with care.

</div>
