pub mod amount_parser;
pub mod budget;
pub mod dates;
pub mod debt;
pub mod money;
pub mod payroll;

#[cfg(feature = "python")]
mod py;

use thiserror::Error;

#[derive(Debug, Error)]
pub enum CoreError {
    #[error("invalid input: {0}")]
    InvalidInput(String),
}

pub type CoreResult<T> = Result<T, CoreError>;
