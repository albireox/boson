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

interface SearchingIconsProps {
  value: string;
  showMatches: boolean;
  regEx: boolean;
  clear: () => void;
  onShowMatchesChanged: (mode: boolean) => void;
  onRegExChanged: (mode: boolean) => void;
}

function SearchingIcons(props: SearchingIconsProps) {
  const { value, showMatches, regEx, clear } = props;
  const { onShowMatchesChanged, onRegExChanged } = props;

  return (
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
        onClick={() => onShowMatchesChanged(!showMatches)}
      />
      <HeaderIconButton
        label='Use regex'
        Icon={Regex}
        active={regEx}
        aria-pressed={regEx}
        sx={{ p: 0.5 }}
        onClick={() => onRegExChanged(!regEx)}
      />
    </Stack>
  );
}

export default function LogSearchBox() {
  const { config, setSearchText, setShowMatched, setUseRegEx } = useLogConfig();

  const [value, setValue] = React.useState(config.searchText ?? '');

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
          showMatches={config.searchShowMatched}
          regEx={config.searchUseRegEx}
          clear={() => setValue('')}
          onShowMatchesChanged={handleShowMatches}
          onRegExChanged={handleRegEx}
        />
      }
    />
  );
}
