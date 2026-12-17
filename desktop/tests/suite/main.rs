//! One test binary for the window's crate. The window itself is not opened here: these cover what it is asked
//! (`asked`), where it lets the page go (`going`), what it and the page say to each other (`told`), the folder it
//! serves (`served`), its one window an app (`single`), what it keeps (`kept`, `placed`), its icon (`icon`) and where a file saved goes (`saving`).
//! `--probe` opens the whole program unseen; `desktop/README.md` says how it is run.

use std::path::PathBuf;

fn scratch(name: &str) -> PathBuf {
    let dir =
        PathBuf::from(env!("CARGO_TARGET_TMPDIR")).join(format!("window-{name}-{}", std::process::id()));
    let _ = std::fs::remove_dir_all(&dir);
    std::fs::create_dir_all(&dir).unwrap();
    dir
}

mod asked;
mod going;
mod icon;
mod kept;
mod placed;
mod saving;
mod served;
mod single;
mod told;
