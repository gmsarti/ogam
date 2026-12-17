use crate::error::AppError;
use std::fs::{self, File};
use std::io;
use std::path::{Component, Path, PathBuf};

/// A file or folder name typed by the user: one path component, not hidden.
fn check_name(name: &str) -> Result<&str, AppError> {
    let hidden_or_blank = name.is_empty() || name.trim() != name || name.starts_with('.');
    if hidden_or_blank || name.contains(['/', '\\']) {
        return Err(AppError::InvalidName);
    }
    Ok(name)
}

fn with_md(name: &str) -> String {
    if name.to_lowercase().ends_with(".md") {
        name.to_owned()
    } else {
        format!("{name}.md")
    }
}

/// Resolves `path` and fails unless it is strictly inside `root`.
pub fn inside(root: &Path, path: &Path) -> Result<PathBuf, AppError> {
    if path.components().any(|c| c == Component::ParentDir) {
        return Err(AppError::OutsideProject);
    }
    let root = root
        .canonicalize()
        .map_err(|err| AppError::from_io(root, err))?;
    let resolved = path
        .canonicalize()
        .map_err(|err| AppError::from_io(path, err))?;
    if resolved == root || !resolved.starts_with(&root) {
        return Err(AppError::OutsideProject);
    }
    Ok(resolved)
}

fn folder_in(root: &Path, folder: &Path) -> Result<PathBuf, AppError> {
    if folder == root {
        root.canonicalize()
            .map_err(|err| AppError::from_io(root, err))
    } else {
        inside(root, folder)
    }
}

fn already_exists(path: &Path, err: io::Error) -> AppError {
    if err.kind() == io::ErrorKind::AlreadyExists {
        AppError::AlreadyExists
    } else {
        AppError::from_io(path, err)
    }
}

/// Creates an empty `<name>.md` in `folder` (the project root or inside it).
pub fn create_file(root: &Path, folder: &Path, name: &str) -> Result<PathBuf, AppError> {
    let path = folder_in(root, folder)?.join(with_md(check_name(name)?));
    File::create_new(&path).map_err(|err| already_exists(&path, err))?;
    Ok(path)
}

pub fn create_folder(root: &Path, folder: &Path, name: &str) -> Result<PathBuf, AppError> {
    let path = folder_in(root, folder)?.join(check_name(name)?);
    fs::create_dir(&path).map_err(|err| already_exists(&path, err))?;
    Ok(path)
}

/// Renames a file or folder in place. Files keep the `.md` extension, and an
/// existing item with the new name is never overwritten.
pub fn rename(root: &Path, path: &Path, name: &str) -> Result<PathBuf, AppError> {
    let from = inside(root, path)?;
    let name = check_name(name)?;
    let name = if from.is_dir() {
        name.to_owned()
    } else {
        with_md(name)
    };
    let to = from.with_file_name(name);
    // Same item: a case-only rename on a case-insensitive disk.
    let same = to.canonicalize().is_ok_and(|existing| existing == from);
    if to.exists() && !same {
        return Err(AppError::AlreadyExists);
    }
    fs::rename(&from, &to).map_err(|err| AppError::from_io(&from, err))?;
    Ok(to)
}

/// Moves a file or folder into `folder` (the project root or inside it),
/// never overwriting and never into itself. Returns the new path.
pub fn move_to(root: &Path, path: &Path, folder: &Path) -> Result<PathBuf, AppError> {
    let from = inside(root, path)?;
    let folder = folder_in(root, folder)?;
    if folder.starts_with(&from) {
        return Err(AppError::CannotMove);
    }
    let to = folder.join(from.file_name().ok_or(AppError::CannotMove)?);
    if to == from {
        return Ok(to);
    }
    if to.exists() {
        return Err(AppError::AlreadyExists);
    }
    fs::rename(&from, &to).map_err(|err| AppError::from_io(&from, err))?;
    Ok(to)
}

/// Copies a file next to itself as "<name> cópia.md", "<name> cópia 2.md", …
pub fn duplicate(root: &Path, path: &Path) -> Result<PathBuf, AppError> {
    let from = inside(root, path)?;
    let content = fs::read(&from).map_err(|err| AppError::from_io(&from, err))?;
    let stem = from
        .file_stem()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned();
    for n in 1.. {
        let suffix = if n == 1 {
            " cópia".to_owned()
        } else {
            format!(" cópia {n}")
        };
        let to = from.with_file_name(format!("{stem}{suffix}.md"));
        match File::create_new(&to) {
            Ok(_) => {
                fs::write(&to, &content).map_err(|err| AppError::from_io(&to, err))?;
                return Ok(to);
            }
            Err(err) if err.kind() == io::ErrorKind::AlreadyExists => continue,
            Err(err) => return Err(AppError::from_io(&to, err)),
        }
    }
    unreachable!("an unused copy name always exists")
}

