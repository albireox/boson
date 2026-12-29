# Style guide

The style and design choices of the interface of boson, how to follow them, and where they are defined.

These are recommendations meant to keep a uniform user experience, not strict requirements. Follow them by default, in particular in new windows, but a window can do something else if there is a good reason (for example, the log and the diagrams have their own needs). In that case keep the exception small, and explain it in a comment. Do not restyle existing windows only to match this document. If it contradicts [AGENTS.md](AGENTS.md), the rules there have priority, and if it does not match the code, check which one is out of date.

## Principles

- The interface is grey and dense, with thin borders instead of shadows. The observers have many windows open, at night, and need to find quickly what is wrong.
- Colour means state. If everything is as expected there is little or no colour, so that a warning or an error stands out.
- Colour is never the only sign of a state: there is also a text, or a different shape or line.
- A value that is old or not known never looks like a current one.
- The same thing looks the same in all the windows. Before creating something new look for it in the existing components, and in a window with similar contents.

## Where it is defined

<!-- prettier-ignore -->
| What | Where |
| --- | --- |
| Colours of the default theme, for the light and dark modes | [colors.ts](src/renderer/theme/colors.ts) |
| Colours of the rest of the themes | [themes.ts](src/renderer/theme/themes.ts) |
| Fonts, sizes, and the style of the MUI components | [theme.ts](src/renderer/theme/theme.ts) |
| Types of what the theme adds to MUI | [mui.d.ts](src/renderer/theme/mui.d.ts) |
| Test of the colours of all the themes | [themes.test.ts](src/renderer/theme/themes.test.ts) |
| Shared components | [components/](src/renderer/components/) |
| States of the elements in a diagram | [tones.ts](src/renderer/components/tones.ts) and [ToneSwatch.tsx](src/renderer/components/ToneSwatch.tsx) |
| Sizes of the windows | [defaults.json](src-tauri/src/defaults.json) |

To change how a type of component looks in all the windows edit the theme. In a window use `sx` only for the layout (size, position, margins), and the colours and fonts of the theme if they are needed. There are no CSS files.

## Colours

Do not write colours outside the theme. This table has the names to use in `sx`; in the code that needs the value, such as the plots, get it with `useTheme` (`theme.palette.error.main`). The values are only in `colors.ts` and `themes.ts`.

<!-- prettier-ignore -->
| Name in `sx` | Use |
| --- | --- |
| `background.default` | The window, and the inputs |
| `background.paper` | Panels, cards, menus, and dialogs |
| `action.selected`, `action.hover` | What is selected, or under the pointer |
| `divider` | All the borders and lines |
| `text.primary` | Values, titles, and the main text |
| `text.secondary` | Labels, notes, units, icons, and the first column of the tables |
| `text.disabled` | Values that are not current, and disabled elements |
| `error.main` | Something failed, is blocked, or is out of its limits |
| `warning.main` | Something needs attention, but it is not an error |
| `success.main` | Something is on, open, or in the expected state, if that is useful to know |
| `info.main` | Something is in progress, or neutral information |
| `reading.main` | A camera that is being read |
| `redCamera.main`, `blueCamera.main` | The lines of the BOSS cameras in the plots |
| `ownMessage.main` | The bubbles of the messages of the user in the chat, with the text in `ownMessage.contrastText` |
| `guideCameras` | The lines of the six guide cameras in the plots, a list in the order of the cameras |

- There is no accent colour: `primary` is the colour of the text. The only exception is the blue of the messages of the user in the chat, as in other chat applications.
- Normal values are `text.primary`, not green. Use `success` in badges and diagrams, not for each value that is correct.
- For a coloured background use the colour of the state with a low opacity, `alpha(theme.palette.error.main, 0.12)`, as `StatusBadge` does.
- The user can choose a theme for each mode. They only change the colours of the interface, and never those of the FITS images and the PDFs: the default ones are grey, and others have a tint, but what each colour means is the same. The tests check that in all of them the text is legible, and that the states look different from each other and from the text. A theme uses the lines of the cameras of the default one, which were chosen for colour blindness.
- _Night Vision_ is the exception. It only has red light, and is dim on purpose, so its secondary text has less contrast. Red does not stand out in it, so the errors are a bright pink and the warnings amber. The lines of the cameras in the plots keep their colours, since there are not enough reds to tell them apart.
- To add a theme, add its colours to `themes.ts`. The panels (`surface`) are lighter than the window (`background`), in both modes. If a colour of its palette does not pass the tests change the colour, not the limits.
- A new colour needs a value for both modes in `colors.ts`, and a reason why the existing ones are not enough. If the themes can share it they do not need their own. If it is used for text add it to the tests.
- In `Typography` the grey is `color='textSecondary'`. In `sx` it is `text.secondary`.

