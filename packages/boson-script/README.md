# boson-script

The interface between `boson` and the external scripts, which are written and built outside `boson` and loaded when it runs. This is a prototype, and the interface can still change.

The scripts, the documentation to write them, and the tools and the skills for agents are in [boson-scripts](https://github.com/sdss/boson-scripts). Here is only what depends on the code of `boson`:

- [index.d.ts](index.d.ts) has the types of what a script can use. `src/renderer/scripts/ExternalScript` and `ScriptWindow`, in the same directory, implement it.
- [commands.txt](commands.txt) has examples of the commands that the scripts can and cannot send. The tests of `src-tauri/src/scripts/policy.rs` check it.

boson-scripts has a copy of these two files. After changing them, and committing the change, run `npm run update-interface -- <path to this repository>` there.

## How boson loads a script

`boson` looks for the scripts in the `scripts` directory of its configuration, which is in `~/Library/Application Support/org.sdss.boson` in macOS and `~/.config/org.sdss.boson` in Linux. Each entry, which can be a link, is either:

- A script, with `index.js` and `manifest.json`. The name of the entry is the ID of the script (lower case letters, numbers, `-`, and `_`).
- A repository, with the scripts in `dist/<id>`. If there are two scripts with the same ID, the one that is not in a repository is used.

A script with the same `name` as one of those included in `boson`, ignoring the case, is not shown, wherever it is.

`manifest.json` has these keys, of which the first two are required:

- `apiVersion`: the version of this interface, `1`.
- `name`: the title of the window, also used in the menu.
- `group`: the submenu of _Scripts_ in which it is shown, for example `"Engineering"`. By default, it is directly in the menu. The case does not matter, and there is only one level.
- `actors`: the actors to which the script can send commands. By default, none.
- `observatories`: where it can be used, for example `["APO"]`. By default, in both. It is hidden from the menu in the other one.
- `permissions`: `axes`, `robots`, or `semaphore`, for the commands that move the telescope, move the robots of the FPS, or take the semaphore of the MCP. `boson` grants `axes` and `robots` to the scripts that ask for them, but not `semaphore`. A command that can move both, such as `hal goto-field`, needs both.
- `settings`: what the user can change in the _Scripts_ preferences, by name. See below.
- `window`: its `width`, `height`, `minWidth`, `minHeight`, `maxWidth`, and `maxHeight`.

The settings are for what a user would choose once, and are kept. What changes each time that the script runs is a parameter instead. They are in the manifest, and not in the code, so that the preferences can show them without running the script. The names can only have letters, numbers, and `_`, and start with a letter. For example:

```json
"settings": {
  "beep": { "type": "boolean", "label": "Beep", "description": "When it finishes.", "default": true },
  "retries": { "type": "number", "label": "Retries", "default": 2, "min": 0, "max": 5, "integer": true },
  "prefix": { "type": "text", "label": "Prefix", "default": "", "placeholder": "None" },
  "camera": {
    "type": "choice",
    "label": "Camera",
    "default": "r1",
    "options": [{ "value": "r1", "label": "Red" }, { "value": "b1", "label": "Blue" }]
  }
}
```

`run` reads them with `setting<number>('retries')`, which returns the value when the script started, and the components with `useSetting`. A value that is not valid any more, because the script has changed, is replaced by the default one. The scripts cannot change them. If a setting is not valid the script is not loaded, and its window says why. The versions of `boson` without settings ignore them in the manifest, but do not have these functions.

`index.js` is not a module. It defines the global variable `bosonScript`, with the script in `default`, and gets the libraries from `bosonHost`: `react`, `jsxRuntime` (`react/jsx-runtime`), and `api` (`boson-script`). A script cannot access the network, files, or `eval`.
