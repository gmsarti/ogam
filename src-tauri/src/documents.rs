use crate::error::AppError;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Path, PathBuf};

pub fn is_markdown(path: &Path) -> bool {
    path.extension()
        .is_some_and(|ext| ext.eq_ignore_ascii_case("md"))
}

fn ensure_markdown(path: &Path) -> Result<(), AppError> {
    if is_markdown(path) {
        Ok(())
    } else {
        Err(AppError::NotMarkdown)
    }
}

pub fn read(path: &Path) -> Result<String, AppError> {
    ensure_markdown(path)?;
    fs::read_to_string(path).map_err(|err| AppError::from_io(path, err))
}

/// Writes to a temp file next to the target, then renames it over the target,
/// so a failed write never leaves a half-written document.
pub fn write(path: &Path, content: &str) -> Result<(), AppError> {
    ensure_markdown(path)?;
    write_atomic(path, content)
}

/// Creates a `.md` file with `content`, creating its folder if needed.
/// An existing file is left untouched.
pub fn create(path: &Path, content: &str) -> Result<(), AppError> {
    ensure_markdown(path)?;
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent).map_err(|err| AppError::from_io(parent, err))?;
    }
    let result = File::create_new(path).and_then(|mut file| {
        file.write_all(content.as_bytes())?;
        file.sync_all()
    });
    match result {
        Err(err) if err.kind() == io::ErrorKind::AlreadyExists => Ok(()),
        other => other.map_err(|err| AppError::from_io(path, err)),
    }
}

pub fn write_atomic(path: &Path, content: impl AsRef<[u8]>) -> Result<(), AppError> {
    let mut tmp = path.as_os_str().to_owned();
    tmp.push(".ogam-tmp");
    let tmp = PathBuf::from(tmp);
    let result = write_synced(&tmp, content.as_ref()).and_then(|()| fs::rename(&tmp, path));
    if let Err(err) = result {
        let _ = fs::remove_file(&tmp);
        return Err(AppError::from_io(path, err));
    }
    Ok(())
}

fn write_synced(path: &Path, content: &[u8]) -> io::Result<()> {
    let mut file = File::create(path)?;
    file.write_all(content)?;
    file.sync_all()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn writes_and_reads_back() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("doc.md");
        write(&path, "# Título\n\nTexto.\n").unwrap();
        assert_eq!(read(&path).unwrap(), "# Título\n\nTexto.\n");
    }

    #[test]
    fn overwrites_without_leaving_temp_file() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("doc.MD");
        write(&path, "old").unwrap();
        write(&path, "new").unwrap();
        assert_eq!(read(&path).unwrap(), "new");
        assert_eq!(fs::read_dir(dir.path()).unwrap().count(), 1);
    }

    #[test]
    fn rejects_non_markdown() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("notes.txt");
        assert_eq!(write(&path, "x"), Err(AppError::NotMarkdown));
        assert_eq!(read(&path), Err(AppError::NotMarkdown));
        assert!(!path.exists());
    }

    #[test]
    fn reports_missing_file() {
        let dir = tempfile::tempdir().unwrap();
        assert_eq!(
            read(&dir.path().join("missing.md")),
            Err(AppError::NotFound)
        );
    }

    #[test]
    fn reports_invalid_utf8() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("binary.md");
        fs::write(&path, [0xff, 0xfe, 0x00]).unwrap();
        assert_eq!(read(&path), Err(AppError::NotUtf8));
    }

    #[test]
    fn failed_write_keeps_original() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("doc.md");
        write(&path, "original").unwrap();
        // A directory at the temp path makes File::create fail.
        fs::create_dir(path.with_extension("md.ogam-tmp")).unwrap();
        assert!(write(&path, "new").is_err());
        assert_eq!(read(&path).unwrap(), "original");
    }

    #[test]
    fn create_never_overwrites() {
        let dir = tempfile::tempdir().unwrap();
        let path = dir.path().join("diario/2026-12-16.md");
        create(&path, "# 2026-12-16\n").unwrap();
        fs::write(&path, "editado").unwrap();
        create(&path, "# 2026-12-16\n").unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "editado");
    }
}
