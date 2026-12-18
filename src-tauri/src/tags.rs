use crate::documents;
use crate::error::AppError;
use crate::search;
use serde::Serialize;
use std::path::{Path, PathBuf};

/// A file with at least one tag, its tags as written (first spelling wins).
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct FileTags {
    path: PathBuf,
    tags: Vec<String>,
}

/// One item of a `tags:` value: trimmed, unquoted, without a leading `#`.
fn clean(item: &str) -> &str {
    let item = item.trim();
    let item = ['"', '\'']
        .iter()
        .find_map(|&q| item.strip_prefix(q).and_then(|s| s.strip_suffix(q)))
        .unwrap_or(item);
    item.trim().trim_start_matches('#').trim()
}

/// The `tags:` key of the YAML frontmatter at the very top of `content`, in the forms
/// `[a, b]`, `a, b`, `a` or a block list of `- a` lines. Duplicates ignoring case are dropped.
// shortcut: commas inside quoted tags split them, upgrade to a YAML parser if someone needs that
fn parse(content: &str) -> Vec<String> {
    let mut lines = content.strip_prefix('\u{feff}').unwrap_or(content).lines();
    if lines.next().map(str::trim_end) != Some("---") {
        return Vec::new();
    }
    let front: Vec<&str> = lines
        .take_while(|line| !matches!(line.trim_end(), "---" | "..."))
        .collect();
    let Some(at) = front.iter().position(|line| line.starts_with("tags:")) else {
        return Vec::new();
    };
    let value = front[at]["tags:".len()..].trim();
    let items: Vec<&str> = if value.is_empty() {
        front[at + 1..]
            .iter()
            .map(|line| line.trim())
            .take_while(|line| line.starts_with('-'))
            .map(|line| &line[1..])
            .collect()
    } else {
        let list = value
            .strip_prefix('[')
            .and_then(|v| v.strip_suffix(']'))
            .unwrap_or(value);
        list.split(',').collect()
    };
    let mut tags: Vec<String> = Vec::new();
    for tag in items.into_iter().map(clean) {
        if !tag.is_empty() && !tags.iter().any(|t| t.to_lowercase() == tag.to_lowercase()) {
            tags.push(tag.to_owned());
        }
    }
    tags
}

/// The tags of every `.md` file of the project that has some, in tree order.
pub fn read(root: &Path) -> Result<Vec<FileTags>, AppError> {
    let mut out = Vec::new();
    for path in search::markdown_files(root)? {
        // An unreadable file (not UTF-8, …) is skipped; read() logs why.
        let Ok(content) = documents::read(&path) else {
            continue;
        };
        let tags = parse(&content);
        if !tags.is_empty() {
            out.push(FileTags { path, tags });
        }
    }
    Ok(out)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    #[test]
    fn parses_every_form() {
        assert_eq!(
            parse("---\ntags: [a, \"b c\", '#d']\n---\n"),
            ["a", "b c", "d"]
        );
        assert_eq!(parse("---\ntitle: x\ntags: a, #b\n---\ntext"), ["a", "b"]);
        assert_eq!(parse("---\ntags: única\n---\n"), ["única"]);
        assert_eq!(
            parse("---\ntags:\n  - a\n  - \"#B\"\n- c\nother: 1\n  - no\n---\n"),
            ["a", "B", "c"]
        );
        assert_eq!(parse("---\r\ntags: [x]\r\n---\r\n"), ["x"]);
    }

    #[test]
    fn ignores_what_is_not_top_frontmatter() {
        assert!(parse("# Title\n---\ntags: a\n---\n").is_empty());
        assert!(parse("---\ntitle: a\n---\ntags: a\n").is_empty());
        assert!(parse("---\ntags: []\n---\n").is_empty());
        assert!(parse("---\ntags:\n---\n").is_empty());
        assert!(parse("---\n  tags: a\n---\n").is_empty());
        assert!(parse("tags: a").is_empty());
    }

    #[test]
    fn drops_duplicates_ignoring_case() {
        assert_eq!(
            parse("---\ntags: [Ideia, ideia, IDEIA, outra]\n---\n"),
            ["Ideia", "outra"]
        );
    }

    #[test]
    fn reads_the_project_files() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        fs::create_dir(root.join("notas")).unwrap();
        fs::write(root.join("notas/um.md"), "---\ntags: [a, b]\n---\n").unwrap();
        fs::write(root.join("dois.md"), "Sem tags.\n").unwrap();
        fs::write(root.join("tres.txt"), "---\ntags: a\n---\n").unwrap();
        fs::create_dir(root.join(".ogam")).unwrap();
        fs::write(root.join(".ogam/x.md"), "---\ntags: a\n---\n").unwrap();
        assert_eq!(
            read(&root).unwrap(),
            [FileTags {
                path: root.join("notas/um.md"),
                tags: vec!["a".to_owned(), "b".to_owned()],
            }]
        );
    }
}
