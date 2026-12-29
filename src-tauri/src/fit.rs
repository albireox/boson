/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: fit.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! Height of the windows whose contents have a height of their own. It does not depend
//! on Tauri.

/// Heights that differ by less than this are the same. The height of the contents is an
/// integer, but that of the window can be rounded to the pixels of the screen.
const TOLERANCE: f64 = 0.75;

/// Decides the height of a window so that it is never taller than its contents. When the
/// contents change, the window follows them if it was showing all of them, and keeps the
/// height selected by the user otherwise.
#[derive(Debug)]
pub struct Fit {
    /// The height needed to show all the contents. Not known until the page is ready.
    content: Option<f64>,
    /// The height selected by the user, or `None` to show all the contents.
    wanted: Option<f64>,
    /// Whether the user cannot select a height, so that it always shows all the contents.
    is_fixed: bool,
    /// The height after the last change.
    settled: f64,
    /// The minimum height of the contents since then.
    lowest: f64,
    /// The last height that was replaced, and the new one, until it is applied.
    pending: Option<(f64, f64)>,
}

impl Fit {
    /// `is_user_height` is false if the height is only the default one.
    pub fn new(height: f64, is_user_height: bool) -> Self {
        Self {
            content: None,
            wanted: is_user_height.then_some(height),
            is_fixed: false,
            settled: height,
            lowest: f64::MAX,
            pending: None,
        }
    }

    /// For a window that always follows its contents. `height` is only the initial one.
    pub fn fixed(height: f64) -> Self {
        Self {
            is_fixed: true,
            ..Self::new(height, false)
        }
    }

    /// Whether the user cannot change the height, since all the contents are visible. It is
    /// false until the window has its new height, and if it does not fit in the screen.
    pub fn is_locked(&self) -> bool {
        self.is_fixed
            && self.pending.is_none()
            && self.content.is_some_and(|max| is_same(self.settled, max))
    }

    /// Sets the height of the contents, and returns whether it has changed.
    pub fn set_content(&mut self, height: f64) -> bool {
        self.lowest = self.lowest.min(height);
        self.content.replace(height) != Some(height)
    }

    /// Shows all the contents, and follows them, instead of the height selected by the user.
    pub fn show_all(&mut self) {
        self.wanted = None;
    }

    /// Sets the height selected by the user, as if they had resized the window to it. If all
    /// the contents are visible the window still follows them.
    pub fn select(&mut self, height: f64) {
        if !self.is_fixed && self.content.is_some() {
            self.wanted = Some(height);
        }
    }

    /// The maximum height, if it is known.
    pub fn max(&self) -> Option<f64> {
        self.content
    }

    /// The height to restore the next time that the window is opened.
    pub fn height_to_save(&self, height: f64) -> f64 {
        match self.content {
            Some(_) => self.wanted.unwrap_or(height),
            // Without the height of the contents `wanted` is only the initial height, since
            // `settle` does not update it.
            None => height,
        }
    }

    /// Must be called when the size of the window or of the contents have changed, and
    /// the user is not changing them any more. `limit` is the maximum height that fits in
    /// the screen. Returns the new height, if it has to change.
    pub fn settle(&mut self, height: f64, limit: f64) -> Option<f64> {
        let max = self.content?;
        // The new maximum may have not been applied yet.
        let current = height.min(max);

        // The height can go back while the user is still changing the width.
        let is_reverted = self
            .pending
            .is_some_and(|(previous, _)| is_same(previous, current));

        // The contents can become shorter, and the window with them, and then taller again.
        let shortest = self.settled.min(self.lowest) - TOLERANCE;
        let tallest = match self.wanted {
            // It can be taller while the user changes the width.
            None => f64::MAX,
            Some(_) => self.settled.min(max) + TOLERANCE,
        };
        let is_changed_by_user =
            !self.is_fixed && !is_reverted && !(shortest..=tallest).contains(&current);
        if is_changed_by_user {
            self.wanted = Some(current);
        }
        if self.wanted.is_some_and(|wanted| is_same(wanted, max)) {
            self.wanted = None;
        }

        // Do not make it shorter if the user has moved part of it out of the screen.
        let target = self.wanted.unwrap_or(max).min(max).min(limit.max(current));
        self.settled = target;
        self.lowest = max;

        if is_same(target, height) {
            self.pending = None;
            return None;
        }
        // Some window managers do not allow changes. Do not insist.
        let change = (current, target);
        if self.pending.replace(change) == Some(change) {
            return None;
        }
        Some(target)
    }
}

