use crate::documents::write_atomic;
use crate::error::AppError;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// What the app does for a section; see ADR 0003.
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq, Eq)]
#[serde(rename_all = "lowercase")]
pub enum Kind {
    Diario,
    Livro,
    Verbete,
    Projeto,
    Fichamento,
}

/// A folder at the project root with a kind.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct Section {
    pub folder: String,
    pub kind: Kind,
}

fn config_path(root: &Path) -> PathBuf {
    root.join(".ogam").join("project.json")
}

/// The project's sections; empty when the folder has no `.ogam/project.json`.
pub fn read(root: &Path) -> Result<Vec<Section>, AppError> {
    let config = read_config(root)?.unwrap_or_default();
    match config.get("sections") {
        None => Ok(Vec::new()),
        Some(sections) => {
            serde_json::from_value(sections.clone()).map_err(|_| AppError::InvalidProject)
        }
    }
}

/// Registers a section (replacing the kind if the folder already is one) and
/// creates its folder if missing. Other `project.json` fields are kept.
pub fn add(root: &Path, section: Section) -> Result<(), AppError> {
    let name = section.folder.as_str();
    if name.is_empty() || name.trim() != name || name.starts_with('.') || name.contains(['/', '\\'])
    {
        return Err(AppError::InvalidName);
    }
    let mut sections = read(root)?;
    let mut config = read_config(root)?.unwrap_or_default();
    let folder = root.join(name);
    fs::create_dir_all(&folder).map_err(|err| AppError::from_io(&folder, err))?;
    sections.retain(|s| s.folder != section.folder);
    sections.push(section);
    save(root, &mut config, &sections)
}

/// Unregisters a section. The folder and its files are never touched.
pub fn remove(root: &Path, folder: &str) -> Result<(), AppError> {
    let mut sections = read(root)?;
    let mut config = read_config(root)?.unwrap_or_default();
    sections.retain(|s| s.folder != folder);
    save(root, &mut config, &sections)
}

fn save(
    root: &Path,
    config: &mut Map<String, Value>,
    sections: &[Section],
) -> Result<(), AppError> {
    config.insert("version".into(), Value::from(1));
    config.insert(
        "sections".into(),
        serde_json::to_value(sections).map_err(|_| AppError::InvalidProject)?,
    );
    let ogam = root.join(".ogam");
    fs::create_dir_all(&ogam).map_err(|err| AppError::from_io(&ogam, err))?;
    let json = serde_json::to_string_pretty(config).map_err(|_| AppError::InvalidProject)?;
    write_atomic(&config_path(root), &(json + "\n"))
}

/// Keeps a section registered when its folder (`from`, at the project root)
/// is renamed to `to`. Does nothing for other paths or unregistered folders.
pub fn folder_renamed(root: &Path, from: &Path, to: &Path) -> Result<(), AppError> {
    let (Some(old), Some(new)) = (top_level_name(root, from), top_level_name(root, to)) else {
        return Ok(());
    };
    let mut sections = read(root)?;
    let Some(section) = sections.iter_mut().find(|s| s.folder == old) else {
        return Ok(());
    };
    section.folder = new;
    let mut config = read_config(root)?.unwrap_or_default();
    save(root, &mut config, &sections)
}

/// Unregisters the section of a top-level folder that was deleted.
pub fn folder_removed(root: &Path, path: &Path) -> Result<(), AppError> {
    match top_level_name(root, path) {
        Some(name) if read(root)?.iter().any(|s| s.folder == name) => remove(root, &name),
        _ => Ok(()),
    }
}

fn top_level_name(root: &Path, path: &Path) -> Option<String> {
    let root = root.canonicalize().ok()?;
    if path.parent()? != root {
        return None;
    }
    Some(path.file_name()?.to_string_lossy().into_owned())
}

