/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: ScriptsPane.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Alert } from '@mui/material';
import React from 'react';
import { getScriptSettings, type ScriptSettings } from 'renderer/api';
import Pane from 'renderer/Preferences/components/Pane';
import ScriptOption from 'renderer/Preferences/components/ScriptOption';
import { Section, SettingList } from 'renderer/Preferences/components/Section';
import LOG_FUNCTION_SETTINGS from 'renderer/scripts/LogFunction/settings';

/** The windows of the _Scripts_ menu that have settings, sorted by name. */
const SCRIPTS: readonly ScriptSettings[] = [
  {
    label: 'function_log',
    name: 'Log function',
    settings: LOG_FUNCTION_SETTINGS,
  },
];

/** The settings that the scripts define, first those of boson and then the external ones. */
export default function ScriptsPane() {
  const [external, setExternal] = React.useState<ScriptSettings[]>([]);
  const [error, setError] = React.useState('');

  React.useEffect(() => {
    getScriptSettings()
      .then(setExternal)
      .catch((reason: unknown) => setError(String(reason)));
  }, []);

  return (
    <Pane title='Scripts'>
      {error && (
        <Alert severity='error'>
          The settings of the external scripts are not available: {error}
        </Alert>
      )}
      {[...SCRIPTS, ...external].map(({ label, name, settings }) => (
        <Section key={label} title={name}>
          <SettingList>
            {Object.entries(settings).map(([key, setting]) => (
              <ScriptOption
                key={key}
                script={label}
                name={key}
                setting={setting}
              />
            ))}
          </SettingList>
        </Section>
      ))}
    </Pane>
  );
}