/// Moves a file or folder to the system trash, so it can be recovered.
pub fn trash(root: &Path, path: &Path) -> Result<(), AppError> {
    let target = inside(root, path)?;
    #[allow(unused_mut)]
    let mut context = trash::TrashContext::default();
    #[cfg(target_os = "macos")]
    {
        use trash::macos::{DeleteMethod, TrashContextExtMacos};
        // NSFileManager needs no Automation permission, unlike asking Finder.
        context.set_delete_method(DeleteMethod::NsFileManager);
    }
    context.delete(&target).map_err(|err| {
        eprintln!("trash error on {}: {err}", target.display());
        AppError::Io
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    fn project() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        (dir, root)
    }

    #[test]
    fn creates_files_and_folders_without_overwriting() {
        let (_dir, root) = project();
        let folder = create_folder(&root, &root, "capitulos").unwrap();
        let file = create_file(&root, &folder, "um").unwrap();
        assert_eq!(file, root.join("capitulos/um.md"));
        fs::write(&file, "texto").unwrap();

        assert_eq!(
            create_file(&root, &folder, "um.md"),
            Err(AppError::AlreadyExists)
        );
        assert_eq!(
            create_folder(&root, &root, "capitulos"),
            Err(AppError::AlreadyExists)
        );
        assert_eq!(fs::read_to_string(&file).unwrap(), "texto");
    }

    #[test]
    fn rejects_bad_names_and_paths_outside_the_project() {
        let (dir, root) = project();
        for name in ["", ".oculto", "a/b", "..", " nota"] {
            assert_eq!(
                create_file(&root, &root, name),
                Err(AppError::InvalidName),
                "{name:?}"
            );
        }
        let outside = dir.path().parent().unwrap();
        assert_eq!(
            create_file(&root, outside, "x"),
            Err(AppError::OutsideProject)
        );
        assert_eq!(rename(&root, &root, "outro"), Err(AppError::OutsideProject));
        assert_eq!(
            trash(&root, &root.join("..").join("x")),
            Err(AppError::OutsideProject)
        );
    }

    #[test]
    fn rename_keeps_md_and_never_overwrites() {
        let (_dir, root) = project();
        let a = create_file(&root, &root, "a").unwrap();
        create_file(&root, &root, "b").unwrap();

        assert_eq!(rename(&root, &a, "b"), Err(AppError::AlreadyExists));
        let renamed = rename(&root, &a, "Prefácio").unwrap();
        assert_eq!(renamed, root.join("Prefácio.md"));
        assert!(!a.exists());

        let folder = create_folder(&root, &root, "notas").unwrap();
        assert_eq!(
            rename(&root, &folder, "ideias").unwrap(),
            root.join("ideias")
        );
    }

    #[test]
    fn rename_allows_changing_only_the_case() {
        let (_dir, root) = project();
        let file = create_file(&root, &root, "nota").unwrap();
        let renamed = rename(&root, &file, "Nota").unwrap();
        assert_eq!(renamed.file_name().unwrap(), "Nota.md");
    }

    #[test]
    fn duplicate_picks_a_free_name() {
        let (_dir, root) = project();
        let file = create_file(&root, &root, "conto").unwrap();
        fs::write(&file, "era uma vez").unwrap();

        let first = duplicate(&root, &file).unwrap();
        let second = duplicate(&root, &file).unwrap();
        assert_eq!(first, root.join("conto cópia.md"));
        assert_eq!(second, root.join("conto cópia 2.md"));
        assert_eq!(fs::read_to_string(second).unwrap(), "era uma vez");
    }

    #[test]
    fn move_never_overwrites_or_goes_into_itself() {
        let (_dir, root) = project();
        let a = create_folder(&root, &root, "a").unwrap();
        let b = create_folder(&root, &a, "b").unwrap();
        let note = create_file(&root, &root, "nota").unwrap();
        create_file(&root, &b, "nota").unwrap();

        assert_eq!(move_to(&root, &a, &b), Err(AppError::CannotMove));
        assert_eq!(move_to(&root, &a, &a), Err(AppError::CannotMove));
        assert_eq!(move_to(&root, &note, &b), Err(AppError::AlreadyExists));
        assert_eq!(move_to(&root, &note, &root), Ok(note.clone()));

        let moved = move_to(&root, &note, &a).unwrap();
        assert_eq!(moved, a.join("nota.md"));
        assert!(moved.exists() && !note.exists());
        assert_eq!(move_to(&root, &b, &root), Ok(root.join("b")));
    }
}