## Fonts

There are two fonts, both included in the application: Source Sans 3 to read (titles, labels, descriptions, messages) and JetBrains Mono for what is exact (values, commands, buttons, inputs, menus, tables, and the log). The input of the chat uses the first one, since it is for messages. Select them with the variant of `Typography` instead of `fontFamily`, `fontSize`, or `fontWeight`.

<!-- prettier-ignore -->
| Variant | Use |
| --- | --- |
| `h3` | The title of the window. Use `WindowTitle` |
| `h6` | The title of a part of the window. `Panel` already has it |
| `body1` | The text of the dialogs, and the names of the preferences |
| `body2` | Labels, descriptions, and messages such as _No signals found_ |
| `value` | Values sent by the actors. Use `Value` |
| `caption` | Notes with numbers or units, such as the one of a `Panel` |
| `overline` | Small labels in capitals |

- If a font has to be set in `sx` (for example, in an SVG) use `theme.typography.fontFamilyMono`, or `fontFamily: 'fontFamilyMono'`.
- Set the level of the heading with `component`, as `WindowTitle` (`h1`) and `Panel` (`h2`) do, since it does not depend on the variant.
- The capitals of the `overline` variant and the headers of the tables come from the theme. Write the text normally. Disable them, with `textTransform: 'none'`, if they change the meaning: μm would read as mm.

## Layout of a window

From top to bottom:

1. A `BosonHeader` with the `WindowTitle`, which uses the available space (`flexGrow: 1`), and at the right the controls that affect all the window, such as a button to update it, a search box, or the main action.
2. The alerts that affect all the window, if there are any.
3. The contents, in one or several `Panel`.

- If the contents have a height of their own put them in `WindowContent`. If they can use all the space, such as a plot or a long table, use a `Box` with `flexGrow: 1` and `minHeight: 0`.
- Opening something must not leave it hidden below the end of the window. By default, when the user opens a section the window grows to show all the contents, up to the height of the screen, and moves up if there is not enough space below. It only scrolls if they are still taller, and shrinks again when the section is closed.
- For a section that can be hidden use `expanded` and `onToggle` in `Panel`, inside a `WindowContent`, which already do this. Anything else that opens in the same way must call `showAllContents`. Do not call it when something changes without the user asking for it, such as a keyword, since the windows cannot move by themselves.
- For a window with a fixed size, only if nothing in it can use more space, set the same `width`, `minWidth`, and `maxWidth`, and a `minHeight` a bit larger than the contents, since the window is never taller than them. What changes often cannot change their height. See [Mcp](src/renderer/Mcp/Mcp.tsx).
- If the height of the contents changes, such as with the rows of a table, but there is no reason to hide part of them, set `fixedHeight` in `defaults.json`, with a `WindowContent`. The window then always has the height of its contents, and the user can only change it if they do not fit in the screen. See [Alerts](src/renderer/Alerts/Alerts.tsx).
- If one of the columns changes its height with what the user selects, and other does not, use the second one to limit the height of the window, with `useContentHeight`, and let the first one scroll. The window then does not change its size with each click. See [Interlocks](src/renderer/Interlocks/Interlocks.tsx).
- The margins of the contents are usually `px: 2, py: 1.5`, and the space between panels `1.5`. Inside a group use between `0.5` and `1`. The unit is 8 pixels.
- To place panels in columns use a CSS grid with `minmax(0, 1fr)`, so that a long value does not change their width.
- If the panels are in columns, align them: those in the same row start and end at the same height, and the columns end together. Use the rows of the grid, which make the panels equally tall, instead of a stack for each column. If a panel is next to several shorter ones, make it as tall as all of them, with `fill`, and spread its contents. See [Mcp](src/renderer/Mcp/Mcp.tsx). It does not apply if a panel can be opened or closed, or its contents change their height often, since the others would have empty space.
- The windows only for one observatory go in `ObservatoryWindow`.
- [Versions](src/renderer/scripts/Versions/Versions.tsx) is a simple example with a table, [Mcp](src/renderer/Mcp/Mcp.tsx) one with several panels, and [Fiducials](src/renderer/Fiducials/Fiducials.tsx) one that uses all the space.

See AGENTS.md for how to choose the size of a window and the area to move it.

## Papers and borders

