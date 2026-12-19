use crate::documents;
use crate::error::AppError;
use crate::files;
use crate::search::{self, FileMatches};
use crate::versions;
use std::path::{Path, PathBuf};

/// Every `[[name]]` or `[[name|text]]` in `line`: its char range and the trimmed name.
// shortcut: links inside code spans and blocks count too, skip them if that misleads someone
fn links(line: &[char]) -> Vec<(usize, usize, String)> {
    let mut found = Vec::new();
    let mut start = 0;
    while start + 1 < line.len() {
        if line[start] != '[' || line[start + 1] != '[' {
            start += 1;
            continue;
        }
        let inner = start + 2;
        let Some(len) = line[inner..].iter().position(|&c| c == '[' || c == ']') else {
            break;
        };
        let close = inner + len;
        if line[close..].starts_with(&[']', ']']) {
            let target: String = line[inner..close].iter().collect();
            let name = target.split('|').next().unwrap_or_default().trim();
            if !name.is_empty() {
                found.push((start, close + 2, name.to_owned()));
                start = close + 2;
                continue;
            }
        }
        start += 1;
    }
    found
}

/// Char ranges a replace must not touch without asking: each link up to its `|`.
pub(crate) fn targets(line: &[char]) -> Vec<(usize, usize)> {
    links(line)
        .into_iter()
        .map(|(start, end, _)| {
            let bar = line[start..end].iter().position(|&c| c == '|');
            (start, bar.map_or(end, |i| start + i))
        })
        .collect()
}

/// The file `name` points to from `from`: same file name without `.md`, ignoring case,
/// preferring `from`'s folder, then the shortest path.
fn resolve<'a>(files: &'a [PathBuf], from: &Path, name: &str) -> Option<&'a PathBuf> {
    let name = name.to_lowercase();
    let mut candidates: Vec<&PathBuf> = files
        .iter()
        .filter(|f| {
            f.file_stem()
                .is_some_and(|s| s.to_string_lossy().to_lowercase() == name)
        })
        .collect();
    if let Some(near) = candidates.iter().find(|f| f.parent() == from.parent()) {
        return Some(near);
    }
    candidates.sort_by_key(|f| f.as_os_str().len());
    candidates.first().copied()
}

/// The other files of the project with a link to `target`, each link as a snippet of its line.
pub fn backlinks(root: &Path, target: &Path) -> Result<Vec<FileMatches>, AppError> {
    files::inside(root, target)?;
    let files = search::markdown_files(root)?;
    let mut results = Vec::new();
    for path in &files {
        if path == target {
            continue;
        }
        // An unreadable file (not UTF-8, …) is skipped; read() logs why.
        let Ok(content) = documents::read(path) else {
            continue;
        };
        let mut matches = Vec::new();
        for (index, line) in content.lines().enumerate() {
            let chars: Vec<char> = line.chars().collect();
            for (from, to, name) in links(&chars) {
                if resolve(&files, path, &name).is_some_and(|p| p == target) {
                    matches.push(search::snippet(&chars, index + 1, from, to));
                }
            }
        }
        if !matches.is_empty() {
            results.push(FileMatches {
                path: path.clone(),
                matches,
            });
        }
    }
    Ok(results)
}

