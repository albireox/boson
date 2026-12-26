/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: ApoBoss.tsx
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import { Field, Panel, Value } from 'renderer/components';
import { useIsCurrent, useKeywords } from 'renderer/hooks';
import CollimatorPanel from './CollimatorPanel';
import Columns from './Columns';
import {
  ENVIRONMENT_KEYWORDS,
  getProblems,
  getProblemSeverity,
  getReadings,
} from './environment';
import EnvironmentPanel from './EnvironmentPanel';
import ExposureState from './ExposureState';
import {
  getHartmannState,
  getMotorPosition,
  getMotorStatus,
  getShutterState,
} from './status';

function Spectrograph() {
  const keywords = useKeywords(['boss.shutterStatus', 'boss.screenStatus']);
  const isCurrent = useIsCurrent();

  const shutter = keywords['boss.shutterStatus'];
  const screen = keywords['boss.screenStatus'];
  const shutterState = getShutterState(shutter?.values[0]);
  const hartmannState = getHartmannState(screen?.values[0]);

  return (
    <Panel title='Spectrograph 1'>
      <Field label='Shutter'>
        <Value current={isCurrent(shutter)} severity={shutterState.severity}>
          {shutterState.label}
        </Value>
      </Field>
      <Field label='Hartmann'>
        <Value current={isCurrent(screen)} severity={hartmannState.severity}>
          {hartmannState.label}
        </Value>
      </Field>
    </Panel>
  );
}

function Collimator() {
  const keywords = useKeywords(['boss.motorPosition', 'boss.motorStatus']);
  const isCurrent = useIsCurrent();

  const positions = keywords['boss.motorPosition'];
  const statuses = keywords['boss.motorStatus'];

  return (
    <CollimatorPanel
      unit='steps'
      rows={['A', 'B', 'C'].map((name, index) => ({
        name,
        position: getMotorPosition(positions?.values[index]),
        isPositionCurrent: isCurrent(positions),
        status: getMotorStatus(statuses?.values[index]),
        isStatusCurrent: isCurrent(statuses),
      }))}
    />
  );
}

function Environment() {
  const keywords = useKeywords(ENVIRONMENT_KEYWORDS);
  const isCurrent = useIsCurrent();
  const check = keywords['boss.camCheck'];
  const problems = isCurrent(check) ? getProblems(check) : undefined;

  return (
    <EnvironmentPanel
      readings={getReadings(keywords)}
      problems={problems}
      isError={problems?.some((name) => getProblemSeverity(name) === 'error')}
    />
  );
}

/** The BOSS spectrograph at APO, from the keywords of `boss`. */
export default function ApoBoss() {
  return (
    <Columns
      alignLast
      first={
        <>
          <ExposureState />
          <Spectrograph />
        </>
      }
      second={
        <>
          <Environment />
          <Collimator />
        </>
      }
    />
  );
}
