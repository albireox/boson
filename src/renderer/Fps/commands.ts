/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2027-01-01
 *  @Filename: commands.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// The commands that update the values in the window. None of them changes anything.

/**
 * Ask the cameras for their status, and jaeger for the power, since those without it do not
 * reply. Without the category the first one would also ask the FVC.
 */
export const GFA_STATUS_COMMANDS = [
  'fliswarm talk -c gfa status',
  'jaeger ieb status',
] as const;

/**
 * Report the power and the temperature of the IEB of the FVC, and whether its NUC responds.
 * The second one is for all the NUCs, since `fliswarm status` cannot select one.
 */
export const FVC_STATUS_COMMANDS = [
  'jaeger fvc status',
  'fliswarm status',
] as const;

/**
 * Update everything. `jaeger status` reports all the positioners and the values of the IEB,
 * which include the power of the GFAs, and the second one the status of the GFAs and the FVC.
 */
export const STATUS_COMMANDS = [
  'jaeger status',
  'fliswarm talk status',
  ...FVC_STATUS_COMMANDS,
] as const;
