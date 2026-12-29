/*
 *  @Author: José Sánchez-Gallego (gallegoj@uw.edu)
 *  @Date: 2026-12-28
 *  @Filename: settings.rs
 *  @License: BSD 3-clause (http://www.opensource.org/licenses/BSD-3-Clause)
 */

//! The settings of the external scripts, which are in their manifests, so that the window of
//! the preferences can show them without running any code of the scripts.
//!
//! The types are those of `Setting` in `packages/boson-script/index.d.ts`. The values are in
//! `scripts.<label of the window>.<name>`, in the configuration.

use anyhow::{Context, Result, ensure};
use indexmap::IndexMap;
use serde::{Deserialize, Serialize};

/// In the order in which they are shown.
pub type Settings = IndexMap<String, Setting>;

#[derive(Clone, Debug, PartialEq, Deserialize, Serialize)]
pub struct Setting {
    label: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    description: Option<String>,
    #[serde(flatten)]
    kind: Kind,
}

#[derive(Clone, Debug, PartialEq, Deserialize, Serialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Kind {
    Boolean {
        default: bool,
    },
    Number {
        default: f64,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        min: Option<f64>,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        max: Option<f64>,
        #[serde(default)]
        integer: bool,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        unit: Option<String>,
    },
    Text {
        default: String,
        #[serde(default, skip_serializing_if = "Option::is_none")]
        placeholder: Option<String>,
    },
    Choice {
        default: String,
        options: Vec<Choice>,
    },
}

#[derive(Clone, Debug, PartialEq, Deserialize, Serialize)]
struct Choice {
    value: String,
    label: String,
}

/// The settings of a script, for the preferences.
#[derive(Debug, PartialEq, Serialize)]
pub struct ScriptSettings {
    /// The label of its window.
    pub label: String,
    pub name: String,
    pub settings: Settings,
}

/// Fails if a name cannot be used in the configuration, or a default value is not valid.
pub fn validate(settings: &Settings) -> Result<()> {
    settings.iter().try_for_each(|(name, setting)| {
        ensure!(
            is_valid_name(name),
            "the name of the setting {name:?} is not valid"
        );
        setting
            .kind
            .validate()
            .with_context(|| format!("the setting {name} is not valid"))
    })
}

/// The dots separate the keys of the configuration.
fn is_valid_name(name: &str) -> bool {
    name.starts_with(|first: char| first.is_ascii_alphabetic())
        && name
            .bytes()
            .all(|byte| byte.is_ascii_alphanumeric() || byte == b'_')
}

impl Kind {
    fn validate(&self) -> Result<()> {
        match self {
            Self::Number {
                default,
                min,
                max,
                integer,
                ..
            } => {
                ensure!(
                    min.is_none_or(|min| *default >= min) && max.is_none_or(|max| *default <= max),
                    "the default value is out of its limits"
                );
                ensure!(
                    !integer || default.fract() == 0.0,
                    "the default value is not a whole number"
                );
            }
            Self::Choice { default, options } => ensure!(
                options.iter().any(|option| option.value == *default),
                "the default value is not one of the options"
            ),
            Self::Boolean { .. } | Self::Text { .. } => {}
        }
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use serde_json::{Value, json};

    use super::*;

    fn check(settings: Value) -> Result<Settings> {
        let settings = serde_json::from_value(settings)?;
        validate(&settings)?;
        Ok(settings)
    }

    #[test]
    fn keeps_the_settings_and_their_order() {
        let settings = json!({
            "zoom": { "type": "number", "label": "Zoom", "default": 2.0, "min": 1.0, "max": 5.0, "integer": true, "unit": "x" },
            "beep": { "type": "boolean", "label": "Beep", "description": "At the end.", "default": false },
            "name": { "type": "text", "label": "Name", "default": "", "placeholder": "None" },
            "camera": {
                "type": "choice",
                "label": "Camera",
                "default": "b",
                "options": [{ "value": "r", "label": "Red" }, { "value": "b", "label": "Blue" }],
            },
        });
        let parsed = check(settings.clone()).unwrap();
        assert_eq!(
            parsed.keys().collect::<Vec<_>>(),
            ["zoom", "beep", "name", "camera"]
        );
        assert_eq!(serde_json::to_value(parsed).unwrap(), settings);
        // The whole numbers do not need decimals.
        assert!(check(json!({ "a": { "type": "number", "label": "", "default": 1 } })).is_ok());
    }

    #[test]
    fn rejects_those_that_are_not_valid() {
        let boolean = json!({ "type": "boolean", "label": "", "default": true });
        for name in ["", "a.b", "1a", "__proto__", "a b", "ñ"] {
            assert!(check(json!({ name: boolean })).is_err(), "{name}");
        }
        for setting in [
            json!({ "type": "boolean", "default": true }),
            json!({ "type": "boolean", "label": "", "default": 1 }),
            json!({ "type": "other", "label": "", "default": 1 }),
            json!({ "label": "", "default": 1 }),
            json!({ "type": "number", "label": "", "default": 1, "min": 2 }),
            json!({ "type": "number", "label": "", "default": 3, "max": 2 }),
            json!({ "type": "number", "label": "", "default": 1.5, "integer": true }),
            json!({ "type": "choice", "label": "", "default": "a", "options": [] }),
        ] {
            assert!(
                check(json!({ "a": setting })).is_err(),
                "{setting}"
            );
        }
    }
}
