/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2022-11-14
 *  @Filename: Interface.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  Button,
  Divider,
  FormControl,
  Radio,
  Stack,
  Typography,
  useTheme,
} from '@mui/material';
import { blue } from '@mui/material/colors';
import Grid from '@mui/material/Grid';
import React from 'react';
import { store } from 'renderer/api';
import { useStore } from 'renderer/hooks';
import Pane from '../Components/Pane';
import PreferencesFormControlLabel from '../Components/PreferencesFormControlLabel';
import PreferencesRadioGroup from '../Components/PreferencesRadioGroup';
import Switch from '../Components/Switch';
import {
  TypographyDescription,
  TypographyTitle,
} from '../Components/TypographyTitle';

function ThemeMode() {
  const theme = useTheme();

  const [mode, setMode] = useStore<string>('interface.mode');

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setMode(event.target.value);
  };

  return (
    <Stack>
      <Typography
        variant='button'
        sx={{
          color: 'text.secondary',
          fontSize: '13px',
        }}
      >
        Theme mode
      </Typography>
      <FormControl sx={{ paddingTop: 1 }}>
        <PreferencesRadioGroup value={mode} onChange={handleChange}>
          <PreferencesFormControlLabel
            value='light'
            control={<Radio />}
            label='Light'
            gutterColor={theme.palette.grey[200]}
          />
          <PreferencesFormControlLabel
            value='dark'
            control={<Radio />}
            label='Dark'
            gutterColor={theme.palette.grey[600]}
          />
          <PreferencesFormControlLabel
            value='system'
            control={<Radio />}
            label='System'
            gutterColor={blue[500]}
          />
        </PreferencesRadioGroup>
      </FormControl>
    </Stack>
  );
}

function WindowManagement() {
  const [saveOnlyOnRequest] = useStore<boolean>('interface.saveOnlyOnRequest');

  const deleteSavedWindows = () => store.delete('windows');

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
          Window management
        </Typography>

        {/* Save window positions */}
        <Grid
          container
          sx={{
            pt: 1,
            minHeight: 50,
            alignContent: 'center',
          }}
        >
          <Grid size={9}>
            <TypographyTitle>Save window positions</TypographyTitle>
            <TypographyDescription>
              Remembers open windows, dimensions, and positions.
            </TypographyDescription>
          </Grid>
          <Grid
            size={3}
            sx={{
              alignItems: 'flex-end',
              textAlign: 'right',
            }}
          >
            <Switch
              disabled={saveOnlyOnRequest}
              param='interface.saveWindows'
            />
          </Grid>
        </Grid>
      </Box>

      {/* Save only when requested */}
      <Box>
        <Grid
          container
          sx={{
            pt: 1,
            minHeight: 50,
            alignContent: 'center',
          }}
        >
          <Grid size={9}>
            <TypographyTitle>Save only when requested</TypographyTitle>
            <TypographyDescription>
              Windows will be saved only when manually requested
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
            <Switch param='interface.saveOnlyOnRequest' />
          </Grid>
        </Grid>
      </Box>

      {/* Delete window positions */}
      <Box>
        <Grid
          container
          sx={{
            pt: 1,
            minHeight: 50,
            alignContent: 'center',
          }}
        >
          <Grid size={9}>
            <TypographyTitle>Delete window positions</TypographyTitle>
            <TypographyDescription>
              Removes all saved window position.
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
              onClick={deleteSavedWindows}
              disableElevation
            >
              Delete
            </Button>
          </Grid>
        </Grid>
      </Box>
    </Stack>
  );
}

export default function InterfacePane() {
  return (
    <Pane title='Interface'>
      <Stack direction='column'>
        <Grid container direction='row'>
          <Grid size={9}>
            <Stack
              direction='column'
              sx={{
                width: '100%',
              }}
            >
              <ThemeMode />
              <Divider sx={{ my: 4 }} />
              <WindowManagement />
            </Stack>
          </Grid>
        </Grid>
      </Stack>
    </Pane>
  );
}