fn is_same(a: f64, b: f64) -> bool {
    (a - b).abs() <= TOLERANCE
}

#[cfg(test)]
mod tests {
    use super::*;

    const SCREEN: f64 = 1000.0;

    /// A window in which the changes are applied immediately.
    struct Window {
        fit: Fit,
        height: f64,
    }

    impl Window {
        fn new(height: f64, is_user_height: bool) -> Self {
            Self {
                fit: Fit::new(height, is_user_height),
                height,
            }
        }

        fn settle(&mut self) -> f64 {
            if let Some(height) = self.fit.settle(self.height, SCREEN) {
                self.height = height;
                assert_eq!(self.fit.settle(height, SCREEN), None);
            }
            self.height
        }

        fn set_content(&mut self, height: f64) -> f64 {
            self.fit.set_content(height);
            self.height = self.height.min(height);
            self.settle()
        }

        fn resize(&mut self, height: f64) -> f64 {
            self.height = height.min(self.fit.max().unwrap_or(f64::MAX));
            self.settle()
        }
    }

    #[test]
    fn unknown_content() {
        let mut window = Window::new(500.0, false);
        assert_eq!(window.resize(700.0), 700.0);
        assert_eq!(window.fit.max(), None);
        assert_eq!(window.fit.height_to_save(700.0), 700.0);
    }

    #[test]
    fn saves_the_changes_of_a_restored_height_if_the_content_is_unknown() {
        let mut window = Window::new(900.0, true);
        assert_eq!(window.fit.height_to_save(900.0), 900.0);
        assert_eq!(window.resize(600.0), 600.0);
        assert_eq!(window.fit.height_to_save(600.0), 600.0);
    }

    #[test]
    fn default_height_fits_the_content() {
        assert_eq!(
            Window::new(500.0, false).set_content(700.0),
            700.0
        );
        assert_eq!(
            Window::new(500.0, false).set_content(300.0),
            300.0
        );
    }

    #[test]
    fn follows_the_content() {
        let mut window = Window::new(500.0, false);
        window.set_content(500.0);
        assert_eq!(window.set_content(300.0), 300.0);
        assert_eq!(window.set_content(650.0), 650.0);
    }

    #[test]
    fn keeps_the_height_of_the_user() {
        let mut window = Window::new(500.0, false);
        window.set_content(800.0);
        assert_eq!(window.resize(600.0), 600.0);
        assert_eq!(window.set_content(900.0), 600.0);
        // It is only shorter while there is not enough to show.
        assert_eq!(window.set_content(400.0), 400.0);
        assert_eq!(window.fit.height_to_save(400.0), 600.0);
        assert_eq!(window.set_content(900.0), 600.0);
    }

    #[test]
    fn restores_the_height_of_the_user() {
        // The contents are shorter until the keywords arrive.
        let mut window = Window::new(600.0, true);
        assert_eq!(window.set_content(400.0), 400.0);
        assert_eq!(window.set_content(900.0), 600.0);
        assert_eq!(window.resize(700.0), 700.0);
    }

    #[test]
    fn follows_again_after_showing_everything() {
        let mut window = Window::new(500.0, true);
        window.set_content(800.0);
        assert_eq!(window.resize(2000.0), 800.0);
        assert_eq!(window.set_content(900.0), 900.0);
    }

    #[test]
    fn shows_all_when_requested() {
        // Shorter than the contents, or taller because they were different when it was saved.
        for height in [500.0, 660.0] {
            let mut window = Window::new(height, true);
            window.set_content(640.0);
            window.fit.show_all();
            assert_eq!(window.set_content(900.0), 900.0);
            assert_eq!(window.fit.height_to_save(900.0), 900.0);
            // It still follows them when the section is closed.
            assert_eq!(window.set_content(640.0), 640.0);
            // The user can choose another height.
            assert_eq!(window.resize(550.0), 550.0);
            assert_eq!(window.set_content(900.0), 550.0);
        }
    }

