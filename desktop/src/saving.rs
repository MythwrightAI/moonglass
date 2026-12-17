//! Where a file the page saves is put (moonglass-156). It goes to the system's Downloads folder first, as a browser puts
//! it, beside one of the same name and never over it. Where saving is `ask` (`--save ask`, or the page's own
//! `{ save: 'ask' }`, as the person chose in the app), the system's dialog then asks where it goes, starting in
//! Downloads with its name, and it is moved there; a dialog closed with nothing chosen leaves it in Downloads. The page
//! is told where it is in the end.
//!
//! On Linux the dialog is GTK's own, which the desktop's portal answers where there is one (`main.rs`). On Windows and
//! macOS it is the system's, run by a program the system has ([`dialog_for`]), so the window waits for nothing and
//! stays drawn while the person chooses. The file's name and folder reach that program as its arguments or its
//! environment, never inside the words of its script.

use std::path::{Path, PathBuf};

/// Where a file the page saves goes.
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub enum Saving {
    /// The system's Downloads folder, as a browser saves.
    #[default]
    Downloads,
    /// The system's dialog asks where, starting in Downloads.
    Ask,
}

impl Saving {
    /// The word for it on the command line and from the page; anything else is none.
    pub fn named(word: &str) -> Option<Saving> {
        match word {
            "downloads" => Some(Saving::Downloads),
            "ask" => Some(Saving::Ask),
            _ => None,
        }
    }
}

/// The name a folder is said by to the page: its own last part, or the path where it has none.
pub fn folder_said(file: &Path) -> String {
    let folder = file.parent().unwrap_or(file);
    folder
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| folder.to_string_lossy().into_owned())
}

/// Moves a saved file where the person said: renamed where it can be, else copied and the first taken away (another
/// disk). Over another file only because the dialog asked the person and they said yes.
pub fn put(from: &Path, to: &Path) -> std::io::Result<()> {
    if from == to {
        return Ok(());
    }
    if std::fs::rename(from, to).is_ok() {
        return Ok(());
    }
    std::fs::copy(from, to)?;
    std::fs::remove_file(from)
}

/// The system's dialog as a program: what to run, its arguments and what it is given in its environment.
#[derive(Clone, Debug, PartialEq, Eq)]
pub struct Dialog {
    pub program: String,
    pub args: Vec<String>,
    pub env: Vec<(String, String)>,
}

/// The environment's names for the file's name and folder, which the Windows dialog's script reads.
pub const NAME_VAR: &str = "MOONGLASS_SAVE_NAME";
pub const FOLDER_VAR: &str = "MOONGLASS_SAVE_FOLDER";

/// Windows' Save As, by PowerShell's own forms: the chosen path on standard output, nothing where it is closed.
const WINDOWS_SCRIPT: &str = "[Console]::OutputEncoding=[Text.Encoding]::UTF8;Add-Type -AssemblyName System.Windows.Forms;\
$d=New-Object System.Windows.Forms.SaveFileDialog;$d.FileName=$env:MOONGLASS_SAVE_NAME;\
$d.InitialDirectory=$env:MOONGLASS_SAVE_FOLDER;$d.OverwritePrompt=$true;\
if($d.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK){[Console]::Out.Write($d.FileName)}";

/// macOS's Save, by AppleScript: the name and folder are its arguments; the chosen path on standard output, and an
/// error where it is cancelled.
const MACOS_SCRIPT: [&str; 3] = [
    "on run argv",
    "POSIX path of (choose file name with prompt \"Save as\" default name (item 1 of argv) default location (POSIX file (item 2 of argv)))",
    "end run",
];

/// The dialog on a system (`windows`, `macos`) for a file of `name` in `folder`; none on Linux, where GTK's is used.
pub fn dialog_for(platform: &str, name: &str, folder: &Path) -> Option<Dialog> {
    let folder = folder.to_string_lossy().into_owned();
    match platform {
        "windows" => Some(Dialog {
            program: "powershell.exe".to_string(),
            args: ["-NoProfile", "-NonInteractive", "-STA", "-Command", WINDOWS_SCRIPT]
                .map(String::from)
                .to_vec(),
            env: vec![(NAME_VAR.to_string(), name.to_string()), (FOLDER_VAR.to_string(), folder)],
        }),
        "macos" => Some(Dialog {
            program: "osascript".to_string(),
            args: MACOS_SCRIPT
                .iter()
                .flat_map(|line| ["-e".to_string(), line.to_string()])
                .chain([name.to_string(), folder])
                .collect(),
            env: Vec::new(),
        }),
        _ => None,
    }
}

/// Where the dialog said, from how it ended and what it wrote: none where it was closed with nothing chosen, or what
/// it wrote is not a whole path.
pub fn answered(ended_well: bool, written: &str) -> Option<PathBuf> {
    let path = written.trim_end_matches(['\r', '\n']);
    (ended_well && !path.trim().is_empty() && Path::new(path).is_absolute()).then(|| PathBuf::from(path))
}

/// Runs the system's dialog and waits for it; none where it cannot be run or nothing was chosen.
pub fn ask_by_program(dialog: &Dialog) -> Option<PathBuf> {
    let mut command = std::process::Command::new(&dialog.program);
    command.args(&dialog.args).envs(dialog.env.iter().map(|(name, value)| (name, value)));
    #[cfg(windows)]
    {
        // No console beside the dialog.
        use std::os::windows::process::CommandExt;
        command.creation_flags(0x0800_0000);
    }
    let done = command.output().ok()?;
    answered(done.status.success(), &String::from_utf8_lossy(&done.stdout))
}
