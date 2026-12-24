/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: DisabledRules.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Button,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { EllipsisVertical } from 'lucide-react';
import React from 'react';
import { HeaderIconButton } from 'renderer/components';
import { useFeedback, useKeywords } from 'renderer/hooks';
import {
  getClearRuleCommand,
  getInstrumentNames,
  parseRules,
  type Rule,
} from './model';
import { AddRuleDialog, DownInstrumentDialog } from './AlertDialogs';
import RowMenu, { useRowMenu } from './RowMenu';
import Section from './Section';
import { getSeverityColor } from './severity';

export default function DisabledRules() {
  const { send } = useFeedback();
  const keywords = useKeywords([
    'alerts.disabledAlertRules',
    'alerts.downInstruments',
    'alerts.instrumentNames',
  ]);
  const { menu, open, close } = useRowMenu<Rule>();
  const [dialog, setDialog] = React.useState<'rule' | 'instrument' | null>(
    null
  );

  const rules = parseRules(
    keywords['alerts.disabledAlertRules'],
    keywords['alerts.downInstruments']
  );

  return (
    <Section
      title='Disabled alert rules'
      actions={
        <Stack direction='row' spacing={1}>
          <Button size='small' onClick={() => setDialog('rule')}>
            Add rule
          </Button>
          <Button size='small' onClick={() => setDialog('instrument')}>
            Down instrument
          </Button>
        </Stack>
      }
    >
      <Table>
        <TableHead>
          <TableRow>
            <TableCell padding='checkbox' />
            <TableCell>Type</TableCell>
            <TableCell>Severity</TableCell>
            <TableCell>ID / instrument</TableCell>
            <TableCell>Issuer</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rules.map((rule) => {
            const isRule = rule.kind === 'rule';
            const severity = isRule ? rule.severity : 'critical';
            const name = isRule ? rule.alertId : rule.instrument;
            return (
              <TableRow
                key={rule.id}
                hover
                onContextMenu={(event) => open(event, rule)}
              >
                <TableCell padding='checkbox'>
                  <HeaderIconButton
                    Icon={EllipsisVertical}
                    label={`Actions for ${name}`}
                    tooltip={false}
                    onClick={(event) => open(event, rule)}
                  />
                </TableCell>
                <TableCell>{isRule ? 'Rule' : 'Down'}</TableCell>
                <TableCell sx={{ color: getSeverityColor(severity) }}>
                  {severity}
                </TableCell>
                <TableCell sx={{ overflowWrap: 'anywhere' }}>{name}</TableCell>
                <TableCell>{(isRule && rule.issuer) || '?'}</TableCell>
              </TableRow>
            );
          })}
          {rules.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={5}
                align='center'
                sx={{ color: 'text.secondary' }}
              >
                No disabled alert rules
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <RowMenu position={menu} onClose={close}>
        {menu && (
          <MenuItem
            onClick={() => {
              close();
              void send(getClearRuleCommand(menu.item).command);
            }}
          >
            {getClearRuleCommand(menu.item).label}
          </MenuItem>
        )}
      </RowMenu>
      <AddRuleDialog open={dialog === 'rule'} onClose={() => setDialog(null)} />
      <DownInstrumentDialog
        open={dialog === 'instrument'}
        onClose={() => setDialog(null)}
        instruments={getInstrumentNames(keywords['alerts.instrumentNames'])}
      />
    </Section>
  );
}
