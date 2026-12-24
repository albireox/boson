/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: Preferences.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Box, Divider, Stack } from '@mui/material';
import Paper from '@mui/material/Paper';
import * as React from 'react';
import { AdvancedPane, ConnectionPane, InterfacePane } from './Panes';
import LogWindowPane from './Panes/Tools/LogWindowPane';
import { MenuItem, Title } from './typography';

function MenuItemPreferences(props: {
  name: string;
  title: string;
  selectedPane: string;
  setSelectedPane: (arg0: string) => void;
}) {
  const { name, title, selectedPane, setSelectedPane } = props;
  const DEFAULT_PANE = 'connection';

  return (
    <MenuItem
      name={name}
      title={title}
      active={name === selectedPane}
      onClick={(pane) => setSelectedPane(pane ?? DEFAULT_PANE)}
    />
  );
}

export default function Preferences() {
  const DEFAULT_PANE = 'connection';

  const [selectedPane, setSelectedPane] = React.useState(DEFAULT_PANE);

  const getPane = (name: string) => {
    switch (name) {
      case 'connection':
        return <ConnectionPane />;
      case 'interface':
        return <InterfacePane />;
      case 'advanced':
        return <AdvancedPane />;
      case 'log_window':
        return <LogWindowPane />;
      default:
        return null;
    }
  };

  const props = { selectedPane, setSelectedPane };

  return (
    <Box
      component='div'
      sx={{
        width: '100%',
        height: '100%',
        position: 'absolute',
        top: 0,
        display: 'grid',
        gridTemplateColumns: 'minmax(150px, 250px) 1fr',
        gridAutoFlow: 'column',
      }}
    >
      <Paper
        data-tauri-drag-region='deep'
        elevation={0}
        style={{ height: '100%' }}
      >
        <Stack
          spacing={1}
          direction='row'
          sx={{
            width: '100%',
            paddingTop: 5,
            paddingRight: 1.5,
          }}
        >
          <div style={{ flexGrow: 1 }} />
          <Stack direction='column'>
            <Title>USER SETTINGS</Title>
            <MenuItemPreferences
              title='Connection'
              name='connection'
              {...props}
            />
            <MenuItemPreferences
              title='Interface'
              name='interface'
              {...props}
            />
            <MenuItemPreferences title='Advanced' name='advanced' {...props} />
            <Divider sx={{ mt: 2, mb: 3 }} />
            <Title>TOOLS</Title>
            <MenuItemPreferences
              title='Log window'
              name='log_window'
              {...props}
            />
          </Stack>
        </Stack>
      </Paper>
      <Box
        sx={{
          minWidth: 500,
          px: 4,
          py: 5,
          overflowX: 'hidden',
          overflowY: 'auto',
        }}
      >
        {getPane(selectedPane)}
      </Box>
    </Box>
  );
}
