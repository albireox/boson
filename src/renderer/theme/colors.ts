/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: colors.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

export type Mode = 'light' | 'dark';

export interface Colors {
  background: string;
  /** Cards, menus, and dialogs. */
  surface: string;
  /** Elements under the pointer, or selected. */
  highlight: string;
  border: string;
  text: string;
  textMuted: string;
  /** Disabled elements, and the debug messages in the log. */
  textFaint: string;
  error: string;
  warning: string;
  success: string;
  info: string;
  /** A camera that is being read. It must not look like a warning. */
  reading: string;
  /** The lines of the BOSS cameras in the plots, which are not the state of anything. */
  redCamera: string;
  blueCamera: string;
  /** The bubbles of the messages of the user in the chat, and their text. */
  ownMessage: string;
  ownMessageText: string;
  /**
   * The lines of the six guide cameras in the plots. The order is important, since those
   * next to each other can also be told apart with colour blindness.
   */
  guideCameras: string[];
}

/**
 * All the colours of the default theme. The interface is grey, and colours are only used
 * for the state of something. The rest of the themes are in `themes.ts`.
 */
export const DEFAULT: Record<Mode, Colors> = {
  dark: {
    background: '#151515',
    surface: '#1D1D1D',
    highlight: '#2B2B2B',
    border: '#3F3F3F',
    text: '#E8E8E8',
    textMuted: '#9A9A9A',
    textFaint: '#7A7A7A',
    error: '#F0605D',
    warning: '#E5A93C',
    success: '#4CC47A',
    info: '#6CA8F0',
    reading: '#F2E750',
    redCamera: '#D55181',
    blueCamera: '#3987E5',
    ownMessage: '#2461AD',
    ownMessageText: '#FFFFFF',
    guideCameras: [
      '#338CED',
      '#E76624',
      '#00A888',
      '#D28E05',
      '#E24D8B',
      '#0AAC23',
    ],
  },
  light: {
    background: '#FAFAFA',
    surface: '#FFFFFF',
    highlight: '#ECECEC',
    border: '#D2D2D2',
    text: '#1C1C1C',
    textMuted: '#666666',
    textFaint: '#8A8A8A',
    error: '#C62828',
    warning: '#8F5600',
    success: '#1B7A3D',
    info: '#1F63B5',
    reading: '#B8A000',
    redCamera: '#C23A72',
    blueCamera: '#2A78D6',
    ownMessage: '#1F6BCB',
    ownMessageText: '#FFFFFF',
    guideCameras: [
      '#257DE0',
      '#F47230',
      '#00B894',
      '#F2A600',
      '#EE7FAC',
      '#008A17',
    ],
  },
};