fn read_config(root: &Path) -> Result<Option<Map<String, Value>>, AppError> {
    let path = config_path(root);
    match fs::read_to_string(&path) {
        Ok(text) => serde_json::from_str(&text)
            .map(Some)
            .map_err(|_| AppError::InvalidProject),
        Err(err) if err.kind() == io::ErrorKind::NotFound => Ok(None),
        Err(err) => Err(AppError::from_io(&path, err)),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn section(folder: &str, kind: Kind) -> Section {
        Section {
            folder: folder.into(),
            kind,
        }
    }

    #[test]
    fn folder_without_config_has_no_sections() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(read(dir.path()), Ok(Vec::new()));
        assert!(!dir.path().join(".ogam").exists());
    }

    #[test]
    fn sections_combine_and_create_folders() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        add(root, section("mundo", Kind::Verbete)).unwrap();
        add(root, section("sessoes", Kind::Diario)).unwrap();

        assert!(root.join("mundo").is_dir() && root.join("sessoes").is_dir());
        assert_eq!(
            read(root),
            Ok(vec![
                section("mundo", Kind::Verbete),
                section("sessoes", Kind::Diario)
            ])
        );
        let json = fs::read_to_string(config_path(root)).unwrap();
        assert!(json.contains(r#""kind": "verbete""#), "{json}");
    }

    #[test]
    fn re_adding_a_folder_changes_its_kind() {
        let dir = tempfile::tempdir().unwrap();
        add(dir.path(), section("texto", Kind::Fichamento)).unwrap();
        add(dir.path(), section("texto", Kind::Livro)).unwrap();
        assert_eq!(read(dir.path()), Ok(vec![section("texto", Kind::Livro)]));
    }

    #[test]
    fn existing_files_and_fields_are_kept() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::create_dir(root.join("oficina")).unwrap();
        fs::write(root.join("oficina/mesa.md"), "mesa").unwrap();
        fs::create_dir(root.join(".ogam")).unwrap();
        fs::write(config_path(root), r#"{"order":{"":["a.md"]}}"#).unwrap();

        add(root, section("oficina", Kind::Projeto)).unwrap();
        remove(root, "oficina").unwrap();

        assert_eq!(
            fs::read_to_string(root.join("oficina/mesa.md")).unwrap(),
            "mesa"
        );
        assert_eq!(read(root), Ok(Vec::new()));
        let json = fs::read_to_string(config_path(root)).unwrap();
        assert!(json.contains("\"order\""), "{json}");
    }

    #[test]
    fn rejects_folder_names_outside_the_root() {
        let dir = tempfile::tempdir().unwrap();
        for name in ["", "..", ".ogam", "a/b", "a\\b", " mundo"] {
            assert_eq!(
                add(dir.path(), section(name, Kind::Livro)),
                Err(AppError::InvalidName),
                "{name:?}"
            );
        }
        assert!(!dir.path().join(".ogam").exists());
    }

    #[test]
    fn invalid_config_is_reported_not_overwritten() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::create_dir(root.join(".ogam")).unwrap();
        fs::write(config_path(root), "{ quebrado").unwrap();

        assert_eq!(read(root), Err(AppError::InvalidProject));
        assert_eq!(
            add(root, section("x", Kind::Diario)),
            Err(AppError::InvalidProject)
        );
        assert_eq!(fs::read_to_string(config_path(root)).unwrap(), "{ quebrado");
    }

    #[test]
    fn renaming_or_removing_a_section_folder_updates_the_section() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        add(&root, section("mundo", Kind::Verbete)).unwrap();
        add(&root, section("sessoes", Kind::Diario)).unwrap();

        folder_renamed(&root, &root.join("mundo"), &root.join("cenario")).unwrap();
        folder_removed(&root, &root.join("sessoes")).unwrap();
        folder_removed(&root, &root.join("cenario/sub")).unwrap();

        assert_eq!(read(&root), Ok(vec![section("cenario", Kind::Verbete)]));
    }

    #[test]
    fn non_section_changes_do_not_create_config() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        folder_renamed(&root, &root.join("a"), &root.join("b")).unwrap();
        folder_removed(&root, &root.join("a")).unwrap();
        assert!(!root.join(".ogam").exists());
    }
}
