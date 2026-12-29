/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-24
 *  @Filename: mod.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! External scripts, written by the observers.
//!
//! Each one is a directory with a manifest (`manifest.json`) and a JavaScript file
//! (`index.js`), which is loaded in a window of its own, `script-<id>`. The ID is the name
//! of the directory. See `packages/boson-script`.
//!
//! There can also be repositories with several scripts, such as
//! [boson-scripts](https://github.com/sdss/boson-scripts), which has those that have been
//! built in `dist/<id>`.
//!
//! The windows of the scripts can only call the functions in `capabilities/scripts.json`,
//! and `policy` decides which commands they can send.

mod policy;
mod settings;

use std::collections::{BTreeMap, HashSet};
use std::fs;
use std::path::{Component, Path, PathBuf};

use anyhow::{Context, Result, ensure};
pub use policy::Permission;
use serde::{Deserialize, Serialize};
use serde_json::Value;
pub use settings::ScriptSettings;
use settings::Settings;
use tauri::http::{Response, StatusCode, header};
use tauri::{Manager, UriSchemeContext, Wry};

/// The protocol used to load the files. It is also in the content security policy.
pub const PROTOCOL: &str = "boson-script";
/// The version of the interface between boson and the scripts.
const API_VERSION: u32 = 1;
const LABEL_PREFIX: &str = "script-";
const MANIFEST: &str = "manifest.json";
/// Where a repository has the scripts that have been built.
const BUILT: &str = "dist";

#[derive(Clone, Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Manifest {
    pub name: String,
    /// The submenu in which it is shown. Without one it is directly in the menu.
    #[serde(default)]
    pub group: String,
    /// All of them if it is empty.
    #[serde(default)]
    pub observatories: Vec<String>,
    /// The actors to which it can send commands.
    #[serde(default)]
    pub actors: Vec<String>,
    #[serde(default)]
    pub permissions: Vec<Permission>,
    /// What the user can change in the preferences.
    #[serde(default)]
    settings: Settings,
    /// The size of the window, as in `defaults.json`.
    #[serde(default)]
    pub window: Value,
}

impl Manifest {
    fn parse(contents: &str) -> Result<Self> {
        // The rest of the format can be different in other versions.
        #[derive(Deserialize)]
        #[serde(rename_all = "camelCase")]
        struct Version {
            api_version: u32,
        }
        let Version { api_version } = serde_json::from_str(contents)?;
        ensure!(
            api_version == API_VERSION,
            "the script needs version {api_version} of the interface, and this boson has {API_VERSION}"
        );
        let manifest: Self = serde_json::from_str(contents)?;
        settings::validate(&manifest.settings)?;
        Ok(manifest)
    }

    pub fn is_for(&self, observatory: &str) -> bool {
        self.observatories.is_empty()
            || self
                .observatories
                .iter()
                .any(|name| name.eq_ignore_ascii_case(observatory))
    }

    #[cfg(test)]
    fn example() -> Self {
        Self::parse(r#"{ "apiVersion": 1, "name": "Example" }"#).unwrap()
    }
}

/// What the window of a script needs to know about it.
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ScriptInfo {
    name: String,
    observatories: Vec<String>,
    settings: Settings,
    /// The address of the code.
    url: String,
}

/// A script in the menu.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct MenuEntry {
    /// The label of its window.
    pub label: String,
    pub name: String,
    /// Empty if it is not in a submenu.
    group: String,
}

/// Separates the scripts that are directly in the menu from those in each submenu, which
/// are sorted by name. The case of the names of the groups does not matter, since they are
/// written in several manifests.
pub fn group(entries: Vec<MenuEntry>) -> (Vec<MenuEntry>, Vec<(String, Vec<MenuEntry>)>) {
    let (grouped, others): (Vec<_>, Vec<_>) = entries
        .into_iter()
        .partition(|entry| !entry.group.is_empty());
    let mut groups = BTreeMap::new();
    for entry in grouped {
        groups
            .entry(entry.group.to_lowercase())
            .or_insert_with(|| (entry.group.clone(), Vec::new()))
            .1
            .push(entry);
    }
    (others, groups.into_values().collect())
}

/// The scripts in a directory.
pub struct Scripts {
    root: PathBuf,
    /// The names of the scripts that are part of boson, which replace the external ones.
    internal: Vec<&'static str>,
}

