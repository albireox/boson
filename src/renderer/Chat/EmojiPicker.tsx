/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: EmojiPicker.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import data from '@emoji-mart/data';
import { useTheme } from '@mui/material';
import { decomposeColor } from '@mui/material/styles';
import { Picker } from 'emoji-mart';
import React from 'react';

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
}

/** As emoji-mart needs the colours. */
function toRgb(color: string) {
  return decomposeColor(color).values.join(', ');
}

/** The picker of emoji-mart, which is a web component. */
export default function EmojiPicker({ onSelect }: EmojiPickerProps) {
  const { mode, background, text } = useTheme().palette;
  const ref = React.useRef<HTMLDivElement>(null);
  const select = React.useEffectEvent(onSelect);

  React.useEffect(() => {
    const picker = new Picker({
      data,
      // Uses the emojis of the system, so that nothing is downloaded.
      set: 'native',
      theme: mode,
      autoFocus: true,
      onEmojiSelect: (emoji: { native: string }) => select(emoji.native),
    });
    const element = picker as unknown as HTMLElement;
    element.style.height = '100%';
    const container = ref.current;
    container?.replaceChildren(element);
    return () => container?.replaceChildren();
  }, [mode]);

  const style = {
    height: '100%',
    '--rgb-background': toRgb(background.paper),
    '--rgb-input': toRgb(background.default),
    '--rgb-color': toRgb(text.primary),
  } as React.CSSProperties;
  return <div ref={ref} style={style} />;
}
