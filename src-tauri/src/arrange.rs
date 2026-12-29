/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-29
 *  @Filename: arrange.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Arranges windows to use as much of a screen as possible, with the minimum overlap. It
//! does not depend on Tauri.
//!
//! The windows are placed one by one, each in the best of the positions next to the others.
//! The result depends on their order, so several are tried. If they do not fit with their
//! preferred sizes they are made smaller, and only if they do not fit with the minimum ones
//! they overlap. Finally, they grow to use the space that is left. Those that have to keep
//! their size only move.

/// The height of the top of a window, which is used to recognise it and to move it.
const HEADER: f64 = 40.0;
/// How much worse it is to hide the top of a window than the rest of it.
///
/// It is small so that a window is not moved only because of it.
const HEADER_WEIGHT: f64 = 1.0;
/// The cost of overlapping without being next to the top or bottom of the screen, as a
/// fraction of the area of the window. Otherwise a small difference in the overlap would
/// leave it at an arbitrary height.
const UNALIGNED_WEIGHT: f64 = 0.3;
/// A window can be lost behind another that covers more than this fraction of its top.
const MAX_COVERED: f64 = 0.85;
/// The cost of that, larger than that of any other overlap.
const LOST_COST: f64 = 1e8;
/// Between the minimum size, 0, and the preferred one, 1.
const SCALES: [f64; 5] = [1.0, 0.75, 0.5, 0.25, 0.0];
/// How much a window grows before it is the turn of the next one.
const GROW_STEP: f64 = 16.0;
/// Overlaps smaller than this are only rounding errors.
const TOLERANCE: f64 = 0.01;
/// The number of random orders tried, divided by the number of windows.
const ORDERS: usize = 300;

#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Size {
    pub width: f64,
    pub height: f64,
}

/// The sizes that a window can have. The maximum can be infinite.
#[derive(Clone, Copy, Debug)]
pub struct Limits {
    pub min: Size,
    pub preferred: Size,
    pub max: Size,
}

impl Limits {
    /// For a window that keeps its size.
    pub fn fixed(size: Size) -> Self {
        Self {
            min: size,
            preferred: size,
            max: size,
        }
    }
}

