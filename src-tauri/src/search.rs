use crate::documents;
use crate::error::AppError;
use crate::files;
use crate::links;
use crate::projects::{self, Entry};
use crate::versions;
use serde::{Deserialize, Serialize};
use std::path::{Path, PathBuf};

// shortcut: results stop at 1000 matches, upgrade to paging if real projects hit it often
const MAX_MATCHES: usize = 1000;
// Characters of context kept around a match in its snippet.
const BEFORE: usize = 40;
const AFTER: usize = 80;

/// Literal text, with the same options as the in-file search.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct Query {
    pub text: String,
    pub case_sensitive: bool,
    pub whole_word: bool,
}

/// One occurrence: its 1-based line and the line split around the match.
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Match {
    pub(crate) line: usize,
    pub(crate) before: String,
    pub(crate) text: String,
    pub(crate) after: String,
    /// Inside a `[[link]]` up to its `|`: a replace there changes where the link points.
    pub(crate) link: bool,
}

#[derive(Debug, Serialize)]
pub struct FileMatches {
    pub(crate) path: PathBuf,
    pub(crate) matches: Vec<Match>,
}

/// A file changed by a replace and the version holding its text from before.
#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Saved {
    path: PathBuf,
    id: String,
}

#[derive(Debug, Serialize, PartialEq, Eq)]
pub struct Replaced {
    count: usize,
    /// Occurrences left alone because they are inside a link.
    kept: usize,
    versions: Vec<Saved>,
}

#[derive(Debug, Serialize)]
pub struct Results {
    files: Vec<FileMatches>,
    /// More matches exist than the ones returned.
    truncated: bool,
}

/// Like `[\p{L}\p{N}_]` in the editor's search.
fn word_char(c: char) -> bool {
    c.is_alphanumeric() || c == '_'
}

fn same(a: char, b: char, case_sensitive: bool) -> bool {
    a == b || (!case_sensitive && a.to_lowercase().eq(b.to_lowercase()))
}

/// Char ranges of every non-overlapping occurrence, left to right.
fn find(text: &[char], query: &Query) -> Vec<(usize, usize)> {
    let needle: Vec<char> = query.text.chars().collect();
    let mut found = Vec::new();
    if needle.is_empty() {
        return found;
    }
    let mut start = 0;
    while start + needle.len() <= text.len() {
        let end = start + needle.len();
        let equal = text[start..end]
            .iter()
            .zip(&needle)
            .all(|(&a, &b)| same(a, b, query.case_sensitive));
        let glued =
            start > 0 && word_char(text[start - 1]) || text.get(end).is_some_and(|&c| word_char(c));
        if equal && !(query.whole_word && glued) {
            found.push((start, end));
            start = end;
        } else {
            start += 1;
        }
    }
    found
}

pub(crate) fn snippet(line: &[char], number: usize, from: usize, to: usize) -> Match {
    let start = from.saturating_sub(BEFORE);
    let mut before: String = line[start..from].iter().collect();
    before = before.trim_start().to_owned();
    if start > 0 {
        before.insert(0, '…');
    }
    let end = (to + AFTER).min(line.len());
    let mut after: String = line[to..end].iter().collect();
    if end < line.len() {
        after.push('…');
    }
    Match {
        line: number,
        before,
        text: line[from..to].iter().collect(),
        after,
        link: false,
    }
}

fn overlaps(ranges: &[(usize, usize)], from: usize, to: usize) -> bool {
    ranges.iter().any(|&(start, end)| from < end && to > start)
}

/// The project's `.md` files in tree order (hidden folders and `.ogam/` skipped).
pub(crate) fn markdown_files(root: &Path) -> Result<Vec<PathBuf>, AppError> {
    fn walk(entries: Vec<Entry>, out: &mut Vec<PathBuf>) {
        for entry in entries {
            match entry {
                Entry::Folder { children, .. } => walk(children, out),
                Entry::File { path, .. } => out.push(path),
                Entry::Image { .. } => {}
            }
        }
    }
    let mut out = Vec::new();
    walk(projects::list(root)?, &mut out);
    Ok(out)
}

