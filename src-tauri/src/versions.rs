use crate::comments::iso_utc;
use crate::documents::{self, write_atomic};
use crate::error::AppError;
use crate::files::inside;
use serde::Serialize;
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// At most one automatic snapshot per file in this many seconds.
const INTERVAL: u64 = 5 * 60;
/// Snapshots kept per file; older ones are deleted.
const KEEP: usize = 50;

/// A local copy of a file, named after the UTC time it was taken.
#[derive(Debug, PartialEq, Eq, Serialize)]
pub struct Version {
    /// `YYYYMMDD-HHMMSS`, UTC.
    pub id: String,
    pub words: usize,
}

fn id_at(secs: u64) -> String {
    iso_utc(secs).replace(['-', ':', 'Z'], "").replace('T', "-")
}

fn valid_id(id: &str) -> bool {
    id.len() == 15
        && id.bytes().enumerate().all(|(i, c)| {
            if i == 8 {
                c == b'-'
            } else {
                c.is_ascii_digit()
            }
        })
}

/// `<project>/.ogam/versions/<path relative to the project>/`.
fn dir(root: &Path, path: &Path) -> Result<(PathBuf, PathBuf), AppError> {
    let root = root
        .canonicalize()
        .map_err(|err| AppError::from_io(root, err))?;
    let file = inside(&root, path)?;
    let rel = file
        .strip_prefix(&root)
        .map_err(|_| AppError::OutsideProject)?;
    Ok((root.join(".ogam").join("versions").join(rel), file))
}

/// Snapshot ids in `dir`, oldest first.
fn ids(dir: &Path) -> Result<Vec<String>, AppError> {
    let entries = match fs::read_dir(dir) {
        Err(err) if err.kind() == io::ErrorKind::NotFound => return Ok(Vec::new()),
        other => other.map_err(|err| AppError::from_io(dir, err))?,
    };
    let mut ids: Vec<String> = entries
        .filter_map(|entry| {
            let name = entry.ok()?.file_name().into_string().ok()?;
            let id = name.strip_suffix(".md")?;
            valid_id(id).then(|| id.to_owned())
        })
        .collect();
    ids.sort();
    Ok(ids)
}

/// Copies the file's saved text into its versions folder, unless it equals the
/// newest snapshot or (without `force`) that one is less than 5 minutes old.
/// Returns the id of the snapshot holding the text now, unless it was skipped.
pub fn snapshot(root: &Path, path: &Path, force: bool) -> Result<Option<String>, AppError> {
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|_| AppError::Io)?
        .as_secs();
    snapshot_at(root, path, force, now)
}

fn snapshot_at(
    root: &Path,
    path: &Path,
    force: bool,
    now: u64,
) -> Result<Option<String>, AppError> {
    let (dir, file) = dir(root, path)?;
    let content = documents::read(&file)?;
    let ids = ids(&dir)?;
    if let Some(newest) = ids.last() {
        if !force && *newest > id_at(now.saturating_sub(INTERVAL)) {
            return Ok(None);
        }
        let same =
            fs::read_to_string(dir.join(format!("{newest}.md"))).is_ok_and(|text| text == content);
        if same {
            return Ok(Some(newest.clone()));
        }
    }
    fs::create_dir_all(&dir).map_err(|err| AppError::from_io(&dir, err))?;
    let id = id_at(now);
    write_atomic(&dir.join(format!("{id}.md")), &content)?;
    for old in ids.iter().take((ids.len() + 1).saturating_sub(KEEP)) {
        let old = dir.join(format!("{old}.md"));
        if let Err(err) = fs::remove_file(&old) {
            eprintln!("could not prune {}: {err}", old.display());
        }
    }
    Ok(Some(id))
}

/// Moves the snapshots of a renamed or moved file or folder (`from`, `to`:
/// canonical paths inside `root`) along with it.
pub fn entry_changed(root: &Path, from: &Path, to: &Path) -> Result<(), AppError> {
    let root = root
        .canonicalize()
        .map_err(|err| AppError::from_io(root, err))?;
    let (Ok(old), Ok(new)) = (from.strip_prefix(&root), to.strip_prefix(&root)) else {
        return Err(AppError::OutsideProject);
    };
    let versions = root.join(".ogam").join("versions");
    let old = versions.join(old);
    if !old.exists() {
        return Ok(());
    }
    merge(&old, &versions.join(new))
}

