/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ActiveAlerts.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  Box,
  FormControlLabel,
  MenuItem,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { EllipsisVertical } from 'lucide-react';
import React from 'react';
import { HeaderIconButton, Panel, StatusBadge } from 'renderer/components';
import {
  useFeedback,
  useIsCurrent,
  useKeyword,
  useKeywordListener,
} from 'renderer/hooks';
import {
  getAckCommand,
  type Alert,
  getEnableCommand,
  sortAlerts,
  updateAlerts,
} from './model';
import RowMenu, { useRowMenu } from './RowMenu';
import { getSeverityColor, getSeverityLabel } from './severity';

/** The UTC time, or the date if it is not today. */
function formatTime(timestamp: number) {
  if (!timestamp) return '?';
  const [day, time] = new Date(timestamp).toISOString().split('T');
  const isToday = new Date().toISOString().startsWith(day);
  return isToday ? time.slice(0, 8) : `${day.slice(5)} ${time.slice(0, 5)}`;
}

/** Whether somebody has already done something about it. */
function getState(alert: Alert) {
  if (!alert.isEnabled) return 'Disabled';
  if (!alert.isAcknowledged) return '-';
  const { acknowledger } = alert;
  return acknowledger && acknowledger !== '-1' ? acknowledger : 'Yes';
}

export default function ActiveAlerts() {
  const { confirm, send } = useFeedback();
  const [alerts, dispatch] = React.useReducer(updateAlerts, {});
  const [showDisabled, setShowDisabled] = React.useState(true);
  const { menu, open, close } = useRowMenu<Alert>();

  // Several alerts arrive together, and all of them matter.
  useKeywordListener(['alerts.activeAlerts', 'alerts.alert'], dispatch);

  const current = useIsCurrent()(useKeyword('alerts.activeAlerts'));
  const sorted = sortAlerts(alerts);
  const shown = sorted.filter((alert) => showDisabled || alert.isEnabled);
  const numDisabled = sorted.filter((alert) => !alert.isEnabled).length;

  const alert = menu?.item;

  const handleAck = (item: Alert) => {
    close();
    void send(getAckCommand(item).command, { showFailure: true });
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
    await send(command, { showFailure: true });
  };

  return (
    <Panel
      title='Active alerts'
      note={
        sorted.length > 0 && (current ? sorted.length : `${sorted.length}, old`)
      }
      flush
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
            <TableCell>Severity</TableCell>
            <TableCell>Alert</TableCell>
            <TableCell>Since (UTC)</TableCell>
            <TableCell>Acknowledged</TableCell>
            <TableCell />
          </TableRow>
        </TableHead>
        <TableBody>
          {shown.map((item) => (
            <TableRow
              key={item.alertId}
              hover
              onContextMenu={(event) => open(event, item)}
              sx={{
                '& td': {
                  color:
                    item.isEnabled && current ? undefined : 'text.disabled',
                },
              }}
            >
              <TableCell>
                <StatusBadge
                  text={getSeverityLabel(item.severity)}
                  color={
                    item.isEnabled && current
                      ? getSeverityColor(item.severity)
                      : undefined
                  }
                />
              </TableCell>
              <TableCell sx={{ width: '100%', overflowWrap: 'anywhere' }}>
                <Box
                  component='span'
                  sx={{
                    textDecoration: item.isEnabled ? undefined : 'line-through',
                  }}
                >
                  {/* If it does not fit, continue it after a dot. */}
                  {item.alertId.split('.').map((part, index) => (
                    <React.Fragment key={index}>
                      {index > 0 && (
                        <>
                          .<wbr />
                        </>
                      )}
                      {part}
                    </React.Fragment>
                  ))}
                </Box>
                {item.value !== '?' && (
                  <Typography
                    variant='caption'
                    component='div'
                    color={
                      item.isEnabled && current ? 'textSecondary' : 'inherit'
                    }
                  >
                    {item.value}
                  </Typography>
                )}
              </TableCell>
              <TableCell sx={{ whiteSpace: 'nowrap' }}>
                {formatTime(item.timestamp)}
              </TableCell>
              <TableCell>{getState(item)}</TableCell>
              <TableCell align='right'>
                <HeaderIconButton
                  Icon={EllipsisVertical}
                  label={`Actions for ${item.alertId}`}
                  tooltip={false}
                  onClick={(event) => open(event, item)}
                />
              </TableCell>
            </TableRow>
          ))}
          {shown.length === 0 && (
            <TableRow>
              <TableCell
                colSpan={5}
                align='center'
                sx={{ py: 1.5, color: 'text.secondary' }}
              >
                {current ? 'No active alerts' : 'The alerts are not known'}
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
    </Panel>
  );
}