/// Searches the raw text of every `.md` file, up to `MAX_MATCHES` matches.
pub fn search(root: &Path, query: &Query) -> Result<Results, AppError> {
    let mut results = Results {
        files: Vec::new(),
        truncated: false,
    };
    let mut total = 0;
    for path in markdown_files(root)? {
        // An unreadable file (not UTF-8, …) is skipped; read() logs why.
        let Ok(content) = documents::read(&path) else {
            continue;
        };
        let mut matches = Vec::new();
        'lines: for (index, line) in content.lines().enumerate() {
            let chars: Vec<char> = line.chars().collect();
            let targets = links::targets(&chars);
            for (from, to) in find(&chars, query) {
                if total == MAX_MATCHES {
                    results.truncated = true;
                    break 'lines;
                }
                let mut found = snippet(&chars, index + 1, from, to);
                found.link = overlaps(&targets, from, to);
                matches.push(found);
                total += 1;
            }
        }
        if !matches.is_empty() {
            results.files.push(FileMatches { path, matches });
        }
        if results.truncated {
            break;
        }
    }
    Ok(results)
}

/// Replaces every occurrence in `file`, or in every `.md` file of the project
/// when `file` is `None`, writing each changed file atomically after keeping a
/// version of it. Occurrences inside a link's target are kept unless `links`.
pub fn replace(
    root: &Path,
    query: &Query,
    replacement: &str,
    file: Option<&Path>,
    links: bool,
) -> Result<Replaced, AppError> {
    let targets = match file {
        Some(file) => vec![files::inside(root, file)?],
        None => markdown_files(root)?,
    };
    let mut done = Replaced {
        count: 0,
        kept: 0,
        versions: Vec::new(),
    };
    for path in targets {
        let content = match documents::read(&path) {
            Ok(content) => content,
            // Project-wide, like search, files that can't be read are skipped.
            Err(_) if file.is_none() => continue,
            Err(err) => return Err(err),
        };
        let mut out = String::with_capacity(content.len());
        let mut count = 0;
        // Line by line, like search, so the links found are the same.
        for line in content.split_inclusive('\n') {
            let chars: Vec<char> = line.chars().collect();
            let kept = if links {
                Vec::new()
            } else {
                links::targets(&chars)
            };
            let mut last = 0;
            for (from, to) in find(&chars, query) {
                if overlaps(&kept, from, to) {
                    done.kept += 1;
                    continue;
                }
                out.extend(&chars[last..from]);
                out.push_str(replacement);
                last = to;
                count += 1;
            }
            out.extend(&chars[last..]);
        }
        if count == 0 {
            continue;
        }
        if let Some(id) = versions::snapshot(root, &path, true)? {
            done.versions.push(Saved {
                path: path.clone(),
                id,
            });
        }
        documents::write(&path, &out)?;
        done.count += count;
    }
    Ok(done)
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn query(text: &str, case_sensitive: bool, whole_word: bool) -> Query {
        Query {
            text: text.to_owned(),
            case_sensitive,
            whole_word,
        }
    }

    fn project() -> (tempfile::TempDir, PathBuf) {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        fs::create_dir(root.join("notas")).unwrap();
        fs::write(root.join("notas/um.md"), "O gato.\nGato_preto e Gatos.\n").unwrap();
        fs::write(root.join("dois.md"), "Nenhum aqui.\n").unwrap();
        fs::write(root.join("gato.txt"), "gato").unwrap();
        fs::create_dir(root.join(".ogam")).unwrap();
        fs::write(root.join(".ogam/x.md"), "gato").unwrap();
        fs::create_dir(root.join(".oculta")).unwrap();
        fs::write(root.join(".oculta/y.md"), "gato").unwrap();
        (dir, root)
    }

    fn texts(results: &Results) -> Vec<(usize, &str)> {
        results
            .files
            .iter()
            .flat_map(|f| f.matches.iter().map(|m| (m.line, m.text.as_str())))
            .collect()
    }

    #[test]
    fn options_change_the_matches() {
        let (_dir, root) = project();
        let any = search(&root, &query("gato", false, false)).unwrap();
        assert_eq!(any.files.len(), 1);
        assert_eq!(any.files[0].path, root.join("notas/um.md"));
        assert_eq!(texts(&any), [(1, "gato"), (2, "Gato"), (2, "Gato")]);

        let case = search(&root, &query("Gato", true, false)).unwrap();
        assert_eq!(texts(&case), [(2, "Gato"), (2, "Gato")]);

        // "_" and letters glue words, "." does not.
        let word = search(&root, &query("gato", false, true)).unwrap();
        assert_eq!(texts(&word), [(1, "gato")]);
        assert!(!word.truncated);
    }

    #[test]
    fn whole_word_and_case_are_unicode_aware() {
        let chars: Vec<char> = "Ação, açãozinha".chars().collect();
        assert_eq!(find(&chars, &query("AÇÃO", false, true)), [(0, 4)]);
        assert!(find(&chars, &query("AÇÃO", true, false)).is_empty());
    }

    #[test]
    fn snippet_splits_the_line_around_the_match() {
        let (_dir, root) = project();
        let results = search(&root, &query("preto", false, false)).unwrap();
        assert_eq!(
            results.files[0].matches,
            [Match {
                line: 2,
                before: "Gato_".to_owned(),
                text: "preto".to_owned(),
                after: " e Gatos.".to_owned(),
                link: false,
            }]
        );
        let long: Vec<char> = format!("{}alvo{}", "a ".repeat(50), "b".repeat(100))
            .chars()
            .collect();
        let m = snippet(&long, 1, 100, 104);
        assert!(m.before.starts_with('…') && m.after.ends_with('…'));
        assert_eq!(m.after.chars().count(), AFTER + 1);
    }

    #[test]
    fn stops_at_the_cap() {
        let dir = tempfile::tempdir().unwrap();
        fs::write(dir.path().join("a.md"), "x ".repeat(MAX_MATCHES + 5)).unwrap();
        let results = search(dir.path(), &query("x", false, false)).unwrap();
        assert_eq!(results.files[0].matches.len(), MAX_MATCHES);
        assert!(results.truncated);
    }

    #[test]
    fn replaces_in_the_project_only_in_markdown() {
        let (_dir, root) = project();
        let done = replace(&root, &query("gato", false, false), "cão", None, false).unwrap();
        assert_eq!((done.count, done.kept), (3, 0));
        assert_eq!(
            fs::read_to_string(root.join("notas/um.md")).unwrap(),
            "O cão.\ncão_preto e cãos.\n"
        );
        assert_eq!(fs::read_to_string(root.join("gato.txt")).unwrap(), "gato");
        assert_eq!(fs::read_to_string(root.join(".ogam/x.md")).unwrap(), "gato");
        assert_eq!(
            fs::read_to_string(root.join(".oculta/y.md")).unwrap(),
            "gato"
        );
    }

    #[test]
    fn replaces_in_one_file_inside_the_project() {
        let (dir, root) = project();
        fs::write(root.join("dois.md"), "gato gato").unwrap();
        let q = query("gato", false, true);
        assert_eq!(
            replace(&root, &q, "cão", Some(&root.join("dois.md")), false).map(|d| d.count),
            Ok(2)
        );
        assert_eq!(fs::read_to_string(root.join("dois.md")).unwrap(), "cão cão");
        assert_eq!(
            fs::read_to_string(root.join("notas/um.md")).unwrap(),
            "O gato.\nGato_preto e Gatos.\n"
        );

        assert_eq!(
            replace(&root, &q, "cão", Some(&root.join("gato.txt")), false),
            Err(AppError::NotMarkdown)
        );
        let outside = dir.path().parent().unwrap().join("fora.md");
        assert_eq!(
            replace(
                &root,
                &q,
                "cão",
                Some(&root.join("..").join("fora.md")),
                false
            ),
            Err(AppError::OutsideProject)
        );
        assert!(!outside.exists());
    }

    #[test]
    fn links_are_kept_unless_asked_and_versions_hold_the_old_text() {
        let (_dir, root) = project();
        let cena = root.join("cena.md");
        let before = "Helena viu [[Helena]] e [[Ana|a Helena]].\n";
        fs::write(&cena, before).unwrap();
        let q = query("Helena", true, false);

        let found = search(&root, &q).unwrap();
        let links: Vec<bool> = found.files[0].matches.iter().map(|m| m.link).collect();
        assert_eq!(links, [false, true, false]);

        let done = replace(&root, &q, "Lia", None, false).unwrap();
        assert_eq!((done.count, done.kept), (2, 1));
        assert_eq!(
            fs::read_to_string(&cena).unwrap(),
            "Lia viu [[Helena]] e [[Ana|a Lia]].\n"
        );
        assert_eq!(done.versions.len(), 1);
        assert_eq!(done.versions[0].path, cena);
        assert_eq!(
            versions::read(&root, &cena, &done.versions[0].id).unwrap(),
            before
        );

        let done = replace(&root, &q, "Lia", None, true).unwrap();
        assert_eq!((done.count, done.kept), (1, 0));
        assert_eq!(
            fs::read_to_string(&cena).unwrap(),
            "Lia viu [[Lia]] e [[Ana|a Lia]].\n"
        );
    }
}