/// Moves `from` to `to`; when a folder `to` already exists (snapshots of a
/// former namesake), moves what is inside `from` into it instead.
fn merge(from: &Path, to: &Path) -> Result<(), AppError> {
    // Same folder: a case-only rename on a case-insensitive disk.
    let same = to.canonicalize().ok()
        == Some(
            from.canonicalize()
                .map_err(|err| AppError::from_io(from, err))?,
        );
    if same || from.is_file() || !to.is_dir() {
        if let Some(parent) = to.parent() {
            fs::create_dir_all(parent).map_err(|err| AppError::from_io(parent, err))?;
        }
        return fs::rename(from, to).map_err(|err| AppError::from_io(from, err));
    }
    for entry in fs::read_dir(from).map_err(|err| AppError::from_io(from, err))? {
        let entry = entry.map_err(|err| AppError::from_io(from, err))?;
        merge(&entry.path(), &to.join(entry.file_name()))?;
    }
    fs::remove_dir(from).map_err(|err| AppError::from_io(from, err))
}

/// The file's snapshots, newest first.
pub fn list(root: &Path, path: &Path) -> Result<Vec<Version>, AppError> {
    let (dir, _) = dir(root, path)?;
    let mut ids = ids(&dir)?;
    ids.reverse();
    Ok(ids
        .into_iter()
        .map(|id| {
            let words = fs::read_to_string(dir.join(format!("{id}.md")))
                .map_or(0, |text| text.split_whitespace().count());
            Version { id, words }
        })
        .collect())
}

pub fn read(root: &Path, path: &Path, id: &str) -> Result<String, AppError> {
    if !valid_id(id) {
        return Err(AppError::NotFound);
    }
    let (dir, _) = dir(root, path)?;
    documents::read(&dir.join(format!("{id}.md")))
}

#[cfg(test)]
mod tests {
    use super::*;

    // 2026-12-18T14:32:00Z
    const T: u64 = 1_797_604_320;

    fn project(content: &str) -> (tempfile::TempDir, PathBuf, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        fs::create_dir(root.join("cap")).unwrap();
        let file = root.join("cap/um.md");
        fs::write(&file, content).unwrap();
        (dir, root, file)
    }

    fn ids_of(root: &Path, file: &Path) -> Vec<String> {
        list(root, file)
            .unwrap()
            .into_iter()
            .map(|v| v.id)
            .collect()
    }

    #[test]
    fn names_sort_by_time() {
        assert_eq!(id_at(T), "20261218-143200");
        assert!(valid_id(&id_at(T)));
        for id in [
            "",
            "20261218143200",
            "2026121a-143200",
            "../x",
            "20261218-1432000",
        ] {
            assert!(!valid_id(id), "{id}");
        }
    }

    #[test]
    fn at_most_one_snapshot_every_five_minutes() {
        let (_dir, root, file) = project("um");
        snapshot_at(&root, &file, false, T).unwrap();
        assert!(
            root.join(".ogam/versions/cap/um.md/20261218-143200.md")
                .exists()
        );
        fs::write(&file, "dois").unwrap();
        snapshot_at(&root, &file, false, T + INTERVAL - 1).unwrap();
        assert_eq!(ids_of(&root, &file), ["20261218-143200"]);
        snapshot_at(&root, &file, false, T + INTERVAL).unwrap();
        assert_eq!(ids_of(&root, &file), ["20261218-143700", "20261218-143200"]);
        // Forced (before a restore): ignores the interval.
        fs::write(&file, "três palavras aqui").unwrap();
        snapshot_at(&root, &file, true, T + INTERVAL + 1).unwrap();
        let versions = list(&root, &file).unwrap();
        assert_eq!(versions[0].id, "20261218-143701");
        assert_eq!(versions[0].words, 3);
        assert_eq!(read(&root, &file, "20261218-143200").unwrap(), "um");
    }

