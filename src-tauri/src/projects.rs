use crate::assets::is_image;
use crate::documents::is_markdown;
use crate::error::AppError;
use serde::Serialize;
use std::fs;
use std::path::{Path, PathBuf};

/// A node in the project tree: a `.md` file, an image or a folder.
#[derive(Debug, Serialize, PartialEq, Eq)]
#[serde(tag = "kind", rename_all = "lowercase")]
pub enum Entry {
    Folder {
        name: String,
        path: PathBuf,
        children: Vec<Entry>,
    },
    File {
        name: String,
        path: PathBuf,
    },
    /// Shown so pasted images can be found; not opened in the editor.
    Image {
        name: String,
        path: PathBuf,
    },
}

/// Lists folders, `.md` files and images under `root`: folders first, then by name.
/// Hidden entries (`.ogam`, `.git`, …) and symlinks are skipped, so the walk
/// never loops or leaves the project.
pub fn list(root: &Path) -> Result<Vec<Entry>, AppError> {
    let mut entries = Vec::new();
    for item in fs::read_dir(root).map_err(|err| AppError::from_io(root, err))? {
        let item = item.map_err(|err| AppError::from_io(root, err))?;
        let name = item.file_name().to_string_lossy().into_owned();
        if name.starts_with('.') {
            continue;
        }
        let path = item.path();
        // file_type() does not follow symlinks.
        let kind = item
            .file_type()
            .map_err(|err| AppError::from_io(&path, err))?;
        if kind.is_dir() {
            let children = list(&path)?;
            entries.push(Entry::Folder {
                name,
                path,
                children,
            });
        } else if kind.is_file() && is_markdown(&path) {
            entries.push(Entry::File { name, path });
        } else if kind.is_file() && is_image(&path) {
            entries.push(Entry::Image { name, path });
        }
    }
    entries.sort_by_key(|entry| match entry {
        Entry::Folder { name, .. } => (0, name.to_lowercase()),
        Entry::File { name, .. } | Entry::Image { name, .. } => (1, name.to_lowercase()),
    });
    Ok(entries)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn names(entries: &[Entry]) -> Vec<&str> {
        entries
            .iter()
            .map(|entry| match entry {
                Entry::Folder { name, .. }
                | Entry::File { name, .. }
                | Entry::Image { name, .. } => name.as_str(),
            })
            .collect()
    }

    #[test]
    fn lists_markdown_files_and_folders_sorted() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::write(root.join("b.md"), "").unwrap();
        fs::write(root.join("A.md"), "").unwrap();
        fs::write(root.join("image.png"), "").unwrap();
        fs::write(root.join("dados.csv"), "").unwrap();
        fs::create_dir(root.join("notas")).unwrap();
        fs::write(root.join("notas/dia.md"), "").unwrap();

        let entries = list(root).unwrap();
        assert_eq!(names(&entries), ["notas", "A.md", "b.md", "image.png"]);
        assert!(matches!(entries[3], Entry::Image { .. }));
        let Entry::Folder { children, path, .. } = &entries[0] else {
            panic!("expected folder");
        };
        assert_eq!(path, &root.join("notas"));
        assert_eq!(names(children), ["dia.md"]);
    }

    #[test]
    fn skips_hidden_entries() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::create_dir(root.join(".ogam")).unwrap();
        fs::write(root.join(".ogam/x.md"), "").unwrap();
        fs::write(root.join(".oculto.md"), "").unwrap();
        fs::write(root.join("nota.md"), "").unwrap();

        assert_eq!(names(&list(root).unwrap()), ["nota.md"]);
    }

    #[cfg(unix)]
    #[test]
    fn skips_symlinks() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path();
        fs::write(root.join("nota.md"), "").unwrap();
        std::os::unix::fs::symlink(root, root.join("loop")).unwrap();
        std::os::unix::fs::symlink(root.join("nota.md"), root.join("atalho.md")).unwrap();

        assert_eq!(names(&list(root).unwrap()), ["nota.md"]);
    }

    #[test]
    fn reports_missing_root() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(list(&dir.path().join("nada")), Err(AppError::NotFound));
    }
}
