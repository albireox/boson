# Changelog

## Next release

### 🚀 New

- The _FVC_ window, in the _Tools_ menu, shows the last image of the last FVC loop, the plots of its analysis, and its results: the RMS and how much it has decreased, the 90th percentile, and how many robots are on target. The plots and the results are available when the loop ends, and then the image is the processed one, without the dark. The FVC snapshots are labelled as such, since their results compare the robots with the positions that they report.

### ✨ Improved

- The _Focus plot_ window can show the offsets in microns of the secondary, as the focus in the _Guider_ window, or at the focal plane. The secondary is now the default. The factors between them are in the _Guider_ preferences.
- The _GFAs_ section of the _FPS_ window has a button to update the status and the power of the cameras. The button at the top of the window also updates them, and the FVC.

### 🔧 Fixed

- If a command written in a log window does not get to any actor, for example because the actor does not exist, its text stays in the input, with a red outline, the reason is shown, and the error sound is played. With Tron the text disappeared without an explanation. The other windows also show the reason with Tron.
- The GFAs in the _FPS_ window are shown without power as soon as `jaeger` reports that it is off, instead of staying as ready until their last status is too old. When the power is back they are not ready until they send a new status.

## 0.8.0-beta.6 - 2027-01-01

### ✨ Improved

- The _MCP_ window shows whether the enclosure is clear or closed, from the same switches as the _Interlocks_ window.
- _Enclosure_, in the _Status_ tab of the main window, opens the _MCP_ window instead of _Weather_, which is still in the _Tools_ menu.
- The building in the _Interlocks_ window is _Closed_, instead of _On the telescope_, when it is around the telescope.

### 🔧 Fixed

- The long values in the list of the _Telescope_ panel of the _Interlocks_ window, such as _Fault, bypassed_, are aligned with the rest.

## 0.8.0-beta.5 - 2026-12-31

### 🚀 New

- The external scripts can move the telescope and the robots, if they ask for the permissions `axes` or `robots` in their manifest. They still cannot take the semaphore of the MCP.
- The `View` of an external script receives the current values of its parameters.
- A new button in the log windows selects which messages to show, as in STUI: all of them, only the commands, the commands and their replies, or only those of the user. Each tab has its own selection, which is saved.
- Click on the title of a log window to rename it. The name is remembered the next time that the window is opened.

### ✨ Improved

- The space used in the disks of the hub at APO is in the _Status_ tab of the main window, instead of in the _Weather_ window, and is in red if it is more than 90%. The _Weather_ window has a fixed size.
- With Tron, the list of actors in the log windows has all those that are connected to the hub, and not only those that have sent something. It changes when an actor connects or disconnects.
- `Cmd+W`, or `Ctrl+W` in Linux, closes the selected tab of a log window. In macOS it still closes the window if there is only one tab.
- To rename a tab of the log click on its label once it is selected, and write the name there, instead of double-clicking on it.
- _Dry run_, in the windows of the external scripts, is not selected by default, so _Run_ sends the commands.

## 0.8.0-beta.4 - 2026-12-30

### 🚀 New

