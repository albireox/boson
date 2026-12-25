---
name: review-boson-script
description: Review an external script for boson before it is used at the telescope or added to the shared repository, looking for unsafe commands, errors that are ignored, loops without an end, and things left on if it stops. Use when asked to review, check, or approve a boson script or a pull request that adds or changes one.
---

# Review a boson script

The script sends commands to a real telescope. Look for what can go wrong during the night, and not for style. Never send commands to the actors to test it.

First read `packages/boson-script/index.d.ts` in the [boson-scripts repository](https://github.com/sdss/boson-scripts), and the `write-boson-script` and `boson-script-commands` skills, which have the rules and the commands. Read all the changes before building it, also those outside the directory of the script, such as `package.json`, `package-lock.json`, or `tools`: a script does not need them, and they run code in the computers of all the observers.

## What to check

- **Commands.** Write down all the strings that can reach `send`, with the values of the parameters. Check the syntax of each one in the code of the actor. Is it what the description of the script says?
- **Effects.** What is each command going to interrupt if someone is observing? Pay attention to the actors without limits (`boss`, `yao`, `apogee`, `hartmann`, `fliswarm`), since boson does not check their commands.
- **Limits.** Nobody can go around the limits of boson, for example by asking another actor to send a command. The manifest has only the actors that it uses, and the observatories in which it was tested.
- **Errors.** Those of `send`, `sleep`, `keyword`, and `log` are not ignored, and a command that failed is not sent again. If there is a `catch`, it ends by throwing the error.
- **Start.** It checks that nobody is using what it needs before changing anything.
- **Stopping.** For each step, what stays on, open, or half done if the script stops there? Nothing can be sent after _Stop_, so a `catch` or `finally` does not help. It must be in the log or in the description.
- **Loops.** All of them end, including those that wait for a keyword, in a dry run, and with the largest values of the parameters.
- **Keywords.** They are in `keywords`, and the script stops with a clear message if they are unknown or of a different type.
- **Order.** Each `send` and `sleep` has an `await`, and there is no `Promise.all`, `setTimeout`, or `setInterval`.
- **Parameters.** They have `min`, `max`, and a safe default. Check the units, for example seconds and milliseconds.
- **Libraries.** There are none, or there is a good reason for each one.

## Run it

Build it and simulate it, as in `write-boson-script`, with the defaults, with the limits of the parameters, with `--fail` for the commands that leave something on, and with `--stop-after`. Compare the commands with the list from the code.

## Result

Give the problems first, the most serious ones at the top, each with the file and line, what would happen at the telescope, and how to solve it. Then the list of commands that the script sends, what can stay on or open if it stops, and what you could not check. If there are no problems say so.

Do not say that a script is safe to use. Say that you did not find problems, that it still needs a dry run in boson, and that a person has to approve it.
