/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: follow.test.ts
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vite-plus/test';
import Follower from './Viewports/follow';

/** Like an element in the browser, limits the position to the content. */
class Scroller {
  scrollHeight = 1000;

  clientHeight = 200;

  private top = 0;

  get scrollTop() {
    return this.top;
  }

  set scrollTop(value: number) {
    const max = Math.max(0, this.scrollHeight - this.clientHeight);
    this.top = Math.min(Math.max(0, value), max);
  }

  get gap() {
    return this.scrollHeight - this.clientHeight - this.scrollTop;
  }
}

describe('Follower', () => {
  let scroller: Scroller;
  let follower: Follower;

  const scrollBy = (delta: number) => {
    scroller.scrollTop += delta;
    follower.update();
  };
  const grow = (pixels: number) => {
    scroller.scrollHeight += pixels;
    follower.keepAtBottom();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    scroller = new Scroller();
    follower = new Follower();
    follower.attach(scroller);
    follower.keepAtBottom();
    vi.advanceTimersByTime(1000);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('stays at the bottom when messages arrive or the window changes', () => {
    grow(5000);
    expect(scroller.gap).toBe(0);
    scroller.clientHeight = 100;
    follower.keepAtBottom();
    expect(scroller.gap).toBe(0);
  });

  it('continues if the browser reports the scroll after the content grows', () => {
    scroller.scrollHeight += 500;
    follower.update();
    expect(follower.following).toBe(true);
  });

  it('stops when the user scrolls up, even if only a bit', () => {
    follower.onInput();
    scrollBy(-20);
    grow(100);
    expect(scroller.scrollTop).toBe(780);
  });

  it('stops if the user scrolls just before a message arrives', () => {
    follower.onInput();
    // There has not been a scroll event yet.
    scroller.scrollTop -= 60;
    grow(100);
    expect(follower.following).toBe(false);
  });

  it('stops if it scrolls without a known reason', () => {
    scrollBy(-300);
    expect(follower.following).toBe(false);
  });

  it('continues if the list moves while it measures the messages', () => {
    grow(100);
    scrollBy(-50);
    expect(follower.following).toBe(true);
    grow(1);
    expect(scroller.gap).toBe(0);
  });

  it('continues if the content is shorter', () => {
    scroller.scrollHeight = 600;
    scroller.scrollTop = 390;
    follower.update();
    expect(follower.following).toBe(true);
  });

  it('follows again at the bottom, or when asked', () => {
    follower.onInput();
    scrollBy(-300);
    scrollBy(300);
    expect(follower.following).toBe(true);

    follower.onInput();
    scrollBy(-300);
    follower.gotoBottom();
    grow(100);
    expect(scroller.gap).toBe(0);
  });
});