impl Scripts {
    pub fn new(root: PathBuf, internal: Vec<&'static str>) -> Self {
        Self { root, internal }
    }

    /// Whether boson has its own version of a script. The case does not matter.
    fn is_replaced(&self, manifest: &Manifest) -> bool {
        let name = manifest.name.trim().to_lowercase();
        self.internal
            .iter()
            .any(|internal| internal.to_lowercase() == name)
    }

    /// All the scripts, sorted by name. Those that are not valid are included, since their
    /// window explains the problem, but not those that are also part of boson.
    pub fn list(&self) -> Vec<MenuEntry> {
        let mut ids = HashSet::new();
        let mut scripts: Vec<_> = self
            .directories()
            .filter_map(|directory| {
                let id = directory.file_name()?.to_str()?.to_string();
                if !is_valid_id(&id) {
                    log::warn!("Ignoring the script {id:?}: the name is not valid.");
                    return None;
                }
                if !ids.insert(id.clone()) {
                    log::warn!("Ignoring {directory:?}: there is other script with that name.");
                    return None;
                }
                let (name, group) = match self.manifest(&id) {
                    Ok(manifest) if self.is_replaced(&manifest) => {
                        log::info!("Ignoring the script {id}: it is part of boson.");
                        return None;
                    }
                    Ok(manifest) => (manifest.name, manifest.group.trim().to_string()),
                    Err(error) => {
                        log::warn!("The script {id} is not valid: {error:#}");
                        (id.clone(), String::new())
                    }
                };
                Some(MenuEntry {
                    label: format!("{LABEL_PREFIX}{id}"),
                    name,
                    group,
                })
            })
            .collect();
        scripts.sort_by_key(|entry| entry.name.to_lowercase());
        scripts
    }

    /// The settings of the scripts that have them, sorted by the name of the script.
    pub fn settings(&self) -> Vec<ScriptSettings> {
        self.list()
            .into_iter()
            .filter_map(|MenuEntry { label, name, .. }| {
                let settings = self.get(&label).ok()?.settings;
                (!settings.is_empty()).then_some(ScriptSettings {
                    label,
                    name,
                    settings,
                })
            })
            .collect()
    }

    pub fn exists(&self, label: &str) -> bool {
        id_from_label(label).is_some_and(|id| {
            self.find(id).is_ok()
                && !self
                    .manifest(id)
                    .is_ok_and(|manifest| self.is_replaced(&manifest))
        })
    }

    /// Whether a script is shown at an observatory. Those that are not valid always are.
    pub fn is_for(&self, label: &str, observatory: &str) -> bool {
        self.get(label)
            .map_or(true, |manifest| manifest.is_for(observatory))
    }

    /// The manifest of the script in a window. It is read each time, so that reloading the
    /// window is enough to use a new version.
    pub fn get(&self, label: &str) -> Result<Manifest> {
        self.manifest(id_from_label(label).context("this window is not a script")?)
    }

    pub fn info(&self, label: &str) -> Result<ScriptInfo> {
        let id = id_from_label(label).context("this window is not a script")?;
        let manifest = self.manifest(id)?;
        Ok(ScriptInfo {
            name: manifest.name,
            observatories: manifest.observatories,
            settings: manifest.settings,
            url: format!("{PROTOCOL}://localhost/{id}/index.js"),
        })
    }

    /// Fails if a window cannot send a command. Only those of the scripts have limits.
    pub fn check_command(&self, label: &str, observatory: &str, command: &str) -> Result<()> {
        if !is_script(label) {
            return Ok(());
        }
        policy::check(&self.get(label)?, observatory, command)
    }

    /// The directories of all the scripts. Those that are directly in the root go before
    /// those of the repositories, so that a script can be replaced while it is developed.
    fn directories(&self) -> impl Iterator<Item = PathBuf> {
        let (scripts, others): (Vec<_>, Vec<_>) = subdirectories(&self.root)
            .into_iter()
            .partition(|path| is_script_directory(path));
        let built = others
            .into_iter()
            .flat_map(|repository| subdirectories(&repository.join(BUILT)))
            .filter(|path| is_script_directory(path));
        scripts.into_iter().chain(built)
    }