    #[test]
    fn same_text_as_the_newest_is_not_copied_again() {
        let (_dir, root, file) = project("um");
        snapshot_at(&root, &file, false, T).unwrap();
        snapshot_at(&root, &file, false, T + INTERVAL).unwrap();
        snapshot_at(&root, &file, true, T + INTERVAL + 1).unwrap();
        assert_eq!(ids_of(&root, &file), ["20261218-143200"]);
    }

    #[test]
    fn keeps_the_newest_fifty() {
        let (_dir, root, file) = project("");
        for n in 0..(KEEP as u64 + 3) {
            fs::write(&file, n.to_string()).unwrap();
            snapshot_at(&root, &file, false, T + n * INTERVAL).unwrap();
        }
        let ids = ids_of(&root, &file);
        assert_eq!(ids.len(), KEEP);
        assert_eq!(ids[0], id_at(T + (KEEP as u64 + 2) * INTERVAL));
        assert_eq!(ids[KEEP - 1], id_at(T + 3 * INTERVAL));
    }

    #[test]
    fn rejects_paths_outside_the_project_and_bad_ids() {
        let (_dir, root, file) = project("um");
        let outside = tempfile::tempdir().unwrap();
        let other = outside.path().join("x.md");
        fs::write(&other, "x").unwrap();
        assert_eq!(
            snapshot_at(&root, &other, false, T),
            Err(AppError::OutsideProject)
        );
        assert_eq!(
            snapshot_at(&root, &root.join("cap/../cap/um.md"), false, T),
            Err(AppError::OutsideProject)
        );
        assert_eq!(list(&root, &other), Err(AppError::OutsideProject));
        snapshot_at(&root, &file, false, T).unwrap();
        for id in ["../../../um", "20261218-143200.md", "x"] {
            assert_eq!(read(&root, &file, id), Err(AppError::NotFound));
        }
    }

    #[test]
    fn returns_the_id_holding_the_text() {
        let (_dir, root, file) = project("um");
        assert_eq!(snapshot_at(&root, &file, false, T), Ok(Some(id_at(T))));
        assert_eq!(snapshot_at(&root, &file, false, T + 1), Ok(None));
        assert_eq!(snapshot_at(&root, &file, true, T + 2), Ok(Some(id_at(T))));
    }

    #[test]
    fn snapshots_follow_renamed_files_and_moved_folders() {
        let (_dir, root, file) = project("um");
        snapshot_at(&root, &file, false, T).unwrap();
        let renamed = root.join("cap/dois.md");
        fs::rename(&file, &renamed).unwrap();
        entry_changed(&root, &file, &renamed).unwrap();
        assert_eq!(ids_of(&root, &renamed), [id_at(T)]);
        assert!(!root.join(".ogam/versions/cap/um.md").exists());

        // Into a folder that already has snapshots of a former namesake.
        fs::create_dir_all(root.join(".ogam/versions/livro/cap/dois.md")).unwrap();
        fs::write(
            root.join(".ogam/versions/livro/cap/dois.md/20200101-000000.md"),
            "velho",
        )
        .unwrap();
        fs::create_dir(root.join("livro")).unwrap();
        fs::rename(root.join("cap"), root.join("livro/cap")).unwrap();
        entry_changed(&root, &root.join("cap"), &root.join("livro/cap")).unwrap();
        let moved = root.join("livro/cap/dois.md");
        assert_eq!(
            ids_of(&root, &moved),
            [id_at(T), "20200101-000000".to_owned()]
        );
        assert!(!root.join(".ogam/versions/cap").exists());

        // Nothing to move.
        entry_changed(&root, &root.join("nada.md"), &root.join("outro.md")).unwrap();
        assert!(!root.join(".ogam/versions/outro.md").exists());
    }

    #[test]
    fn a_file_without_snapshots_has_none() {
        let (_dir, root, file) = project("um");
        assert_eq!(list(&root, &file).unwrap(), []);
        assert!(!root.join(".ogam").exists());
    }
}
