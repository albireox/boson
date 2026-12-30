/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: AngleConverter.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, IconButton, Tooltip, Typography } from '@mui/material';
import { Check, Copy } from 'lucide-react';
import React from 'react';
import {
  BosonHeader,
  Panel,
  WindowContent,
  WindowTitle,
} from 'renderer/components';
import { useCopy } from 'renderer/hooks';
import Input from 'renderer/Slew/Input';
import { convertAngle, type FormatName, FORMATS } from './formats';

function CopyButton({ label, text }: { label: string; text: string }) {
  const [isCopied, copy] = useCopy(text);
  const Icon = isCopied ? Check : Copy;
  return (
    <Tooltip title={isCopied ? 'Copied' : 'Copy'}>
      <span>
        <IconButton
          size='small'
          aria-label={`Copy ${label}`}
          disabled={text === ''}
          onClick={copy}
          sx={{ mr: -0.75 }}
        >
          <Icon size={14} />
        </IconButton>
      </span>
    </Tooltip>
  );
}

/** Converts an angle between hours and degrees, decimal or sexagesimal. */
export default function AngleConverter() {
  // What the user wrote last. The rest of the formats are calculated from it.
  const [source, setSource] = React.useState<FormatName>('degrees');
  const [text, setText] = React.useState('');
  const { texts, error } = convertAngle(source, text);

  return (
    <Box
      component='main'
      sx={{
        display: 'flex',
        flexDirection: 'column',
        height: '100%',
        overflow: 'hidden',
      }}
    >
      <BosonHeader>
        <WindowTitle sx={{ flexGrow: 1 }}>Angle converter</WindowTitle>
      </BosonHeader>
      <WindowContent sx={{ px: 2, py: 1.5 }}>
        <Panel title='Angle'>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 1.5,
            }}
          >
            {(Object.keys(FORMATS) as FormatName[]).map((name) => {
              const { label, placeholder } = FORMATS[name];
              return (
                <Input
                  key={name}
                  label={label}
                  placeholder={placeholder}
                  value={texts[name]}
                  onChange={(value) => {
                    setSource(name);
                    setText(value);
                  }}
                  unit={<CopyButton label={label} text={texts[name]} />}
                />
              );
            })}
          </Box>
          {/* Always one line, so that the height of the window does not change. */}
          <Typography
            variant='body2'
            role='status'
            noWrap
            sx={{ mt: 1, color: error ? 'error.main' : 'text.secondary' }}
          >
            {error ?? 'Write in any of them to convert it to the rest'}
          </Typography>
        </Panel>
      </WindowContent>
    </Box>
  );
}
