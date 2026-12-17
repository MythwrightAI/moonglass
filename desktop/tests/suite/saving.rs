//! Where a file the page saves is put: Downloads, or where the system's dialog says.

use std::path::{Path, PathBuf};

use moonglass_window::saving::{FOLDER_VAR, NAME_VAR, Saving, answered, dialog_for, folder_said, put};

#[test]
fn saving_is_downloads_or_asked_and_nothing_else() {
    assert_eq!(Saving::default(), Saving::Downloads);
    assert_eq!(Saving::named("ask"), Some(Saving::Ask));
    assert_eq!(Saving::named("downloads"), Some(Saving::Downloads));
    assert_eq!(Saving::named("Ask"), None);
    assert_eq!(Saving::named(""), None);
}

#[test]
fn the_page_is_told_the_folder_a_file_is_in_by_its_own_name() {
    assert_eq!(folder_said(Path::new("/home/you/Downloads/plan.csv")), "Downloads");
    assert_eq!(folder_said(Path::new("/home/you/Work/Plans 2027/plan.csv")), "Plans 2027");
    assert_eq!(folder_said(Path::new("/plan.csv")), "/");
}

#[test]
fn a_file_is_moved_where_the_person_said_and_is_no_longer_in_downloads() {
    let dir = super::scratch("saving-put");
    let (from, to) = (dir.join("plan.csv"), dir.join("chosen").join("my plan.csv"));
    std::fs::create_dir_all(to.parent().unwrap()).unwrap();
    std::fs::write(&from, "a,b\n1,2\n").unwrap();
    put(&from, &to).unwrap();
    assert_eq!(std::fs::read_to_string(&to).unwrap(), "a,b\n1,2\n");
    assert!(!from.exists(), "nothing is left in Downloads");
    // Chosen where it already is, it stays.
    put(&to, &to).unwrap();
    assert!(to.exists());
}

#[test]
fn a_place_that_cannot_be_written_leaves_the_file_where_it_was_saved() {
    let dir = super::scratch("saving-missed");
    let from = dir.join("plan.csv");
    std::fs::write(&from, "kept").unwrap();
    let err = put(&from, &dir.join("no such folder").join("plan.csv"));
    assert!(err.is_err());
    assert_eq!(std::fs::read_to_string(&from).unwrap(), "kept");
}

#[test]
fn windows_and_macos_ask_by_their_own_dialog_with_the_name_never_in_its_script() {
    let name = "plan'; Remove-Item -Recurse C:\\ ; '\" $(rm -rf ~).csv";
    let folder = Path::new("/home/you/Downloads");
    let windows = dialog_for("windows", name, folder).unwrap();
    assert_eq!(windows.program, "powershell.exe");
    assert!(windows.args.iter().all(|arg| !arg.contains("Remove-Item")), "{:?}", windows.args);
    assert!(windows.env.contains(&(NAME_VAR.to_string(), name.to_string())));
    assert!(windows.env.contains(&(FOLDER_VAR.to_string(), folder.to_string_lossy().into_owned())));
    assert!(
        windows
            .args
            .iter()
            .any(|arg| arg.contains("SaveFileDialog") && arg.contains("OverwritePrompt=$true"))
    );
    let mac = dialog_for("macos", name, folder).unwrap();
    assert_eq!(mac.program, "osascript");
    // The name and the folder are the script's arguments, after it, as they were given.
    assert_eq!(mac.args[mac.args.len() - 2..], [name.to_string(), folder.to_string_lossy().into_owned()]);
    assert!(mac.args[..mac.args.len() - 2].iter().all(|arg| !arg.contains("rm -rf")));
    assert_eq!(dialog_for("linux", name, folder), None, "Linux asks by GTK's own dialog in the window");
}

#[test]
fn what_the_dialog_answered_is_a_whole_path_or_nothing() {
    assert_eq!(answered(true, "/home/you/Work/plan.csv\n"), Some(PathBuf::from("/home/you/Work/plan.csv")));
    assert_eq!(answered(true, ""), None, "closed with nothing chosen");
    assert_eq!(answered(false, "/home/you/Work/plan.csv"), None, "cancelled");
    assert_eq!(answered(true, "plan.csv"), None, "no folder said");
}