    fn find(&self, id: &str) -> Result<PathBuf> {
        self.directories()
            .find(|path| path.file_name().is_some_and(|name| name == id))
            .with_context(|| format!("the script {id} is not installed"))
    }

    fn manifest(&self, id: &str) -> Result<Manifest> {
        let contents = fs::read_to_string(self.find(id)?.join(MANIFEST))
            .with_context(|| format!("failed to read the manifest of {id}"))?;
        Manifest::parse(&contents).with_context(|| format!("the manifest of {id} is not valid"))
    }

    /// Reads a file, `/<id>/<path>`, for a window, which can only get those of its script.
    fn read(&self, label: &str, path: &str) -> Result<Vec<u8>> {
        let id = id_from_label(label).context("this window is not a script")?;
        let file = path
            .strip_prefix('/')
            .and_then(|path| path.strip_prefix(id))
            .and_then(|path| path.strip_prefix('/'))
            .context("the file is from other script")?;
        let file = Path::new(file);
        ensure!(
            file.components()
                .all(|part| matches!(part, Component::Normal(_)))
                && file.extension().is_some_and(|extension| extension == "js"),
            "the file is not valid"
        );

        // The directory can be a link, for example to the repository of the script, but
        // what is in it cannot be outside.
        let directory = self.find(id)?.canonicalize()?;
        let file = directory.join(file).canonicalize()?;
        ensure!(
            file.starts_with(&directory),
            "the file is outside the script"
        );
        Ok(fs::read(file)?)
    }
}

/// What is in a directory, sorted by name. Empty if it does not exist.
fn subdirectories(path: &Path) -> Vec<PathBuf> {
    let mut paths: Vec<_> = fs::read_dir(path)
        .into_iter()
        .flatten()
        .flatten()
        .map(|entry| entry.path())
        .collect();
    paths.sort();
    paths
}

fn is_script_directory(path: &Path) -> bool {
    path.join(MANIFEST).is_file()
}

/// Whether a window is, or would be, that of a script.
pub fn is_script(label: &str) -> bool {
    label.starts_with(LABEL_PREFIX)
}

fn id_from_label(label: &str) -> Option<&str> {
    label
        .strip_prefix(LABEL_PREFIX)
        .filter(|id| is_valid_id(id))
}

/// The ID is part of the label of the window, a key of the configuration, and a URL.
fn is_valid_id(id: &str) -> bool {
    !id.is_empty()
        && id
            .bytes()
            .all(|byte| byte.is_ascii_lowercase() || byte.is_ascii_digit() || b"-_".contains(&byte))
}

/// Replies to a request for a file of a script.
pub fn serve(context: &UriSchemeContext<'_, Wry>, path: &str) -> Response<Vec<u8>> {
    let label = context.webview_label();
    let result = context
        .app_handle()
        .try_state::<Scripts>()
        .context("the scripts are not available yet")
        .and_then(|scripts| scripts.read(label, path));
    let (status, body) = match result {
        Ok(body) => (StatusCode::OK, body),
        Err(error) => {
            log::warn!("Window {label} cannot read {path}: {error:#}");
            (StatusCode::NOT_FOUND, Vec::new())
        }
    };

    Response::builder()
        .status(status)
        .header(header::CONTENT_TYPE, "text/javascript")
        .header(header::X_CONTENT_TYPE_OPTIONS, "nosniff")
        .header(header::CACHE_CONTROL, "no-store")
        // Without it the errors in the script would not have a message.
        .header(header::ACCESS_CONTROL_ALLOW_ORIGIN, "*")
        .body(body)
        .expect("the headers are valid")
}

#[cfg(test)]
mod tests {
    use tempfile::TempDir;

    use super::*;

