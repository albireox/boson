---
name: boson-script-commands
description: The actor commands and keywords that an external script of boson can use at APO and LCO, which ones are not allowed, and where to find the rest. Use when writing or reviewing a boson script and choosing or checking a command or keyword of tcc, lcotcc, mcp, hal, jaeger, cherno, boss, yao, apogee, apogeecal, apogeefpi, or lcolamps.
---

# Commands for the boson scripts

boson checks each command that a script sends. The actor must be in the `actors` of its manifest, in lower case. Besides, for the actors that can move the telescope or the robots, themselves or by asking another, only the commands in _Allowed_ and those equivalent to them work. The rest need a permission that boson does not grant to any script.

These lists are checked by the tests of boson, against `src-tauri/src/scripts/policy.rs`, which is the reference. Being allowed does not mean that a command is right at that moment: that depends on what the telescope and the instruments are doing.

## Allowed

```text
# All the actors
tcc ping
hal status
jaeger version

# HAL, both observatories. It knows what is running, so for science exposures it is better
# than asking the instruments. It does not take arcs, flats, biases, or darks. See `hal expose --help` in HAL for all the options.
hal status --full
hal expose --count 1
hal expose --count 2 --no-boss --reads 46
hal expose --count 1 --no-apogee --boss-exposure-time 900
hal expose --pause
hal expose --resume
hal expose --stop
hal abort-exposures

# HAL, only APO
hal calibrations apogee-dome-flat

# Lamps and flat field petals, only APO
mcp info
mcp ff_on
mcp ff_off
mcp ne_on
mcp ne_off
mcp hgcd_on
mcp hgcd_off
mcp uv_on
mcp uv_off
mcp wht_on
mcp wht_off
mcp ffs_open
mcp ffs_close

# TCC at APO
tcc show focus
tcc axis status
tcc set focus=100
tcc set focus=-20/incremental

# TCC at LCO
lcotcc show status
lcotcc device status
lcotcc set focus=100
lcotcc ff on
lcotcc ff off

# FPS
jaeger status
jaeger stop
jaeger ieb status
jaeger fvc status
jaeger fvc expose
jaeger fvc expose 2.5
jaeger snapshot

# Guider
cherno status
cherno stop

# Without limits: all the commands of these actors are allowed
boss exposure science itime=900
boss exposure arc itime=4
boss exposure bias
yao expose --object 900
yao mech open shutter
yao mech close shutter
apogee expose nreads=47 object=Object
apogee dither namedpos=A
apogee shutter open
apogee shutter close
apogeefpi open
apogeefpi close
apogeecal shutterOpen
apogeecal shutterClose
lcolamps on HeAr
lcolamps off HeAr
lcolamps off --all
```

The lamps need some time after turning them on. HAL waits 108 s for HgCd, 20 s for Ne, and 1 s for the flat field (`lamp_warmup` in its `hal.yml`). Use those as the default, unless the user asks for other. `lcolamps on` already waits for them.

`apogeefpi open` and `close` also move the shutter of the calibration box (`apogeecal`).

`set focus` changes the focus, and `cherno stop` and `jaeger stop` interrupt what others may be doing. Only use them if the user asks for it.

The actors without limits can also do things that are not safe in the middle of the night, such as moving the collimators of the spectrographs (`yao mech move`, `hartmann collimate`) or powering something off (`fliswarm`). Ask the user before using anything that is not an exposure, a lamp, or a shutter.

## Not allowed

```text
# Move the telescope, or can do it
tcc track 10, 20 icrs
tcc offset arc 0.01, 0
tcc axis stop
lcotcc target 10, 20
lcotcc offset arc 0.01, 0
cherno acquire
cherno guide
hal goto-field
hal auto
hal script run test

# Move the robots, or affect how they move
jaeger configuration load 1234
jaeger home
jaeger unlock
jaeger power off
jaeger fvc loop
jaeger ieb fbi led1 led2 5
jaeger led on

# The semaphore of the MCP
mcp sem_take

# Send commands to other actors
apogeeql passAlong actor=tcc cmd="axis stop"
```