    #[test]
    fn keeps_the_selected_height_if_the_contents_change_with_the_width() {
        let mut window = Window::new(800.0, false);
        window.set_content(800.0);
        window.fit.select(800.0);
        assert_eq!(window.set_content(900.0), 800.0);
        assert_eq!(window.set_content(700.0), 700.0);

        // It has no effect if the window always shows everything.
        let mut fit = Fit::fixed(300.0);
        fit.set_content(400.0);
        fit.select(300.0);
        assert_eq!(fit.settle(300.0, SCREEN), Some(400.0));
    }

    #[test]
    fn fixed_windows_always_follow_the_content() {
        let mut window = Window {
            fit: Fit::fixed(450.0),
            height: 450.0,
        };
        assert!(!window.fit.is_locked());
        for height in [300.0, 700.0, 250.0] {
            window.fit.set_content(height);
            assert!(!window.fit.is_locked());
            assert_eq!(window.set_content(height), height);
            assert!(window.fit.is_locked());
            assert_eq!(window.fit.height_to_save(height), height);
        }
        // Some window managers can ignore the limits.
        assert_eq!(window.resize(200.0), 250.0);

        // The user can make it taller after moving it up.
        assert_eq!(window.set_content(1400.0), SCREEN);
        assert!(!window.fit.is_locked());
        assert_eq!(window.resize(1200.0), 1200.0);
        assert_eq!(window.set_content(600.0), 600.0);
        assert!(window.fit.is_locked());
    }

    #[test]
    fn fixed_windows_are_not_locked_until_they_have_the_new_height() {
        let mut fit = Fit::fixed(300.0);
        fit.set_content(700.0);
        assert_eq!(fit.settle(300.0, SCREEN), Some(700.0));
        assert!(!fit.is_locked());
        assert_eq!(fit.settle(700.0, SCREEN), None);
        assert!(fit.is_locked());
    }

    #[test]
    fn does_not_grow_out_of_the_screen() {
        let mut window = Window::new(500.0, false);
        assert_eq!(window.set_content(1400.0), SCREEN);
        // It still follows the contents.
        assert_eq!(window.set_content(700.0), 700.0);
        assert_eq!(window.set_content(1400.0), SCREEN);
        // The user can.
        assert_eq!(window.resize(1200.0), 1200.0);
    }

    #[test]
    fn grows_with_the_width() {
        let mut window = Window::new(800.0, false);
        window.set_content(800.0);
        // The user stops for a moment while changing the width, and then the height goes
        // back to the one before the change.
        window.fit.set_content(850.0);
        assert_eq!(window.fit.settle(800.0, SCREEN), Some(850.0));
        window.fit.set_content(900.0);
        assert_eq!(window.fit.settle(800.0, SCREEN), Some(900.0));
        assert_eq!(window.fit.settle(900.0, SCREEN), None);
    }

    #[test]
    fn narrower_and_wider_without_stopping() {
        for (height, is_user_height, expected) in [(800.0, false, 900.0), (800.0, true, 800.0)] {
            let mut window = Window::new(height, is_user_height);
            window.set_content(850.0);
            window.fit.set_content(600.0);
            window.fit.set_content(900.0);
            assert_eq!(window.resize(600.0), expected);
        }
    }

    #[test]
    fn does_not_insist() {
        let mut fit = Fit::new(500.0, false);
        fit.set_content(700.0);
        assert_eq!(fit.settle(500.0, SCREEN), Some(700.0));
        assert_eq!(fit.settle(500.0, SCREEN), None);
    }

    #[test]
    fn maximum_not_applied_yet() {
        let mut window = Window::new(600.0, true);
        window.fit.set_content(400.0);
        assert_eq!(window.fit.settle(600.0, SCREEN), Some(400.0));
        assert_eq!(window.fit.height_to_save(400.0), 600.0);
    }

    #[test]
    fn content_changes() {
        let mut fit = Fit::new(500.0, false);
        assert!(fit.set_content(700.0));
        assert!(!fit.set_content(700.0));
    }
}
