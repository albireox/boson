/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ActiveAlerts.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  FormControlLabel,
  MenuItem,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from '@mui/material';
import { EllipsisVertical } from 'lucide-react';
import React from 'react';
import { HeaderIconButton } from 'renderer/components';
import { useFeedback, useKeywordListener } from 'renderer/hooks';
import {
  getAckCommand,
  type Alert,
  getEnableCommand,
  sortAlerts,
  updateAlerts,
} from './model';
import RowMenu, { useRowMenu } from './RowMenu';
import Section from './Section';
import { getSeverityColor } from './severity';

function formatTime(timestamp: number) {
  if (!timestamp) return '?';
  return new Date(timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function ActiveAlerts() {
  const { confirm, send } = useFeedback();
  const [alerts, dispatch] = React.useReducer(updateAlerts, {});
  const [showDisabled, setShowDisabled] = React.useState(true);
  const { menu, open, close } = useRowMenu<Alert>();

  // Several alerts arrive together, and all of them matter.
  useKeywordListener(['alerts.activeAlerts', 'alerts.alert'], dispatch);

  const sorted = sortAlerts(alerts);
  const shown = sorted.filter((alert) => showDisabled || alert.isEnabled);
  const numDisabled = sorted.filter((alert) => !alert.isEnabled).length;

  const alert = menu?.item;

  const handleAck = (item: Alert) => {
    close();
    void send(getAckCommand(item).command);
  };

  const handleEnable = async (item: Alert) => {
    close();
    const { command, needsConfirm } = getEnableCommand(item);
    if (
      needsConfirm &&
      !(await confirm({
        title: 'Disable alert?',
        message: `Really send "${command}"?`,
        accept: 'Disable',
      }))
    ) {
      return;
    }
    await send(command);
  };

  return (
    <Section
      title='Active alerts'
      actions={
        <FormControlLabel
          sx={{ mr: 0, gap: 1 }}
          control={
            <Switch
              checked={showDisabled}
              onChange={(event) => setShowDisabled(event.target.checked)}
            />
          }
          label={`Show disabled (${numDisabled})`}
        />
      }
    >
      <Table>
        <TableHead>
          <TableRow>
            <TableCell padding='checkbox' />
            <TableCell>Severity</TableCell>
            <TableCell>Alert ID</TableCell>
            <TableCell>Ack</TableCell>
            <TableCell>Enabled</TableCell>
            <TableCell>Time</TableCell>
            <TableCell>Value</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {shown.map((item) => (
            <TableRow
              key={item.alertId}
              hover
              onContextMenu={(event) => open(event, item)}
              sx={{
                '& td': item.isEnabled
                  ? {}
                  : {
                      color: 'text.disabled',
                      textDecoration: 'line-through',
                    },
              }}
            >
              <TableCell padding='checkbox'>
                <HeaderIconButton
                  Icon={EllipsisVertical}
                  label={`Actions for ${item.alertId}`}
                  tooltip={false}
                  onClick={(event) => open(event, item)}
                />
              </TableCell>
              <TableCell sx={{ color: getSeverityColor(item.severity) }}>
                {item.severity}
              </TableCell>
              <TableCell sx={{ overflowWrap: 'anywhere', minWidth: 110 }}>
                {item.alertId}
              </TableCell>
              <TableCell>{item.isAcknowledged ? 'Yes' : 'No'}</TableCell>
              <TableCell>{item.isEnabled ? 'Yes' : 'No'}</TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                {formatTime(item.timestamp)}
              </TableCell>
              <TableCell sx={{ minWidth: 140 }}>{item.value}</TableCell>
            </TableRow>
          ))}
          {shown.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={7}
                align='center'
                sx={{ color: 'text.secondary' }}
              >
                No active alerts
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>

      <RowMenu position={menu} onClose={close}>
        {alert?.severity === '?' ? (
          <MenuItem disabled>{`Unknown ${alert.alertId}`}</MenuItem>
        ) : (
          alert && [
            <MenuItem key='ack' onClick={() => handleAck(alert)}>
              {getAckCommand(alert).label}
            </MenuItem>,
            <MenuItem key='enable' onClick={() => void handleEnable(alert)}>
              {getEnableCommand(alert).label}
            </MenuItem>,
          ]
        )}
      </RowMenu>
    </Section>
  );
}