If a script needs one of these tell the user. Do not look for another command, or another actor, with the same effect.

## Keywords

They are written `<actor>.<keyword>`, and the case matters. It has to be the one that the actor sends, which is not always that in actorkeys: for example, the MCP sends `NeLamp` and not `neLamp`. The values are always a list. Reading them does not need the actor in the manifest. These are some that boson uses:

| Keyword                                       | Observatory | Contents                                                                                                                                                           |
| --------------------------------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `tcc.AxePos`                                  | APO         | Position of the azimuth, altitude, and rotator, in degrees                                                                                                         |
| `lcotcc.axePos`                               | LCO         | The same. The case is different                                                                                                                                    |
| `tcc.SecFocus`, `lcotcc.secFocus`             | APO, LCO    | Focus                                                                                                                                                              |
| `mcp.ffLamp`, `mcp.NeLamp`, `mcp.HgCdLamp`    | APO         | Whether each of the four lamps is on, as 0 or 1                                                                                                                    |
| `mcp.ffLampCommandedOn`                       | APO         | Whether they have been commanded on. Also `NeLampCommandedOn`, `HgCdLampCommandedOn`, `UVLampCommandedOn`, and `whtLampCommandedOn`                                |
| `mcp.ffsStatus`                               | APO         | State of each of the eight petals: `00` is moving, `01` closed, `10` open, and `11` not valid. They can arrive as numbers, so use `String(value).padStart(2, '0')` |
| `lcolamps.HeAr`, `lcolamps.Ne`, `lcolamps.FF` | LCO         | `ON`, `OFF`, `WARMING`, or `UNKNOWN`                                                                                                                               |
| `apogee.exposureState`                        | Both        | The first value is `Exposing`, `Done`, `Stopping`, `Stopped`, or `Failed`                                                                                          |
| `apogee.ditherPosition`                       | Both        | The second value is `A`, `B`, or `?`                                                                                                                               |
| `apogeefpi.shutter_position`                  | Both        | `open`, `closed`, or `?`                                                                                                                                           |
| `boss.exposureState`                          | APO         | The first value is the state, `IDLE` or `ABORTED` if it is not exposing or reading                                                                                 |
| `hal.running_macros`                          | Both        | The macros that are running                                                                                                                                        |
| `jaeger.fps_status`                           | Both        | A status word. See `Fps` in boson                                                                                                                                  |

To confirm the name and the values of a keyword, in this order:

1. How boson reads it: search for `<actor>.` in `src/renderer` of the [boson repository](https://github.com/albireox/boson).
2. The definition in the actor: a `schema.json` in those based on [CLU](https://github.com/sdss/clu) (`hal`, `jaeger`, `cherno`, `yao`, `lcolamps`, `apogeefpi`), and [actorkeys](https://github.com/sdss/actorkeys) for the rest, except for the case.
3. The log of boson, which shows the replies of an actor. Ask the user to look at it.

## Other commands

Check their syntax in the code of the actor, and not in STUI or from memory. Most are in the [SDSS organisation](https://github.com/sdss) in GitHub, some of them private, such as `hal`, `jaeger`, `cherno`, `yao`, `lcolamps`, `apogeefpi`, `bossICC`, and `hartmannActor`:

- Actors based on CLU: the functions with `@....command()` in `actor/commands` or `commands.py`. An option such as `--count` is in the `@click.option` before the function.
- Older actors, such as `boss` and `apogeeql`: the `vocab` list in `python/<actor>/Commands/*Cmd.py`.
- The TCC: `tccCmdParser.py` in the one at APO, and `tccLCOCmdParser.py` in `lcoTCC`, which only has some of the commands and without the same qualifiers.

If you do not have access to the code ask the user. Say which commands you could not check.
