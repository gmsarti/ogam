use serde::{Serialize, Serializer};
use std::fmt;
use std::io;
use std::path::Path;

/// Errors returned to the UI. Details are logged; the UI only gets the message.
#[derive(Debug, PartialEq, Eq)]
pub enum AppError {
    NotMarkdown,
    NotExport,
    NotFound,
    PermissionDenied,
    NotUtf8,
    InvalidProject,
    InvalidComments,
    InvalidComment,
    InvalidName,
    AlreadyExists,
    OutsideProject,
    CannotMove,
    NotImage,
    TooLarge,
    DraftTooLarge,
    Io,
}

impl AppError {
    pub fn from_io(path: &Path, err: io::Error) -> Self {
        // shortcut: stderr logging, upgrade to a log file when there is a settings/diagnostics screen
        eprintln!("io error on {}: {err}", path.display());
        match err.kind() {
            io::ErrorKind::NotFound => Self::NotFound,
            io::ErrorKind::PermissionDenied => Self::PermissionDenied,
            io::ErrorKind::InvalidData => Self::NotUtf8,
            _ => Self::Io,
        }
    }
}

impl fmt::Display for AppError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        let message = match self {
            Self::NotMarkdown => "Apenas arquivos .md são suportados.",
            Self::NotExport => "Exporte como .html ou .docx.",
            Self::NotFound => "Arquivo não encontrado.",
            Self::PermissionDenied => "Sem permissão para acessar o arquivo.",
            Self::NotUtf8 => "O arquivo não é um texto UTF-8 válido.",
            Self::InvalidProject => "O arquivo .ogam/project.json está inválido.",
            Self::InvalidComments => "O arquivo .ogam/comments.json está inválido.",
            Self::InvalidComment => "Selecione um trecho e escreva o comentário.",
            Self::InvalidName => {
                "Nome inválido: use um nome sem barras e que não comece com ponto."
            }
            Self::AlreadyExists => "Já existe um item com esse nome.",
            Self::CannotMove => "Não é possível mover este item para lá.",
            Self::NotImage => "Use uma imagem PNG, JPG, GIF, WebP ou SVG.",
            Self::TooLarge => "A imagem passa do limite de 20 MB.",
            Self::DraftTooLarge => "O texto é grande demais para a cópia de recuperação.",
            Self::OutsideProject => "O item está fora da pasta do projeto.",
            Self::Io => "Não foi possível acessar o arquivo.",
        };
        f.write_str(message)
    }
}

impl Serialize for AppError {
    fn serialize<S: Serializer>(&self, serializer: S) -> Result<S::Ok, S::Error> {
        serializer.serialize_str(&self.to_string())
    }
}
