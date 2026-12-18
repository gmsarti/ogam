use crate::documents::is_markdown;
use crate::error::AppError;
use crate::files::inside;
use std::fs::{self, File};
use std::io::{self, Write};
use std::path::{Component, Path, PathBuf};

// Formats WebKit on macOS draws in an <img>.
const IMAGE_EXTENSIONS: [&str; 13] = [
    "png", "jpg", "jpeg", "gif", "webp", "svg", "bmp", "ico", "avif", "tif", "tiff", "heic", "heif",
];
const MAX_BYTES: usize = 20 * 1024 * 1024;

pub(crate) fn is_image(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| IMAGE_EXTENSIONS.contains(&ext.to_lowercase().as_str()))
}

fn canonical(path: &Path) -> Result<PathBuf, AppError> {
    path.canonicalize()
        .map_err(|err| AppError::from_io(path, err))
}

/// The folder images may live in: the project root, or the open file's folder.
fn base(root: Option<&Path>, file: &Path) -> Result<PathBuf, AppError> {
    if !is_markdown(file) {
        return Err(AppError::NotMarkdown);
    }
    match root {
        Some(root) => {
            inside(root, file)?;
            canonical(root)
        }
        None => canonical(file.parent().ok_or(AppError::NotFound)?),
    }
}

/// One file name: letters, digits, `-`, `_` and `.`; anything else becomes `-`.
fn sanitize(name: &str) -> String {
    let name = name.rsplit(['/', '\\']).next().unwrap_or_default();
    let mut clean = String::new();
    for c in name.chars() {
        let c = if c.is_alphanumeric() || c == '_' || c == '.' {
            c
        } else {
            '-'
        };
        if !(c == '-' && clean.ends_with('-')) {
            clean.push(c);
        }
    }
    let clean = clean.trim_start_matches(['.', '-']).to_owned();
    if Path::new(&clean)
        .file_stem()
        .is_none_or(|stem| stem.is_empty())
    {
        format!("imagem{clean}")
    } else {
        clean
    }
}

/// `to` written relative to the folder `from`, with forward slashes.
fn relative(from: &Path, to: &Path) -> String {
    let from: Vec<Component> = from.components().collect();
    let to: Vec<Component> = to.components().collect();
    let common = from.iter().zip(&to).take_while(|(a, b)| a == b).count();
    let up = std::iter::repeat_n("..".to_owned(), from.len() - common);
    let down = to[common..]
        .iter()
        .map(|c| c.as_os_str().to_string_lossy().into_owned());
    up.chain(down).collect::<Vec<_>>().join("/")
}

/// Saves an image in `assets/` (at the project root, or next to `file`) under a
/// sanitized, unused name, and returns its path relative to `file`.
pub fn save(
    root: Option<&Path>,
    file: &Path,
    name: &str,
    bytes: &[u8],
) -> Result<String, AppError> {
    let name = sanitize(name);
    if !is_image(Path::new(&name)) {
        return Err(AppError::NotImage);
    }
    if bytes.len() > MAX_BYTES {
        return Err(AppError::TooLarge);
    }
    let base = base(root, file)?;
    let dir = base.join("assets");
    fs::create_dir_all(&dir).map_err(|err| AppError::from_io(&dir, err))?;
    // A symlinked assets/ must not lead out of the base folder.
    let dir = canonical(&dir)?;
    if !dir.starts_with(&base) {
        return Err(AppError::OutsideProject);
    }
    let path = Path::new(&name);
    let stem = path.file_stem().unwrap_or_default().to_string_lossy();
    let ext = path.extension().unwrap_or_default().to_string_lossy();
    let mut n = 1;
    loop {
        let target = if n == 1 {
            dir.join(&name)
        } else {
            dir.join(format!("{stem}-{n}.{ext}"))
        };
        let result = File::create_new(&target).and_then(|mut out| {
            out.write_all(bytes)?;
            out.sync_all()
        });
        match result {
            Ok(()) => {
                let from = canonical(file)?;
                return Ok(relative(from.parent().unwrap_or(&base), &target));
            }
            Err(err) if err.kind() == io::ErrorKind::AlreadyExists => n += 1,
            Err(err) => {
                let _ = fs::remove_file(&target);
                return Err(AppError::from_io(&target, err));
            }
        }
    }
}

/// Reads the image at `src` (relative to `file`), which must be inside the
/// project root, or the open file's folder for a file outside a project.
pub fn read(root: Option<&Path>, file: &Path, src: &str) -> Result<Vec<u8>, AppError> {
    let base = base(root, file)?;
    let doc = canonical(file)?;
    let target = canonical(&doc.parent().unwrap_or(&base).join(src))?;
    if !target.starts_with(&base) {
        return Err(AppError::OutsideProject);
    }
    if !is_image(&target) {
        return Err(AppError::NotImage);
    }
    fs::read(&target).map_err(|err| AppError::from_io(&target, err))
}

