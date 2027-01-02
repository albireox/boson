# AGENTS.md

## Mission

`boson` is the graphical user interface used by the SDSS observers at APO and LCO. It connects to the RabbitMQ exchange of the [CLU](https://github.com/sdss/clu) actors or to the [Tron](https://github.com/sdss/tron) hub, shows the replies of the actors, and sends them commands. It is a [Tauri](https://tauri.app) application for macOS and Linux, with a Rust back-end and a React front-end.

The current version is a prototype that replaces the Electron application, which only connected to Tron. The reference for the behaviour of the previous version is the `v0.7.0` tag, for example with `git show v0.7.0:src/renderer/HAL/HAL.tsx`.

The commands sent from `boson` move telescopes and instruments, so correctness matters more than convenience. Keep changes small, correct, and consistent with the existing architecture.

## Project structure

- `src-tauri/` — The back-end.
  - `src/connection/` — Connection to the server. It does not depend on Tauri.
    - `client.rs` — The client used by the application, which reconnects and keeps the replies.
    - `session.rs` — A single connection to any type of server.
    - `amqp/`, `tron/` — The implementation for each type of server. `session.rs` has the connection and `message.rs` the message format.
    - `keywords.rs` — The last value of each keyword, the history of a few of them, and the last value for each element (such as a positioner) of those that are sent once for each one.
    - `exposures.rs` — The numbers and flavours of the BOSS exposures, from the commands that start them and the state of the actors, as the keywords `boson.bossCurrent` and `boson.bossLast`. They are created by boson and do not exist in the server.
    - `fvc.rs` — Whether each image of the FVC is from a loop or a snapshot, from the command, as the keyword `boson.fvcImage`, which does not exist in the server.
    - `session_log.rs` — All the replies since the connection was opened, in a temporary file, for _Download logs_.
    - `types.rs` — The types common to all the servers, and those shared with the front-end.
  - `src/commands.rs` — The functions that the front-end can call.
  - `src/lib.rs` — Start-up, and the names of the events sent to the front-end.
  - `src/store.rs`, `src/defaults.json` — The configuration and its default values.
  - `src/clock.rs` — The offset of the clock of the computer, which at APO may be in TAI, from a public time server.
  - `src/chat.rs` — The unread messages of the chat, their notifications, the badge of the icon, and whether the chat is in the main window or in its own.
  - `src/download.rs` — Saves the logs of the session, and the texts of the front-end (`saveText`), in a file that the user chooses. It uses `rfd` and not the dialog plugin of Tauri, which changes `window.confirm` in the external scripts.
  - `src/files.rs` — Files created by the actors, which are in a web server.
  - `src/sounds/` — The sounds. `events.rs` decides which replies have one, and `player.rs` plays the files.
  - `src/tunnels.rs` — The tunnels to the other observatory, which are tried if the current one fails.
  - `src/updates.rs` — Updates of the application, from the GitHub releases, in the stable and beta channels.
  - `src/secrets.rs` — Passwords, stored in the system keychain.
  - `src/windows.rs`, `src/menu.rs` — Window management and the application menu.
  - `src/scripts/` — The external scripts. `mod.rs` finds them and serves their files, `policy.rs` decides which commands they can send, and `settings.rs` checks the settings in their manifests.
  - `src/arrange.rs` — The positions and sizes of the windows for _Arrange windows_. `windows.rs` gets their limits and applies the result.
  - `src/fit.rs` — The height of the windows that follow the size of their contents.
  - `sounds/` — The sound files included in the application.
  - `tests/broker.rs` — Tests of the client against a RabbitMQ broker.
  - `tests/tron.rs` — Tests of the client against a simulated Tron hub.
  - `.cargo/config.toml`, `scripts/sign-and-run.sh` — Sign the development application in macOS, if `BOSON_SIGNING_IDENTITY` is set, so that the keychain does not ask for permission after each change. Do not write the name of a certificate in the repository.
  - `tauri.release.conf.json` — Changes to the configuration for the releases, which need the key that signs the updates.
  - `tauri.conf.json`, `capabilities/` — Tauri configuration, including the content security policy, and the permissions of the windows. `capabilities/scripts.json` has those of the external scripts, and `default.json` those of the rest.
- `src/renderer/` — The front-end.
  - `api/` — The only interface with the back-end.
    - `keywords.ts` — The keywords used in the window.
  - `App.tsx` — The theme, and which component is shown in each window. The window label (`main`, `preferences`, `log1`, etc.) selects it.
  - `Main/`, `Log/`, `Hal/`, `Guider/`, etc. — One directory per window, except those in `scripts/`.
  - `Main/` — The main window. `systems.ts` has the state of each system in the overview (`Overview.tsx`), only with the values that are current. It uses the functions of the window of each one, so that both agree on what is a problem. A system is only fine if everything needed to know it has been received.
  - `Main/ReleaseNotesDialog.tsx` — The changes in an update, from the notes of the GitHub releases. `releaseNotes.ts` reads their Markdown, but only what `CHANGELOG.md` uses.
  - `Log/` — The log windows. `ReplyStore.ts` has the replies, which are the same for all the tabs of the window, `tabs.ts` the tabs and how they are saved, `filter.ts` decides which replies are shown, and `modes.ts` has the names of the modes, such as only the commands. Only the selected tab filters the new replies.
  - `Fps/layouts/` — The positions of the robots, fiducials, and GFAs at each observatory. Do not edit them: use `scripts/create-fps-layouts.mjs`.
  - `plc/` — The interlocks at APO, used by the interlocks, signals, and MCP windows. `logic.json` has the signals and their logic. Do not edit it: use `scripts/create-interlocks.mjs`. `evaluate.ts` calculates the state of the interlocks, in which a signal can also be unknown, and what prevents something.
  - `tcc/` — The values of the keywords of the TCC, and the conversions of coordinates and times, used by the status and slew windows.
  - `Chat/` — The chat. `ChatTab.tsx` is the tab in the main window, and `Chat.tsx` its own window. Only one of them exists at the same time.
  - `Configuration/` — The configuration loaded in `jaeger`. `useConfiguration.ts` gets its file, `files.ts` knows where it is, `fibres.ts` reads it, and `status.ts` decides whether it may still be the one loaded.
  - `Boss/` — The BOSS spectrograph, which is controlled by `boss` at APO (`ApoBoss.tsx`, with the exposures in `bossIcc.ts`, whose syntax depends on the version of the actor) and by `yao` at LCO (`LcoBoss.tsx`, with the logic in `yao.ts`, and that of the collimator moves in `collimatorMove.ts`). `ExposeForm.tsx` and `expose.ts` do not depend on the observatory.
  - `Lamps/` — The calibration lamps at LCO, from `lcolamps` and `lcotcc`.
  - `GuideMonitor/` — The RMS and corrections of the guider over time. `iterations.ts` joins the keywords of each exposure, by their order, and calculates the ranges of the plots.
  - `KeywordViewer/` — The window with all the keywords. It is the only one that asks for the changes periodically, with `getKeywordChanges`, instead of using `useKeywords`. The directory cannot be `Keywords/`, since in macOS it would be the same name as `keywords.ts`.
  - `FitsFrame/` — A component to show FITS images and the buttons to control them, used by the guider, collimate, and FVC windows. `loadImage.ts` shows the processed version of an image when it is available.
  - `Fvc/` — The last loop of the FVC: its last image, and the plots and results of its analysis, which are only shown when the command ends. `model.ts` decides the state of the loop, from the replies of its command and the order of the keywords, and `useLoop.ts` checks if the plots exist when the order is not known. The plots use the `PdfViewer` of `Snapshots/`.
  - `scripts/` — The windows in the _Scripts_ menu, and what only they use. A new one goes here.
    - `LogFunction/`, `LoopCommands/`, `TestActors/`, `Versions/` — Windows based on scripts of STUI. `LogFunction/EventTracker.ts` finds the events in the replies, and `LoopCommands/LoopRunner.ts` sends the commands of a loop.
    - `AltitudeCalculator/` — The position in the sky of a target at some time. `calculator.ts` has the logic, with the calculations of `Slew/` and `Ephemeris/`, and the plot is that of `Ephemeris/`.
    - `AngleConverter/` — Converts angles between hours and degrees. `formats.ts` has the formats.
    - `ApogeeDark/`, `BossCalibrations/`, `StartupStatus/` — The rest of the windows in the _Startup_ submenu, which also has `TestActors/` and `Versions/`.
    - `CommandSequence/` — The window of a script that sends a list of commands once, with `LoopRunner`, and stops if one fails. Used by `ApogeeDark/` and `BossCalibrations/`. The commands to clean up after a failure are only sent if the user asks for it.
    - `ScriptWindow/` — The contents of the window of a script with the interface of the external ones: its parameters, the dry run (`GfaFocusSweep/` does not have it), and the log. `ScriptRunner.ts` runs it. Used by `ExternalScript/` and `GfaFocusSweep/`.
    - `settings/` — The settings that the scripts, external or not, define, which are shown in the preferences. `settings.ts` reads their values.
    - `ExternalScript/` — The window of an external script. `loadScript.ts` loads its code.
    - `GfaFocusSweep/` — Finds the best focus with the guide cameras. `sweep.ts` has the steps, and `fit.ts` the calculations. Copied from boson-scripts, but for both observatories and without the dry run.
  - `AxisError/` — The offsets measured by the guider in RA and declination. It uses the plots and the exposures of `GuideMonitor/`.
  - `TelescopeControls/` — Moves the telescope to fixed positions at APO. `positions.ts` has them, and when they are blocked. It uses the bar and the warnings of `Slew/`, but always asks for confirmation before moving.
  - `Ephemeris/` — The time and the Sun and the Moon at the observatory. `bodies.ts` has their positions, and `night.ts` what happens in a night. The tests compare them with astropy.
  - `Weather/` — What `apo` sends at APO. `status.ts` reads it, and also decides whether the enclosure is open in the overview. The limits, and which sensors are used for the overview and the startup status, are in `scripts/StartupStatus/status.ts`: the temperature and humidity are those of the site, since the sensors of the telescope are not reliable.
  - `Preferences/` — The preferences. `panes/` has the general ones, and `panes/windows/` those of the windows, grouped by subject.
  - `keywords.ts` — Functions to read the values of the keywords.
  - `version.ts` — Compares the versions of the actors.
  - `profile.ts` — The connection profiles, with `hooks/useProfiles.ts`, used by the main window and the preferences.
  - `gfaExposure.ts` — The exposures of the guide cameras, with `hooks/useGfaExposure.ts` and `components/GfaExposureProgress.tsx`, used by the guider and collimate windows.
  - `panZoom.ts` — The part that is visible of something that can be zoomed and moved with the mouse, with `hooks/usePanZoom.ts`. Used by the FPS, snapshots, and FVC windows. The FITS images have their own in `fits-viewer`.
  - `theme/` — The style of the application. `colors.ts` has the colours of the default theme for each mode, `themes.ts` the rest of the themes that the user can choose, and `theme.ts` the MUI theme.
  - `components/`, `hooks/` — Shared components and hooks.
- `packages/boson-script/` — The interface for the external scripts, and examples of the commands that they can send. See its `README.md`. The scripts, and everything to write them, are in [boson-scripts](https://github.com/sdss/boson-scripts).
- `packages/fits-viewer/` — Library to read and show FITS images. See its `README.md`.
- `resources/` — The sources of the icons (`icon.jpg` is the drawing, and `icon.svg` cuts it and adds the border and the shadow) and of the background of the DMG (`DMGBackground.jpg` and `.svg`, in the same way, with the text). The images created from them are in `src-tauri/icons/`, `public/icon.png`, and `DMGBackground.png`. The previous icons are in `legacy/`.
- `scripts/create-fps-layouts.mjs` — Creates the layouts of the FPS window from a copy of [fps_calibrations](https://github.com/sdss/fps_calibrations). Run it when robots are replaced, since their IDs change.
- `scripts/create-interlocks.mjs` — Creates the logic of the interlocks from a copy of [STUI](https://github.com/sdss/STUI). Run it when the program of the PLC changes there.
- `CHANGELOG.md` — Changes in each version.
- `STYLE.md` — The style and design conventions of the interface.
- `vite.config.ts` — Configuration of the build, tests, linter, and formatter.
- `.github/workflows/` — `test.yml` (checks and tests) and `release.yml` (packages and draft releases).

## Working rules

- Preserve backwards compatibility of the configuration keys (`src-tauri/src/defaults.json`), since they are stored in the computers of the users, unless a task explicitly requires a breaking change.
- Keep the code compatible with both observatories and both operating systems. Site-specific values belong in the configuration, not in the code. Do not invent broker addresses.
- Never send, repeat, or modify a command unless the user asks for it. In particular, do not send again the commands that were running when the connection was lost.
- Avoid unrelated refactors or broad cleanup in the same patch.
- Match the surrounding style and naming conventions of the file being edited.
- New source files start with the same header block (author, date, filename, and license) as the existing ones.
- When a change affects the usage, update `README.md`. If it affects this document, update it too.
- Refer to the product as `boson`. Without backticks write boson, not Boson.

### Back-end

- The message protocols must match CLU and Tron. When in doubt check their code (`clu/client.py` in CLU; `tron/Hub` and `tron/Nubs/TUI.py` in Tron), and name the source in the comments.
- Only `connection/session.rs` and the modules for each server can depend on the type of server. Both convert the messages to the same `ActorReply`, and new features must work with both or explain why they cannot.
- With Tron, the values of the keywords sent before boson connected are requested to the hub (`keys getFor=<actor>`). RabbitMQ does not keep them. If the actor does not exist the hub sends an error to all the users, so those that are only in the list of the other observatory (`actors`, in the configuration) are not requested.
- The chat (`tron/Vocab/msg.py`) and the lists of users (`hub commanders`) and actors (`hub actors`), which are requested when connecting, are part of the hub, and do not exist in RabbitMQ. The hub ignores what is after a new line in a command, so in the messages they are vertical tabs, as in STUI. They are converted in `chat.rs` and in `Chat/messages.ts`.
- The unread messages are those of other users that arrived while the chat was not visible in the window that has the focus. The names of the users are compared in `chat.rs` and in `Chat/messages.ts`, so change both.
- The commands that boson sends by itself must be marked as internal, so that the log hides them.
- The front-end can only get the files that are in the configured web server, and only via `files.rs`. The links in the chat, which other users write, are opened in the browser with `open_link`, which only accepts web pages. The external scripts cannot use it.
- The keywords in a reply are always a list of values, even if there is only one, and an empty list if there are none. Tron cannot tell these cases apart, so do not add to the replies anything that only one of the servers knows.
- Only change to the tunnel to the other observatory before connecting for the first time after the user, or the start of the application, asks for it. Never do it when a connection is lost, since the commands would go to a different telescope.
- The tunnels to both observatories can have the same host and port, so a server is identified by its observatory, host, and port.
- Check that the exchange exists, but do not create it. Its properties are decided by the actors or the broker.
- Do not subscribe to the commands of other clients in RabbitMQ (`command.<actor>`). The broker would deliver them to boson, and then nobody would know that an actor is not connected. Tron announces all the commands.
- The sounds depend on the keywords and codes of the replies, never on their text. The actors repeat the values, so compare them with the previous ones. The exception is the sound of the chat messages, which is part of their notification (`process` in `chat.rs`).
- Never install an update, or restart the application, unless the user asks for it. Do not change the public key of the updates or the identifier of the application, since the existing installations could not be updated.
- Do not block the event loop. The keychain can block, so use `spawn_blocking`.
- Report the errors that the user can solve with a message that they can understand (for example, `tcc is not connected`). Use `log` for everything else, and never log passwords.
- To add a function for the front-end, add it also in `build.rs` and `capabilities/default.json`. Add it to `capabilities/scripts.json` only if the external scripts need it and it cannot be used to bypass their limits.
- The external scripts can only move the telescope or the robots, even by asking other actor, if their manifest asks for the permissions `axes` or `robots`, and cannot take the semaphore of the MCP. Without them they can get the status of the robots and stop them. Do not add other permission to `GRANTED`, in `scripts/policy.rs`, unless the user asks for it. For the actors that can do it, the policy has the commands that are allowed, and not those that are forbidden. Check them against the parsers of the actors. When adding an actor to `defaults.json` check also what it can move.
- Use `anyhow` for errors. `unsafe` code is forbidden.
- Passwords go only in the keychain, never in the configuration. The front-end can set them but not read them.

### Front-end

- Read [STYLE.md](STYLE.md) before creating a window or changing how one looks. It describes the conventions for colours, fonts, papers, tables, buttons, plots, etc., and where they are defined. They are recommendations meant to keep a uniform user experience: follow them where appropriate, and mention in the final response if you do something else and why. If a change adds or modifies a convention, update it.
- The type of server only matters to edit the connection and to log in. Nothing else can depend on it, or parse the text of a reply: use its `code`, `mine`, and `keywords`.
- Do not call `invoke` or `listen` outside `src/renderer/api`. When changing a command, an event, or its types update both sides: `commands.rs`, `lib.rs`, and `connection/types.rs` in the back-end, and `api/` in the front-end.
- Get the keywords with `useKeywords`, or with `useKeywordListener` if the previous values also matter, since several can arrive at the same time. They can be missing or incomplete: read them with the functions in `keywords.ts`. If `isCopy` is set it is not known when the actor sent the value, so do not show its date as such or compare it with others.
- Send the commands with `CommandButton` or the `send` function of `useFeedback`, which show the errors, and never when a window opens or a keyword changes. The only exceptions are `hal status --full` and `hal script get-steps`, in the HAL window, which only ask for information, and `jaeger configuration describe --save`, in the configuration window, which only creates a file and is sent once for each configuration that does not have one. Test the functions that create the commands.
- The windows that show the result of each command, such as the loop commands and those that use `useActorCommands`, call `sendCommand` instead. A loop must stop if it is not known what happened with a command, and never continue in another connection.
- The actors of each observatory are in `actors`, in the configuration. Get them with `useActors`.
- Use `useObservatory` for what is different at each observatory, instead of the configuration, which may have changed after connecting.
- Use `useClock` for the UTC time, and not `Date.now()`, when it is shown or used to calculate something, since the clock of the computer may be in TAI. The dates of the keywords and the replies are those of the computer, so compare them with `useNow`.
- Use `useStore` for the configuration. The changes are shared with the other windows.
- When adding or changing a feature, evaluate whether any of its parameters or behaviours should be an option in the preferences. Not everything should be one: add only those that a user may care about, such as a default value that they would change each time or a matter of preference, and choose a good value for the rest. Mention in the final response the options added, or those considered if it is not clear.
- The options of the windows in the _Scripts_ menu are the exception to the next rule. Define them, with their default values, in `settings.ts` in the directory of the window, add them to `SCRIPTS` in `Preferences/panes/windows/ScriptsPane.tsx`, and read them with `useSettings`. The external scripts define theirs in the manifest, and can read them but not change them. The values of both are in `scripts.<label of the window>`, in the configuration. Do not change the names of the existing ones.
- Each option needs its default value in `defaults.json` and a control in a pane of `Preferences/`, which can be the one of a related window. Do not make configurable the limits of the hardware, or disable with an option the confirmations before moving the telescope.
- The windows are independent web pages and do not share memory. The state that they have in common belongs in the back-end.
- Use the MUI 9 API: `sx` instead of system props, `slotProps` instead of `PaperProps` and similar, and `<Grid size={...}>`.
- The style is defined in the MUI theme, not in the windows or in CSS files. To change how a type of component looks edit `theme/theme.ts`, and use `sx` only for the layout. Do not write colours or font names outside `theme/`: use the ones in the theme (for example, `text.secondary` or `fontFamilyMono`), so that both the light and dark modes, and all the themes, work. The names of the themes are in the configuration of the users, so do not change or remove them.
- Use `@mui/x-charts` for the plots, and `Table` from MUI for the tables. Do not use libraries that need a license.
- The content security policy does not allow external resources, `eval`, or WebAssembly. Files in `public` or loaded in other ways must be part of the application.
- To add a window, add its name in `windows.rs`, `menu.rs`, `App.tsx`, and `capabilities/default.json`, and its size in `defaults.json`. Add also a keyboard shortcut by default, in `SHORTCUTS` in `menu.rs`, that is not used by other item or by the system. The windows in the _Scripts_ menu do not have them.
- In Linux each window has its own menu bar, which is hidden in all but the main one (`set_up_bar` in `menu.rs`). Do not remove it, since the shortcuts depend on it.
- The windows in the _TCC_, _Instruments_, and _Scripts_ menus, and in the _Engineering_ and _Startup_ submenus, are in alphabetical order, ignoring the case. In _Scripts_ the submenus go first, both for the windows of boson and, after a separator, for the external scripts. _Tools_ has groups by subject, with separators: observing (the macros, the design, and the robots), guiding and focus, messages, and the conditions. The groups, and the windows in each one, are sorted by importance and not by name. _New log window_ is an action, so it goes first, before them.
- The windows in the _Scripts_ menu are in `SCRIPT_WINDOWS` and similar, in `menu.rs`, with their names. An external script with the same name, ignoring the case, is not shown, so check those in boson-scripts before adding or renaming one.
- When designing a new window, or changing the contents of one, evaluate its minimum and maximum sizes, and do not copy them from another window. Try it with realistic data (long values, full tables, and both observatories) at the smallest size, where nothing can be cut or overlap, and at the largest, where there cannot be empty space. Set `minWidth`, `minHeight`, and, if needed, `maxWidth` in `defaults.json`, and mention the sizes chosen, and why, in the final response.
- A window cannot have empty space around its contents. If they have a height of their own put them in `WindowContent`, which sets the maximum height of the window, and set `maxWidth` in `defaults.json`. The `minWidth` must be enough to show them without cutting them. The maximum size does not apply to those that can use all the space, such as the log and the plots.
- All the windows need an area at the top, over all their width and that does not scroll, to move them (`data-tauri-drag-region`), since in macOS they do not have a title bar. `BosonHeader` already has it, and the title in it is a `WindowTitle`. The dialogs cover it, so their titles have it too.
- In the text of the interface the acronyms are always in upper case (GFA2, HAL, DS9), even if the names used in the commands and files are not (`gfa2`).
- The interface is grey, with thin borders instead of shadows. Colours are only for the state of something (for example, an error). Use the sans font for titles, labels, and to read, and the monospaced one for buttons and values.
- Put the tables in a `Panel` with `flush`, and also `fill` if the table scrolls by itself. The first column, which identifies the row, is `text.secondary`, and the states are plain text with `getValueColor`.
- Use `Panel` for the groups in a window, `Field` for a label and its value, and `Value` or `getValueColor` for the values, which are grey if they are not current.
- In `Typography` the grey colour is `color='textSecondary'`. MUI 9 ignores `color='text.secondary'` there without an error, although it is valid in `sx`.
- Prefer the existing components in `components/` to new ones. The icons are from `lucide-react`, and the buttons that only have an icon need a label (see `HeaderIconButton`).
- Check the changes in the interface in both modes, and with the minimum size of the window.
- Put the logic that does not depend on React in its own module so that it can be tested, as in `Log/filter.ts`.
- The external scripts depend on `packages/boson-script/index.d.ts`. A change that is not compatible with the existing scripts needs a new `API_VERSION` in `scripts/mod.rs`. When changing `scripts/policy.rs` update also `commands.txt`, in the same directory. The [boson-scripts](https://github.com/sdss/boson-scripts) repository has a copy of both files, and its documentation, skills, and `tools/simulate.js` depend on the interface and on how `ScriptRunner.ts` and `scripts/mod.rs` work, so mention in the final response if it needs to be updated.
- `packages/fits-viewer` must work outside boson: it cannot import anything from `src`, or depend on React, MUI, or Tauri. It must also be small, so discuss it with the user before adding dependencies.
- The windows that are only for one observatory use `ObservatoryWindow`, which says so in the other one, and are hidden from the side bar of the main window (`Main/Drawer.tsx`) and, with `OBSERVATORY_WINDOWS` in `windows.rs`, from the menu. If both have the same instrument but different actors, as in `Boss/`, there is only one window, which chooses its contents.
- The windows that need a version of an actor are in `VERSION_WINDOWS`, in `windows.rs`, which hides them from the menu if it is older or not known. `TEST_VERSIONS` has previous versions that are accepted for testing. The windows must also check both, with `isVersionAtLeast`, since they can be open when boson starts.
- The MCP window only controls the lamps, the petals, the semaphore, and the acknowledgement of a restart. Do not add commands that move the axes, brakes, or counterweights unless the user asks for it. Stealing the semaphore always asks for confirmation, and boson must never take it by itself.
- The commands of the slew window are different at each observatory, because the TCC at LCO only accepts some of them, without the qualifiers of the one at APO. Check them against the parsers of the actors (`tccCmdParser.py` in tcc and `tccLCOCmdParser.py` in lcoTCC), and not STUI, which has some that they do not accept.
- The log can receive many messages per second. Avoid work proportional to the number of replies each time that one arrives.

### Names in the front-end

- Directories: `PascalCase` for a window or a feature, with the name of its main component (`Guider/`, `FitsFrame/`), and `camelCase` for those that only group files (`components/`, `scripts/`, `Log/viewports/`).
- Files: the same name, and capitalisation, as what they export by default. `PascalCase` for components and classes (`MirrorPlot.tsx`, `ReplyStore.ts`), and `camelCase` for hooks and functions (`useStore.ts`, `isExposing.ts`). A module with several functions has a `camelCase` name for its subject (`commands.ts`, `status.ts`). The tests have the name of the module that they test (`status.test.ts`). The linter checks the case of the file names, but not the rest.
- Each directory of a window has an `index.ts` that only exports what is used outside it.
- Acronyms are written as words: `Hal`, `openInDs9`, `useTccKeywords`, `alertId`. This does not apply to names defined elsewhere, such as the keywords, the labels of the windows (`HAL`), or the keys of the configuration, or to the text in the interface.
- Functions start with a verb: `getX` to calculate or read a value, `isX` for booleans, `parseX`, `formatX`, or `toX` to convert it, and `useX` only for hooks. Those that create a command, without sending it, are `getXCommand`. The exceptions are the reducers (`utrReducer`) and the mathematical functions with a well-known name (`airmass`, `lmst`).
- Types and interfaces: `PascalCase` without prefixes or suffixes such as `I`, `Iface`, or `Type`. The properties of a component are `<Component>Props`, and what it exposes via its `ref` is `<Component>Handle`.
- Properties that receive a function to call after an event are `onX`. The functions that handle them are `handleX`, or a verb if they do only one thing (`clearActors`).
- Constants that do not change are `UPPER_SNAKE_CASE` and defined at the top of the module. Objects such as the default state of a reducer can be `camelCase`.
- When renaming a file only by its case use `git mv` with an intermediate name, since the file system in macOS ignores it, but not the one in Linux.

### Tests

- Add or update tests for any bug fix or feature change that affects runtime behaviour. Aim for full coverage of the new code, although it is not a blocking requirement.
- Rust unit tests go in `#[cfg(test)]` modules next to the code, and front-end tests in `*.test.ts` files next to the module that they test, importing from `vite-plus/test`.
- Tests must be independent, fast, and not use the brokers at the observatories. Each test in `tests/broker.rs` uses its own exchange.

### Git and GitHub

- Do not commit or push anything without explicit permission.
- Unless explicitly asked, commit the changes directly to `main`, but do not commit and push in one action, since the user may change their mind and want to open a PR with the just committed changes.
- Try to follow the 72/80 rule for commit messages. It's OK to go a bit over 72 (but ideally no more than 80 characters) if necessary for clarity.
- Keep PR titles reasonably short (ideally no more than 60 characters but more if needed for clarity).
- Use the `gh` CLI for all GitHub interactions. The repository is `albireox/boson`.
- When asked to work on an issue, assign it to the user and create a branch with the type and issue number (for example, `fix/42-short-description`). Reference the issue in the commit messages, and include `Closes #42` in the description of the PR.
- Unless directed otherwise, merge PRs, only when asked, with a squash merge in the default format of GitHub (`gh pr merge <PR-number> --squash`). Then switch to `main`, pull the merge commit, and delete the PR branch both locally and in the remote.

### Markdown

- Keep the Markdown files lint-clean following [these rules](https://github.com/markdownlint/markdownlint/blob/main/docs/RULES.md).
- Do not hard-wrap lines: write each paragraph and list item on a single line (MD013 is disabled in `.markdownlint.json`).
- To check them run `npx -y markdownlint-cli --ignore node_modules --ignore src-tauri/target -- '**/*.md'`.
- Write tables in the compact style, without padding the cells, and with `| --- |` in the separator row.

### Maintaining the CHANGELOG.md file

- The CHANGELOG file is a Markdown file in which the second level header is the release version, in the format `## <version> - <release-date>`, without the `v` of the tag and with the date in ISO format (for example, `## 0.8.0 - 2027-01-15`). Possible subsections, in this order, are:
  - `### 💥 Breaking changes` for breaking changes. Always at the top of the version.
  - `### 🚀 New` for new features.
  - `### ✨ Improved` for improvements on existing features.
  - `### 🔧 Fixed` for bug fixes.
  - `### ⚙️ Engineering` for behind-the-scenes changes that do not affect the user (packaging, linting, build system, etc.)
- Changes to the currently untagged version go under `## Next release`.
- When opening a PR for a change, the change must be preceded by a link to the PR in the format `- [#<PR-number>](https://github.com/albireox/boson/pull/<PR-number>): <text describing the change>`. Use full links, not bare `#<PR-number>` references, so that they also work outside GitHub. If a change comes from several PRs, link all of them, separated by commas.
- If a PR has multiple changes in the same subsection, list the PR once, as `- [#<PR-number>](https://github.com/albireox/boson/pull/<PR-number>):`, followed by a nested list with one sub-item per change, instead of repeating the PR for each change.
- When a change comes from a PR, only include a short paragraph with the main changes, not a very long description summarising the PR.
- Keep items with PR numbers on top and ordered by PR.
- The entries up to 0.7.0 were created from the GitHub releases. Do not change their format to match these rules.

### Tagging

- Only tag when asked. Confirm with the user if you do not receive a version or a semantic part to update (for example, `Tag a new minor version`).
- The tags are prefixed by a `v` (for example, `v0.8.0`), but everywhere else we use just the version. The release workflow fails if the tag does not match the version in `package.json`.
- Convert the `Next release` section of `CHANGELOG.md` to the released format.
- Update the version in `package.json` and `src-tauri/Cargo.toml`, and then run `cargo update -p boson --offline` in `src-tauri` to update `Cargo.lock`. Commit the four files together as `Release <version>`.
- Pushing a tag creates a draft release with the packages for macOS and Linux. Its notes are the section for that version in `CHANGELOG.md`, and the workflow fails if there is not one. The user reviews the release and publishes it. All the installations are then offered the update, so never publish it yourself.
- After tagging and pushing, bump the version to the next alpha release (for example, from `0.8.0` to `0.8.1-alpha.1`) with the commit message `Bump version to <version>`. Do not add the `Next release` header in the `CHANGELOG` until the first change.

## Dependencies and tooling

The front-end uses [Vite+](https://viteplus.dev/guide/), a toolchain that includes Vite, Rolldown, Vitest, Oxlint, and Oxfmt, and also manages the runtime and the packages. All of it is used via the `vp` command, which is not the same as Vite. The documentation is in `node_modules/vite-plus/docs`.

- Run `vp help` to list the commands, and `vp <command> --help` for information about one of them.
- `vp <name>` runs a built-in command, and `vp run <name>` a script from `package.json` or a task from `vite.config.ts`. Scripts do not replace the built-in commands, so `vp dev` and `vp run dev` may do different things. Check both files first, and use `vp run <name>` if the project defines that name.
- Run `vp install` after pulling changes and before getting started.
- Run `vp toolchain` to show the versions of the tools, or `vp toolchain <tool>` for only one (for example, `vp toolchain vite`). Add `--global` to ignore the local `vite-plus` package. Use `vp why <package>` to see why a package is installed.
- If the setup, runtime, or package manager do not behave as expected run `vp env doctor`, and include its output when asking for help.

The back-end uses the stable Rust toolchain with Cargo, and nightly only for `rustfmt`.

## Validation commands

Run the smallest relevant validation for the scope of the change, and all of these, which are the ones used by CI, before finishing. For the front-end:

- `vp check` (format, lint, and types; `vp check --fix` fixes what it can)
- `vp test run`
- `vp build`

Check also if there are other scripts in `package.json` or tasks in `vite.config.ts` that are needed to validate the change.

For the back-end, in `src-tauri`:

- `cargo +nightly fmt --all -- --check` (`rustfmt.toml` uses nightly-only options)
- `cargo clippy --locked --all-targets --all-features -- -D warnings`
- `cargo test --locked --all-targets --all-features`

The Rust commands need the `dist` directory, which is created by `vp build`. The tests in `tests/tron.rs` do not need anything else. Those in `tests/broker.rs` pass without doing anything unless `BOSON_TEST_AMQP` is set to the address of a broker. To run them:

```console
docker run --rm -d --name boson-rabbitmq -p 5672:5672 rabbitmq:4
BOSON_TEST_AMQP=localhost:5672 cargo test --locked --test broker
docker stop boson-rabbitmq
```

Use `vp run start` to run the application. It uses the configuration of the user, in the `org.sdss.boson` directory, so do not delete or change it.

## Before finishing

- Verify the relevant checks pass before claiming completion. Mention if the broker tests were skipped, and if a change to the interface was not tested in the application.
- Summarise the verification commands and outcomes in the final response.
- Keep commit messages and PR summaries focused on the behaviour that changed.

## Communication expectations

- Be explicit about assumptions when something is ambiguous.
- Call out risk or edge cases when a fix changes observable behaviour, especially anything that affects how commands are sent.
- If a task is blocked by missing context, ask for the required information instead of guessing.
