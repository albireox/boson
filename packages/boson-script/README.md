# boson-script

The interface between `boson` and the external scripts, which are written and built outside `boson` and loaded when it runs. This is a prototype, and the interface can still change.

## Writing a script

Copy [example](example), which has:

- `manifest.json`, which describes the script:
  - `apiVersion`: the version of this interface, `1`.
  - `name`: the title of the window, also used in the menu.
  - `actors`: the actors to which the script can send commands. By default, none.
  - `observatories`: where it can be used, for example `["APO"]`. By default, in both.
  - `permissions`: `axes`, `robots`, or `semaphore`, for the commands that move the telescope, move the robots of the FPS, or take the semaphore of the MCP. For now `boson` does not grant them to any script. Without them a script can still get the status of the telescope and the robots, stop the robots (`jaeger stop`), take exposures, and use the lamps, shutters, and petals.
  - `window`: its `width`, `height`, `minWidth`, `minHeight`, `maxWidth`, and `maxHeight`.
- `src/index.tsx`, which exports by default the result of `defineScript`. The functions and components available are in [index.d.ts](index.d.ts).
- `vite.config.js`, with the configuration to build it.

Scripts can import `react` and `boson-script`, which `boson` provides. Any other library is included in the script when it is built. A script cannot access the network, files, or `eval`.

## Building and installing

From the root of this repository:

```console
vp build packages/boson-script/example -c packages/boson-script/example/vite.config.js
```

This creates `dist`, with `index.js` and a copy of the manifest. Copy it, or make a link to it, in the `scripts` directory of the configuration of `boson`, with the ID of the script as its name (lower case letters, numbers, `-`, and `_`). For example, in macOS:

```console
mkdir -p ~/Library/Application\ Support/org.sdss.boson/scripts
ln -s "$PWD/packages/boson-script/example/dist" ~/Library/Application\ Support/org.sdss.boson/scripts/ping
```

In Linux the directory is `~/.config/org.sdss.boson/scripts`. New scripts are in the _Scripts_ menu after starting `boson` again. To use a new version of one that is open, reload its window.

## Running

A script only runs when the user clicks on _Run_. By default it is a dry run, which does not send the commands but fails if one is not allowed. _Stop_ does not send any more commands, but the actor continues with the last one. The script also stops if a command fails, the connection is lost, or its window is closed.