- Use `Panel` for each group of contents. It has the title, a note, buttons (`actions`), and can be collapsed (`onToggle`). Use `Paper` with `variant='outlined'` only if `Panel` is not enough, such as for a plot with its legend in the title, and with the same margins.
- Do not put a panel inside another one. Separate the contents with space, or with a line (`divider`).
- The borders are 1 pixel wide, with the `divider` colour. Only what is over the window (menus, dialogs, tooltips) has a shadow, which comes from the theme.
- In `sx` the unit of `borderRadius` is 8 pixels. Use `0.5` for small elements such as badges, `1` for panels and boxes, and `1.5` for large ones such as dialogs.

## Labels and values

- Use `Field` for a label at the left and its value at the right, and `Value` for the value. In a wide panel with several columns put the values next to their labels instead, aligned to the left, and leave the space between the columns (see `Ephemeris/`).
- `Value` has the `severity` (`normal`, `warning`, or `error`), and `current`, from `useIsCurrent`, which makes it grey if it was received before the last connection and the server has not confirmed it since then. For elements that are not a `Value`, such as a table cell, use `getValueColor`.
- A value that is not current cannot start an animation, highlight a panel, colour a badge, or disable a button that would otherwise be available, since it may not be true any more. The exception is a button to stop something, which stays available.
- Do not leave a missing value empty, or use other texts:
  - `?` for a number or name that is not known, because it has not been received or the actor does not know it. Also if boson cannot tell whether there is a value.
  - `-` if it is known that there is no value: it does not apply, or it does not exist until something happens (for example, the result of a test that has not been run).
  - `N/A`, instead of `-`, only for the design and the field of a configuration that does not have them, such as a random one (`formatLoadedId`).
  - _Unknown_ for a state, such as that of a shutter.
  - Do not write the units after `?` or `-`, unless they are in their own column.
- Write the units after the value (`12.3 °C`, `123 s`, `45.0°`), or in the header of the column. The symbols are `°`, `′`, `″`, and `μm`, with the Greek letter (U+03BC) and not the micro sign (U+00B5) or straight quotes, instead of _deg_ or _arcsec_. Use always the same number of decimals for a value, so that it does not move when it changes.
- Show the coordinates in the format chosen in the preferences, with `useAngleFormat` and `formatCoordinate`, or `formatAngle` for the offsets in degrees.
- The times are in UTC, and say so.
- The labels, titles, and buttons are short and in sentence case (_Stop exposures_), and the acronyms in upper case.

## States

<!-- prettier-ignore -->
| Component | Use |
| --- | --- |
| `Value` | A value that can be wrong |
| `StatusBadge` | The state of a whole panel, window, or device. One or two words. Grey, without `color`, if it is neutral or not known. With `isFloating` over an image or a drawing, instead of inside a `Paper` |
| `ToneSwatch` | The state of an item in a list or legend, next to its text |
| `Badge`, from MUI | The number of new elements in a tab, such as unread messages. With `color='primary'`, next to the text and not over it |
| `Alert` | A problem or notice that needs a sentence, or an action from the user |

- Do not use badges for each row of a table if a plain text is enough. The exception is a short table with the main state of a device, such as the axes in the telescope status window.
- The logic that decides the state goes in a function without React, that returns the text and its severity or tone, so that it can be tested. See [status.ts](src/renderer/Mcp/status.ts) in the MCP window.

## Tables

- Use `Table` from MUI in a `Panel` with `flush`, so that the rows reach the borders. If the table is long and scrolls by itself use also `fill`, and `stickyHeader` in the table.
- The first column identifies the row and is `text.secondary`. The values are `text.primary`, or the colour from `getValueColor`. Secondary columns, such as notes, can also be `text.secondary`.
- Align the numbers and their header to the right (`align='right'`), and the text to the left.
- The states are plain text, with colour only if there is a problem. If the colour is also in a plot or diagram add the same mark next to the text.
- Do not set the font, size, or borders of the cells: they come from the theme. If the columns do not fit, reduce the `px` of all the cells and use `whiteSpace: 'nowrap'`.
- To make some rows easy to find although nothing is wrong, such as the exposures in the _Log function_ window, use `info` or `success` for their text or, if the user prefers it, for the background with an opacity of 0.12. The warnings and errors have priority over them.
- If there are no rows show a message instead of an empty table, in `body2` and `textSecondary`, with `px: 2, pb: 1.5`.
- If the texts of a column change often, such as a state, use `tableLayout: 'fixed'` and set the widths, so that the columns do not move.
- In tables with many rows, or that change often, use `React.memo` in the rows. See [Signals](src/renderer/Signals/Signals.tsx).

## Buttons and controls

