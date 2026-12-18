use crate::error::AppError;
use notify_debouncer_mini::notify::{RecommendedWatcher, RecursiveMode};
use notify_debouncer_mini::{DebounceEventResult, DebouncedEventBatch, Debouncer, new_debouncer};
use std::path::{Component, Path, PathBuf};
use std::sync::Mutex;
use std::time::Duration;
use tauri::{AppHandle, Emitter};

/// The event the frontend listens to; its payload is the changed paths.
pub const EVENT: &str = "disk-changed";

/// The running watcher; dropping it stops watching.
#[derive(Default)]
pub struct Watching(Mutex<Option<Debouncer<RecommendedWatcher>>>);

/// Whether a change under `root` matters to the app: not inside a hidden
/// folder (`.ogam/`, `.git/`), not a hidden file, not our own temp file.
pub fn is_relevant(root: &Path, path: &Path) -> bool {
    // shortcut: a root reached through a symlink gets canonical paths from FSEvents and they are dropped here, upgrade by canonicalizing the root and mapping paths back
    let Ok(relative) = path.strip_prefix(root) else {
        return false;
    };
    let hidden = relative.components().any(
        |part| matches!(part, Component::Normal(name) if name.to_string_lossy().starts_with('.')),
    );
    !hidden && !path.to_string_lossy().ends_with(".ogam-tmp")
}

/// Watches a project folder (recursively) or one file (through its folder),
/// replacing the previous watch; `None` stops watching.
pub fn watch(app: AppHandle, watching: &Watching, target: Option<&Path>) -> Result<(), AppError> {
    let mut current = watching.0.lock().map_err(|_| AppError::Io)?;
    *current = None;
    let Some(target) = target else {
        return Ok(());
    };
    let (root, mode) = if target.is_dir() {
        (target.to_path_buf(), RecursiveMode::Recursive)
    } else {
        let parent = target.parent().ok_or(AppError::NotFound)?;
        (parent.to_path_buf(), RecursiveMode::NonRecursive)
    };
    let filter_root = root.clone();
    let mut debouncer = new_debouncer(
        Duration::from_millis(300),
        move |result: DebounceEventResult| {
            let paths: Vec<PathBuf> = match result {
                Ok(DebouncedEventBatch::Events(events)) => events
                    .into_iter()
                    .map(|event| event.path)
                    .filter(|path| is_relevant(&filter_root, path))
                    .collect(),
                // Events were missed: the root stands for "anything may have changed".
                Ok(DebouncedEventBatch::Rescan) => vec![filter_root.clone()],
                Ok(_) => Vec::new(),
                Err(err) => {
                    eprintln!("watch error: {err}");
                    Vec::new()
                }
            };
            if paths.is_empty() {
                return;
            }
            if let Err(err) = app.emit(EVENT, paths) {
                eprintln!("watch emit: {err}");
            }
        },
    )
    .map_err(|err| watch_error(&root, err))?;
    debouncer
        .watcher()
        .watch(&root, mode)
        .map_err(|err| watch_error(&root, err))?;
    *current = Some(debouncer);
    Ok(())
}

fn watch_error(root: &Path, err: notify_debouncer_mini::notify::Error) -> AppError {
    eprintln!("watch {}: {err}", root.display());
    AppError::Io
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn keeps_documents_and_folders() {
        let root = Path::new("/livro");
        assert!(is_relevant(root, Path::new("/livro/capitulos/um.md")));
        assert!(is_relevant(root, Path::new("/livro/capitulos")));
        assert!(is_relevant(root, Path::new("/livro/notas.txt")));
    }

    #[test]
    fn ignores_hidden_folders_temp_files_and_outside_paths() {
        let root = Path::new("/livro");
        assert!(!is_relevant(root, Path::new("/livro/.ogam/comments.json")));
        assert!(!is_relevant(root, Path::new("/livro/.git/index")));
        assert!(!is_relevant(root, Path::new("/livro/capitulos/.DS_Store")));
        assert!(!is_relevant(root, Path::new("/livro/um.md.ogam-tmp")));
        assert!(!is_relevant(root, Path::new("/outro/um.md")));
    }

    #[test]
    fn a_hidden_root_is_still_watched() {
        let root = Path::new("/Users/eu/.notas");
        assert!(is_relevant(root, Path::new("/Users/eu/.notas/um.md")));
    }
}