- _Arrange windows_, in the _boson_ menu, moves the windows to use as much of the screen as possible with the minimum overlap. The main window goes to the top left corner. By default the windows keep their sizes. With _Resize when arranging_, in the _Interface_ preferences, they are also resized.
- The _BOSS_ window shows the type of the last exposure next to its number and, while exposing, the number and type of the current one. The type is _?_ if boson did not see the command that started the exposure, and so is the number, at APO, until an exposure has been read after connecting. This is temporary, until the actors report the number and type when an exposure starts ([sdss/bossICC#8](https://github.com/sdss/bossICC/issues/8), [sdss/yao#32](https://github.com/sdss/yao/issues/32)).
- The _BOSS_ window can take darks, at both observatories.
- _Altitude calculator_, in the _Scripts_ menu, shows the altitude, the airmass, and the distance to the Moon of a target, now or some time later, and a plot for the night.
- _Angle converter_, in the _Scripts_ menu, converts angles between hours and degrees, decimal or sexagesimal.

### ✨ Improved

- The windows in the _Tools_ menu are in groups by subject, sorted by importance.
- The _MCP_ window shows the version of the fiducials.
- The counterweights in the _MCP_ window are only numbers, instead of something that looks like sliders, since they cannot be moved from there.
- The instrument in the _MCP_ and _Status_ (startup) windows is _FPS_ instead of _10_.
- The stages of _Goto field_, in the _HAL_ window, are in the order in which HAL runs them once the macro starts. For example, in RM fields at APO the flat is after the arc. This is a temporary improvement: before the macro starts they are still in the normal order, until HAL reports the order when a design is loaded ([sdss/HAL#78](https://github.com/sdss/HAL/issues/78)).

### 🔧 Fixed

- With Tron, boson does not request the keywords of actors that do not exist at the observatory to which it is connected, for example if a window of the other one is open. The hub sent an error to all the users for each of those actors.
- At APO the number of the last BOSS exposure, in the _BOSS_ and _Log function_ windows, is that of the files, instead of one less.
- At LCO the number of the last exposure in the _BOSS_ window only changes when the exposure has been read, instead of when it starts.

## 0.8.0-beta.3 - 2026-12-29

### 🚀 New

- _What’s new_, next to the notice of an update in the main window, shows the changes in all the versions after the installed one.

### ✨ Improved

- _Check for updates_, in the _boson_ menu, shows the result in a dialog, from which the update can be installed, instead of in the main window.

### 🔧 Fixed

- An alert that is over is not shown again for a moment, in the main and _Alerts_ windows, after connecting, opening the window, or changing to the _Status_ tab.
- An alert that is over and is triggered again with the same severity has a sound.
- _Check for updates_ does not fail with a beta version in the _Stable_ channel. It says that there are no stable updates, and how to get the beta versions.
- The petals in the _MCP_ window are shown as moving while they move, instead of as invalid. If they do not finish after one minute they are shown as stuck, and as without signal, instead of as moving, if the MCP does not know whether they are open or closed, such as after an emergency stop.

## 0.8.0-beta.2 - 2026-12-29

### 🚀 New

- [#78](https://github.com/albireox/boson/pull/78): The _GFA focus sweep_ window can go through the positions in mixed order, so that a change in the seeing does not look like a change in focus. By default they still go from the lowest to the highest.
- Themes with other colours, in the new _Appearance_ preferences, which also have the light, dark, or system mode. Each mode has its own theme, and by default they look as before. _Night Vision_ is dim and red, to keep the eyes adapted to the dark.
- A button at the top of the _FPS_ window to stop the robots, no matter who moved them. It does not ask for confirmation.
- The _Loop commands_ window can load the commands from a text file, and save them, as _Run Commands_ in STUI.
- _GFA focus sweep_, in the new _Engineering_ submenu of _Scripts_, finds the best focus with the guide cameras, now at both observatories. It replaces the one in boson-scripts.
- _Scripts_ preferences, with the settings of the windows in the _Scripts_ menu. The external scripts can define theirs in the manifest.
- The scripts can have boolean parameters, which are checkboxes in their windows. _GFA focus sweep_ uses them.

### ✨ Improved

- The _Log function_ window shows the results of the FVC loops, the collisions and deadlocks of the robots, the overheads between designs, how long each stage of the macros took, all the results of the Hartmanns, and those that fail.
- The progress of the exposures in the _Guider_ and _Collimate_ windows has the time left, and during the readout the bar stays full, with a label, instead of being animated.
- The images in the _Guider_ and _Collimate_ windows use by default the `dataminmax` limits and the `log` scale. This does not change the options that have already been chosen.
- The external scripts are only shown in the menu at the observatories for which they are, and not if `boson` has one with the same name.
- The _Alerts_ window has a fixed width, and its height is always that of the tables.
- The shutters in the _APOGEE_ window (cold, cal box, and FPI) have their state separated from the buttons to open and close them.

### 🔧 Fixed

- The _Log function_ window shows the APOGEE exposures and, at LCO, the moves of the collimator and the BOSS exposures that are aborted.
- The _Log function_ window highlights the exposures, the Hartmanns, and the moves of the collimator, as in STUI. It can be disabled, or change the background of the rows instead of the text, in the preferences.
- The progress of the exposures in the _Guider_ and _Collimate_ windows does not go back in each image of a stack, or stay there if a camera fails.
- _Expose_, in the _Guider_ window, is not disabled after a camera fails.
- The buttons do not change their height when they are highlighted or loading, such as _Load_ in the _HAL_ window.
- At LCO the state of the TCC in the main window is not always shown as not known.
- The state of APOGEE is not shown as not known if the actor does not know the array power, which is normal.

## 0.8.0-beta.1 - 2026-12-28

### 💥 Breaking changes

- [#43](https://github.com/albireox/boson/pull/43): `boson` has been rewritten as a [Tauri](https://tauri.app) application. This is a prototype:
  - The configuration of previous versions is not migrated.
  - The times in the log are now the UTC times at which the messages are received, instead of TAI.

### 🚀 New

- [#43](https://github.com/albireox/boson/pull/43):
  - Connect to the RabbitMQ exchange used by the CLU actors, or to Tron. The type of server is part of the connection profiles. Those included are for Tron, so create one to use RabbitMQ.
  - The passwords are stored in the system keychain.
  - Packages for Linux.
- [#50](https://github.com/albireox/boson/pull/50): Automatic updates. The new versions are shown in the main window and are only installed when the user asks for it. Version 0.7.0 does not update to the beta versions, but will update to the stable one.
- [#52](https://github.com/albireox/boson/pull/52): A window with the status of the FPS. It has a diagram of the robots, as seen from above, with their positions and those that are disabled or have errors, and the state and temperature of the GFAs, the power of each sextant, the values of the IEB, and the alerts of `jaeger`. The robots flash while they move, and their positions are updated after each movement. The mouse zooms and moves the diagram. It also has buttons to power the FPS on or off, with or without the GFAs.
- [#56](https://github.com/albireox/boson/pull/56): Windows for APO, ported from STUI:
  - _MCP_, with a diagram of the flat field petals and lamps, buttons to control them, and the state of the axes, the counterweights, the windscreen, and the gang connector.
  - _Interlocks_, with the state of each axis and what prevents moving it, diagrams of the stop buttons and the telescope, and the logic of each interlock.
  - _Signals_, opened from the previous one, with a list of all the signals of the interlocks that can be searched.
- [#57](https://github.com/albireox/boson/pull/57): A window with the fiducials crossed by the telescope at APO, ported from STUI. It has plots of the error of each axis over time or position, and shows which errors were corrected by the MCP and which ones were too large.
- [#58](https://github.com/albireox/boson/pull/58): _Slews and offsets_, a window to move the telescope, ported from the two in STUI. It shows the command, the position of the target in the sky, and the offsets before and after, and has a list of the previous slews and offsets. It works at both observatories, with the options that each one has.
- [#59](https://github.com/albireox/boson/pull/59): A _Scripts_ menu with windows based on scripts of STUI:
  - _Get versions_, with the versions of the actors, their components, and the GFA and FVC cameras.
  - _Log function_, a summary of the night with the fields, the macros, the guider, the exposures, and the changes in the instruments, at both observatories.
  - _Loop commands_, to send a list of commands several times. The one that is running is highlighted.
  - _Test actors_, to know which actors do not reply.
- [#60](https://github.com/albireox/boson/pull/60): Prototype of external scripts, which are written and built outside `boson` and loaded from the `scripts` directory of its configuration. They can only send commands to the actors in their manifest, and cannot move the telescope or the robots, or take the semaphore of the MCP. See the [documentation](packages/boson-script/README.md).
- [#61](https://github.com/albireox/boson/pull/61): Skills for the agents that help to write external scripts, and a simulator that shows the commands of a script without sending them. They are now in [boson-scripts](https://github.com/sdss/boson-scripts).
- All the external scripts in a repository can be installed with only one link to it. Those shared by the observers, with the documentation and the tools to write them, are in [boson-scripts](https://github.com/sdss/boson-scripts).
- The external scripts can be grouped in submenus, as in STUI, with `group` in their manifests.
- The external scripts can have parameters with text, highlight the line that is running in them (`highlightLine`), and can measure the FWHM with the guide cameras without correcting anything (`cherno acquire --no-apply`).
- Buttons in the _FPS_ window to unlock the FPS, unwind the robots, and explode them by 5°, after asking for confirmation. The robots can be stopped while they move.
- A button in the _FPS_ window to set the temperature of the GFAs.
- _Lamps_, a window for LCO with the state of the calibration lamps and buttons to control them, including the flat field lamp of the TCS, and the altitudes of the telescope and the flat field screen.
- The _BOSS_ window works at LCO, with the state of the spectrograph from `yao`, buttons for the shutter, the Hartmann doors, and the fan, forms to expose and to move the collimator, and a button to acknowledge that the specMech has restarted.
- The _BOSS_ window has a form to expose at APO, for object, arc, flat, and bias exposures, and a button to stop them.
- The _BOSS_ window has two columns if it is wide enough.
- The chat is now a tab of the main window, and can be moved to its own window. The number of unread messages is shown in the tab and in the icon of the application, and the notifications work even if the chat has not been opened.
- The messages of the chat can have several lines, with _Shift+Enter_ or if they are pasted, and those from STUI are shown correctly. The links in them can be opened.
- The messages of the user in the chat are blue, and the font used to write them is the one of the messages.
- The chat shows the time of the messages, and those that a user sends after a pause of more than five minutes are separated from the previous ones.
- A discreet sound for the new chat messages, unless the chat is visible in the window that has the focus. It can be changed in the preferences, and is turned off with the notifications of the chat. There is also an option to play only this sound.
- Options in the _Telescope_ preferences to show RA in hours or degrees, and the coordinates and offsets of the telescope as sexagesimal or decimal, in the telescope status and slew windows. By default RA is now in sexagesimal degrees, instead of hours.
- _Configuration_, a window with the configuration loaded in `jaeger`: its design and field, the number of fibres of each type, the cartons, and the target of each fibre, in a diagram or a table. It needs `jaeger` 2.1.0 or later, and is not in the menu with other versions.
- The log windows can have several tabs, each one with its own actors, reply codes, search, and command history. They can be renamed, are marked if there are new errors while they are hidden, and are restored when the window opens again.
- Buttons in the _MCP_ window to steal the semaphore of the axes, after asking for confirmation, and to give it back to the TCC.
- The _Mirror status_ window shows whether the TCC is connected to the controller of each mirror, and the error and status of each actuator: its limit switches, the faults of its amplifier, and whether the motor is on a full step. It also has a button to update the status.
- The focus of the secondary mirror can be changed in the _Mirror status_ window, as in the secondary focus window of STUI: set a new value, or increase or decrease it by 10, 25, 50, or 100 μm.
- A beta channel for the updates, which can be selected in the _Advanced_ preferences and also offers the beta versions.
- _Download logs_, in the _boson_ menu, saves in a file all the messages received since the connection was opened, from all the actors and with all the levels.
- A button in the log windows to clear only that window, or one of its tabs. _Clear logs_, in the menu, still clears all of them.
- The expose macro in the _HAL_ window has options to choose the instruments, and to set the BOSS exposure time and the APOGEE reads or let HAL decide them. The times can also be changed while the macro is running. The command is in the tooltip of the _Run_ button.
- _Guide monitor_, a window with plots of the guide RMS during the night, with the median in each configuration, the offsets measured and applied, the scale, and the fit RMS of each camera. The limits of the RMS can also be shown.
- _Keywords_, a window with the last values of all the keywords received from the actors, which can be sorted, searched, and copied. It is based on the keyword viewer of the first versions.
- The scripts of STUI for the start of the night, in the _Startup_ submenu of _Scripts_, with _Get versions_ and _Test actors_:
  - _APOGEE short dark_, to take a short dark and check the instrument.
  - _BOSS calibrations_, to take biases, darks, Hartmanns, arcs, and flats at APO. Unlike in STUI, the lamps warm up before the Hartmanns.
  - _Status_, a summary of the telescope, the instruments, the weather, and the FPS at APO.
- _Telescope controls_, a window to initialise the axes and move the telescope to fixed positions at APO, ported from STUI.
- _Axis error_, a window with plots of the offsets in RA and declination measured by the guider, ported from STUI.
- _Ephemeris_, a window with the time in several scales, and a table and a plot with the sunset, the sunrise, the twilights, the moonrise, and the moonset at the observatory.
- The _Ephemeris_ and _Telescope status_ windows check the clock of the computer with a time server, since it may be in TAI.
- _Weather_, a window with the weather, the enclosure, the dust, the flux of the sky monitors, and the disk space of the hub at APO, from the `apo` actor.
- An overview in the main window, in the tab that is now called _Status_, while `boson` is connected, with the state of the TCC, the telescope, the enclosure, the FPS, the guider, HAL, the spectrographs, and the alerts, and what needs attention in each one. A button asks all the actors for their status.
- New options in the preferences, which are now grouped in _General_ and _Windows_:
  - _Guider_: the default exposure time, and the limits of the guide RMS and the FWHM from which they are in yellow or red.
  - _HAL_: the default BOSS exposure time, APOGEE reads, and preload time of the auto pilot.
  - _Instruments_: whether the robots are animated in the _FPS_ window, and the time range of the _BOSS monitor_ window.
  - _Telescope_, which also has the format of the coordinates: the default increment of the secondary focus, and whether to ask before changing it while exposing or guiding.
  - _Notifications_, which replaces _Sounds_: the volume of the sounds, and the notifications of the chat.
  - _Advanced_: whether to look for updates every hour.
- If the connection with a tunnel fails, `boson` tries the tunnel to the other observatory, which usually has the same port, and uses it if it works. It can be disabled in the _Connection_ preferences.

### ✨ Improved

- [#43](https://github.com/albireox/boson/pull/43):
  - New style for all the windows, in light and dark modes.
  - Report immediately when an actor is not connected or the user is not allowed to command it.
- [#45](https://github.com/albireox/boson/pull/45): The log shows the messages as they arrive, instead of in groups, and is faster when many arrive.
- [#47](https://github.com/albireox/boson/pull/47): The images in the guider and collimate windows:
  - Drag to move them, and use the wheel or pinch to zoom. The contrast now changes when dragging with the right button instead of the left one.
  - Each image has buttons to reset it, expand it, and open it in DS9.
  - The window is not reloaded periodically any more, so the preference for the refresh time has been removed.
- [#48](https://github.com/albireox/boson/pull/48): The windows cannot be larger than needed to show their contents, or so narrow that they do not fit. The guider and collimate windows can be as wide as the screen, and their height follows the size of the images.
- [#49](https://github.com/albireox/boson/pull/49): The sounds:
  - They depend on the values sent by the actors, and not on the text of the messages, so they also work with RabbitMQ.
  - The slews also have a sound when they finish at LCO, and the offsets, including those of the guider, do not have one.
  - The alerts only have a sound when they start or their severity changes, but not when they end or are acknowledged. They also have it if only the errors are enabled.
  - The files are added and selected in the preferences. The files added in previous versions are not imported.
- [#53](https://github.com/albireox/boson/pull/53): The telescope status, APOGEE, BOSS, BOSS monitor, and alerts windows have the same style as the others, and more information:
  - Telescope status: the UTC time, the instrument, and the progress of the slews.
  - APOGEE: the progress of the exposure and the time remaining.
  - BOSS: the temperatures, pressures, and humidity of the spectrograph, and which ones are out of range.
  - BOSS monitor: the last values, and the times in UTC.
  - Alerts: the severity, when they started, and who acknowledged or disabled them. A button asks for the current alerts.
- [#54](https://github.com/albireox/boson/pull/54): The HAL window is more compact:
  - Buttons to load a design, to preload the next one, and to start or stop the auto pilot, which is highlighted while it is running.
  - The stages of the macros are buttons that select which ones to run and show their state, including those that are skipped.
  - The button to stop the exposures is at the top, and is hidden when it is known that there are none.
- [#55](https://github.com/albireox/boson/pull/55): The guider window:
  - A red button to stop guiding, separate from the one that starts it. The bar with the buttons is green while guiding, and shows the status of the guider, the RMS, and the FWHM.
  - A table with the solution, number of stars, FWHM, and RMS of each camera.
  - The axes to correct are selected in the table with the corrections.
  - The fields to offset the field have been removed. The offsets sent with `cherno offset` are still shown.
- New icon, with a drawing of the Sloan telescope, and new background for the window of the DMG.
- The snapshots can be zoomed with the mouse or the trackpad, together with the slider, and moved by dragging. Without zoom the whole figure is visible, the zoom keeps the centre and is not lost with a new snapshot, and searching for a positioner moves the figure if it is not visible. With a large zoom it also uses much less memory.
- The main window hides the icon when there is not enough height for it.
- The FPS window shows the ID of the configuration next to its status when the robots are configured.
- The FPS window shows the expected positions of the robots while they move, from the paths in the trajectory. It needs a version of `jaeger` with the `trajectory_file` keyword, and with others the robots flash as before.
- The FPS window shows the time left in the trajectory, and its progress, while the robots move.
- A button in the FPS window to go back to all the positioners when one is selected.
- The FPS window shows the state, temperatures, power, and NUC of the FVC.
- The tables in the _Signals_ and _Fiducials_ windows have the same style as the others.
- The default user of the Tron profiles is the name of the user in the computer.
- The commands in the _Slews and offsets_ window are in a box, with a button to copy them. The _APOGEE_ and _Collimate_ windows also show the commands before sending them.
- The buttons in the _Collimate_ window are disabled if a number is not valid. _Rotate and expose two_ is also disabled until the position of the rotator has been received in the current connection.
- The mirror tables, in _Mirror status_ and _Collimate_, show in grey the values received before the last connection.
- The windows in the _Tools_, _TCC_, _Instruments_, and _Scripts_ menus are in alphabetical order, and those that are only for APO are hidden at LCO.
- The missing values are the same in all the windows: `?` if the value is not known, `-` if there is none, and _Unknown_ for the states.
- Opening a section in the slew, BOSS, and APOGEE windows makes the window taller to show all of it, up to the height of the screen, and moves it up if there is not enough space below.
- The icons in the side bar of the main window are in groups (tools, instruments, and TCC), with the most important ones first, and include BOSS and APOGEE.
- The state and the error of each axis in the telescope status window are badges with colours, as in the slew window, and the controller is _OK_, instead of empty, if it does not report any problem.
- The progress of the slews in the telescope status window is in the title of the axes, so the window does not change its height when a slew starts or ends. The columns of the table do not change their width either.
- The focus plot has a new style, with the number of each camera in its point, colours for the fit and the best focus, and the fitted FWHM and R². The values from a previous exposure or connection are in grey.
- The main window shows the connection profile and, while `boson` is not connected, allows to select a different one, without opening the preferences. The errors when connecting with a profile are shown.
- The _Collimate_ window has a title and the same style as the others, with badges for the state of the axes and two decimals in the values of the mirrors.
- The units are the same in all the windows (`°`, `″`, `μm`, and `s`), as well as the values that are not known in the _HAL_, _MCP_, and main windows.
- If the login fails a different profile can be selected in the same dialog. Its saved password is tried first, and the dialog only asks for one if there is none or it is not valid.
- Keyboard shortcuts for all the windows in the menu, except those in _Scripts_, and for _Main window_, _Check for updates_, _Save window positions_, and _Clear logs_.
- In Linux only the main window has a menu bar. The keyboard shortcuts work in all the windows, and `Ctrl+Z` changes the one that has the focus. The items that were always disabled are hidden.
- The RMS in the guider window is green below 0.5″ and red above 1″. Before it was almost always red.
- The _BOSS_ window uses the new syntax of the commands (`exposure science --itime 900`, `clear-exposure`) with version 7 of `bossICC`, including its pre-releases, and the previous one with older versions.
- In the _HAL_ window, the button to load a design loads the next one in the queue of the scheduler if there is no design number. The field is empty, instead of `?`, if the design is not known.
- The messages of the auto pilot in the _HAL_ window show the UTC time at which they were received, and can be removed.
- The buttons to stop a macro or a script in the _HAL_ window are red while it is running, as the one of the auto pilot. Its panel is also highlighted in green, as that of the auto pilot, whose background is now more subtle.
- The design and the field of a configuration that does not have them, such as a random one, are `N/A` instead of `-999` in the _HAL_, _Configuration_, and _Log function_ windows. In _HAL_ the button to load a design then loads the next one in the queue, instead of failing.
- The _Mirror status_ window has the same style as the others, with the state of each mirror in a badge, in red if it failed or is not homed, and its progress in a table. The mirrors are M1 and M2, as in the _Collimate_ window, the units of the actuators are microsteps, and the numbers have thousands separators.
- The button to open the petals in the _MCP_ window is disabled if the interlocks do not allow it, and its tooltip says why, instead of a message below.
- The _MCP_ window has a fixed size, and the panels of its two columns are aligned. It is only taller while it shows that the MCP has restarted.
- The panels in the two columns of the _Slews and offsets_, _BOSS_, _Interlocks_, and _Guider_ windows are aligned, and the _Mirror status_ and _Lamps_ windows have a fixed size.
- The _Interlocks_ window cannot be larger than its contents. Its height does not depend on the logic that is shown, which scrolls if it is longer.
- The status of the FPS in the _Snapshots_ window is a badge with a solid background, instead of one inside a box.

### 🔧 Fixed

- [#43](https://github.com/albireox/boson/pull/43):
  - The `goto-field` macro was sent to HAL even if the user cancelled it in the confirmation dialog, or if there was no configuration loaded.
  - The sequences of commands in the collimate window continued after one of them failed. Now they stop, and the window shows which commands were not sent.
  - The send button of the chat could send a message twice.
  - Messages with accents, emojis, or quotes, or that arrived in several pieces, could be corrupted or make the chat fail.
  - The focus offset in the guider was not sent to the `tcc`.
  - Entering a number in the design field of the HAL window reloaded the current design instead of loading the new one.
  - With the option to sync the stages in the HAL window, the commands did not use the stages shown.
  - The APOGEE window exposed without moving the dither if the position was not valid. Now it does not expose.
  - The status window did not show the hour angle at LCO.
- [#44](https://github.com/albireox/boson/pull/44): The status window did not show the values of the telescope at LCO.
- [#45](https://github.com/albireox/boson/pull/45): The log sometimes hid the last line, or stopped scrolling when it was at the bottom. Now it only stops if the user scrolls up, and sending a command always goes to the bottom.
- [#53](https://github.com/albireox/boson/pull/53):
  - The boresight offset in Y in the status window was the velocity in X, and some angles were shown with 60 seconds.
  - The status window did not show the controllers that do not respond, and restarted the progress of a slew when it was opened.
  - With Tron, the APOGEE window did not show the vacuum, LN2, and temperature alarms, or the power of the array.
  - The LN2 pressure in the BOSS monitor window was not visible if it was over 10.5 psi.
  - Many labels and notes were not grey as intended.
- At LCO, the confirmations before something that can ruin an exposure ignored BOSS if it had a readout pending, and counted it as exposing while it was only being read.
- The BOSS monitor, collimate, and mirror status windows are only available at APO, since they did not work, or were mostly empty, at LCO. The APOGEE dome flat is hidden from the HAL window at LCO, where HAL cannot run it, as are the values in the status window that the TCC there does not send.
- The circle around the positioner that is being searched in a snapshot is centred on it.
- The menus that open when the pointer is over a button, such as the list of actors in the log window, do not close while moving the pointer to them.
- The focus plot does not show a curve if `cherno` could not fit the focus, or a best focus if the fit does not have a minimum.
- The coma-free offsets of M1 in the _Collimate_ window moved M2, with the correction for M1. Now they are sent to the primary mirror.
- The _To target_ button in the slew window asks before moving the telescope if a spectrograph is exposing or the guider is running, as the other ones.
- The count of a running macro in the HAL window was sent with each key, so writing 12 first sent 1. Now it is sent with Enter or the _Set_ button, only if it is a positive number. For the expose macro it also asks for confirmation, since HAL replaces all the options of the exposures and not only the count.
- The log window shows an error if the connection is lost while a command is running. The buttons and menus that did not show whether their command failed, such as those in the alerts window, the auto pilot, or the button to stop the telescope, now show an error.
- The values received before the last connection looked current in several windows, or the opposite:
  - They are grey, without colours or animations, in the telescope status, HAL, FPS, guider, snapshots, and alerts windows.
  - After connecting again, the values that the hub confirmed that had not changed stayed grey until the actor sent them again.
  - In the guider window an old status could disable the buttons to guide or to stop, and the axes to correct could be changed without knowing the current ones.
  - Powering the FPS on or off warns if it is not known whether it is moving.
  - The HAL window asks for the status of HAL again after each connection, and not only when it is opened.
- In the guider and collimate windows the image of a camera that is not in the last exposure looked like a new one. All the images now have the number of their exposure, the guider says which ones are from a previous one, and they are removed when connecting to a different server.
- The snapshots window could open an old snapshot, from before `boson` connected, instead of the last one.
- The windows whose height does not depend on their contents, such as the preferences, the logs, and the FPS, always opened with the first height that was saved, ignoring later changes. They also open now completely inside the screen if they were taller than it, and the preferences are shorter by default.
- The SJD in the _Telescope status_ window changed at the time of APO also at LCO.
- The log tabs that only show some actors did not show the commands sent to them by other users and actors, only the replies.

### ⚙️ Engineering

- [#43](https://github.com/albireox/boson/pull/43):
  - Rewrote the back-end in Rust.
  - Migrated to Vite+ and updated MUI to version 9, with all the style defined in the theme.
  - Added workflows to test, and to build the application for macOS and Linux when a tag is pushed.
- [#46](https://github.com/albireox/boson/pull/46): Use the same naming conventions in all the front-end, and describe them in `AGENTS.md`. The linter checks the names of the files.
- [#47](https://github.com/albireox/boson/pull/47): Replaced JS9 with a new library to show FITS images, `fits-viewer`, which is part of the repository.
- The DMG is also notarized, and not only the application inside it.
- In macOS the development application can be signed, so that the keychain does not ask for permission to read the passwords after each change.
- Updated Vite+ to 1.12.0, which fixes a critical vulnerability in the development server ([GHSA-p4f5-76q4-ffq7](https://github.com/advisories/GHSA-p4f5-76q4-ffq7)).

## 0.7.0 - 2026-08-20

### 🚀 New

- [#40](https://github.com/albireox/boson/pull/40), [#41](https://github.com/albireox/boson/pull/41): Added APOGEE and BOSS windows.

## 0.6.1 - 2026-05-11

### 🚀 New

- [#38](https://github.com/albireox/boson/pull/38): Added Alerts window and functionality.

## 0.6.0 - 2026-03-18

### 🚀 New

- [#37](https://github.com/albireox/boson/pull/37): Added Status and MirrorStatus windows and their functionalities.

## 0.5.1 - 2025-09-01

### 🔧 Fixed

- Fix an issue with `electron-squirrel-startup`.

### ⚙️ Engineering

- Remove `keytar` and use Electron's `safeStorage` instead.

## 0.5.0 - 2025-08-31

### 🚀 New

- Collimation widget by [@csayres](https://github.com/csayres).

## 0.4.9 - 2024-05-30

### ✨ Improved

- Added a `Hartmann` checkbox to the Auto Pilot feature that allows to request a Hartmann to be taken with the next goto-field.

## 0.4.8 - 2024-05-29

### 🚀 New

- Added a button to the Expose macro to cancel ongoing exposures.

### ✨ Improved

- Added option to not disable other macros in HAL when the auto-pilot is running.

## 0.4.7 - 2024-05-29

### ✨ Improved

- Add option to use different background colours for the various macros in HAL.

### 🔧 Fixed

- Fix theme mode in preferences.

## 0.4.6 - 2024-05-26

### ✨ Improved

- Support HAL 1.2.0.

## 0.4.5 - 2024-05-26

### ✨ Improved

- [#34](https://github.com/albireox/boson/pull/34): Added a new `Custom` sound mode that allows for assignment of a sound to all implemented sound triggers. After selecting the `Custom` sound mode you can also upload your own .wav or .mp3 files for use.
- Added a drop down and play button to test available sounds. If sounds are listed but not playing use the `Remove Missing Sounds` button to update the list.
- Added the sound files from STUI to the default sounds list.

### 🔧 Fixed

- An error sound should no longer play when boson first starts.

## 0.4.4 - 2024-05-26

### ✨ Improved

- The `Guider Exp. Time` box in Go To Field is now empty by default, which will not issue the command with the `--guider-time` flag. If the box is populated with an exposure time, the flag is issued.
- Renamed `Auto Mode` to `Auto Pilot`.

### 🔧 Fixed

- Sounds should now play in both the packaged and development versions.

### ⚙️ Engineering

- Reverted to using the internal `electron` auto-updater, but now with some hooks that will show a dialog when a new version has been downloaded. This auto-updater does not allow to reject the update before it's downloaded.
- Fixed an issue that often caused the GitHub `publish` workflow to hand during code-signing.
- In macOS, package for `arm64`, `x64`, and `universal` architectures.

## 0.4.3 - 2024-04-05

### ⚙️ Engineering

- Reverted to using `electron-updater`.

## 0.4.1 - 2024-04-05

### ✨ Improved

- Add preload ahead time box to auto mode.
- Set the `CommandButton` colour to `error` when the command fails.

### 🔧 Fixed

- Fix the `LOAD` button in the preload banner not being clickable.
- Fix `CommandButton` not being clickable/cancellable while the command is running.

## 0.4.0 - 2024-04-03

### 🚀 New

- Initial implementation of sounds. In this versions sounds will play when an error message is received, and at the beginning and end of slews and exposures. Sounds can be configured in Preferences to play only on error or be completely silenced. Sounds can be temporarily muted from the `boson` menu.
- Added an `Auto` option to the expose macro in HAL which will select the exposure time automatically.

### 🔧 Fixed

- Fixed the behaviour of the `Auto` and `All stages` menu options in HAL macros.

### ⚙️ Engineering

- [#33](https://github.com/albireox/boson/pull/33): The entire project has been migrated to use the `electron-forge` boilerplate with the `vite-typescript` template.

**Warning:** this version is unlikely to trigger the autoupdate for version 0.3.1 and below. Please update manually by downloading the DMG file.

## 0.3.2 - 2023-02-06

### ✨ Improved

- [APO-33](https://jira.sdss.org/browse/APO-33) Ask for confirmation before loading a preloaded design or running goto-field while an exposure is ongoing.
- Modifying the count of exposures in `Auto` or `Expose` takes effect immediately without having to press Enter. A snackbar shows the updated count.

### ⚙️ Engineering

- HAL hooks have been moved to `src/renderer/hooks`
- Added a `useIsExposing` hook that track whether BOSS and/or APOGEE are exposing.
- Added a `SnackAlert` component.

## 0.3.1 - 2023-01-15

### ✨ Improved

- [#23](https://github.com/albireox/boson/issues/23): The scripts section in HAL now tracks running scripts started outside the HAL window. The current step of the script is displayed.

### ⚙️ Engineering

- Keywords without value (those not followed by an equal sign) now produce an empty `Keyword.values` list.

## 0.3.0 - 2023-01-14

### 🚀 New

- Added an option to show/hide internal messages in log window.
- [#21](https://github.com/albireox/boson/issues/21): Added an option to highlight the `CmdStarted` and `CmdDone` lines only for the connected user commands, for every user, or for none.
- [#22](https://github.com/albireox/boson/issues/22): Added an option (disabled by default) to synchronise the stage select menu in a HAL macro with the stages running.

### ✨ Improved

- Extracted the `Virtuoso` viewport to avoid extra re-renders. In practice the log window has being updated every time a new message arrived even if the message was being filtered out. Extracting the component solves this issue.
- Disable stage selector if the macro is running.

### 🔧 Fixed

- Fixed `CmdQueued` regex in `Message`.

### ⚙️ Engineering

- Added an option to `TronConnection.sendCommand()` and associated events to mark a command as internal. Internal messages are not shown in the log windows but otherwise behave as usual. Multiple helper commands have been marked as internal to declutter the log window when Boson connects or when a window opens.
- Added `MenuOption` component.
- Renamed parameter `hal.useAutoMode` to `hal.allowGotoFieldAutoMode` with initial value `true`.
- Restructured the `VirtuosoViewport` and `ColumReverseViewport` as individual components.

## 0.2.3 - 2023-01-12

### ✨ Improved

- Added support for pausing/resuming exposures in the `expose` and `auto` HAL macros.

## 0.2.2 - 2023-01-10

### ✨ Improved

- The switch in the auto mode section in HAL changes colour depending on the status of the macro. If the macro is cancelling or was cancelled, it changes to yellow; if the macro is failing or failed, changes to red.
- The auto mode section in HAL now shows the messages from the `halauto_mode_message` keyword.

## 0.2.1 - 2023-01-10

### 🚀 New

- Added HAL auto mode. This requires HAL 0.6.0 or above, but should not cause problems if that version is not available.
- The time displayed in the log window messages is now TAI. The offset between system time and TAI is determined by issuing a `(lco)tcc show time` on connect.
- Added secondary focus value to focus plot.

### ✨ Improved

- Guide button now issues `cherno guide` instead of `cherno acquire -c`. This requires cherno 0.5.0 or above.
- The count of exposures can be modified in the `expose` and `auto` macros. To do that, change the count during an ongoing exposure and press enter. A `hal auto --modify` or `hal expose --modify` command will be issued.
- The auto-update now accepts only two channels: stable or beta. GitHub does not support beta and alpha channels, instead we use pre-releases for all non-stable releases. This version probably won't auto-upgrade correctly. After installing 0.2.1 the channel will be set to stable, which can be changed in preferences.
- Improved the parsing of messages that have quotes in them. There are still some lingering issues that cause problems, especially when using the Chat window.
- The HAL window has been slightly reworked.

### ⚙️ Engineering

- Updated `eslint` and `electron-react-boilerplate` configuration, which resulted in lots of new linting issues, which have now been resolved. Most importantly, several components that were defined inside components have now been moved out.

## 0.2.0 - 2023-01-02

Tagging a stable release 0.2.0 since it seems the issues with Boson crashing are not reoccurring, and the app seems reasonably stable.

### ✨ Improved

- Increase margin of reconnection snackbar.
- Support new `WAITING` guider status bit.
- Change log window `atBottomThreshold` to 100. This should make scrolling up a bit easier without risk of scrolling to bottom failing (I think). In the future this may be a configurable option.
- Add `lamps` stage to go to field.

### 🔧 Fixed

- Fixed clear icon button not clearing search text in log window.
- Fixed Snapshot header looking weird with small window sizes ([#19](https://github.com/albireox/boson/issues/19)).

### ⚙️ Engineering

- Initial code for an alternative to `react-virtuoso` using `column-reverse` and without virtualisation. While it works, and doesn't seem to consume an enormous amount of CPU or RAM, features like scrolling back to bottom or sticking to a position once scrolled are not yet working.
- Change tron `emitToLoggers()` interval 1 second.

## 0.2.0-beta.15 - 2022-12-20

### ✨ Improved

- Handling of messages with `"` and `;` inside a string is now better, which solves some issues with chat messages being truncated.
- Made the chat window input multiline.

## 0.2.0-beta.14 - 2022-12-19

### 🚀 New

- Log window now remember their selected actors and debug levels. This behaviour can be disabled in `Preferences - Log window`.
- Add reset button for log window.

### ✨ Improved

- Added an emoji picker to the chat window. Emojis should only be used once everybody has moved to STUI 1.7.18, otherwise it will cause a crash in STUI.

## 0.2.0-beta.13 - 2022-12-19

### 🚀 New

- Added a chat window. Note that it's possible to use emojis but those will make the STUI chat window unresponsive (😢).
- A list of connected users is now available in the main window.

### ✨ Improved

- Added information about whether a preloaded design is cloned.
- Scrolling and overflow in the main window is better handled now.
- The main window now shows the actual user name given by tron.

### 🔧 Fixed

- Fixed a case in which the main window could disappear from the list of windows to open.

### ⚙️ Engineering

- Added an option to track and recover all the seen values of a keyword.
- `tron:get-credentials` now returns as sync.

## 0.2.0-beta.12 - 2022-12-15

### 🚀 New

- Added a config option to wrap lines in the log window by default.

### ✨ Improved

- Added a scroll to bottom after each new message. This mostly solves the problem with the last line being partially trimmed at times, but there's a slightly noticeable jump as the scroll settles.
- If enter is pressed when the command input is empty, the log window scrolls to bottom (as STUI does).

## 0.2.0-beta.11 - 2022-12-15

Another release with a few performance gains and bugs fixed.

### ✨ Improved

- The performance of the guider window should be improved. The component was running the code to update the image parameters multiple times every image, instead of only doing it when a new image loads or the configuration changes. Restricting the changes to `guiderConfig.config` gets rid of the extra re-renders.
- Do not show actors with `keys_` in the log window actor selector.

### 🔧 Fixed

- `useKeywords` now stores the received keyword as `keyword_name` and `actor.keyword_name`. This is a consequence of being able to specify keywords from different actors. It's convenient for deconstructing to just refer to `{ keyword }`, but if two keywords with the same name from different actors are tracked at the same time, that would cause a problem.
- Related to the previous change, the tracking of running macros in HAL was using the incorrect keyword.

## 0.2.0-beta.10 - 2022-12-14

Hotfix for two issues:

- The preload banner was not appearing in HAL because the keyword `jaeger.design_preloaded` was not being tracked.
- An infinite re-render loop was happening in `MacroStageSelect` because one of the callbacks was not memoised.

## 0.2.0-beta.9 - 2022-12-14

This release includes a couple major performance improvements. Overall, the log window should feel a bit smoother. There are still some issues with the last line sometimes being partially hidden (or not fully scrolled).

### 🚀 New

- Added an `Auto` option for the go to field stage in HAL. The option is not active by default. To enable it, go to Preferences - HAL - Use auto mode. After that, the dropdown menu in the go to field stage will have an Auto setting that will call `hal goto-field --auto`. When the auto mode is enabled, the `Fix alt/az` checkbox is replaced with `Hartmann` (probably we should remove the `Fix alt/az` completely). If `Hartmann` is selected, the auto mode will also take a hartmann. Be careful with that option on cloned designs.
- Added a button to the log window header to scroll to bottom.

### ✨ Improved

- Message buffering now happens on the main process side. Replies are stored in a buffer in `TronConnection` and every 500ms are emitted (as a single list) to all the subscribed loggers. The log window now expects to receive a list of replies, filters them, and passed them to Virtuoso. There is no buffering on the renderer side. Changing the configuration produces an instantaneous re-render of the replies (there is no 500ms delay).
- The actor selector menu button was asking the main process for a list of actors every 30ms (😞), which kept the log window renderer process using a decent amount of CPU time even when completely idle. This is changed to a request every second. That's still a lot, and probably it should be refactored into something that emits an event only when a new actor has been seen.
- Stopped using `use-elapsed-time` for counters. It seems that even if one only wants and update every second, the package triggers a re-render every few ms. Our use-cases are simple enough that a `useEffect` with a `setInterval` is enough.

### 🔧 Fixed

- Fix IOSSwitch thumb colour on hover.

### ⚙️ Engineering

- Added a `usePrevious` hook to quickly wrap values in a `useRef`.

## 0.2.0-beta.8 - 2022-12-12

### ✨ Improved

- Reopen main window on dock click.
- Introduce a delay between each JS9 frame.
- By default, reload the guider window every 20 minutes. This should help with memory use buildup. Time between reloads can be adjusted or disabled in Preferences.
- Added menu option to reload focused window.

## 0.2.0-beta.7 - 2022-12-11

### ✨ Improved

- When the Snapshots window opens, all the configurations seen since the moment of connection are now available.

### 🔧 Fixed

- Fixed opening snapshots in browser that had stopped working due to sandboxing.

### ⚙️ Engineering

- Replaced most calls to `useKeywords` with a single context at the top of the window tree. This reduces the number of event listeners. `useKeywords` now accepts a list of keywords in the form `<actor>.<keyword>`.

## 0.2.0-beta.6 - 2022-12-11

### ✨ Improved

- Improved style of the focus monitor plot.
- Better scrollbar aesthetics when they are always shown.

### 🔧 Fixed

- Fix `isRunning` never setting status as idle in `CommandWrapper`.

## 0.2.0-beta.5 - 2022-12-10

### ✨ Improved

- HAL command buttons now track the status of the macro even if the command has not been started in that window.
- Issue `hal status --full` when HAL window finishes loading.

### ⚙️ Engineering

- Add `useKeywordValue` hook.
- Add `useIsMacroRunning` hook.
- Increase viewport 500 pixels.

## 0.2.0-beta.4 - 2022-12-10

### 🚀 New

- Add option to wrap text in log window.

### ⚙️ Engineering

- Moved elapsed timer in `MainStatus` to its own component to avoid expensive re-renders of the entire window.
- Removed timeout when handling the buffer in the log window. It didn't seem to do much for CPU use and it was sometimes slow.
- Remove some cases of duplicate code that were replaced with `useConnectionStatus`.
- Pass received arguments to the handler function in `useEventListener`.
- Optionally remove all listeners in `useEventListener`. In cases where the same channel is listened by several components in a window, removing all listeners causes issues.
- Use `unique-names-generator` to generate user names.

## 0.2.0-beta.3 - 2022-12-10

### 🚀 New

- Added menu option to clear logs.
- Added `useEventListener` hook.
- Added Log Window and Guider preferences with options to set the maximum number of log lines to keep and the path to `xpaset`.

### ✨ Improved

- Temporarily fixed the GitHub publishing workflow by making it delete the draft release before uploading assets.

### 🔧 Fixed

- Fixed the macro stepper status.
- Prevent unnecessary listeners for tron connection status.

## 0.2.0-beta.2 - 2022-12-09

This version re-enables the auto-updater, and this time it seems it restarts the applications and updates it correctly. For now there is not checking for new versions on a timer, only when the `Check for updates ...` menu is called. If a new version is found a notification offers to download and restart, or cancel. The new version is now downloaded until the user agrees to restart.

The auto-updates uses channels and allows for pre-releases. The current channel is `beta`, which is controlled by the `updateChannel` user configuration option. Currently it's not possible to change the channel in Preferences.

## 0.2.0-beta.1 - 2022-12-09

This version ([#16](https://github.com/albireox/boson/pull/16)) introduces a major rewrite of Boson. The vast majority of the code has been rewritten from scratch, although the overall functionality is not significantly changed.

### 💥 Breaking changes

- The configuration file for this new version is substantially different. Boson may not work properly when opened with an old config file. After opening this new version, immediately open Preferences, go to Interface, and click on the button to reset the configuration. Then restart Boson.
- If that doesn't work, or Boson refuses to open at all, manually remove the file `~/Library/Application\ Support/boson/config.json`.

### General

- Critically, the app does not seem to crash when packaged after a certain time running. Memory and CPU use seem to have improved.
- The package now uses [electron-react-boilerplate](https://github.com/electron-react-boilerplate/electron-react-boilerplate). This seems to work better than the previous CRA boilerplate; bundle size is smaller and enough Webpack configuration is exposed that it's possible to optimise certain aspects of the app.
- The tron-related class and tools have been significantly rewritten, in particular the way listeners are registered. Connection and authentication has been cleaned a bit, and there is now a `connectAndAuthorise()` higher lever tool that is use by the renderers.
- It's now possible to connect to tron without authentication (port 6093).
- A list of keywords defined in the configuration file are tracked and their last value kept in memory. When a window subscribes, if the value is known it is returned internally; otherwise a `keys getFor` is used. This limits the number of cases where `keys` is needed and avoid flooding the log windows when a new window opens.
- The IPC interface has been slightly modified, although most access points are the same.
- The configuration has been split between `default.json` and `user.json`. Only the latter is loaded and modified in the store. The IPC store `get` method has different option to access the default value, user one, or a merged combination.
- The colour scheme has been modified. [Discord](https://github.com/skyra-project/discord-components) colours and styles has been used for inspiration.
- Window position and size saving has been improved.

### Main

- The main window now handles the connection to tron and shows the authentication status, connected details, elapsed time, etc.
- Reconnection has been improved. Now the code will keep trying to reconnect unless the authentication fails due to a bad password. In that case a dialog will be shown to set the new password.
- A sidebar provides access to the most used windows.
- The TCC interface has been removed for now.

### Preferences

- The preferences has been fully rewritten.
- The `Connection` tab allows to define the connection parameters and reconnect. A series of profiles for direct or tunnelled connections are provided and can be made active easily. Profiles can be added and edited.
- The `Interface` tab allows to set the theme mode, clear the user configuration, and determine how windows are saved.

### Log window

- The log window has been redesigned although the functionality is the same. It's still possible to filter by actor, message level, and text. When search text, it's possible to limit the results to matched text, and use regex.
- The history scrolling has been fixed.
- Sticking to bottom now seems to work better and it's not necessary to have a dedicated button to stick to bottom. This is accomplished by expanding the height of the viewport that is considered "at bottom" to 400 pixels. That means that sometimes if one scrolls up only a bit, that won't be enough to stop the viewport from scrolling back to bottom on a new message. The height may be adjusted in the future. Note that the window may still in rare cases stop following the stream of messages. That can happen normally if a lot of messages arrive at the same time or, more usually, when the filter settings are changed.
- The buffer is better handled and a lot of work has gone into making sure no extra re-renders in the viewport happen. Still, the CPU usage of the log windows is substantial, but that may be an unavoidable consequence of the virtualisation library used.
- The viewport is only updated every 500 ms when the buffer is not empty. This reduces the number of re-renders and some of the visual instability.
- Only the last 50,000 messages are kept to reduce memory use.
- `CmdStarted` and `CmdDone` are colourised to indicate when a command starts/end.

### Snapshots

- Snapshots have been redesigned but most of the functionality has not changed.
- `react-pdf` has been updated and it's no longer necessary to to pre-packaging gymnastics for it.
- Zoom is now controlled by a slider.
- Previous configurations can by accessed by clicking on the file name on the header; that opens a select menu.
- A snackbar at the bottom shows whether the FPS is folded, moving, configured, or locked.

### Guider

- The guider window has been redesigned but most of the functionality has not changed.
- JS9 scripts are dynamically loaded only for the Guider window. Memory use seems better, but GPU memory use when the window is open is high.
- JS9 is copied to the built application at the Webpack configuration file level (see `.erb/configs/webpack.config.renderer.dev.ts` and `.erb/configs/webpack.config.renderer.prod.ts`)
- Select menus have been replaced with buttons that show menus on hover.
- A reset button has been added that resets the pan, colour levels, and zoom.
- The exposure time indicator has been slightly improved.
- Some bugs related to the applied scale, colour map, and scale limits have been fixed.
- The expose and guide buttons now track the exposure state even if the command has not been started by that window/user. A user can cancel the guiding started by a different user.

### HAL

- HAL has been cleaned up a bit but overall not changed. That means that some known bugs are still there, and the design doesn't fully match the rest of the app.

### Caveats

- Autoupdating the app has been disabled. It never worked properly and more work is needed to make it reliable. For now just download new versions from the [releases](https://github.com/albireox/boson/releases) page.
- The number of log lines kept cannot be configured yet in Preferences.
- The wrap line feature in the Log has not been added back, but it's probably ok since we are not setting the height of each line as a fix value.
- In Snapshots, when the window reopens, only the last two configurations can be navigated. In the future tron will internally keep a list of all the seen values for a keyword in certain cases.
- In Guider, the exposure bar does not show the remaining time.
- In Guider, in some rare cases the JS9 divs may not load. Reopening the window solves that. I have not seen this in the packaged app, so it may be a development mode issue.
- Weather, TCC, LCO Lamps, and Keywords have not been added back for now.
- Commands started in HAL by one user won't yet be seen as started by a different user. This is a high priority for the next version.

## 0.1.2-beta.1 - 2022-10-20

- Upgrade to Electron 21.
- Fix RMS units (should be arcsec).
- Clear applied corrections when new measured values arrive.
- Stop updating messages when scrolled in log.
- Disentangle RA/Dec axes.
- Add support for Ti/Td coefficients.
- [#14](https://github.com/albireox/boson/pull/14): Keep offsets in HAL goto-field.
- Do not push new reply to `TronConnection.replies` (wasn't doing anything).

## 0.1.1 - 2022-08-18

- Do not close image in JS9.
- Expect focus fit to already be in arcsec.

## 0.1.0 - 2022-08-16

- New observatory configuration parameter.
- Use `fliswarm.filename_bundle` instead of `fliswarm.filename` for JS9.
- Added lamps window for LCO.

## 0.0.5 - 2022-08-12

- Update to Electron 10. Use `sandbox: false` when creating windows.
- Refactor focus monitor to use `cherno.focus_data`.
- Clean up Electron API and remove exposed `ipcRenderer` commands.

## 0.0.4-alpha.41 - 2022-06-01

- Use `createRoot()` to enable React 18 features.
- Fix Snapshots not working. Now using `react-pdf` [Webpack 5 configuration](https://github.com/wojtekmaj/react-pdf#configure-pdfjs-worker) instead of the standard instructions. This used to fail with a `JavaScript heap out of memory error` error but now seems to work fine.

## 0.0.4-alpha.40 - 2022-05-31

- Upgraded Electron to 19 and React to 18.
- Added the `reslew` stage for the updated `hal goto-field` macro.

## 0.0.4-alpha.39 - 2022-02-20

- Fixes a problem with the preloading banner not showing if the newly preloaded design has the same design ID as the currently loaded one.

## 0.0.4-alpha.38 - 2022-02-19

- Disable previous focus curve when new values appear.
- Make fvc and boss_arcs stages concurrent.
- Use transparent background when an axis button is not enabled.
- Actually show focus PID value.

## 0.0.4-alpha.37 - 2022-02-18

- Added focus monitor.
- Fix padding of preload banner for when design is cloned.
- Add information for focus to the guider table.

## 0.0.4-alpha.36 - 2022-02-18

- Allow to disable titlebar status in guider.
- Allow to preload a design.

## 0.0.4-alpha.34 - 2022-02-16

- Title bar in guider window now changes colour depending on guider status.
- Title bar in guider window now shows exposure number.

## 0.0.4-alpha.33 - 2022-02-14

- Set `useWasm: false` to see if it makes a difference for the random crashes.

## 0.0.4-alpha.32 - 2022-02-04

- Fix HAL go to field run button not working in some cases.

## 0.0.4-alpha.31 - 2022-02-04

- Produce `zip` files again, which are needed by the auto-updater.
- Add `Cloned` badge next to the design ID in HAL when the design has been cloned.

## 0.0.4-alpha.30 - 2022-02-03

- If a configuration was cloned and HAL go to field is called, a dialog is shown to confirm execution.
- Change colour of load design from queue button.
- Rename `Acquired` to `Solved` in guider window.
- Fix focus offset units.

## 0.0.4-alpha.29 - 2022-01-29

- Use `JS9.CloseImage()` to address a memory leak problem.
- Scale and scale clipping are now different properties and menus.
- Add Source Code Pro font.
- Add locked and folded chips to Snapshots.
- Indent wrapped messages.

## 0.0.4-alpha.28 - 2022-01-27

- Very initial build of the documentation.
- Always clear JS9 memory and add more debug logging.
- Handle cases in which the search string in snapshots is 1 or two chars long.

## 0.0.4-alpha.27 - 2022-01-26

- Back to Electron 16.
- Reset stage parameters when updating state.
- Use exposure state timestamps when calculating ETR in progress bars. Handle APOGEE and BOSS independently.
- Restore some scroll bars.
- Add option to wrap messages in log window.

## 0.0.4-alpha.26 - 2022-01-26

- Release arm64 builds.
- Use Electron 17.
- Allow `Correcting` state to appear.

## 0.0.4-alpha.24 - 2022-01-25

- Add crash reporting to Sentry.
- Better handling of snapshots PDF loading and hostname.
- Tweaks to guider exposure time progress bar.
- Show HAL expose progress bars based on the `running_macros` keyword value.

## 0.0.4-alpha.23 - 2022-01-24

- Add guider status chip in the guider window and improve responsiveness when the window is small.
- Add a progress bar for exposure time remaining when `fliswarm` is exposing.

## 0.0.4-alpha.22 - 2022-01-24

- Expose macro now show expected exposure times and progress bars with ETR.
- Expose macro now only shows one exposure time box depending on the selected stages.
- Expose macro now uses APOGEE reads as exposure time for APOGEE.
- Macros now handle precondition stages.
- Improved HAL header section.
- Fix a bug when resetting the zoom to 1 in snapshots.
- Back to using default autoUpdater quite and install method.
- Several tweaks to style.

## 0.0.4-alpha.20 - 2022-01-22

- Use `autoUpdater.quitAndInstall()`. This may not yet work with Big Sur.
- Add scrollbars if snapshot is zoomed in.
- Fix a bug showing the acquisition valid chip.

## 0.0.4-alpha.19 - 2022-01-22

- Improvements to loading of designs in HAL. Loading from queue is now functional.
- Fixes the colour of the title bar in Snapshots.
- Fixes some references to the go to field macro in the expose macro.

## 0.0.4-alpha.18 - 2022-01-20

- Tweaks to guide and snapshots windows layouts.
- Guider table with measured and applied corrections, PID coefficients, and input boxes to command manual offsets.

## 0.0.4-alpha.16 - 2022-01-19

This release adds search and highlighting to the snapshots window and solves an issue with packaging of `react-pdf`.

## 0.0.4-alpha.14 - 2022-01-18

- Uses `app.relanch()` instead of `autoUpdater.quiteAndInstall()` to try to circumvent issue with Big Sur.
- Adds a chip with the status of the acquisition.

## 0.0.4-alpha.13 - 2022-01-18

This version adds axes selection to the guider window and reports RMS and FWHM. It also fixes an issue with commands being failed after an error message.

## 0.0.4-alpha.12 - 2022-01-18

Release just to test auto-updater.

## 0.0.4-alpha.11 - 2022-01-18

Prevent the GC to remove the notifications after they are created.

## 0.0.4-alpha.10 - 2022-01-18

Release for testing auto-updater plus remove a leftover notification.

## 0.0.4-alpha.9 - 2022-01-18

Fix interval at which new releases are checked.

## 0.0.4-alpha.8 - 2022-01-18

This release improves the autoupdates. Now a check runs every 10 minutes in addition to when the app starts. If there's a new version available a notification allows to restart the app.

## 0.0.4-alpha.7 - 2022-01-17

This version focuses on usability improvements for the guider window:

- `flicamera` now produces snapshots for the raw images (binned 4x4) which are the ones displayed in JS9. This makes downloading and loading new images significantly faster with little loss in resolution.
- Images can be opened in DS9. This requires DS9 to be running and `xpaset` to be available. The path to `xpaset` can be configured in the preferences.
- Improved sizing of JS9 canvases.
- Removed the guider table. It will be replaced with something functional.
- The expose buttons now work and invoke `fliswarm talk -c gfa expose <exptime>` and `cherno acquire -c -t <exptime>`.
- It's possible to select the default colormap and scale for the guider window in the preferences.

## 0.0.4-alpha.5 - 2022-01-16

- Functional version of HAL window with APOGEE dome flat, expose, and go to field macros.

## 0.0.4-alpha.4 - 2022-01-15

Fix issue with snapshot window.

## 0.0.4-alpha.3 - 2022-01-15

- Snapshot window.
- Improvements to JS9.

## 0.0.4-alpha.2 - 2021-12-26

- Stability improvements for JS9.
- Better logging of queued commands.
- Word-wrapping of messages in log window.

## 0.0.4-alpha.1 - 2021-12-15

Tweaks to JS9.

## 0.0.3 - 2021-10-31

### 🚀 New

- Basic auto-updater.

### ✨ Improved

- Improved HAL and Guider window stubs.
- Arrow-up history in log window.
- Log window now echoes the sent commands.

## 0.0.2 - 2021-01-28

- Added example of plotting using Highcharts.
- Improvements to logging window scrolling.

## 0.0.1 - 2021-01-19

First development version.
