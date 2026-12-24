/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-24
 *  @Filename: LogSearchBox.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Stack } from '@mui/material';
import { Focus, Regex, X } from 'lucide-react';
import React from 'react';
import { HeaderIconButton, SearchBox } from 'renderer/components';
import { useLogConfig } from '../useLogConfig';

function SearchingIcons(props: {
  value: string;
  clear: () => void;
  onShowMatchesChanged?: (mode: boolean) => void;
  onRegExChanged?: (mode: boolean) => void;
}) {
  const { value, clear, onShowMatchesChanged, onRegExChanged } = props;

  const [regEx, setRegEx] = React.useState(false);
  const [showMatches, setShowMatches] = React.useState(false);

  const handleShowMatches = () => {
    setShowMatches((current) => {
      if (onShowMatchesChanged) onShowMatchesChanged(!current);
      return !current;
    });
  };

  const handleRegEx = () => {
    setRegEx((current) => {
      if (onRegExChanged) onRegExChanged(!current);
      return !current;
    });
  };

  return (
    // Hidden instead of unmounted, to remember the options.
    <Stack direction='row' sx={{ display: value === '' ? 'none' : undefined }}>
      <HeaderIconButton
        label='Clear search'
        Icon={X}
        sx={{ p: 0.5 }}
        onClick={clear}
      />
      <HeaderIconButton
        label='Show matches only'
        Icon={Focus}
        active={showMatches}
        aria-pressed={showMatches}
        sx={{ p: 0.5 }}
        onClick={handleShowMatches}
      />
      <HeaderIconButton
        label='Use regex'
        Icon={Regex}
        active={regEx}
        aria-pressed={regEx}
        sx={{ p: 0.5 }}
        onClick={handleRegEx}
      />
    </Stack>
  );
}

export default function LogSearchBox() {
  const [value, setValue] = React.useState('');

  const { config, setSearchText, setShowMatched, setUseRegEx } = useLogConfig();

  const handleChange = (
    event: React.ChangeEvent<HTMLTextAreaElement | HTMLInputElement>
  ) => {
    setValue(event.target.value);
  };

  React.useEffect(() => {
    if (value === '' && config.searchText) {
      setSearchText('');
    }
  }, [value, config, setSearchText]);

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === 'Enter') {
        setSearchText(value);
      }
    },
    [value, setSearchText]
  );

  const handleShowMatches = React.useCallback(
    (mode: boolean) => {
      setShowMatched(mode);
      setSearchText(value);
    },
    [setSearchText, setShowMatched, value]
  );

  const handleRegEx = React.useCallback(
    (mode: boolean) => {
      setUseRegEx(mode);
      setSearchText(value);
    },
    [setSearchText, setUseRegEx, value]
  );

  return (
    <SearchBox
      value={value}
      onChange={handleChange}
      onKeyDown={handleKeyDown}
      endAdornment={
        <SearchingIcons
          value={value}
          clear={() => setValue('')}
          onShowMatchesChanged={handleShowMatches}
          onRegExChanged={handleRegEx}
        />
      }
    />
  );
}
