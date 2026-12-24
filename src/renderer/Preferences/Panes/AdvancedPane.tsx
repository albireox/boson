/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: AdvancedPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogContentText,
  DialogTitle,
  Grid,
  Stack,
  Typography,
} from '@mui/material';
import React from 'react';
import { store } from 'renderer/api';
import Pane from '../Components/Pane';
import {
  TypographyDescription,
  TypographyTitle,
} from '../Components/TypographyTitle';

function Configuration() {
  const [open, setOpen] = React.useState(false);

  const clearConfig = () => {
    store.clear();
    setOpen(false);
  };

  return (
    <Stack direction='column' spacing={1}>
      <Box>
        <Typography
          variant='button'
          sx={{
            color: 'text.secondary',
            fontSize: '13px',
          }}
        >
          User Configuration
        </Typography>

        <Grid
          container
          sx={{
            pt: 1,
            minHeight: 50,
            alignContent: 'center',
          }}
        >
          <Grid size={9}>
            <TypographyTitle>Reset configuration</TypographyTitle>
            <TypographyDescription>
              Reverts to the default configuration.
            </TypographyDescription>
          </Grid>
          <Grid
            size={3}
            sx={{
              alignItems: 'flex-end',
              textAlign: 'right',
              alignSelf: 'center',
            }}
          >
            <Button
              variant='contained'
              color='error'
              onClick={() => setOpen(true)}
              disableElevation
            >
              Reset
            </Button>
          </Grid>
        </Grid>
      </Box>
      <Dialog open={open} onClose={() => setOpen(false)}>
        <DialogTitle>Reset configuration</DialogTitle>
        <DialogContent>
          <DialogContentText>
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
    </Stack>
  );
}

export default function AdvancedPane() {
  return (
    <Pane title='Advanced'>
      <Stack direction='column'>
        <Grid container direction='row'>
          <Grid size={9}>
            <Stack
              direction='column'
              spacing={5}
              sx={{
                width: '100%',
              }}
            >
              <Configuration />
            </Stack>
          </Grid>
        </Grid>
      </Stack>
    </Pane>
  );
}
