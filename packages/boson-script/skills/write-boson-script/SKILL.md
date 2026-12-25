---
name: write-boson-script
description: Create, change, build, test, and install an external script for boson, the SDSS observer interface (manifest.json, defineScript, send, sleep, keyword, parameters, View). Use when an observer asks for a boson script, wants to automate a sequence of actor commands in boson, port a STUI script, or fix a script that boson does not load or that stops.
---

# Write a boson script

A boson script is a small TypeScript program that sends commands to the SDSS actors, in a window of boson with a _Run_ button. The commands act on a real telescope, so a script must be simple, easy to read, and safe to stop at any moment.

## Rules

- Never send commands to the actors yourself, and do not press _Run_ without _Dry run_ for the user. Your work ends with a script that has been simulated. The user does the dry run and decides when to use it.
- Do not guess commands, keywords, or their values. Use the `boson-script-commands` skill, and check in the code of the actor what is not there. If you cannot check something, ask or say so.
- A script cannot move the telescope or the robots, or take the semaphore of the MCP. If it needs to, tell the user that it is not possible, and do not look for another way to do it. Write the rest if it is still useful. When the user has to do that part by hand, say it in the message, in `View`, and in the `log` when the script starts.
- New files start with a header, as in the example, with the name of the user as the author and not the one in the example.
- Before writing, make sure that you know the observatory, what the script does step by step, what the user has to be able to change, and in which state everything must be at the end, also if it is stopped.

## Files

