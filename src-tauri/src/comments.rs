use crate::documents::write_atomic;
use crate::error::AppError;
use crate::files::inside;
use crate::sections::relative;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};
use std::fs;
use std::io;
use std::path::{Path, PathBuf};
use std::time::{SystemTime, UNIX_EPOCH};

/// A comment anchored to a passage of a file; see ADR 0003.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
pub struct Comment {
    pub id: String,
    /// Path relative to the project root, `/`-separated.
    pub file: String,
    pub quote: String,
    pub prefix: String,
    pub suffix: String,
    pub body: String,
    pub author: String,
    pub created: String,
    pub resolved: bool,
    /// Fields written by newer versions are kept.
    #[serde(flatten)]
    pub extra: Map<String, Value>,
}

/// What the UI sends to create a comment.
#[derive(Debug, Deserialize)]
pub struct NewComment {
    pub quote: String,
    pub prefix: String,
    pub suffix: String,
    pub body: String,
}

fn store_path(root: &Path) -> PathBuf {
    root.join(".ogam").join("comments.json")
}

/// The comments of `path`, in creation order.
pub fn read(root: &Path, path: &Path) -> Result<Vec<Comment>, AppError> {
    let file = file_key(root, path)?;
    let (_, comments) = load(root)?;
    Ok(comments.into_iter().filter(|c| c.file == file).collect())
}

pub fn add(root: &Path, path: &Path, new: NewComment) -> Result<Comment, AppError> {
    let file = file_key(root, path)?;
    if new.quote.trim().is_empty() || new.body.trim().is_empty() {
        return Err(AppError::InvalidComment);
    }
    let (mut store, mut comments) = load(root)?;
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default();
    let mut nanos = now.as_nanos();
    while comments.iter().any(|c| c.id == format!("{nanos:x}")) {
        nanos += 1;
    }
    let comment = Comment {
        id: format!("{nanos:x}"),
        file,
        quote: new.quote,
        prefix: new.prefix,
        suffix: new.suffix,
        body: new.body.trim().to_owned(),
        author: "Você".into(),
        created: iso_utc(now.as_secs()),
        resolved: false,
        extra: Map::new(),
    };
    comments.push(comment.clone());
    save(root, &mut store, &comments)?;
    Ok(comment)
}

pub fn set_resolved(root: &Path, id: &str, resolved: bool) -> Result<(), AppError> {
    let (mut store, mut comments) = load(root)?;
    let comment = comments
        .iter_mut()
        .find(|c| c.id == id)
        .ok_or(AppError::NotFound)?;
    comment.resolved = resolved;
    save(root, &mut store, &comments)
}

pub fn delete(root: &Path, id: &str) -> Result<(), AppError> {
    let (mut store, mut comments) = load(root)?;
    comments.retain(|c| c.id != id);
    save(root, &mut store, &comments)
}

/// Keeps comments with their file after it (or a parent folder) moved from
/// `from` to `to`, and drops them when it was removed (`to` is `None`).
/// Writes nothing when no comment is affected.
pub fn entry_changed(root: &Path, from: &Path, to: Option<&Path>) -> Result<(), AppError> {
    let Some(old) = relative(root, from) else {
        return Ok(());
    };
    if !store_path(root).exists() {
        return Ok(());
    }
    let new = to.and_then(|to| relative(root, to));
    let (mut store, mut comments) = load(root)?;
    let before = comments.clone();
    comments.retain_mut(|comment| {
        let rest = if comment.file == old {
            ""
        } else if let Some(rest) = comment.file.strip_prefix(&format!("{old}/")) {
            rest
        } else {
            return true;
        };
        match &new {
            Some(new) if rest.is_empty() => comment.file = new.clone(),
            Some(new) => comment.file = format!("{new}/{rest}"),
            None => return false,
        }
        true
    });
    if comments == before {
        return Ok(());
    }
    save(root, &mut store, &comments)
}

fn file_key(root: &Path, path: &Path) -> Result<String, AppError> {
    let path = inside(root, path)?;
    relative(root, &path).ok_or(AppError::OutsideProject)
}

fn load(root: &Path) -> Result<(Map<String, Value>, Vec<Comment>), AppError> {
    let path = store_path(root);
    let store: Map<String, Value> = match fs::read_to_string(&path) {
        Ok(text) => serde_json::from_str(&text).map_err(|_| AppError::InvalidComments)?,
        Err(err) if err.kind() == io::ErrorKind::NotFound => Map::new(),
        Err(err) => return Err(AppError::from_io(&path, err)),
    };
    let comments = match store.get("comments") {
        None => Vec::new(),
        Some(list) => {
            serde_json::from_value(list.clone()).map_err(|_| AppError::InvalidComments)?
        }
    };
    Ok((store, comments))
}

fn save(root: &Path, store: &mut Map<String, Value>, comments: &[Comment]) -> Result<(), AppError> {
    store.insert("version".into(), Value::from(1));
    store.insert(
        "comments".into(),
        serde_json::to_value(comments).map_err(|_| AppError::InvalidComments)?,
    );
    let ogam = root.join(".ogam");
    fs::create_dir_all(&ogam).map_err(|err| AppError::from_io(&ogam, err))?;
    let json = serde_json::to_string_pretty(store).map_err(|_| AppError::InvalidComments)?;
    write_atomic(&store_path(root), &(json + "\n"))
}