- The default button is `outlined`. All the variants have the same height, which is also that of the inputs. Use `contained` for the main action, normally only one in each window, panel, or dialog, and `color='error'` for actions that stop or delete something. `size='small'` is for the buttons in the title of a panel, or in an alert.
- The buttons that send a command are `CommandButton`, or `CommandIconButton` if they only have an icon. They show if the command is running or failed.
- If a form creates a command show it before sending it, with `CommandText`, between the options and the buttons. It is a box with a thin border, `background.default`, and all the width of the form, with the command in the monospaced font (`caption`) and `text.primary`, and at the right a button with only an icon to copy it. Long commands use several lines instead of being cut, and if the form sends several, one after the other, each one starts in a new line. Without a command it has a short text in `text.secondary` that says what is missing (_Write the exposure time to see the command_), and no button. While the command is running it shows the one that was sent, even if the form changes. What is wrong with the options goes below the box, or under the input, and not in it.
- For a device that can be turned on and off, or opened and closed, use `DeviceControl`. It has the state, with a button for each action, and asks for confirmation if a spectrograph is exposing. If something prevents an action, `blockedReason` disables its button and says why in the tooltip, instead of a message in the window.
- The buttons with only an icon in the header are `HeaderIconButton`. All of them need a label, which is also the tooltip.
- To choose one of a few options use `SegmentedControl`, and `Select` if there are many. If the names of the options are not enough add a tooltip to each one with `descriptions`. Use `Switch` for something that is applied immediately, and `Checkbox` for an option of a command or form. A checkbox always has its text at its right, with `FormControlLabel`, and not at the other side of the row, as in `Field`. Those that are together share a row.
- The labels of the inputs are above them, not in the border. This comes from the theme.
- To write a list with one item in each line, such as commands, use `LineEditor`. While they run it cannot be edited, and highlights the current one with `info.main` and scrolls to it.
- To search use `SearchBox`. To show progress use `LinearProgress`, with the time left at its side if it is known. Avoid the `indeterminate` variant for a short step at the end of something that has its own progress, such as a readout: leave the bar full and dimmed, with the name of the step instead of the time, as in `GfaExposureProgress`.
- Ask for confirmation with the functions of `useFeedback`, or `requireConfirmation` in `CommandButton`, instead of a new dialog. The errors of the commands are also shown by `useFeedback`.
- In a dialog the buttons go at the right, with the main one, `contained`, last. Its title has `data-tauri-drag-region='deep'`.

## Icons

- The icons are from `lucide-react`. Do not add other libraries, or use emojis as icons.
- The size is 14 or 15 in the buttons with text (`startIcon`), and 17 with `strokeWidth={1.75}` in those with only an icon, which `HeaderIconButton` and `CommandIconButton` already set.
- Use the same icon for the same action in all the windows: for example, `RefreshCw` to update, `Eraser` to clear, `Copy` to copy, and `Square` to stop.

## Plots

- Use `@mui/x-charts`, with `skipAnimation`. [Fiducials](src/renderer/Fiducials/Chart.tsx), [FocusPlot](src/renderer/FocusPlot/FocusPlot.tsx), and [BossMonitor](src/renderer/BossMonitor/BossMonitor.tsx) are examples.
- The data is `text.primary` if there is only one series. Use other colours only to tell several apart, or for their state.
- Only horizontal grid lines. The references and limits are dashed lines, with the colour of the series, `text.secondary`, or `error` if it is a limit.
- The labels of the ticks use the monospaced font with size 11, and the axes have their units.
- If a few values are much larger than the rest, so that these could not be seen, scale the plot to the usual ones and show the others as triangles at the border, with their real value in the tooltip. See [GuideMonitor](src/renderer/GuideMonitor/Chart.tsx).
- Put the legend in the title of the plot, with the last value of each series, instead of the one of the library.

## Diagrams

- They are SVGs in a React component, with the style in the `sx` of the `svg` element, from the colours of the theme.
- The state of each element is a `Tone`. Get its fill and line with `getToneStyle`, so that it looks the same in all the diagrams: an element that is off has no fill, and one that is not known also has a dashed line.
- The lines are normally between 1.25 and 2 wide, and thicker only for what is selected or has a problem.
- Add a legend with `ToneSwatch` if the colours are not evident. Use `usePanZoom` and `ResetZoomButton` if the diagram can be zoomed.

## Checklist

Before finishing a change in the interface:

- Look at it in the light and dark modes, with the default theme, and at the minimum and maximum sizes of the window.
- Check it without connection, without data, and with long values, warnings, and errors.
- Check that there are no colours, fonts, or font sizes written in the window that could come from the theme.
- If the change introduces a new convention, or modifies one, update this document.