/// The position is relative to the top left corner of the screen.
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Rect {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

impl Rect {
    fn right(&self) -> f64 {
        self.x + self.width
    }

    fn bottom(&self) -> f64 {
        self.y + self.height
    }

    fn header(&self) -> Self {
        Self {
            height: self.height.min(HEADER),
            ..*self
        }
    }

    fn overlap(&self, other: &Self) -> f64 {
        let width = self.right().min(other.right()) - self.x.max(other.x);
        let height = self.bottom().min(other.bottom()) - self.y.max(other.y);
        if width <= TOLERANCE || height <= TOLERANCE {
            return 0.0;
        }
        width * height
    }

    /// How bad it is that two windows overlap. Any of them can be over the other.
    fn cost(&self, other: &Self) -> f64 {
        let overlap = self.overlap(other);
        if overlap == 0.0 {
            return 0.0;
        }
        overlap + self.header_cost(other) + other.header_cost(self)
    }

    /// The part of the cost for the top of the window, if the other one covers it.
    fn header_cost(&self, other: &Self) -> f64 {
        let header = self.header();
        let covered = header.overlap(other);
        let is_lost = covered > MAX_COVERED * header.width * header.height;
        HEADER_WEIGHT * covered + if is_lost { LOST_COST } else { 0.0 }
    }
}

/// Which position is chosen if several are as good.
#[derive(Clone, Copy)]
enum Direction {
    Rows,
    Columns,
}

/// Returns the position and size of each window. If `has_main` is set the first one is always
/// in the top left corner.
pub fn arrange(windows: &[Limits], screen: Size, has_main: bool) -> Vec<Rect> {
    if windows.is_empty() {
        return Vec::new();
    }

    let orders = get_orders(windows, has_main);
    let mut previous = Vec::new();
    for (width, height) in get_scales() {
        let sizes = get_sizes(windows, screen, width, height);
        // They do not change if the windows keep their sizes.
        if sizes == previous {
            continue;
        }
        previous.clone_from(&sizes);
        let area: f64 = sizes.iter().map(|size| size.width * size.height).sum();
        if area > screen.width * screen.height {
            continue;
        }
        let best = place_all(&sizes, &orders, screen, false)
            .map(|(_, mut rects)| {
                grow(&mut rects, windows, screen);
                let used: f64 = rects.iter().map(|rect| rect.width * rect.height).sum();
                (used, rects)
            })
            // The first one if several are as good, since those at the end are random.
            .reduce(|best, new| if new.0 > best.0 { new } else { best });
        if let Some((_, rects)) = best {
            return rects;
        }
    }

    let sizes = get_sizes(windows, screen, 0.0, 0.0);
    let best = place_all(&sizes, &orders, screen, true).min_by(|a, b| a.0.total_cmp(&b.0));
    let mut rects = best.map(|(_, rects)| rects).unwrap_or_default();
    grow(&mut rects, windows, screen);
    rects
}

/// The combinations of scales for the width and the height, the largest first.
fn get_scales() -> Vec<(f64, f64)> {
    let mut scales: Vec<_> = SCALES
        .iter()
        .flat_map(|width| SCALES.iter().map(|height| (*width, *height)))
        .collect();
    scales.sort_by(|a, b| (b.0 + b.1).total_cmp(&(a.0 + a.1)));
    scales
}

fn get_sizes(windows: &[Limits], screen: Size, width: f64, height: f64) -> Vec<Size> {
    let scale = |min: f64, preferred: f64, screen: f64, scale: f64| {
        let largest = preferred.min(screen).max(min);
        (min + (largest - min) * scale).floor().max(min)
    };
    windows
        .iter()
        .map(|Limits { min, preferred, .. }| Size {
            width: scale(min.width, preferred.width, screen.width, width),
            height: scale(
                min.height,
                preferred.height,
                screen.height,
                height,
            ),
        })
        .collect()
}

/// The orders in which the windows are placed. They are always the same for the same windows.
fn get_orders(windows: &[Limits], has_main: bool) -> Vec<Vec<usize>> {
    let first = usize::from(has_main);
    let sorted = |key: fn(&Size) -> f64| {
        let mut order: Vec<_> = (0..windows.len()).collect();
        order[first..]
            .sort_by(|a, b| key(&windows[*b].preferred).total_cmp(&key(&windows[*a].preferred)));
        order
    };
    let mut orders = vec![
        sorted(|size| size.width * size.height),
        sorted(|size| size.height),
        sorted(|size| size.width),
    ];

    let mut order = orders[0].clone();
    let mut seed: u32 = 1;
    for _ in 0..ORDERS / windows.len() {
        for index in (first + 1..order.len()).rev() {
            // A linear congruential generator, whose high bits are the best ones.
            seed = seed.wrapping_mul(1_664_525).wrapping_add(1_013_904_223);
            let other = first + (seed >> 16) as usize % (index + 1 - first);
            order.swap(index, other);
        }
        orders.push(order.clone());
    }
    orders
}

/// The arrangements for all the orders, with their costs. Those with overlaps are only
/// included if `can_overlap` is set.
fn place_all(
    sizes: &[Size],
    orders: &[Vec<usize>],
    screen: Size,
    can_overlap: bool,
) -> impl Iterator<Item = (f64, Vec<Rect>)> {
    orders
        .iter()
        .flat_map(|order| [Direction::Rows, Direction::Columns].map(|direction| (order, direction)))
        .filter_map(move |(order, direction)| place(sizes, order, screen, direction, can_overlap))
}

fn place(
    sizes: &[Size],
    order: &[usize],
    screen: Size,
    direction: Direction,
    can_overlap: bool,
) -> Option<(f64, Vec<Rect>)> {
    let mut placed: Vec<Rect> = Vec::with_capacity(sizes.len());
    let mut total = 0.0;
    for index in order {
        let Size { width, height } = sizes[*index];
        let horizontal = placed.iter().map(|rect| (rect.x, rect.width));
        let xs = get_positions(horizontal, width, screen.width, can_overlap);
        let vertical = placed.iter().map(|rect| (rect.y, rect.height));
        let ys = get_positions(vertical, height, screen.height, can_overlap);

        let last_y = (screen.height - height).max(0.0);

        let mut best: Option<(f64, Rect)> = None;
        let mut try_position = |x: f64, y: f64| {
            let limit = match best {
                Some((cost, _)) => cost,
                None if can_overlap => f64::MAX,
                // Anything without overlap is under it.
                None => TOLERANCE,
            };
            let rect = Rect {
                x,
                y,
                width,
                height,
            };
            let mut cost = 0.0;
            for other in &placed {
                cost += rect.cost(other);
                if cost >= limit {
                    return false;
                }
            }
            let is_aligned = y == 0.0 || y == last_y;
            if cost > 0.0 && !is_aligned {
                cost += UNALIGNED_WEIGHT * width * height;
                if cost >= limit {
                    return false;
                }
            }
            best = Some((cost, rect));
            cost == 0.0
        };
        // The first position without overlap is the best one.
        match direction {
            Direction::Rows => ys.iter().any(|y| xs.iter().any(|x| try_position(*x, *y))),
            Direction::Columns => xs.iter().any(|x| ys.iter().any(|y| try_position(*x, *y))),
        };
        let (cost, rect) = best?;
        total += cost;
        placed.push(rect);
    }

    let mut rects = vec![placed[0]; sizes.len()];
    for (index, rect) in order.iter().zip(placed) {
        rects[*index] = rect;
    }
    Some((total, rects))
}

/// The positions to try in one of the axes, sorted: the borders of the screen, and those next
/// to the windows already placed, which are given by their position and length.
fn get_positions(
    placed: impl Iterator<Item = (f64, f64)>,
    length: f64,
    screen: f64,
    can_overlap: bool,
) -> Vec<f64> {
    let last = (screen - length).max(0.0);
    let mut positions = vec![0.0, last];
    for (start, other) in placed {
        let end = start + other;
        positions.extend([start, end]);
        if can_overlap {
            // Also next to its other side, and in a cascade.
            positions.extend([start - length, end - length, start + HEADER]);
        }
    }
    positions.retain(|position| (0.0..=last).contains(position));
    positions.sort_by(f64::total_cmp);
    positions.dedup();
    positions
}

/// Makes the windows larger, a bit each time, while there is space next to them.
fn grow(rects: &mut [Rect], windows: &[Limits], screen: Size) {
    let mut is_changed = true;
    while is_changed {
        is_changed = false;
        for (index, limits) in windows.iter().enumerate() {
            let rect = rects[index];
            let max = limits.max.width.min(screen.width - rect.x);
            let step = GROW_STEP.min((max - rect.width).floor());
            is_changed |= grow_side(rects, index, step, |rect| {
                (&mut rect.x, &mut rect.width)
            });
            let max = limits.max.height.min(screen.height - rect.y);
            let step = GROW_STEP.min((max - rect.height).floor());
            is_changed |= grow_side(rects, index, step, |rect| {
                (&mut rect.y, &mut rect.height)
            });
        }
    }
}

/// Moves the right or bottom side of a window up to `step`, without overlapping more of the
/// others. `axis` returns the position and the length to change.
fn grow_side(
    rects: &mut [Rect],
    index: usize,
    step: f64,
    axis: fn(&mut Rect) -> (&mut f64, &mut f64),
) -> bool {
    if step < 1.0 {
        return false;
    }

    // The part that is added.
    let mut added = rects[index];
    let (start, length) = axis(&mut added);
    *start += *length;
    *length = step;
    let side = *start;

    let mut space = step;
    for (other, rect) in rects.iter().enumerate() {
        if other != index && added.overlap(rect) > 0.0 {
            let mut rect = *rect;
            space = space.min(*axis(&mut rect).0 - side);
        }
    }
    if space < 1.0 {
        return false;
    }
    *axis(&mut rects[index]).1 += space.floor();
    true
}

#[cfg(test)]
mod tests {
    use super::*;

    const LAPTOP: Size = size(1512.0, 944.0);
    const DESKTOP: Size = size(2560.0, 1415.0);
    const INFINITE: f64 = f64::INFINITY;

    const MAIN: Limits = limits((720.0, 524.0), (820.0, 524.0), (900.0, 700.0));
    const LOG: Limits = limits(
        (540.0, 400.0),
        (800.0, 600.0),
        (INFINITE, INFINITE),
    );
    const HAL: Limits = limits((780.0, 400.0), (780.0, 700.0), (860.0, 800.0));
    const GUIDER: Limits = limits(
        (900.0, 600.0),
        (920.0, 975.0),
        (INFINITE, INFINITE),
    );
    const FPS: Limits = limits((760.0, 520.0), (940.0, 710.0), (1400.0, INFINITE));
    const LAMPS: Limits = limits((430.0, 370.0), (430.0, 370.0), (430.0, 370.0));
    const STATUS: Limits = limits((720.0, 400.0), (950.0, 650.0), (1200.0, 650.0));

    const fn size(width: f64, height: f64) -> Size {
        Size { width, height }
    }

    const fn limits(min: (f64, f64), preferred: (f64, f64), max: (f64, f64)) -> Limits {
        Limits {
            min: size(min.0, min.1),
            preferred: size(preferred.0, preferred.1),
            max: size(max.0, max.1),
        }
    }

    /// Checks what is always true, and returns the overlap between all the windows.
    fn check(windows: &[Limits], rects: &[Rect], screen: Size) -> f64 {
        assert_eq!(windows.len(), rects.len());
        let mut overlap = 0.0;
        for (index, (limits, rect)) in windows.iter().zip(rects).enumerate() {
            assert!(rect.x >= 0.0 && rect.y >= 0.0, "{rect:?}");
            assert!(
                rect.right() <= screen.width.max(limits.min.width),
                "{rect:?}"
            );
            assert!(
                rect.bottom() <= screen.height.max(limits.min.height),
                "{rect:?}"
            );
            assert!(
                (limits.min.width..=limits.max.width).contains(&rect.width),
                "{rect:?}"
            );
            assert!(
                (limits.min.height..=limits.max.height).contains(&rect.height),
                "{rect:?}"
            );
            for other in &rects[index + 1..] {
                overlap += rect.overlap(other);
            }
        }
        overlap
    }

    fn used(rects: &[Rect], screen: Size) -> f64 {
        let area: f64 = rects.iter().map(|rect| rect.width * rect.height).sum();
        area / (screen.width * screen.height)
    }

    #[test]
    fn nothing_to_arrange() {
        assert_eq!(arrange(&[], LAPTOP, false), []);
    }

    #[test]
    fn a_single_window_grows_to_its_maximum() {
        let rects = arrange(&[MAIN], LAPTOP, true);
        check(&[MAIN], &rects, LAPTOP);
        assert_eq!((rects[0].width, rects[0].height), (900.0, 700.0));
        let rects = arrange(&[LOG], LAPTOP, false);
        assert_eq!(used(&rects, LAPTOP), 1.0);
    }

    #[test]
    fn windows_that_fit_do_not_overlap() {
        for (windows, screen) in [
            (vec![MAIN, LOG], LAPTOP),
            (vec![MAIN, LOG, LAMPS], LAPTOP),
            (vec![MAIN, LOG, HAL, GUIDER], DESKTOP),
            (vec![MAIN, LOG, HAL, GUIDER, STATUS], DESKTOP),
        ] {
            let rects = arrange(&windows, screen, true);
            assert_eq!(check(&windows, &rects, screen), 0.0, "{rects:?}");
            assert_eq!((rects[0].x, rects[0].y), (0.0, 0.0));
            assert!(used(&rects, screen) > 0.8, "{rects:?}");
        }
    }

    #[test]
    fn windows_can_keep_their_sizes() {
        let sizes = [
            size(820.5, 524.0),
            size(800.0, 600.0),
            size(780.0, 700.5),
            size(920.0, 800.0),
        ];
        let windows = sizes.map(Limits::fixed);
        for (screen, can_fit) in [(DESKTOP, true), (LAPTOP, false)] {
            let rects = arrange(&windows, screen, true);
            assert_eq!(check(&windows, &rects, screen) == 0.0, can_fit);
            assert_eq!((rects[0].x, rects[0].y), (0.0, 0.0));
            for (rect, size) in rects.iter().zip(sizes) {
                assert_eq!(
                    (rect.width, rect.height),
                    (size.width, size.height)
                );
            }
        }
    }

    #[test]
    fn windows_that_do_not_fit_can_be_recognised() {
        let windows = [MAIN, LOG, HAL, GUIDER, FPS, LAMPS, STATUS];
        let rects = arrange(&windows, LAPTOP, true);
        assert!(check(&windows, &rects, LAPTOP) > 0.0);
        assert_eq!((rects[0].x, rects[0].y), (0.0, 0.0));
        for (index, rect) in rects.iter().enumerate() {
            for (other_index, other) in rects.iter().enumerate() {
                // No matter which one is over the others, part of the top is visible.
                let header = rect.header();
                assert!(
                    index == other_index
                        || header.overlap(other) <= MAX_COVERED * header.width * header.height,
                    "{rects:?}"
                );
            }
        }
    }

    #[test]
    fn windows_that_overlap_are_aligned_with_the_screen() {
        let screen = size(1800.0, 1130.0);
        let sizes = [
            size(720.0, 524.0),
            size(800.0, 876.0),
            size(779.0, 692.0),
            size(1091.0, 710.0),
            size(819.0, 599.0),
            size(779.0, 863.0),
        ];
        // With 5 and 6 windows they do not fit.
        for count in 5..=sizes.len() {
            let windows: Vec<_> = sizes[..count].iter().copied().map(Limits::fixed).collect();
            let rects = arrange(&windows, screen, true);
            assert!(check(&windows, &rects, screen) > 0.0);
            for rect in &rects {
                assert!(
                    rect.y == 0.0 || rect.bottom() == screen.height,
                    "{rects:?}"
                );
            }
        }
    }

    #[test]
    fn it_is_always_the_same() {
        let windows = [MAIN, LOG, LOG, GUIDER, FPS];
        assert_eq!(
            arrange(&windows, DESKTOP, true),
            arrange(&windows, DESKTOP, true)
        );
    }

    #[test]
    fn windows_larger_than_the_screen() {
        let screen = size(800.0, 500.0);
        let windows = [MAIN, GUIDER];
        let rects = arrange(&windows, screen, true);
        check(&windows, &rects, screen);
        assert_eq!((rects[1].width, rects[1].height), (900.0, 600.0));
        assert_eq!((rects[1].x, rects[1].y), (0.0, 0.0));
    }

    #[test]
    fn many_windows() {
        let windows: Vec<_> = [MAIN, LOG, HAL, GUIDER, FPS, LAMPS, STATUS]
            .into_iter()
            .cycle()
            .take(40)
            .collect();
        let rects = arrange(&windows, DESKTOP, true);
        check(&windows, &rects, DESKTOP);
    }

    #[test]
    fn grows_until_the_next_window() {
        let mut rects = [
            Rect {
                x: 0.0,
                y: 0.0,
                width: 100.0,
                height: 100.0,
            },
            Rect {
                x: 150.0,
                y: 50.0,
                width: 100.0,
                height: 100.0,
            },
        ];
        let fixed = limits((100.0, 100.0), (100.0, 100.0), (100.0, 100.0));
        let free = limits((100.0, 100.0), (100.0, 100.0), (INFINITE, 100.0));
        grow(&mut rects, &[free, fixed], size(500.0, 500.0));
        assert_eq!(rects[0].width, 150.0);
        assert_eq!(rects[1].width, 100.0);
    }
}
