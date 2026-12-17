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
    /// Manual order (Livro): paths relative to the folder, `/`-separated.
    /// Items not listed come after, alphabetically.
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub order: Vec<String>,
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
pub fn add(root: &Path, mut section: Section) -> Result<(), AppError> {
    let name = section.folder.as_str();
    if name.is_empty() || name.trim() != name || name.starts_with('.') || name.contains(['/', '\\'])
    {
        return Err(AppError::InvalidName);
    }
    let mut sections = read(root)?;
    let mut config = read_config(root)?.unwrap_or_default();
    let folder = root.join(name);
    fs::create_dir_all(&folder).map_err(|err| AppError::from_io(&folder, err))?;
    if let Some(old) = sections.iter().find(|s| s.folder == section.folder)
        && section.order.is_empty()
    {
        section.order = old.order.clone();
    }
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

/// Saves the manual order of a section.
pub fn set_order(root: &Path, folder: &str, order: Vec<String>) -> Result<(), AppError> {
    let mut sections = read(root)?;
    let section = sections
        .iter_mut()
        .find(|s| s.folder == folder)
        .ok_or(AppError::NotFound)?;
    section.order = order;
    let mut config = read_config(root)?.unwrap_or_default();
    save(root, &mut config, &sections)
}

/// Whether `path` is the folder of a section (a registered top-level folder).
pub fn is_section_folder(root: &Path, path: &Path) -> Result<bool, AppError> {
    Ok(match relative(root, path) {
        Some(name) if !name.contains('/') => read(root)?.iter().any(|s| s.folder == name),
        _ => false,
    })
}

/// Keeps sections and their manual order in step after an item moved from
/// `from` to `to` (rename or move) or was removed (`to` is `None`).
/// Writes nothing when no section is affected.
pub fn entry_changed(root: &Path, from: &Path, to: Option<&Path>) -> Result<(), AppError> {
    let Some(old) = relative(root, from) else {
        return Ok(());
    };
    let new = to.and_then(|to| relative(root, to));
    let mut sections = read(root)?;
    let before = sections.clone();
    sections.retain_mut(|section| {
        if section.folder == old {
            // The section folder itself: follow a rename, drop otherwise.
            return match &new {
                Some(new) if !new.contains('/') => {
                    section.folder = new.clone();
                    true
                }
                _ => false,
            };
        }
        let prefix = format!("{}/", section.folder);
        let Some(old) = old.strip_prefix(&prefix) else {
            return true;
        };
        let new = new.as_deref().and_then(|new| new.strip_prefix(&prefix));
        section.order.retain_mut(|item| {
            let rest = if item == old {
                ""
            } else if let Some(rest) = item.strip_prefix(&format!("{old}/")) {
                rest
            } else {
                return true;
            };
            match new {
                Some(new) if rest.is_empty() => *item = new.to_owned(),
                Some(new) => *item = format!("{new}/{rest}"),
                None => return false,
            }
            true
        });
        true
    });
    if sections == before {
        return Ok(());
    }
    let mut config = read_config(root)?.unwrap_or_default();
    save(root, &mut config, &sections)
}

/// `path` relative to the project root, `/`-separated; `None` outside it.
pub(crate) fn relative(root: &Path, path: &Path) -> Option<String> {
    let root = root.canonicalize().ok()?;
    let rel = path.strip_prefix(&root).ok()?;
    let parts: Vec<_> = rel.iter().map(|part| part.to_string_lossy()).collect();
    (!parts.is_empty()).then(|| parts.join("/"))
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
            order: Vec::new(),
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

        entry_changed(&root, &root.join("mundo"), Some(&root.join("cenario"))).unwrap();
        entry_changed(&root, &root.join("sessoes"), None).unwrap();
        entry_changed(&root, &root.join("cenario/sub"), None).unwrap();

        assert_eq!(read(&root), Ok(vec![section("cenario", Kind::Verbete)]));
    }

    #[test]
    fn non_section_changes_do_not_create_config() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        entry_changed(&root, &root.join("a"), Some(&root.join("b"))).unwrap();
        entry_changed(&root, &root.join("a"), None).unwrap();
        assert!(!root.join(".ogam").exists());
    }

    #[test]
    fn order_follows_renames_moves_and_removals() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        add(&root, section("livro", Kind::Livro)).unwrap();
        let order = |items: &[&str]| items.iter().map(|s| s.to_string()).collect::<Vec<_>>();
        set_order(
            &root,
            "livro",
            order(&["b.md", "parte", "parte/c.md", "a.md"]),
        )
        .unwrap();
        // Changing the kind keeps the order.
        add(&root, section("livro", Kind::Livro)).unwrap();

        let l = root.join("livro");
        entry_changed(&root, &l.join("parte"), Some(&l.join("ato"))).unwrap();
        entry_changed(&root, &l.join("b.md"), Some(&root.join("fora.md"))).unwrap();
        entry_changed(&root, &l.join("a.md"), None).unwrap();

        assert_eq!(read(&root).unwrap()[0].order, order(&["ato", "ato/c.md"]));
        assert!(is_section_folder(&root, &l).unwrap());
        assert!(!is_section_folder(&root, &l.join("ato")).unwrap());
        assert_eq!(
            set_order(&root, "outra", Vec::new()),
            Err(AppError::NotFound)
        );
    }
}
