mod documents;
mod error;
mod files;
mod projects;
mod sections;

use error::AppError;
use std::path::PathBuf;

#[tauri::command]
async fn read_markdown(path: PathBuf) -> Result<String, AppError> {
    documents::read(&path)
}

#[tauri::command]
async fn write_markdown(path: PathBuf, content: String) -> Result<(), AppError> {
    documents::write(&path, &content)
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
    sections::folder_renamed(&root, &from, &to)?;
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
    sections::folder_removed(&root, &target)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            read_markdown,
            write_markdown,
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
        ])
        .run(tauri::generate_context!());
    if let Err(err) = result {
        eprintln!("Ogam failed to start: {err}");
        std::process::exit(1);
    }
}
