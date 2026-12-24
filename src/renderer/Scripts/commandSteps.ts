import parseDecimal from './parseDecimal';

type CommandStep = {
  line: number;
  text: string;
  seconds?: number;
};

export default function parseCommandSteps(source: string): CommandStep[] {
  const steps: CommandStep[] = [];
  source.split(/\r\n?|\n/).forEach((raw, index) => {
    const text = raw.trim();
    if (!text || text.startsWith('#')) return;
    const line = index + 1;
    const [actor, ...args] = text.split(/\s+/);
    if (!args.length) throw new Error(`Line ${line}: enter an actor and command.`);

    if (actor.toLowerCase() === 'tui') {
      const seconds = parseDecimal(args[1] ?? '');
      if (
        args[0].toLowerCase() !== 'wait' ||
        args.length !== 2 ||
        !Number.isFinite(seconds * 1000) ||
        seconds < 0
      ) {
        throw new Error(`Line ${line}: use tui wait followed by a non-negative time in seconds.`);
      }
      steps.push({ line, text, seconds });
    } else {
      steps.push({ line, text });
    }
  });
  return steps;
}
