//! What the window keeps for an app.

use std::path::PathBuf;

use moonglass_window::kept::{self, Remembered, hashed, named_port, ports, store_of, webview_folder};

#[test]
fn every_apps_folder_is_kept_where_the_system_keeps_a_users_data() {
    let env = |pairs: &'static [(&'static str, &'static str)]| {
        move |name: &str| pairs.iter().find(|(key, _)| *key == name).map(|(_, value)| value.to_string())
    };
    assert_eq!(
        kept::home(env(&[("MOONGLASS_WINDOW_HOME", "/scratch/w"), ("HOME", "/home/a")])),
        Some(PathBuf::from("/scratch/w")),
        "named, it is used whatever the system"
    );
    if cfg!(target_os = "linux") {
        assert_eq!(
            kept::home(env(&[("HOME", "/home/a")])),
            Some(PathBuf::from("/home/a/.local/share/moonglass-window"))
        );
        assert_eq!(
            kept::home(env(&[("HOME", "/home/a"), ("XDG_DATA_HOME", "/data")])),
            Some(PathBuf::from("/data/moonglass-window"))
        );
        assert_eq!(kept::home(env(&[])), None);
    }
    assert_eq!(kept::app_folder(&PathBuf::from("/w"), "argofab"), PathBuf::from("/w/argofab"));
}

#[test]
fn what_is_remembered_is_read_back_and_anything_broken_is_nothing() {
    let dir = crate::scratch("kept");
    assert_eq!(kept::load(&dir), Remembered::default());
    let remembered = Remembered { chrome: true, port: Some(17321) };
    kept::save(&dir, remembered).unwrap();
    assert_eq!(kept::load(&dir), remembered);
    let names: Vec<String> = std::fs::read_dir(&dir)
        .unwrap()
        .map(|entry| entry.unwrap().file_name().to_string_lossy().into())
        .collect();
    assert_eq!(names, [kept::FILE], "written beside and put in place, nothing left over");
    assert_eq!(kept::read("{ cut"), Remembered::default());
    assert_eq!(kept::read(r#"{"chrome":"yes","port":70000}"#), Remembered::default());
}

#[test]
fn an_app_is_served_on_the_same_port_each_time() {
    assert_eq!(hashed("argofab"), hashed("argofab"));
    assert_ne!(hashed("argofab"), hashed("motorworks"));
    let named = named_port(kept::SERVED_FROM, "argofab");
    assert!((17000..20000).contains(&named), "{named}");
    assert!((21000..24000).contains(&named_port(kept::ONE_FROM, "argofab")));
    assert_eq!(ports(Some(18000), Some(17500), "argofab"), [18000], "asked for, it alone");
    let tried = ports(None, Some(17500), "argofab");
    assert_eq!(tried[0], 17500, "the port it had first");
    assert_eq!(tried[1], named);
    assert_eq!(tried.len(), 11);
    let fresh = ports(None, None, "argofab");
    assert_eq!(fresh, (0..10).map(|step| named + step).collect::<Vec<_>>());
    assert_eq!(ports(None, Some(named), "argofab"), fresh, "the port it had is not tried twice");
}

#[test]
fn each_app_has_a_web_view_store_of_its_own_never_another_apps() {
    let home = PathBuf::from("/home/someone/.local/share/moonglass-window");
    let ids = ["argofab", "argofab.dev", "argofab-dev", "argofab_dev", "mythwright", "a", "a1"];
    for (at, one) in ids.iter().enumerate() {
        let folder = webview_folder(&home, one);
        assert!(folder.starts_with(home.join(one)), "{one} keeps its store under its own folder");
        for other in &ids[at + 1..] {
            let theirs = webview_folder(&home, other);
            assert!(!folder.starts_with(&theirs) && !theirs.starts_with(&folder), "{one} and {other}");
            assert_ne!(store_of(one), store_of(other), "{one} and {other} name one store");
        }
    }
    assert_eq!(store_of("argofab"), store_of("argofab"), "the same store each opening");
    for not_an_id in ["", "../argofab", "argofab/../mythwright", "/abs", "a\\b", ".hidden", "Argofab", "a b"]
    {
        assert!(
            !moonglass_window::asked::is_id(not_an_id),
            "{not_an_id:?} would be a path, not an app's store"
        );
    }
}
