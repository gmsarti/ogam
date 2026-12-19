mod assets;
mod comments;
mod documents;
mod error;
mod export;
mod files;
mod links;
mod projects;
mod recovery;
mod search;
mod sections;
mod settings;
mod versions;

mod tags;
mod watcher;

use error::AppError;
use std::path::PathBuf;
use tauri::{AppHandle, Manager, State};

#[tauri::command]
async fn read_markdown(path: PathBuf) -> Result<String, AppError> {
    documents::read(&path)
}

#[tauri::command]
async fn write_markdown(path: PathBuf, content: String) -> Result<(), AppError> {
    documents::write(&path, &content)
}

/// Writes an exported document where the user chose in the save dialog, inside the project or not.
#[tauri::command]
async fn write_export(path: PathBuf, bytes: Vec<u8>) -> Result<(), AppError> {
    export::write(&path, &bytes)
}

#[tauri::command]
async fn list_project(root: PathBuf) -> Result<Vec<projects::Entry>, AppError> {
    projects::list(&root)
}

#[tauri::command]
async fn create_markdown(path: PathBuf, content: String) -> Result<(), AppError> {
    documents::create(&path, &content)
}

#[tauri::command]
async fn read_sections(root: PathBuf) -> Result<Vec<sections::Section>, AppError> {
    sections::read(&root)
}

#[tauri::command]
async fn add_section(root: PathBuf, section: sections::Section) -> Result<(), AppError> {
    sections::add(&root, section)
}

#[tauri::command]
async fn remove_section(root: PathBuf, folder: String) -> Result<(), AppError> {
    sections::remove(&root, &folder)
}

#[tauri::command]
async fn create_file(root: PathBuf, folder: PathBuf, name: String) -> Result<PathBuf, AppError> {
    files::create_file(&root, &folder, &name)
}

#[tauri::command]
async fn create_folder(root: PathBuf, folder: PathBuf, name: String) -> Result<PathBuf, AppError> {
    files::create_folder(&root, &folder, &name)
}

#[tauri::command]
async fn rename_entry(root: PathBuf, path: PathBuf, name: String) -> Result<PathBuf, AppError> {
    let from = files::inside(&root, &path)?;
    let to = files::rename(&root, &path, &name)?;
    sections::entry_changed(&root, &from, Some(&to))?;
    comments::entry_changed(&root, &from, Some(&to))?;
    versions::entry_changed(&root, &from, &to)?;
    links::retarget(&root, &from, &to)?;
    Ok(to)
}

#[tauri::command]
async fn duplicate_file(root: PathBuf, path: PathBuf) -> Result<PathBuf, AppError> {
    files::duplicate(&root, &path)
}

#[tauri::command]
async fn trash_entry(root: PathBuf, path: PathBuf) -> Result<(), AppError> {
    let target = files::inside(&root, &path)?;
    files::trash(&root, &path)?;
    sections::entry_changed(&root, &target, None)?;
    comments::entry_changed(&root, &target, None)
}

#[tauri::command]
async fn move_entry(root: PathBuf, path: PathBuf, folder: PathBuf) -> Result<PathBuf, AppError> {
    let from = files::inside(&root, &path)?;
    // Sections live at the project root.
    if sections::is_section_folder(&root, &from)? {
        return Err(AppError::CannotMove);
    }
    let to = files::move_to(&root, &path, &folder)?;
    sections::entry_changed(&root, &from, Some(&to))?;
    comments::entry_changed(&root, &from, Some(&to))?;
    // Links name files without their folder, so moving breaks none.
    versions::entry_changed(&root, &from, &to)?;
    Ok(to)
}

#[tauri::command]
async fn set_order(root: PathBuf, folder: String, order: Vec<String>) -> Result<(), AppError> {
    sections::set_order(&root, &folder, order)
}

#[tauri::command]
async fn read_comments(root: PathBuf, path: PathBuf) -> Result<Vec<comments::Comment>, AppError> {
    comments::read(&root, &path)
}

#[tauri::command]
async fn add_comment(
    root: PathBuf,
    path: PathBuf,
    comment: comments::NewComment,
) -> Result<comments::Comment, AppError> {
    comments::add(&root, &path, comment)
}

#[tauri::command]
async fn set_comment_resolved(root: PathBuf, id: String, resolved: bool) -> Result<(), AppError> {
    comments::set_resolved(&root, &id, resolved)
}

#[tauri::command]
async fn delete_comment(root: PathBuf, id: String) -> Result<(), AppError> {
    comments::delete(&root, &id)
}

#[tauri::command]
async fn search_project(root: PathBuf, query: search::Query) -> Result<search::Results, AppError> {
    search::search(&root, &query)
}

