mod documents;
mod error;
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
        ])
        .run(tauri::generate_context!());
    if let Err(err) = result {
        eprintln!("Ogam failed to start: {err}");
        std::process::exit(1);
    }
}