/// `YYYY-MM-DDTHH:MM:SSZ` for seconds since the Unix epoch (civil-from-days, H. Hinnant).
pub(crate) fn iso_utc(secs: u64) -> String {
    let days = (secs / 86_400) as i64;
    let rem = secs % 86_400;
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let day = doy - (153 * mp + 2) / 5 + 1;
    let month = if mp < 10 { mp + 3 } else { mp - 9 };
    let year = yoe + era * 400 + i64::from(month <= 2);
    format!(
        "{year:04}-{month:02}-{day:02}T{:02}:{:02}:{:02}Z",
        rem / 3600,
        rem % 3600 / 60,
        rem % 60
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    fn project() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        fs::create_dir(root.join("cap")).unwrap();
        fs::write(root.join("cap/um.md"), "Texto.\n").unwrap();
        (dir, root)
    }

    fn new(body: &str) -> NewComment {
        NewComment {
            quote: "Texto".into(),
            prefix: String::new(),
            suffix: ".".into(),
            body: body.into(),
        }
    }

    #[test]
    fn formats_utc_timestamps() {
        assert_eq!(iso_utc(0), "1970-01-01T00:00:00Z");
        assert_eq!(iso_utc(1_709_210_096), "2024-02-29T12:34:56Z");
    }

    #[test]
    fn adds_resolves_and_deletes_without_touching_the_file() {
        let (_dir, root) = project();
        let file = root.join("cap/um.md");
        let a = add(&root, &file, new("Reescrever")).unwrap();
        let b = add(&root, &file, new("Conferir")).unwrap();
        assert_ne!(a.id, b.id);
        assert_eq!((a.file.as_str(), a.author.as_str()), ("cap/um.md", "Você"));

        set_resolved(&root, &a.id, true).unwrap();
        delete(&root, &b.id).unwrap();

        let comments = read(&root, &file).unwrap();
        assert_eq!(comments.len(), 1);
        assert!(comments[0].resolved);
        assert_eq!(fs::read_to_string(&file).unwrap(), "Texto.\n");
        assert_eq!(set_resolved(&root, "x", true), Err(AppError::NotFound));
    }

    #[test]
    fn rejects_files_outside_the_project_and_empty_bodies() {
        let (_dir, root) = project();
        let outside = tempfile::NamedTempFile::new().unwrap();
        assert_eq!(
            add(&root, outside.path(), new("x")),
            Err(AppError::OutsideProject)
        );
        assert_eq!(
            add(&root, &root.join("cap/um.md"), new("  ")),
            Err(AppError::InvalidComment)
        );
        assert!(!root.join(".ogam").exists());
    }

    #[test]
    fn follows_renames_and_moves_and_drops_trashed_files() {
        let (_dir, root) = project();
        fs::write(root.join("dois.md"), "Texto.\n").unwrap();
        add(&root, &root.join("cap/um.md"), new("a")).unwrap();
        add(&root, &root.join("dois.md"), new("b")).unwrap();

        fs::rename(root.join("cap"), root.join("ato")).unwrap();
        entry_changed(&root, &root.join("cap"), Some(&root.join("ato"))).unwrap();
        fs::rename(root.join("ato/um.md"), root.join("um.md")).unwrap();
        entry_changed(&root, &root.join("ato/um.md"), Some(&root.join("um.md"))).unwrap();
        entry_changed(&root, &root.join("dois.md"), None).unwrap();

        let comments = read(&root, &root.join("um.md")).unwrap();
        assert_eq!(comments.len(), 1);
        assert_eq!(comments[0].body, "a");
        let json = fs::read_to_string(store_path(&root)).unwrap();
        assert!(!json.contains("dois.md"), "{json}");
    }

    #[test]
    fn unrelated_changes_write_nothing() {
        let (_dir, root) = project();
        entry_changed(&root, &root.join("cap"), Some(&root.join("ato"))).unwrap();
        assert!(!root.join(".ogam").exists());
    }

    #[test]
    fn invalid_store_is_reported_not_overwritten_and_unknown_fields_kept() {
        let (_dir, root) = project();
        let file = root.join("cap/um.md");
        fs::create_dir(root.join(".ogam")).unwrap();
        fs::write(store_path(&root), "{ quebrado").unwrap();
        assert_eq!(read(&root, &file), Err(AppError::InvalidComments));
        assert!(add(&root, &file, new("x")).is_err());
        assert_eq!(fs::read_to_string(store_path(&root)).unwrap(), "{ quebrado");

        fs::write(
            store_path(&root),
            r#"{"extra":1,"comments":[{"id":"a","file":"cap/um.md","quote":"T","prefix":"","suffix":"","body":"b","author":"Você","created":"x","resolved":false,"color":"red"}]}"#,
        )
        .unwrap();
        set_resolved(&root, "a", true).unwrap();
        let json = fs::read_to_string(store_path(&root)).unwrap();
        assert!(
            json.contains("\"extra\"") && json.contains("\"color\""),
            "{json}"
        );
    }
}
