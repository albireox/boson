# boson-script

The interface between `boson` and the external scripts, which are written and built outside `boson` and loaded when it runs. This is a prototype, and the interface can still change.

The scripts for the observatories are in [boson-scripts](https://github.com/sdss/boson-scripts), which has a copy of this package and the tools to create, build, and install them. Start there to write one. This document describes the interface.

## Writing a script

The [example](example) has:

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

To build the example, from the root of this repository:

```console
vp build packages/boson-script/example -c packages/boson-script/example/vite.config.js
```

This creates `dist`, with `index.js` and a copy of the manifest. `boson` looks for the scripts in the `scripts` directory of its configuration, which is in `~/Library/Application Support/org.sdss.boson` in macOS and `~/.config/org.sdss.boson` in Linux. Each entry, which can be a link, is either:

- A script, with `index.js` and `manifest.json`. The name of the entry is the ID of the script (lower case letters, numbers, `-`, and `_`).
- A repository, with the scripts in `dist/<id>`. If there are two scripts with the same ID, the one that is not in a repository is used.

For example, in macOS:

```console
mkdir -p ~/Library/Application\ Support/org.sdss.boson/scripts
ln -s "$PWD/packages/boson-script/example/dist" ~/Library/Application\ Support/org.sdss.boson/scripts/ping
```

New scripts are in the _Scripts_ menu after starting `boson` again. To use a new version of one that is open, reload its window.

## Simulating

[simulate.js](simulate.js) runs a script that has been built, without `boson`, and shows the commands that it would send. Nothing is sent. It can also make a command fail or stop the script, to see what happens. It does not know which commands `boson` allows:

```console
node packages/boson-script/simulate.js packages/boson-script/example/dist --set times=2 --stop-after 1
```

## Running

A script only runs when the user clicks on _Run_. By default it is a dry run, which does not send the commands but fails if one is not allowed. _Stop_ does not send any more commands, but the actor continues with the last one. The script also stops if a command fails, the connection is lost, or its window is closed.

## Skills for agents

[skills](skills) has the instructions for agents such as Claude Code to help with the scripts:

- `write-boson-script`, to create, change, simulate, and install one.
- `boson-script-commands`, with the commands and keywords that can be used, and those that are not allowed.
- `review-boson-script`, to review one before using it.

boson-scripts already has them. To use them somewhere else copy the three directories to `.claude/skills` in that repository, or to `~/.claude/skills`.

After changing this package update the copy in boson-scripts, with `npm run update-interface -- <path to this repository>` there. The skills only help to write the scripts: `boson` decides what a script can send, and a person has to review each one.
