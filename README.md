# Project Quill for Foundry

The `project-quill` Foundry module connects a PF2e game to Quill, a desktop app on the GM's own computer. Quill plays sounds for attacks, spells, saving throws, abilities and scenes. The module also keeps Quill's recording log.

It does nothing without the Quill app, and it contains no sounds.

## Install

In Foundry go to **Add-on Modules → Install Module**, paste this manifest URL and click **Install**:

```
https://github.com/Theholycole/project-quill-foundry/releases/latest/download/module.json
```

1. Turn on **Project Quill** under Manage Modules.
2. In Quill, open **Audio** and turn on Foundry sounds.
3. Press **Copy pairing key** in Quill and paste the key into the module's settings, in the browser on the same computer.

Foundry 13 or later and the PF2e system. If Firefox asks to reach apps on this device, allow it.

## What it does

- **Results:** tells Quill what kind of result happened, such as a critical hit with a bow, and what kind of creature it was.
- **Scenes:** starts a place and a mood when the GM activates a scene, never when the GM only views it. Change them under **Quill sound** in the scene's settings.
- **Privacy:** only the GM's browser runs it, and it only talks to Quill on the same computer. Private rolls and hidden tokens are skipped. The pairing key stays in that browser.

The file in `scripts` is built from Quill's own source. MIT licensed, see [LICENSE](LICENSE).
