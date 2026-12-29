# boson

`boson` is a graphical user interface for SDSS observers, meant to replace [STUI](https://github.com/ApachePointObservatory/stui). It connects to the RabbitMQ exchange used by the [CLU](https://github.com/sdss/clu) actors or to the [Tron](https://github.com/sdss/tron) hub, and is available for macOS and Linux.

This is a prototype of the next version, which does not use Electron. It includes all the windows of [0.7.0](https://github.com/albireox/boson/releases/tag/v0.7.0).

## Usage

When it starts, `boson` connects with the last profile used. The first time it is the one for APO, and `boson` asks for the user and password. To use a different one select its profile in the main window, which can be changed while `boson` is not connected, or in the login dialog, if the user or password are not valid. The saved password of the profile is tried first. The profiles are in the preferences, where they can be added or edited, and _Use_ connects with one of them at any time. The passwords are stored in the system keychain.

Each connection has a type of server, RabbitMQ or Tron, and `boson` works in the same way with both. There are profiles for the Tron hubs at APO and LCO, and to use them with a tunnel in `localhost:9877`. To connect to RabbitMQ create a profile in the preferences.

If the current connection is a tunnel (its host is `localhost`) and `boson` cannot connect with it, it tries the profiles with a tunnel to the other observatory that have a saved password, and changes to the first one that works. The main window says so. This only happens while connecting: if a connection that was working is lost, `boson` reconnects to the same observatory. To disable it use _Try the tunnel to the other observatory_ in the _Connection_ preferences.

With RabbitMQ:

- RabbitMQ only accepts the `guest` user from the same computer. Other connections need their own account.
- `boson` does not create the exchange (`sdss_exchange`). It waits until it exists, which currently requires that at least one actor is running.

With Tron:

- The password is the one for the program (for example, `apo`). The user can be any name, and identifies who sends the commands. By default it is the name of the user in the computer. If it is already in use the hub adds a number to it.
- The log shows when the commands of other users start and end. For the commands sent from `boson` enable the internal messages to see it.

In both cases:

- To send a command write the name of the actor and the command in a log window, for example `hal status`.
- _Download logs_, in the _boson_ menu, saves in a file all the messages since the connection was opened, from all the actors and with all the levels, including those that have been cleared or that are no longer in the log windows. If boson loses the connection and reconnects by itself they are in the same log, but it starts again when the user connects or boson restarts. The times are UTC. Meanwhile, the messages are in a temporary file, which is deleted when boson closes.
- A log window can have several tabs, each one with its own actors, reply codes, search, and position. Add one with the button at the top, or with `Cmd+T` (`Ctrl+T` in Linux), and change between them with `Ctrl+Tab`. The label is the list of actors, and can be changed with a double click. An icon marks the tabs that have received errors that they would show since the last time that they were selected. The command input is the same for all of them, but each tab has its own history with the commands sent from it. The clear button only affects that window, or one of its tabs: the messages are hidden there, and shown again if the window is closed and opened. _Clear logs_, in the _boson_ menu, removes them from all the windows. The tabs, with their actors and codes, are restored when the window opens again.
- The times in the log are the UTC times at which `boson` received the messages.
- While `boson` is connected the _Status_ tab of the main window has an overview of the telescope and the instruments: the state of each one, and first what needs attention. The mark next to the name is green if there are no problems, yellow or red if there are, and dashed if `boson` has not received enough to know it. Click on a system to open its window. The enclosure, the weather, and the interlocks are only shown at APO. The temperature and the humidity are those of the site, as is the wind if it is not known at the telescope. The dew point is only shown if the temperature is within 5 °C of it. The button at the top asks all the actors for their status (its commands do not change anything, except that `apo` also sends the weather to the TCC, as it does every minute), and says which ones failed. `boson` does not do it by itself, so with RabbitMQ a system is unknown until its actor sends its keywords.
- The other windows are in the side bar of the main window, and in the _Tools_, _TCC_, _Instruments_, and _Scripts_ menus. In Linux only the main window has a menu bar, but the keyboard shortcuts work in all of them. They show the last value of the keywords that they need. Tron remembers them, but RabbitMQ does not, so in that case they are only known after an actor sends them.
- The _BOSS monitor_, _Collimate_, and _Mirror status_ windows, and the APOGEE dome flat in the _HAL_ window, are only for APO. The side bar and the menus only have the windows that are available at the observatory of the connection.
- The _Alerts_ window shows the alerts sent since `boson` connected, and with Tron also the previous ones. The button at the top asks for the current alerts (it sends `alerts status`).
- The _Configuration_ window, in the _Tools_ menu, needs `jaeger` 2.1.0 or later, and is hidden with a previous version or if it is not known. With RabbitMQ it is not known until `jaeger` replies to `jaeger version`, for example with _Get versions_ in the _Scripts_ menu. The window shows the configuration loaded in `jaeger`: its design, field, and coordinates, how many fibres are assigned, on target, or have a problem, the cartons, and the target of each fibre. The targets can be seen in a diagram of the focal plane, as seen from above, or in a table that can be sorted. Hover over a target to see its details, or over a row of the table to see everything in the file about it, click on a carton to see only its targets, and search by robot (`P0012`), catalogue ID, carton, program, category, or state. The data comes from a file that `jaeger` creates. If it does not exist, `boson` asks for it once for each configuration while the window is open (it sends `jaeger configuration describe --save`), and the button at the top creates it again with the current values. If `boson` is not connected, the configuration was loaded before it connected, or `jaeger` fails to describe it, a notice at the top says so, with the error, and the data that may not be of the active configuration are grey.
- In the _HAL_ window, the expose macro can use both instruments or only one. With _Auto_ HAL sets the exposure times for the design, and with _Manual_ they are those in the window. The APOGEE reads are for each dither, and if they are empty APOGEE exposes for as long as BOSS. If only APOGEE exposes the reads are always sent. While the macro is running the count and the times can be changed, but not the instruments: _Set_ sends the changes, after asking for confirmation, and only applies to the exposures that have not started.
- The _FPS_ window shows the robots, the GFAs, and the power of each sextant as seen from above, with the values of the IEB. Hover over any of them to see its details, or over a state in the list to find the robots that have it. Use the wheel of the mouse, or pinch in a trackpad, to zoom in the diagram, and drag to move it. While the robots move the diagram shows where they should be, from the paths in the trajectory, and the time left is next to the state of the FPS. These positions are not measured, so a robot that is stuck still moves in the diagram until `jaeger` reports the failure. The animation can be disabled in the _Instruments_ preferences. With versions of `jaeger` that do not send the `trajectory_file` keyword, or if the file is not available, the robots only flash. The real positions are updated after each movement from the file with the trajectory that `jaeger` creates, which must be available in the web server. It also shows which robots are disabled, until there is a status. Use the button at the top to update their positions and state at any other time (it sends `jaeger status`). The buttons below the list of positioners unlock the FPS, unwind the robots (move them to the folded position), or explode them (move them 5° to separate them from each other), and always ask for confirmation. The robots cannot be moved while the FPS is locked or moving. _Stop_, at the top of the window, stops any movement of the robots, also those started by others, without asking (it sends `jaeger stop`). It does not lock the FPS. It is always available, in case the state shown is late, and only has an icon until the robots move. The buttons below the power table power the robots on or off, and ask for confirmation and whether to include the GFAs. The button in the _GFAs_ section sets the temperature of the CCDs of all of them, but not of the FVC. It asks for the value, by default -10 °C, and waits until they reach it. The cameras that fail are only in the log, as warnings of `fliswarm`. The FVC is in a corner of the diagram, since it is not in the focal plane, and has its own section in the side bar, with the state of the exposure, the temperatures, the power, and whether its NUC responds. The power and the temperature of its IEB are only updated with the button in that section (it sends `jaeger fvc status`, and also `fliswarm status` to check the NUC).
- The _Guide monitor_ window, in the _Tools_ menu, has plots of the results of the guider during the night: the guide RMS, with its median in each configuration, the offsets measured in RA, declination, and rotation with the corrections applied, the scale, and the RMS of the fit for each camera. The vertical lines are the changes of configuration. Hover over a plot to see the values of an exposure, and use the buttons at the top to show only the last 1 or 3 hours. _RMS limits_ shows the limits of the guide RMS, which are those of its badge in the _Guider_ window. By default they are 0.5″ and 1″, and can be changed in the _Guider_ preferences. The plots are scaled to the usual values, so those that are much larger, for example while acquiring a field, are triangles at the border. The number next to the title is how many exposures have them. The exposures from before `boson` connected are not known.
- The _Keywords_ window, in the _Tools_ menu, shows the last values of all the keywords that `boson` has received, and when. It can be sorted by actor, keyword, or time, and searched by name, with several words if needed (`tcc pos`). The button that appears over each row copies its values, separated by commas. It does not ask the actors for anything, so the keywords that they have not sent since `boson` connected are not there, unless another window has requested them. For those sent once for each element, such as a positioner, only the last one is shown.
- The _MCP_ window, only for APO, shows the flat field petals and lamps as seen from above the telescope, and has buttons to open and close the petals and to turn each type of lamp on and off. If the interlocks do not allow opening the petals the button is disabled, and its tooltip says why. If a spectrograph is exposing it asks for confirmation. It also has the state of the axes, the counterweights, the gang connector, and the windscreen and, after the MCP restarts, a button to acknowledge it. The semaphore decides who can move the axes, and is usually owned by the TCC. _Steal_ takes it, after asking for confirmation, even if someone else has it, and _Give_ gives it back to the TCC. The owner is the hub, and not each user, so what was stolen from `boson` can be given back by any other user of the hub.
- The _Lamps_ window, only for LCO, shows the state of the calibration lamps and has buttons to turn on and off each of them, or to turn off all at the same time. It also has the altitudes of the telescope and of the flat field screen. The flat field lamp of the TCS is controlled by `lcotcc`, and its buttons are disabled for a few seconds after using them, until the new state is known. The others, including the flat field lamp in M2, are controlled by `lcolamps`. If a spectrograph is exposing it asks for confirmation. The button at the top updates the state (it sends `lcolamps status`).
- The _BOSS_ window shows the state of the spectrograph of the observatory of the connection, and has a form to take object, arc, flat, or bias exposures. It does not move the telescope or turn on the lamps. It can only be used if the cameras are idle, and asks for confirmation if HAL is running a macro. _Stop_ discards the exposure. It is not available during the readout or, at APO, while the CCDs are being flushed, before the exposure starts. At LCO:
  - The form can take several exposures with one command. With RabbitMQ update the values first, since the state of the cameras is not known until then.
  - Buttons for the shutter, the Hartmann doors, and the fan, which are controlled by the specMech. They ask for confirmation if BOSS is exposing.
  - A button to acknowledge that the specMech has restarted, since it rejects all the commands until then. `boson` cannot know when it is needed, except for the errors of `yao` in the log, so it is always shown.
  - A form to move the motors of the collimator, all of them or only one, by a distance or to a position. The table shows the positions after the move. _Center_ moves the three motors to their central position, and always asks for confirmation.
  - A button at the top to update the values (it sends `yao status` and `yao mech status`).
- The _Interlocks_ window, only for APO, shows whether each axis of the telescope can move and what prevents it, with diagrams of the stop buttons and of the hardware related to the interlocks. Click on anything to see its logic, with the signals that prevent it in red, and search for any signal by its name or description. The button with a list opens the _Signals_ window, with the state of all of them in alphabetical order. In these windows the button at the top asks the MCP for all its values (it sends `mcp info`). The MCP does not send some of the signals, mostly about the instrument lift, which are shown as unknown.
- The _Fiducials_ window, only for APO, shows the error of the encoders each time that an axis crosses a fiducial, over time or over the position of the axis, and a list of the crossings. The corrections are usually only active during the slews. An error that reaches the limit of the MCP, shown as a red line, is not corrected and is in red, as are the fiducials that the MCP could not identify. The fiducials crossed before `boson` connected are not known. The button at the top asks the MCP for the limit and the version of the table of fiducials (it sends `mcp info`).
- The _Appearance_ preferences have the light and dark modes, or the one of the system, and the theme used in each of them. The themes only change the colours of the interface, not those of the images, and the change is immediate in all the windows. _Night Vision_, for the dark mode, only uses dim red light, except for the state of something, the lines of the plots, and the controls of the system. The images and PDFs keep their colours, and can be bright. The errors are pink, since red would not stand out.
- The _Telescope_ preferences have the units of RA, hours or degrees, and whether the coordinates and offsets of the telescope are sexagesimal or decimal. By default all of them, including RA, are in sexagesimal degrees. They change what the _Telescope status_ and _Slews and offsets_ windows show, but not how the values written in a form are read or the commands. The hour angle and the sidereal time are always in hours, minutes, and seconds, and the offsets of the _Slews and offsets_ window in arcseconds.
- The _Slews and offsets_ window moves the telescope. It shows the command before sending it, and where the target is in the sky, which is approximate. The positions can be sexagesimal or decimal, and both coordinates can be pasted together. RA is in degrees, but changes to hours when a sexagesimal value is written; the button in the field changes it back. The offsets are in arcseconds, or arcminutes and arcseconds such as `1:30`, except those of the rotator, in degrees. It asks for confirmation if a spectrograph is exposing, the guider is running, or the target is too low. At LCO the TCC only accepts RA or hour angle and declination, a position angle, and relative offsets, and it does not have a command to stop the telescope.
- The _Telescope controls_ window, in the _TCC_ menu and only for APO, moves the telescope to fixed positions, such as those to stow it or to change the instrument. _Go_ initialises the axes (`tcc axis init`), waits for the altitude brake to clear, and then sends the move, which is in the tooltip of the button. The positions that need the enclosure to be open are disabled if it is closed or not known. _Stop_ also cancels a move that is still initialising the axes. It always asks for confirmation before moving the telescope or initialising the axes, which stops it, and warns if a spectrograph is exposing or the guider is running. The window also has buttons for the controller of the BOSS cameras, whose replies are in the log.
- The _Mirror status_ window shows the status of each actuator, from the controllers of the mirrors: whether its limit switches are pressed (_Fwd limit_, _Rev limit_, or _Limits_ if both are, which usually means that a cable is disconnected), if there is a fault in its amplifier (_Amp fault_), or if its motor did not stop on a full step (_Not on step_), which is usually not serious. If there are several problems it shows the worst one, and all of them in the tooltip. The values are those of the last status that the TCC received, and the button at the top asks for a new one with `tcc mirror status`. The error is how far each actuator was from its target in the last iteration of a move.
- The _Ephemeris_ window, in the _Tools_ menu, shows the time in several scales (UTC, TAI, local, sidereal, MJD, JD, and SJD) and the altitude of the Sun and the Moon at the observatory of the connection. It also has a table and a plot with the sunset, the sunrise, the twilights at 9, 12, 15, and 18°, the moonrise, and the moonset of the current night, which goes from noon to noon, how long the night is, how much of it is dark or bright, and the illumination of the Moon. The buttons at the top move to other nights. All of it is calculated by `boson`, from the UTC time. As in the almanacs, the Sun and the Moon rise and set at the altitude of the observatory, without its height over the horizon, from which they are seen some minutes more. The night is the time between the evening and morning twilights at 15°. It is dark while the Moon is below the horizon, and bright while it is above, whatever its illumination.
- Some of the computers at the observatories have their clock in TAI instead of UTC. To know it, the _Ephemeris_ and _Telescope status_ windows compare the clock with a public time server (`pool.ntp.org` or `time.cloudflare.com` and, if they do not reply, the date sent by `www.cloudflare.com`). Without access to any of them they assume that the clock is in TAI at APO, and in UTC at LCO, and say so.
- The _Weather_ window, in the _Tools_ menu and only for APO, shows what `apo` sends: the weather at the telescope and at the site, the enclosure, the dust, the flux of the DIMM and the infrared sky camera (IRSC), and the disk space of the hub. The humidity, the wind, and the difference between the temperature and the dew point have the same limits as in the _Status_ tab, but not the humidity and temperatures of the telescope, whose sensors are not reliable. The actor sends the values every minute. If they stop arriving for five minutes they are in grey, and the top of the window says since when. The button at the top asks for them (it sends `apo status`, which also sends the weather to the TCC).
- The _Axis error_ window, in the _TCC_ menu, has plots of the offsets in RA and declination measured by the guider in each exposure, with the mean of the last five, to see whether an axis oscillates. The red lines are at ±0.2″.
- The _Snapshots_ window shows the files created by `jaeger`. Use the wheel of the mouse, pinch in a trackpad, or the slider to zoom, and drag to move the figure. The zoom is kept when there is a new snapshot. Searching for a positioner puts a circle around it.
- The _Scripts_ menu has windows based on some of the scripts of STUI. None of them sends anything until its button is pressed:
  - The _Startup_ submenu has those used at the start of the night:
    - _APOGEE short dark_ takes a dark of three reads to check the instrument, with the lamps of the calibration box off and its shutter open. At APO the cold shutter is closed.
    - _BOSS calibrations_, only for APO, closes the petals and takes biases, a dark, the Hartmanns, an arc, and flats. Each one can be changed or skipped. The lamps warm up for 108 seconds before the Hartmanns.
    - _Get versions_ shows the versions of `boson`, the actors, and some of their components, and warns if `jaeger` and `cherno` use different versions of `coordio` or `fps_calibrations`, or if the cameras have different versions of `flicamera`. The button asks all the actors for them, and also the cameras (it sends `fliswarm talk version`).
    - _Status_, only for APO, is a summary of the telescope, the instruments, the weather, and the FPS, with the values that are not the expected ones in yellow or red. The weather is the same as in the _Status_ tab of the main window. It can be copied as text. _Update_ asks `boss` and `jaeger` for their status.
    - _Test actors_ sends a `ping` to all the actors, and shows which ones do not reply.
  - The _Engineering_ submenu has _GFA focus sweep_, which changes the focus of the secondary mirror, measures the FWHM with the guide cameras in each position, and goes to the best one, or back to the initial one. The field must be one that the guider can solve. It does not start if the guider or a macro of HAL is running. _Run_ sends the commands without asking for confirmation. If it is stopped the focus stays where it is, and has to be set by hand.
  - _APOGEE short dark_ and _BOSS calibrations_ show the commands before sending them, and stop if one fails. _Stop_ does not send any more commands, but the actor continues with the last one. If the lamps or a shutter may have been left on or open, there is a button to turn them off or close it.
  - _Log function_ is a summary of the night: the configurations, the macros and scripts of HAL, the guider, the exposures, the Hartmanns, and the changes in the collimator, the gang connector, the FPS, and the enclosure. It includes what happened before opening the window, as long as the messages are still in the log. _Clear logs_, in the _boson_ menu, also clears it. The exposures, the Hartmanns, and the moves of the collimator are highlighted: in green the exposures that finished, and in blue the rest. The _Scripts_ preferences can disable it, or highlight the background of the rows instead of the text. The events can be copied as text.
  - _Loop commands_ sends a list of commands, one per line, up to 1000 times, waiting until each one is done. The lines that start with `#` are ignored, and `wait 5` is a pause of five seconds. _Open file_ loads the commands from a text file, such as those of _Run Commands_ in STUI, but does not send them until _Start_ is clicked, and _Save as_ saves them in one. With one cycle it does the same as that script. _Stop_ does not send any more commands, but the actor continues with the last one. The loop also stops if the window is closed or the connection is lost, and never continues by itself.
- The _Scripts_ menu also has the external scripts, which are not part of `boson`, from the `scripts` directory of its configuration. [boson-scripts](https://github.com/sdss/boson-scripts) has those shared by the observers, and explains how to install and write them. Those in the groups _Engineering_ and _Startup_ are in the same submenus as the ones of `boson`. A script is only shown at the observatories in its manifest, and not at all if `boson` has one with the same name. They can only send commands to the actors in their manifest, and cannot move the telescope or the robots, or take the semaphore of the MCP. Their settings, if they have them, are in the _Scripts_ preferences. This is a prototype.
- The images of the guider and the snapshots come from the web server of the observatory, which is part of the connection settings. With a tunnel, forward that port as well.
- The chat is a tab of the main window, which shows the number of unread messages, as does the icon of the application. In Linux the icon only shows it in some desktops. The button _Open in a new window_, or _Chat_ in the _Tools_ menu, moves the chat to its own window, and closing it returns the chat to the main one.
- In the chat _Enter_ sends the message, and _Shift+Enter_ adds a new line. The messages can have up to 3800 bytes, since the hub may not send the longest ones correctly. The links are opened in the browser.
- The list of users, in the main window, and the chat are provided by the Tron hub, so they are not available with RabbitMQ.

`boson` plays a sound when a command fails, there is a new alert, or a slew or an exposure starts or finishes. There is also one for the chat messages of other users, unless the chat is visible in the window that has the focus or its notifications are turned off. Use the _Notifications_ preferences to choose which ones (all, only the errors, or only the chat), change their volume, or add your own files. To silence all of them select _Mute sounds_ in the _boson_ menu. In Linux the sounds use ALSA.

`boson` looks for new versions when it starts and once per hour, or with _Check for updates_ in the _boson_ menu. If there is one, it can be installed from the main window. It is never downloaded or installed without asking. By default it only offers stable versions. To also get the beta versions select the _Beta_ channel in the _Advanced_ preferences. After changing back to _Stable_ the beta version stays installed until there is a newer stable one. In Linux the DEB and RPM packages ask for the password of an administrator to do it.

If the connection is lost `boson` reconnects by itself, but it does not receive the replies sent in the meantime. The commands that were running are considered failed.

## Development

The code has these parts:

- `src-tauri`: the back-end, written in [Rust](https://rust-lang.org) with [Tauri](https://tauri.app). It manages the connection to RabbitMQ or Tron (`src/connection`), the configuration, the passwords, the files created by the actors, the sounds, and the windows.
- `packages/boson-script`: the [interface](packages/boson-script/README.md) for the external scripts.
- `packages/fits-viewer`: the [library](packages/fits-viewer/README.md) that shows the FITS images.
- `src/renderer`: the front-end, written in [TypeScript](https://typescriptlang.org) with [React](https://react.dev) and [Material UI](https://mui.com). It only uses the back-end via the functions in `src/renderer/api`.

To build it you need [Rust](https://rust-lang.org/tools/install), [Node.js](https://nodejs.org), [Vite+](https://viteplus.dev/guide/) and, depending on the system, the [Tauri prerequisites](https://tauri.app/start/prerequisites/). In Linux you also need the development files of ALSA (`libasound2-dev` in Debian and Ubuntu). Then install the dependencies and run the application with

```console
vp install
vp run start
```

In macOS the keychain identifies an application that is not signed by its contents, so it asks for permission to read the passwords each time that the back-end changes. To prevent it, set `BOSON_SIGNING_IDENTITY` to the name of a certificate to sign code, and `vp run start` will sign the application with it. The names of the certificates installed are listed by `security find-identity -v -p codesigning`. For example, in fish:

```console
set -Ux BOSON_SIGNING_IDENTITY "Developer ID Application: <name> (<team ID>)"
```

The keychain asks once more for each password after the first time that it is signed: select _Always Allow_. If `codesign` fails with `unable to build chain to self-signed root`, install the [intermediate certificate](https://www.apple.com/certificateauthority/) from Apple that issued yours. If it still fails, check in Keychain Access that the trust settings of your certificate are the system defaults, and not _Always Trust_.

To test it without the observatory systems start a local broker and any CLU actor, and create a RabbitMQ profile for `localhost:5672` with the user and password `guest`:

```console
docker run --rm -p 5672:5672 rabbitmq:4
```

To package the application do

```console
vp run package
```

The result is in `src-tauri/target/release/bundle`.

### Updates

The updates are the packages in the GitHub releases, and `latest.json`, which is also in the release, has their signatures. `boson` only installs those signed with the private key that matches the public one in `src-tauri/tauri.conf.json`. The release workflow reads it, and its password, from the `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` secrets. Keep a copy of both: without them the existing installations cannot be updated any more, and a new version has to be installed by hand.

The versions up to 0.7.0, which are only for macOS, get the updates in a different way, from `boson-darwin-universal-<version>.zip`. It is the same application, but signed in the way that they expect (see `.github/scripts/create-electron-update.sh`). The pre-releases do not have that file, so those versions are only updated to a stable one. To not update them to it either, delete the file from the draft release before publishing it.

The stable channel uses the `latest.json` of the last release that is not a pre-release. The beta channel gets the list of releases from the API of GitHub, without a user, and uses that of the newest version between the stable ones and those with `-beta.X`.

### Tests

For the front-end run

```console
vp check
vp test
```

The back-end includes the front-end, so run `vp build` at least once before these commands:

```console
cd src-tauri
cargo +nightly fmt --all -- --check
cargo clippy --locked --all-targets --all-features -- -D warnings
cargo test --locked --all-targets --all-features
```

The tests in `src-tauri/tests/broker.rs` need a broker that accepts the user `guest`, and are skipped unless `BOSON_TEST_AMQP` is set to its address:

```console
BOSON_TEST_AMQP=localhost:5672 cargo test --test broker
```

## Continuous integration

- [test.yml](.github/workflows/test.yml) runs the checks and tests in macOS and Linux for each pull request and push to `main`.
- [release.yml](.github/workflows/release.yml) builds the application when a tag is pushed, and creates a draft release with a universal `.dmg` for macOS and `.deb`, `.rpm`, and `.AppImage` packages for Linux (x86-64). It can also be started manually, in which case the packages are attached to the workflow run.

To make a release:

1. In `CHANGELOG.md`, replace the `Next release` header with the version and date.
2. Change the version in `package.json` and `src-tauri/Cargo.toml`, and run `cargo check` in `src-tauri` to update `Cargo.lock`.
3. Push a tag with the same version, for example `v0.8.0`. Versions with a suffix, such as `v0.8.0-beta.1`, are marked as pre-releases. Those with `-beta.X` are only offered in the beta channel, and those with any other suffix are never offered.
4. When the workflow finishes, review the draft release and publish it. Its notes are the section for that version in `CHANGELOG.md`.

The macOS application and its DMG are signed and notarised using the repository secrets `CSC_LINK` and `CSC_KEY_PASSWORD` (the certificate, as a base64-encoded `.p12` file, and its password), `APPLE_IDENTITY`, `APPLE_ID`, `APPLE_ID_PASSWORD` (an app-specific password), and `APPLE_TEAM_ID`.
