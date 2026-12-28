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
import { HeaderIconButton, Panel, StatusBadge } from 'renderer/components';
import { useFeedback, useIsCurrent, useKeywords } from 'renderer/hooks';
import {
  getClearRuleCommand,
  getInstrumentNames,
  parseRules,
  type Rule,
} from './model';
import { AddRuleDialog, DownInstrumentDialog } from './AlertDialogs';
import RowMenu, { useRowMenu } from './RowMenu';
import { getSeverityColor, getSeverityLabel } from './severity';

export type RuleDialog = 'rule' | 'instrument';

interface DisabledRulesProps {
  /** The dialog that is open. */
  dialog: RuleDialog | null;
  onDialogChange: (dialog: RuleDialog | null) => void;
}

export default function DisabledRules(props: DisabledRulesProps) {
  const { dialog, onDialogChange } = props;
  const { send } = useFeedback();
  const keywords = useKeywords([
    'alerts.disabledAlertRules',
    'alerts.downInstruments',
    'alerts.instrumentNames',
  ]);
  const { menu, open, close } = useRowMenu<Rule>();

  const isCurrent = useIsCurrent();
  const areRulesCurrent = isCurrent(keywords['alerts.disabledAlertRules']);
  const areInstrumentsCurrent = isCurrent(keywords['alerts.downInstruments']);
  const rules = parseRules(
    keywords['alerts.disabledAlertRules'],
    keywords['alerts.downInstruments']
  );

  return (
    <Panel
      title='Disabled alert rules'
      note={rules.length > 0 && rules.length}
      flush
      actions={
        <Stack direction='row' spacing={1}>
          <Button size='small' onClick={() => onDialogChange('rule')}>
            Add rule
          </Button>
          <Button size='small' onClick={() => onDialogChange('instrument')}>
            Down instrument
          </Button>
        </Stack>
      }
    >
      <Table>
        <TableHead>
          <TableRow>
            <TableCell>Severity</TableCell>
            <TableCell>Alert or instrument</TableCell>
            <TableCell>Disabled by</TableCell>
            <TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {rules.map((rule) => {
            const isRule = rule.kind === 'rule';
            const name = isRule ? rule.alertId : rule.instrument;
            const current = isRule ? areRulesCurrent : areInstrumentsCurrent;
            return (
              <TableRow
                key={rule.id}
                hover
                onContextMenu={(event) => open(event, rule)}
                sx={{
                  '& td': { color: current ? undefined : 'text.disabled' },
                }}
              >
                <TableCell>
                  {isRule ? (
                    <StatusBadge
                      text={getSeverityLabel(rule.severity)}
                      color={
                        current ? getSeverityColor(rule.severity) : undefined
                      }
                    />
                  ) : (
                    <StatusBadge
                      text='Down'
                      color={current ? 'error' : undefined}
                    />
                  )}
                </TableCell>
                <TableCell sx={{ width: '100%', overflowWrap: 'anywhere' }}>
                  {name}
                </TableCell>
                <TableCell>{(isRule && rule.issuer) || '-'}</TableCell>
                <TableCell align='right'>
                  <HeaderIconButton
                    Icon={EllipsisVertical}
                    label={`Actions for ${name}`}
                    tooltip={false}
                    onClick={(event) => open(event, rule)}
                  />
                </TableCell>
              </TableRow>
            );
          })}
          {rules.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={4}
                align='center'
                sx={{ py: 1.5, color: 'text.secondary' }}
              >
                {areRulesCurrent && areInstrumentsCurrent
                  ? 'No disabled alert rules'
                  : 'The rules are not known'}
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
              void send(getClearRuleCommand(menu.item).command, {
                showFailure: true,
              });
            }}
          >
            {getClearRuleCommand(menu.item).label}
          </MenuItem>
        )}
      </RowMenu>
      <AddRuleDialog
        open={dialog === 'rule'}
        onClose={() => onDialogChange(null)}
      />
      <DownInstrumentDialog
        open={dialog === 'instrument'}
        onClose={() => onDialogChange(null)}
        instruments={getInstrumentNames(keywords['alerts.instrumentNames'])}
      />
    </Panel>
  );
}