/// After the file `from` was renamed to `to` (canonical paths), points the links
/// that reached `from` to the new name, keeping their text after `|`.
/// Each changed file gets a version first.
pub fn retarget(root: &Path, from: &Path, to: &Path) -> Result<(), AppError> {
    let (Some(old), Some(new)) = (from.file_stem(), to.file_stem()) else {
        return Ok(());
    };
    let new = new.to_string_lossy();
    // Links ignore case, so a case-only rename breaks none.
    if to.is_dir() || old.to_string_lossy().to_lowercase() == new.to_lowercase() {
        return Ok(());
    }
    let root = root
        .canonicalize()
        .map_err(|err| AppError::from_io(root, err))?;
    // Resolve the links as they were before the rename.
    let files: Vec<PathBuf> = search::markdown_files(&root)?
        .into_iter()
        .map(|f| if f == to { from.to_path_buf() } else { f })
        .collect();
    for path in &files {
        let real = if path == from { to } else { path.as_path() };
        // An unreadable file (not UTF-8, …) is skipped; read() logs why.
        let Ok(content) = documents::read(real) else {
            continue;
        };
        let mut out = String::with_capacity(content.len());
        for line in content.split_inclusive('\n') {
            let chars: Vec<char> = line.chars().collect();
            let mut last = 0;
            for (start, end, name) in links(&chars) {
                if resolve(&files, path, &name).is_none_or(|p| p != from) {
                    continue;
                }
                let alias: String = chars[start + 2..end - 2]
                    .iter()
                    .skip_while(|&&c| c != '|')
                    .collect();
                out.extend(&chars[last..start]);
                out.push_str(&format!("[[{new}{alias}]]"));
                last = end;
            }
            out.extend(&chars[last..]);
        }
        if out != content {
            versions::snapshot(&root, real, true)?;
            documents::write(real, &out)?;
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::fs;

    fn names(line: &str) -> Vec<String> {
        let chars: Vec<char> = line.chars().collect();
        links(&chars).into_iter().map(|(_, _, n)| n).collect()
    }

    #[test]
    fn parses_names_and_aliases() {
        assert_eq!(
            names("Ver [[Ana]] e [[ Pedro | o irmão ]], não [[]] nem [x] nem [[a]b]]."),
            ["Ana", "Pedro"]
        );
        let chars: Vec<char> = "é [[Ação|x]]".chars().collect();
        assert_eq!(links(&chars), [(2, 12, "Ação".to_owned())]);
        assert_eq!(targets(&chars), [(2, 8)]);
        let chars: Vec<char> = "[[Ana]] x".chars().collect();
        assert_eq!(targets(&chars), [(0, 7)]);
        assert_eq!(names("[[[a]]"), ["a"]);
    }

    #[test]
    fn resolves_ignoring_case_near_first_then_shortest() {
        let files: Vec<PathBuf> = ["/p/mundo/povos/Ana.md", "/p/x/ana.md", "/p/mundo/b.md"]
            .iter()
            .map(PathBuf::from)
            .collect();
        let from = Path::new("/p/mundo/povos/c.md");
        assert_eq!(resolve(&files, from, "ANA"), Some(&files[0]));
        assert_eq!(
            resolve(&files, Path::new("/p/c.md"), "ana"),
            Some(&files[1])
        );
        assert_eq!(resolve(&files, from, "B"), Some(&files[2]));
        assert_eq!(resolve(&files, from, "nada"), None);
    }

    #[test]
    fn lists_backlinks_with_snippets() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        fs::create_dir(root.join("notas")).unwrap();
        fs::write(root.join("ana.md"), "Eu sou [[Ana]].\n").unwrap();
        fs::write(root.join("notas/um.md"), "Fala\ncom [[ana|a Ana]] hoje.\n").unwrap();
        fs::write(root.join("notas/dois.md"), "Sem [[Pedro]].\n").unwrap();
        fs::create_dir(root.join(".ogam")).unwrap();
        fs::write(root.join(".ogam/x.md"), "[[Ana]]").unwrap();
        fs::create_dir(root.join(".oculta")).unwrap();
        fs::write(root.join(".oculta/y.md"), "[[Ana]]").unwrap();

        let found = backlinks(&root, &root.join("ana.md")).unwrap();
        assert_eq!(found.len(), 1);
        assert_eq!(found[0].path, root.join("notas/um.md"));
        let m = &found[0].matches[0];
        assert_eq!(
            (m.line, m.before.as_str(), m.text.as_str(), m.after.as_str()),
            (2, "com ", "[[ana|a Ana]]", " hoje.")
        );

        // A closer namesake takes the link.
        fs::write(root.join("notas/Ana.md"), "").unwrap();
        assert!(backlinks(&root, &root.join("ana.md")).unwrap().is_empty());
        assert_eq!(
            backlinks(&root, &root.join("..").join("ana.md")).err(),
            Some(AppError::OutsideProject)
        );
    }

    #[test]
    fn renaming_points_the_links_to_the_new_name() {
        let dir = tempfile::tempdir().unwrap();
        let root = dir.path().canonicalize().unwrap();
        fs::create_dir(root.join("outra")).unwrap();
        fs::write(root.join("Helena.md"), "Eu, [[Helena]].\n").unwrap();
        fs::write(
            root.join("cena.md"),
            "[[helena]] e [[ Helena | a moça ]],\r\nnão [[Pedro]].\n",
        )
        .unwrap();
        // Its own namesake takes the links of its folder.
        fs::write(root.join("outra/Helena.md"), "").unwrap();
        fs::write(root.join("outra/x.md"), "[[Helena]]").unwrap();
        let untouched = "Sem links.\n";
        fs::write(root.join("nada.md"), untouched).unwrap();

        let (from, to) = (root.join("Helena.md"), root.join("Helena Duarte.md"));
        fs::rename(&from, &to).unwrap();
        retarget(&root, &from, &to).unwrap();

        let read = |name: &str| fs::read_to_string(root.join(name)).unwrap();
        assert_eq!(read("Helena Duarte.md"), "Eu, [[Helena Duarte]].\n");
        assert_eq!(
            read("cena.md"),
            "[[Helena Duarte]] e [[Helena Duarte| a moça ]],\r\nnão [[Pedro]].\n"
        );
        assert_eq!(read("outra/x.md"), "[[Helena]]");
        assert_eq!(read("nada.md"), untouched);
        assert_eq!(backlinks(&root, &to).unwrap().len(), 1);
        // The old text was kept as a version.
        let versions = versions::list(&root, &root.join("cena.md")).unwrap();
        assert_eq!(versions.len(), 1);
        assert!(
            versions::read(&root, &root.join("cena.md"), &versions[0].id)
                .unwrap()
                .starts_with("[[helena]]")
        );
        assert!(
            versions::list(&root, &root.join("nada.md"))
                .unwrap()
                .is_empty()
        );
    }
}