/// Replaces in one file of the project, or in all of them when `file` is absent;
/// inside link targets only when `links`.
#[tauri::command]
async fn replace_in_project(
    root: PathBuf,
    query: search::Query,
    replacement: String,
    file: Option<PathBuf>,
    links: bool,
) -> Result<search::Replaced, AppError> {
    search::replace(&root, &query, &replacement, file.as_deref(), links)
}

/// Saves an image in the project's `assets/` (or next to `file`); returns its path relative to `file`.
#[tauri::command]
async fn save_asset(
    root: Option<PathBuf>,
    file: PathBuf,
    name: String,
    bytes: Vec<u8>,
) -> Result<String, AppError> {
    assets::save(root.as_deref(), &file, &name, &bytes)
}

/// Raw image bytes for `src` (relative to `file`), shown in the editor as a blob URL.
#[tauri::command]
async fn read_asset(
    root: Option<PathBuf>,
    file: PathBuf,
    src: String,
) -> Result<tauri::ipc::Response, AppError> {
    assets::read(root.as_deref(), &file, &src).map(tauri::ipc::Response::new)
}

/// Raw bytes of an image of the project, shown by the image viewer.
#[tauri::command]
async fn read_image(root: PathBuf, path: PathBuf) -> Result<tauri::ipc::Response, AppError> {
    assets::read_in_project(&root, &path).map(tauri::ipc::Response::new)
}

#[tauri::command]
async fn backlinks(root: PathBuf, path: PathBuf) -> Result<Vec<search::FileMatches>, AppError> {
    links::backlinks(&root, &path)
}

/// Keeps a local copy of the saved file; `force` skips the 5-minute interval.
#[tauri::command]
async fn snapshot_version(root: PathBuf, path: PathBuf, force: bool) -> Result<(), AppError> {
    versions::snapshot(&root, &path, force).map(|_| ())
}

#[tauri::command]
async fn list_versions(root: PathBuf, path: PathBuf) -> Result<Vec<versions::Version>, AppError> {
    versions::list(&root, &path)
}

#[tauri::command]
async fn read_version(root: PathBuf, path: PathBuf, id: String) -> Result<String, AppError> {
    versions::read(&root, &path, &id)
}

#[tauri::command]
async fn read_tags(root: PathBuf) -> Result<Vec<tags::FileTags>, AppError> {
    tags::read(&root)
}

fn recovery_dir(app: &AppHandle) -> Result<PathBuf, AppError> {
    let dir = app.path().app_data_dir().map_err(|err| {
        eprintln!("app data dir: {err}");
        AppError::Io
    })?;
    Ok(dir.join("recovery"))
}

#[tauri::command]
async fn write_draft(app: AppHandle, draft: recovery::Draft) -> Result<(), AppError> {
    recovery::write(&recovery_dir(&app)?, &draft)
}

#[tauri::command]
async fn read_draft(app: AppHandle) -> Result<Option<recovery::Draft>, AppError> {
    Ok(recovery::read(&recovery_dir(&app)?))
}

#[tauri::command]
async fn delete_draft(app: AppHandle) -> Result<(), AppError> {
    recovery::delete(&recovery_dir(&app)?)
}

fn settings_dir(app: &AppHandle) -> Result<PathBuf, AppError> {
    app.path().app_config_dir().map_err(|err| {
        eprintln!("app config dir: {err}");
        AppError::Io
    })
}

#[tauri::command]
async fn read_settings(app: AppHandle) -> Result<Option<settings::Settings>, AppError> {
    Ok(settings::read(&settings_dir(&app)?))
}

#[tauri::command]
async fn write_settings(app: AppHandle, settings: settings::Settings) -> Result<(), AppError> {
    settings::write(&settings_dir(&app)?, &settings)
}

/// Watches the open project folder or file; no path stops watching.
#[tauri::command]
async fn watch_path(
    app: AppHandle,
    watching: State<'_, watcher::Watching>,
    path: Option<PathBuf>,
) -> Result<(), AppError> {
    watcher::watch(app, &watching, path.as_deref())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .manage(watcher::Watching::default())
        .invoke_handler(tauri::generate_handler![
            read_markdown,
            write_markdown,
            write_export,
            list_project,
            create_markdown,
            read_sections,
            add_section,
            remove_section,
            create_file,
            create_folder,
            rename_entry,
            duplicate_file,
            trash_entry,
            move_entry,
            set_order,
            read_comments,
            add_comment,
            set_comment_resolved,
            delete_comment,
            search_project,
            replace_in_project,
            save_asset,
            read_asset,
            read_image,
            backlinks,
            read_tags,
            write_draft,
            read_draft,
            delete_draft,
            watch_path,
            snapshot_version,
            list_versions,
            read_version,
            read_settings,
            write_settings,
        ])
        .run(tauri::generate_context!());
    if let Err(err) = result {
        eprintln!("Ogam failed to start: {err}");
        std::process::exit(1);
    }
}