The interface is in `packages/boson-script` of the [boson repository](https://github.com/albireox/boson). Read its `index.d.ts`, which has everything that a script can use, and copy its `example`. A repository with scripts looks like this:

```text
package.json
tsconfig.json
scripts/<id>/manifest.json
scripts/<id>/vite.config.js
scripts/<id>/src/index.tsx
```

The ID can only have lower case letters, numbers, `-`, and `_`. If there is no repository yet, clone boson next to it and create `package.json`:

```json
{
  "private": true,
  "type": "module",
  "devDependencies": {
    "@types/react": "^19",
    "boson-script": "file:../boson/packages/boson-script",
    "react": "^19",
    "typescript": "^5.9",
    "vite": "^8"
  }
}
```

and `tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ESNext",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "lib": ["ESNext", "DOM"],
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "jsx": "react-jsx",
    "types": []
  },
  "include": ["scripts/*/src"]
}
```

Then run `npm install`, and copy the `example` directory to `scripts/<id>`.

## The manifest

```json
{
  "apiVersion": 1,
  "name": "Flat field lamp",
  "actors": ["mcp"],
  "observatories": ["APO"],
  "window": { "width": 520, "height": 560, "minWidth": 440, "minHeight": 440 }
}
```

- `actors` has only those to which the script sends commands. Reading keywords does not need it.
- Set `observatories` unless the script works in both. The names of the actors are not the same: the TCC is `tcc` at APO and `lcotcc` at LCO, and BOSS is `boss` and `yao`.
- `window` has to show the parameters, `View`, and some lines of the log. The size in the example is enough for two parameters and one field: add about 40 to the heights for each one more.
- Do not add `permissions`. boson does not grant any for now.

## The code

```tsx
import { defineScript, Field, Panel, useKeyword, Value } from 'boson-script';

function View() {
  const [commandedOn] = useKeyword('mcp.ffLampCommandedOn');
  return (
    <Panel title='Lamps'>
      <Field label='Flat field, commanded'>
        <Value>
          {commandedOn === undefined ? 'Unknown' : String(commandedOn)}
        </Value>
      </Field>
    </Panel>
  );
}

export default defineScript({
  parameters: {
    duration: { label: 'Time on', default: 10, min: 1, max: 60, unit: 's' },
  },
  View,
  async run({ send, sleep, log }, { duration }) {
    log(`Turning on the lamp for ${duration} s`);
    await send('mcp ff_on');
    await sleep(duration * 1000);
    await send('mcp ff_off');
  },
});
```

- `send` waits until the actor finishes the command. There is no time limit: if the actor never replies the script waits until the user stops it.
- If a command fails `send` throws, and the script stops. Leave it like that. Never send a command again because it failed, since it is not known what the actor did.
- Do not catch the errors of `send`, `sleep`, `keyword`, or `log`. The only reason to do it is to leave something safe after a command fails, and then throw the error again:

  ```ts
  try {
    await sleep(duration * 1000);
    await send('hal expose --count 1');
  } catch (error) {
    await send('mcp ff_off');
    throw error;
  }
  ```

  If there are several, use `finally` so that all of them are sent even if one fails. Call it also at the end of the script, but outside the `try`, so that nothing is sent twice:

  ```ts
  const restore = async () => {
    try {
      await send('mcp ne_off');
    } finally {
      await send('mcp hgcd_off');
    }
  };
  ```

  Only turn off or close what the script turned on or opened. Ask the user if something else, such as opening the petals, is also right after a failure.

  This does **not** work if the user presses _Stop_, the connection is lost, or the window is closed: nothing else can be sent then. Say in the `log`, before doing it, what stays on or open if the script stops, and tell the user.

- Check at the beginning, before changing anything, that nobody is using what the script needs. For example, stop with an error if `boss.exposureState` or `hal.running_macros` show that something is running, or if they are unknown.
- Send the commands one at a time, always with `await`. Do not use `Promise.all`.
- Wait with `sleep`, in milliseconds, and never with `setTimeout`, which ignores _Stop_ and may be delayed.
- `keyword` returns a list with the last values, and is empty if they are not known. List the names in `keywords`, or it fails. The types are `unknown`: check them (`typeof value === 'number'`) and stop with a clear `throw new Error(...)` if they are missing or not valid, instead of assuming a default.
- Do not read a keyword just after the command that changes it, since it may arrive a bit later. With RabbitMQ they are also unknown until the actor sends them. Wait for the value, with a limit:

  ```ts
  const isOn = () => {
    const lamps = keyword('mcp.ffLamp');
    return lamps.length === 4 && lamps.every((lamp) => Number(lamp) === 1);
  };
  for (let tries = 0; !dryRun && !isOn(); tries += 1) {
    if (tries >= 20) throw new Error('The flat field lamps are not on');
    await sleep(500);
  }
  ```

- In a dry run nothing is sent, so the keywords do not change. Any check of a value that the script should have changed, or loop that waits for it, has to be skipped if `dryRun` is set. `sleep` does wait, so a dry run in boson takes as long as the waits.
- Every loop needs an end. Set `min` and `max` in all the parameters, and `integer` for counts. They can only be numbers.
- Nothing is sent when the window opens. `View` only shows information, and cannot send commands. Use only `Panel`, `Field`, and `Value`, and plain HTML if needed, so that it looks like the rest of boson.
- A script cannot use the network, files, or `eval`. Avoid other libraries.
- Write acronyms in upper case in the text (HAL, MCP), and put the calculations in functions without `send`, in their own file if they are long.

## Check it

From the root of the repository:

```console
npx tsc
npx vite build scripts/<id> -c scripts/<id>/vite.config.js
node node_modules/boson-script/simulate.js scripts/<id>/dist
```

The last one runs the script without boson and shows the commands that it would send. Nothing is sent, and the waits are immediate. All the keywords are unknown and do not change, so give the values that the script needs with `--keyword`. Compare the list with what the user asked for, and try also:

- The limits of the parameters, with `--set duration=60`.
- A failure of each command that leaves something on, with `--fail 'mcp ff_off'`.
- Pressing _Stop_, with `--stop-after 1`.
- The values of the keywords, with `--keyword 'mcp.ffLamp=1,1,1,1'`, and without them. The text needs quotes: `--keyword 'boss.exposureState="IDLE"'`.
- The dry run, with `--dry-run`.

It checks the actors in the manifest, but not if boson allows each command. The dry run in boson does.

## Install it

Link `dist` in the `scripts` directory of the configuration of boson, with the ID as its name. In macOS:

```console
mkdir -p ~/Library/Application\ Support/org.sdss.boson/scripts
ln -s "$PWD/scripts/<id>/dist" ~/Library/Application\ Support/org.sdss.boson/scripts/<id>
```

In Linux it is `~/.config/org.sdss.boson/scripts`. Ask before replacing something that is already there. A new script needs to start boson again. After building a new version of one that is open _Reload window_, in the _View_ menu, is enough.

Then ask the user to run it with _Dry run_, which is selected by default, and to read the log.

## Problems

| Message                                        | Cause                                                                                                  |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| It is not in the _Scripts_ menu                | The ID is not valid, there is no `manifest.json` in the directory, or boson has not been started again |
| `the script needs version … of the interface`  | `apiVersion` is not the one of that boson                                                              |
| `index.js does not export a script by default` | Missing `export default defineScript(...)`                                                             |
| `this script cannot send commands to …`        | The actor is not in `actors`. The case has to match                                                    |
| `external scripts cannot …: … is not allowed`  | boson does not let any script send that command                                                        |
| `… is not in the keywords of the script`       | Add it to `keywords`                                                                                   |

## When you finish

Tell the user the list of commands from the simulation, what can stay on or open if the script stops, what you could not check, and that it has not been tried with the real actors.
