/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: Follower.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

// Decides when the log stays at the bottom as new messages arrive.

/** The part of a scrollable element that matters. */
export type ScrollPosition = Pick<
  HTMLElement,
  'scrollTop' | 'scrollHeight' | 'clientHeight'
>;

/** In pixels. Less than one line. */
const THRESHOLD = 5;

/**
 * For how long after a change the list may move by itself, while it measures the new
 * messages, and for how long an action of the user can cause scrolling, in milliseconds.
 */
const SETTLE_TIME = 250;
const INPUT_TIME = 500;

/**
 * Follows the end of a scrollable element until the user scrolls up, and again when they
 * go back to the bottom. New messages, or changes in the size of the window or of the
 * messages, can move the bottom away, but do not stop it.
 */
export default class Follower {
  following = true;

  private element: ScrollPosition | null = null;

  private top = 0;

  private height = 0;

  private lastChange = -Infinity;

  private lastInput = -Infinity;

  attach(element: ScrollPosition | null) {
    this.element = element;
    this.top = element?.scrollTop ?? 0;
    this.height = element?.scrollHeight ?? 0;
  }

  /** Call it when the user does something that can scroll the element. */
  onInput = () => {
    this.lastInput = performance.now();
  };

  /** Call it when the element scrolls. */
  update = () => {
    if (!this.element) return;
    const { scrollTop, scrollHeight, clientHeight } = this.element;

    if (scrollHeight - clientHeight - scrollTop <= THRESHOLD) {
      this.following = true;
    } else if (
      scrollTop < this.top &&
      // Otherwise the browser may have moved it because the content is shorter.
      scrollHeight >= this.height &&
      this.isUserScrolling()
    ) {
      this.following = false;
    }
    this.top = scrollTop;
    this.height = scrollHeight;
  };

  /** Call it when the size of the element or its content changes. */
  keepAtBottom = () => {
    // The user may have scrolled without `update` having been called yet.
    this.update();
    this.lastChange = performance.now();
    if (this.following) this.gotoBottom();
  };

  gotoBottom = () => {
    this.following = true;
    this.lastChange = performance.now();
    this.lastInput = -Infinity;
    if (!this.element) return;
    // The browser limits it to the maximum.
    this.element.scrollTop = this.element.scrollHeight;
    this.top = this.element.scrollTop;
    this.height = this.element.scrollHeight;
  };

  /**
   * Not all the ways of scrolling can be detected (for example, with the scroll bar), so
   * if nothing has changed we assume that it was the user.
   */
  private isUserScrolling() {
    const now = performance.now();
    return (
      now - this.lastInput < INPUT_TIME || now - this.lastChange > SETTLE_TIME
    );
  }
}
