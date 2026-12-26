/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: AdvancedPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
} from '@mui/material';
import React from 'react';
import { store } from 'renderer/api';
import BooleanOption from '../components/BooleanOption';
import MenuOption from '../components/MenuOption';
import Pane from '../components/Pane';
import { Section, SettingList, SettingRow } from '../components/Section';

export default function AdvancedPane() {
  const [open, setOpen] = React.useState(false);

  const clearConfig = () => {
    store.clear();
    setOpen(false);
  };

  return (
    <Pane title='Advanced'>
      <Section title='Updates'>
        <SettingList>
          <BooleanOption
            title='Look for updates'
            description='Every hour. They are only installed when you ask for it. Without it use Check for updates, in the boson menu.'
            param='updates.automatic'
          />
          <MenuOption
            title='Channel'
            description='Beta also includes the beta versions, to test the new features before they are released.'
            option='updates.channel'
            values={['stable', 'beta']}
            labels={['Stable', 'Beta']}
          />
        </SettingList>
      </Section>
      <Section title='User configuration'>
        <SettingList>
          <SettingRow
            title='Reset configuration'
            description='Reverts to the default configuration.'
          >
            <Button color='error' onClick={() => setOpen(true)}>
              Reset
            </Button>
          </SettingRow>
        </SettingList>
      </Section>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle data-tauri-drag-region='deep'>
          Reset configuration
        </DialogTitle>
        <DialogContent>
          <DialogContentText variant='body2'>
            Confirm removal of user configuration, including the profiles? The
            passwords are kept in the keychain.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Cancel</Button>
          <Button color='error' onClick={clearConfig}>
            Reset
          </Button>
        </DialogActions>
      </Dialog>
    </Pane>
  );
}
