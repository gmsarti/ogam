mod documents;
mod error;
mod projects;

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

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let result = tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            read_markdown,
            write_markdown,
            list_project
        ])
        .run(tauri::generate_context!());
    if let Err(err) = result {
        eprintln!("Ogam failed to start: {err}");
        std::process::exit(1);
    }
}