    fn create(path: &Path, name: &str) {
        fs::create_dir_all(path).unwrap();
        let manifest = format!(r#"{{ "apiVersion": 1, "name": "{name}", "actors": ["tcc"] }}"#);
        fs::write(path.join(MANIFEST), manifest).unwrap();
        fs::write(path.join("index.js"), name).unwrap();
    }

    fn scripts(ids: &[&str]) -> (TempDir, Scripts) {
        let dir = tempfile::tempdir().unwrap();
        for id in ids {
            create(&dir.path().join(id), &format!("The {id}"));
        }
        let scripts = Scripts::new(dir.path().to_path_buf(), vec!["Internal"]);
        (dir, scripts)
    }

    fn entry(label: &str, name: &str, group: &str) -> MenuEntry {
        MenuEntry {
            label: label.into(),
            name: name.into(),
            group: group.into(),
        }
    }

    #[test]
    fn groups_the_scripts_in_submenus() {
        let (dir, scripts) = scripts(&["a"]);
        for (id, name, group) in [
            ("b", "Sweep", "tests"),
            ("c", "Grid", " Tests "),
            ("d", "Arcs", "Calibrations"),
            ("e", "Empty", " "),
        ] {
            let path = dir.path().join(id);
            fs::create_dir(&path).unwrap();
            let manifest =
                format!(r#"{{ "apiVersion": 1, "name": "{name}", "group": "{group}" }}"#);
            fs::write(path.join(MANIFEST), manifest).unwrap();
        }

        let (others, groups) = group(scripts.list());
        assert_eq!(
            others,
            [
                entry("script-e", "Empty", ""),
                entry("script-a", "The a", "")
            ]
        );
        assert_eq!(
            groups,
            [
                (
                    "Calibrations".to_string(),
                    vec![entry("script-d", "Arcs", "Calibrations")]
                ),
                (
                    "Tests".to_string(),
                    vec![
                        entry("script-c", "Grid", "Tests"),
                        entry("script-b", "Sweep", "tests")
                    ]
                ),
            ]
        );
    }

    #[test]
    fn lists_the_scripts() {
        let (dir, scripts) = scripts(&["b", "a", "Not.Valid"]);
        fs::create_dir(dir.path().join("empty")).unwrap();
        fs::write(dir.path().join("b").join(MANIFEST), "{").unwrap();
        let expected = [("script-b", "b"), ("script-a", "The a")];
        assert_eq!(
            scripts.list(),
            expected.map(|(label, name)| entry(label, name, ""))
        );
        assert!(
            Scripts::new(dir.path().join("missing"), Vec::new())
                .list()
                .is_empty()
        );
    }

    #[test]
    fn the_scripts_of_boson_have_preference() {
        let (dir, scripts) = scripts(&["a"]);
        create(&dir.path().join("other"), " INTERNAL ");
        assert_eq!(scripts.list(), [entry("script-a", "The a", "")]);
        assert!(!scripts.exists("script-other"));
        assert!(scripts.exists("script-a"));
    }

    #[test]
    fn scripts_depend_on_the_observatory() {
        let (dir, scripts) = scripts(&["both", "invalid", "lco"]);
        fs::write(
            dir.path().join("lco").join(MANIFEST),
            r#"{ "apiVersion": 1, "name": "a", "observatories": ["LCO"] }"#,
        )
        .unwrap();
        fs::write(dir.path().join("invalid").join(MANIFEST), "{").unwrap();
        for observatory in ["APO", "LCO", ""] {
            assert!(scripts.is_for("script-both", observatory));
            assert!(scripts.is_for("script-invalid", observatory));
            assert_eq!(
                scripts.is_for("script-lco", observatory),
                observatory == "LCO"
            );
        }
    }

    #[test]
    fn finds_the_script_of_a_window() {
        let (_dir, scripts) = scripts(&["a"]);
        assert!(scripts.exists("script-a"));
        for label in ["script-b", "script-", "script-../a", "a", "main"] {
            assert!(!scripts.exists(label), "{label}");
            assert!(scripts.info(label).is_err(), "{label}");
        }
        assert_eq!(
            scripts.info("script-a").unwrap().url,
            "boson-script://localhost/a/index.js"
        );
    }

    #[test]
    fn reads_only_the_files_of_the_script() {
        let (dir, scripts) = scripts(&["a", "b"]);
        fs::write(dir.path().join("secret.js"), "x").unwrap();
        assert_eq!(
            scripts.read("script-a", "/a/index.js").unwrap(),
            b"The a"
        );
        for (label, path) in [
            ("script-a", "/b/index.js"),
            ("script-a", "/a/../b/index.js"),
            ("script-a", "/a/../secret.js"),
            ("script-a", "/a//index.js/../../secret.js"),
            ("script-a", "/a/manifest.json"),
            ("script-a", "/a/missing.js"),
            ("script-a", "/a"),
            ("main", "/a/index.js"),
        ] {
            assert!(
                scripts.read(label, path).is_err(),
                "{label} {path}"
            );
        }
    }

    #[cfg(unix)]
    #[test]
    fn the_script_can_be_a_link_but_not_its_files() {
        use std::os::unix::fs::symlink;

        let (dir, scripts) = scripts(&["a"]);
        symlink(dir.path().join("a"), dir.path().join("linked")).unwrap();
        assert!(scripts.read("script-linked", "/linked/index.js").is_ok());

        fs::write(dir.path().join("secret.js"), "x").unwrap();
        symlink(
            dir.path().join("secret.js"),
            dir.path().join("a/link.js"),
        )
        .unwrap();
        assert!(scripts.read("script-a", "/a/link.js").is_err());
    }

    #[cfg(unix)]
    #[test]
    fn finds_the_scripts_in_a_repository() {
        let (dir, scripts) = scripts(&["a"]);
        let repository = tempfile::tempdir().unwrap();
        for id in ["a", "b", "Not.Valid"] {
            create(
                &repository.path().join("dist").join(id),
                &format!("Shared {id}"),
            );
        }
        // Only those that have been built.
        create(&repository.path().join("scripts/c"), "Source");
        std::os::unix::fs::symlink(
            repository.path(),
            dir.path().join("Shared.scripts"),
        )
        .unwrap();

        // The one that is not in the repository has preference.
        let expected = [("script-b", "Shared b"), ("script-a", "The a")];
        assert_eq!(
            scripts.list(),
            expected.map(|(label, name)| entry(label, name, ""))
        );
        assert_eq!(
            scripts.read("script-a", "/a/index.js").unwrap(),
            b"The a"
        );
        assert_eq!(
            scripts.read("script-b", "/b/index.js").unwrap(),
            b"Shared b"
        );
        assert!(scripts.read("script-b", "/b/../a/index.js").is_err());
        assert!(!scripts.exists("script-c"));
        assert!(scripts.check_command("script-b", "APO", "tcc ping").is_ok());
        assert!(
            scripts
                .check_command("script-b", "APO", "tcc offset arc 1,1")
                .is_err()
        );
    }

    #[test]
    fn lists_the_settings_of_the_scripts() {
        let (dir, scripts) = scripts(&["a", "b", "c", "other"]);
        let write = |id: &str, name: &str, default: &str| {
            let manifest = format!(
                r#"{{ "apiVersion": 1, "name": "{name}", "settings": {{ "beep": {{ "type": "boolean", "label": "Beep", "default": {default} }} }} }}"#
            );
            fs::write(dir.path().join(id).join(MANIFEST), manifest).unwrap();
        };
        write("b", "The b", "true");
        write("c", "The c", "1");
        write("other", "Internal", "true");

        let settings = scripts.settings();
        assert_eq!(settings.len(), 1);
        assert_eq!(settings[0].label, "script-b");
        assert_eq!(settings[0].name, "The b");
        assert_eq!(
            scripts.info("script-b").unwrap().settings,
            settings[0].settings
        );
        // Its window explains the problem.
        let error = scripts.get("script-c").unwrap_err();
        assert!(
            format!("{error:#}").contains("not valid"),
            "{error:#}"
        );
    }

    #[test]
    fn explains_that_the_version_is_not_supported() {
        let error = Manifest::parse(r#"{ "apiVersion": 2, "other": 1 }"#).unwrap_err();
        assert!(error.to_string().contains("version 2"), "{error}");
        assert!(Manifest::parse(r#"{ "name": "a" }"#).is_err());
        assert!(
            Manifest::parse(r#"{ "apiVersion": 1, "name": "a", "permissions": ["all"] }"#).is_err()
        );
    }

    #[test]
    fn only_limits_the_commands_of_the_scripts() {
        let (_dir, scripts) = scripts(&["a"]);
        let check = |label, command| scripts.check_command(label, "APO", command);
        assert!(check("main", "tcc offset arc 1,1").is_ok());
        assert!(check("script-a", "tcc ping").is_ok());
        assert!(check("script-a", "tcc offset arc 1,1").is_err());
        assert!(check("script-a", "boss ping").is_err());
        // Without a manifest nothing is allowed.
        assert!(check("script-missing", "tcc ping").is_err());
        assert!(check("script-NOT VALID", "tcc ping").is_err());
    }
}
