use crate::documents::write_atomic;
use crate::error::AppError;
use std::path::Path;

const EXTENSIONS: [&str; 2] = ["html", "docx"];

/// Writes an exported `.html` or `.docx` atomically; any other extension is refused.
pub fn write(path: &Path, bytes: &[u8]) -> Result<(), AppError> {
    let allowed = path
        .extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| EXTENSIONS.iter().any(|e| ext.eq_ignore_ascii_case(e)));
    if !allowed {
        return Err(AppError::NotExport);
    }
    write_atomic(path, bytes)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn writes_html_and_docx_bytes() {
        let dir = tempfile::tempdir().unwrap();
        let html = dir.path().join("livro.HTML");
        write(&html, b"<p>oi</p>").unwrap();
        assert_eq!(fs::read(&html).unwrap(), b"<p>oi</p>");
        let docx = dir.path().join("livro.docx");
        write(&docx, &[0x50, 0x4b, 0x00, 0xff]).unwrap();
        assert_eq!(fs::read(&docx).unwrap(), [0x50, 0x4b, 0x00, 0xff]);
    }

    #[test]
    fn refuses_other_extensions() {
        let dir = tempfile::tempdir().unwrap();
        for name in ["livro.md", "livro.pdf", "livro"] {
            let path = dir.path().join(name);
            assert_eq!(write(&path, b"x"), Err(AppError::NotExport));
            assert!(!path.exists());
        }
    }
}
