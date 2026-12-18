use crate::documents;
use crate::error::AppError;
use serde::{Deserialize, Serialize};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};

/// Larger texts are not kept as a draft (and are not realistic documents).
const MAX_CONTENT: usize = 20 * 1024 * 1024;
const FILE: &str = "draft.json";

/// The unsaved text of the open document, kept outside the user's folders.
#[derive(Debug, PartialEq, Eq, Serialize, Deserialize)]
pub struct Draft {
    /// Where the document belongs; absent for an untitled one.
    pub path: Option<PathBuf>,
    pub content: String,
    /// Milliseconds since the epoch, shown in the recovery prompt.
    pub saved: u64,
}

pub fn write(dir: &Path, draft: &Draft) -> Result<(), AppError> {
    if draft.content.len() > MAX_CONTENT {
        return Err(AppError::DraftTooLarge);
    }
    fs::create_dir_all(dir).map_err(|err| AppError::from_io(dir, err))?;
    let json = serde_json::to_string(draft).map_err(|_| AppError::Io)?;
    documents::write_atomic(&dir.join(FILE), &json)
}

/// A missing or unreadable draft is no draft: recovery must never block the start.
pub fn read(dir: &Path) -> Option<Draft> {
    let path = dir.join(FILE);
    let json = fs::read_to_string(&path).ok()?;
    serde_json::from_str(&json)
        .inspect_err(|err| eprintln!("invalid draft {}: {err}", path.display()))
        .ok()
}

pub fn delete(dir: &Path) -> Result<(), AppError> {
    let path = dir.join(FILE);
    match fs::remove_file(&path) {
        Err(err) if err.kind() != io::ErrorKind::NotFound => Err(AppError::from_io(&path, err)),
        _ => Ok(()),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn draft(path: Option<&str>, content: &str) -> Draft {
        Draft {
            path: path.map(PathBuf::from),
            content: content.to_string(),
            saved: 1_766_000_000_000,
        }
    }

    #[test]
    fn writes_reads_and_deletes() {
        let dir = tempfile::tempdir().unwrap();
        let recovery = dir.path().join("recovery");
        assert_eq!(read(&recovery), None);
        write(&recovery, &draft(None, "# Rascunho\n")).unwrap();
        write(&recovery, &draft(Some("/livro/um.md"), "# Um\n")).unwrap();
        assert_eq!(read(&recovery), Some(draft(Some("/livro/um.md"), "# Um\n")));
        delete(&recovery).unwrap();
        assert_eq!(read(&recovery), None);
        delete(&recovery).unwrap();
    }

    #[test]
    fn rejects_huge_content() {
        let dir = tempfile::tempdir().unwrap();
        let huge = "a".repeat(MAX_CONTENT + 1);
        assert_eq!(
            write(dir.path(), &draft(None, &huge)),
            Err(AppError::DraftTooLarge)
        );
        assert_eq!(read(dir.path()), None);
    }

    #[test]
    fn ignores_a_corrupt_draft() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join(FILE), "{").unwrap();
        assert_eq!(read(dir.path()), None);
    }
}