/// The bytes of an image file of the project, for the image viewer.
pub fn read_in_project(root: &Path, path: &Path) -> Result<Vec<u8>, AppError> {
    let target = inside(root, path)?;
    if !is_image(&target) {
        return Err(AppError::NotImage);
    }
    let size = fs::metadata(&target)
        .map_err(|err| AppError::from_io(&target, err))?
        .len();
    if size > MAX_BYTES as u64 {
        return Err(AppError::TooLarge);
    }
    fs::read(&target).map_err(|err| AppError::from_io(&target, err))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn project() -> (tempfile::TempDir, PathBuf, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        fs::create_dir_all(root.join("livro/parte")).unwrap();
        let file = root.join("livro/parte/cap.md");
        fs::write(&file, "# Cap\n").unwrap();
        (dir, root, file)
    }

    #[test]
    fn sanitizes_names() {
        assert_eq!(sanitize("Foto da Praia.PNG"), "Foto-da-Praia.PNG");
        assert_eq!(sanitize("../../etc/x.png"), "x.png");
        assert_eq!(sanitize("..\\x.png"), "x.png");
        assert_eq!(sanitize(".png"), "png");
        assert_eq!(sanitize(""), "imagem");
        assert_eq!(sanitize("ação (1).jpg"), "ação-1-.jpg");
    }

    #[test]
    fn saves_in_project_assets_without_overwriting() {
        let (_dir, root, file) = project();
        let first = save(Some(&root), &file, "foto.png", b"a").unwrap();
        let second = save(Some(&root), &file, "foto.png", b"b").unwrap();
        let third = save(Some(&root), &file, "foto.png", b"c").unwrap();
        assert_eq!(first, "../../assets/foto.png");
        assert_eq!(second, "../../assets/foto-2.png");
        assert_eq!(third, "../../assets/foto-3.png");
        assert_eq!(fs::read(root.join("assets/foto.png")).unwrap(), b"a");
        assert_eq!(read(Some(&root), &file, &second).unwrap(), b"b");
    }

    #[test]
    fn saves_next_to_a_file_outside_a_project() {
        let (_dir, root, _) = project();
        let file = root.join("solto.md");
        fs::write(&file, "").unwrap();
        assert_eq!(
            save(None, &file, "a b.gif", b"x").unwrap(),
            "assets/a-b.gif"
        );
        assert!(root.join("assets/a-b.gif").exists());
    }

    #[test]
    fn rejects_bad_extension_size_and_document() {
        let (_dir, root, file) = project();
        assert_eq!(
            save(Some(&root), &file, "x.exe", b"x"),
            Err(AppError::NotImage)
        );
        let big = vec![0; MAX_BYTES + 1];
        assert_eq!(
            save(Some(&root), &file, "x.png", &big),
            Err(AppError::TooLarge)
        );
        let txt = root.join("a.txt");
        fs::write(&txt, "").unwrap();
        assert_eq!(
            save(Some(&root), &txt, "x.png", b"x"),
            Err(AppError::NotMarkdown)
        );
        assert!(!root.join("assets").exists());
    }

    #[test]
    fn read_rejects_traversal_and_non_images() {
        let (_dir, root, file) = project();
        let other = tempfile::tempdir().unwrap();
        let outside = other.path().canonicalize().unwrap().join("x.png");
        fs::write(&outside, "").unwrap();
        let up = format!(
            "../../../{}/x.png",
            outside
                .parent()
                .unwrap()
                .file_name()
                .unwrap()
                .to_string_lossy()
        );
        assert_eq!(read(Some(&root), &file, &up), Err(AppError::OutsideProject));
        assert_eq!(
            read(Some(&root), &file, outside.to_str().unwrap()),
            Err(AppError::OutsideProject)
        );
        fs::write(root.join("livro/parte/notas.md"), "").unwrap();
        assert_eq!(
            read(Some(&root), &file, "notas.md"),
            Err(AppError::NotImage)
        );
        // Outside a project, only the file's folder tree is readable.
        fs::write(root.join("livro/x.png"), "").unwrap();
        assert_eq!(read(None, &file, "../x.png"), Err(AppError::OutsideProject));
        assert_eq!(read(Some(&root), &file, "../x.png").unwrap(), b"");
    }

    #[test]
    fn relative_paths() {
        assert_eq!(
            relative(Path::new("/p/a"), Path::new("/p/assets/x.png")),
            "../assets/x.png"
        );
        assert_eq!(
            relative(Path::new("/p"), Path::new("/p/assets/x.png")),
            "assets/x.png"
        );
    }

    #[test]
    fn reads_project_images_only() {
        let (_dir, root, file) = project();
        fs::write(root.join("anim.GIF"), b"GIF89a").unwrap();
        fs::write(root.join("foto.heic"), b"h").unwrap();
        assert_eq!(
            read_in_project(&root, &root.join("anim.GIF")).unwrap(),
            b"GIF89a"
        );
        assert!(read_in_project(&root, &root.join("foto.heic")).is_ok());
        assert!(matches!(
            read_in_project(&root, &file),
            Err(AppError::NotImage)
        ));
        let outside = tempfile::tempdir().unwrap();
        fs::write(outside.path().join("x.png"), b"x").unwrap();
        assert!(read_in_project(&root, &outside.path().join("x.png")).is_err());
    }
}
