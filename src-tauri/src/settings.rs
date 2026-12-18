use crate::documents;
use crate::error::AppError;
use serde_json::{Map, Value};
use std::fs;
use std::io;
use std::path::Path;

/// A few preferences; anything bigger is not a settings file.
const MAX_SIZE: usize = 64 * 1024;
const FILE: &str = "settings.json";

/// The app's preferences as a JSON object; the frontend validates each value.
pub type Settings = Map<String, Value>;

/// None when there is no file yet (so the frontend migrates); an unreadable file is an empty one,
/// meaning defaults: settings must never block the start.
pub fn read(dir: &Path) -> Option<Settings> {
    let path = dir.join(FILE);
    let json = match fs::read_to_string(&path) {
        Ok(json) => json,
        Err(err) if err.kind() == io::ErrorKind::NotFound => return None,
        Err(err) => {
            eprintln!("unreadable settings {}: {err}", path.display());
            return Some(Settings::new());
        }
    };
    if json.len() > MAX_SIZE {
        eprintln!("settings {} too large, using defaults", path.display());
        return Some(Settings::new());
    }
    Some(serde_json::from_str(&json).unwrap_or_else(|err| {
        eprintln!("invalid settings {}: {err}", path.display());
        Settings::new()
    }))
}

pub fn write(dir: &Path, settings: &Settings) -> Result<(), AppError> {
    let json = serde_json::to_string_pretty(settings).map_err(|_| AppError::Io)?;
    if json.len() > MAX_SIZE {
        eprintln!("settings too large: {} bytes", json.len());
        return Err(AppError::Io);
    }
    fs::create_dir_all(dir).map_err(|err| AppError::from_io(dir, err))?;
    documents::write_atomic(&dir.join(FILE), &(json + "\n"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn settings(value: Value) -> Settings {
        value.as_object().unwrap().clone()
    }

    #[test]
    fn a_missing_file_is_none() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(read(&dir.path().join("config")), None);
    }

    #[test]
    fn writes_and_reads_back() {
        let dir = tempfile::tempdir().unwrap();
        let config = dir.path().join("config");
        let saved = settings(json!({ "theme": "light", "autosave": false, "dailyGoal": 500 }));
        write(&config, &saved).unwrap();
        assert_eq!(read(&config), Some(saved));
    }

    #[test]
    fn an_invalid_file_means_defaults() {
        let dir = tempfile::tempdir().unwrap();
        for content in ["{", "[1, 2]", "\"tema\""] {
            fs::write(dir.path().join(FILE), content).unwrap();
            assert_eq!(read(dir.path()), Some(Settings::new()));
        }
        fs::write(dir.path().join(FILE), " ".repeat(MAX_SIZE + 1)).unwrap();
        assert_eq!(read(dir.path()), Some(Settings::new()));
    }

    #[test]
    fn rejects_huge_settings() {
        let dir = tempfile::tempdir().unwrap();
        let huge = settings(json!({ "x": "a".repeat(MAX_SIZE) }));
        assert_eq!(write(dir.path(), &huge), Err(AppError::Io));
        assert_eq!(read(dir.path()), None);
    }
}
