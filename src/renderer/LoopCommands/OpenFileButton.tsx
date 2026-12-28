/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: OpenFileButton.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { FolderOpen } from 'lucide-react';
import React from 'react';
import { HeaderIconButton } from 'renderer/components';
import { useFeedback } from 'renderer/hooks';
import { readCommandFile } from './commandFile';

interface OpenFileButtonProps {
  disabled: boolean;
  /** Whether there is something that the file would replace, to ask before. */
  hasChanges: boolean;
  onOpen: (text: string, name: string) => void;
}

/** Loads the commands from a text file. It does not send them. */
export default function OpenFileButton(props: OpenFileButtonProps) {
  const { disabled, hasChanges, onOpen } = props;
  const inputRef = React.useRef<HTMLInputElement>(null);
  const { confirm, showError } = useFeedback();

  const open = async (file: File) => {
    const text = await readCommandFile(file);
    const accepted =
      !hasChanges ||
      (await confirm({
        title: 'Replace the commands?',
        message: `The commands in the window will be replaced with those in ${file.name}.`,
        accept: 'Replace',
      }));
    if (accepted) onOpen(text, file.name);
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    // Otherwise there is no event if the same file is selected again.
    event.target.value = '';
    if (file) open(file).catch(showError);
  };

  return (
    <>
      <HeaderIconButton
        Icon={FolderOpen}
        label='Open file'
        disabled={disabled}
        onClick={() => inputRef.current?.click()}
      />
      {/* With any extension, as in STUI. */}
      <input
        ref={inputRef}
        hidden
        type='file'
        aria-label='File with commands'
        onChange={handleChange}
      />
    </>
  );
}
