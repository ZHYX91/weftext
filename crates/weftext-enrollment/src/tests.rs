use super::*;

#[test]
fn physical_identity_requires_one_strict_platform_tag() {
    assert!(
        serde_json::from_str::<PhysicalIdentity>(r#"{"volume":1,"index":2,"created":3}"#).is_err()
    );
    let windows = r#"{"platform":"windows","volume":1,"index":2,"created":3}"#;
    assert_eq!(
        serde_json::to_string(&serde_json::from_str::<PhysicalIdentity>(windows).unwrap()).unwrap(),
        windows
    );
    assert!(
        serde_json::from_str::<PhysicalIdentity>(
            r#"{"platform":"linux","volume":1,"filesystem":[1,2],"handle_type":1,"handle":[3]}"#
        )
        .is_err()
    );
    assert!(
        serde_json::from_str::<PhysicalIdentity>(
            r#"{"platform":"unknown","volume":1,"index":2,"created":3}"#
        )
        .is_err()
    );
}

#[test]
fn durable_apfs_identity_codec_retains_exact_volume_and_full_object_number() {
    let apple = r#"{"platform":"darwinApfs","volumeUuid":[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16],"objectId":18446744073709551615}"#;
    let identity = serde_json::from_str::<PhysicalIdentity>(apple).unwrap();
    assert_eq!(serde_json::to_string(&identity).unwrap(), apple);
    let PhysicalIdentity::DarwinApfs(identity) = identity else {
        panic!("expected the APFS identity");
    };
    assert_eq!(
        identity.volume_uuid(),
        [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]
    );
    assert_eq!(identity.object_id(), u64::MAX);
    for malformed in [
        apple.replace("\"objectId\":", "\"objectId\":1,\"objectId\":"),
        apple.replace("\"objectId\":", "\"device\":1,\"objectId\":"),
        apple.replace(",16]", "]"),
        apple.replace("18446744073709551615", "18446744073709551616"),
    ] {
        assert!(serde_json::from_str::<PhysicalIdentity>(&malformed).is_err());
    }
}

#[test]
fn android_private_identity_cannot_enter_durable_records() {
    let identity = PhysicalIdentity::AndroidPrivate {
        profile_token: [1; 16],
        source_token: [2; 16],
    };
    assert!(serde_json::to_string(&identity).is_err());
    let encoded = serde_json::json!({
        "platform": "androidPrivate",
        "profile_token": vec![1; 16],
        "source_token": vec![2; 16],
    });
    assert!(serde_json::from_value::<PhysicalIdentity>(encoded).is_err());
}

#[test]
fn android_ext_journal_identity_retains_generation_and_exact_inode() {
    let identity = PhysicalIdentity::AndroidExt {
        uid: 10209,
        device: 65070,
        inode: u64::MAX,
        generation: 2572693422,
        directory: true,
        token: [5; 16],
    };
    let encoded = serde_json::to_value(&identity).unwrap();
    assert_eq!(encoded["platform"], "androidExt");
    assert_eq!(encoded["inode"].as_u64(), Some(u64::MAX));
    assert_eq!(
        serde_json::from_value::<PhysicalIdentity>(encoded.clone()).unwrap(),
        identity
    );
    let mut incomplete = encoded;
    incomplete.as_object_mut().unwrap().remove("generation");
    assert!(serde_json::from_value::<PhysicalIdentity>(incomplete).is_err());
}

#[test]
fn workspace_json_policy_preserves_maximum_exact_decimal_integer() {
    let value: serde_json::Value = serde_json::from_str("9007199254740991.0").unwrap();
    assert_eq!(value.as_f64(), Some(9_007_199_254_740_991.0));
}

#[cfg(target_os = "linux")]
#[test]
fn traversal_and_ordinary_paths_cannot_supply_administrator_authority() {
    assert!(matches!(
        open_administrator_file(std::path::Path::new("relative"), 4096),
        Err(EnrollmentError::Rejected(
            EnrollmentRejection::AbsoluteAdministratorPathRequired
        ))
    ));
    assert!(open_administrator_file(std::path::Path::new("/tmp/../etc/machine-id"), 4096).is_err());
    assert!(inspect_enrollment(std::path::Path::new("/proc/self/status")).is_err());
}

#[cfg(target_os = "linux")]
#[test]
#[ignore = "requires an actual enrolled non-root service with empty supplementary groups and no capabilities"]
fn actual_service_process_has_current_administrator_authority() {
    let path = std::env::var_os("WEFTEXT_LINUX_TEST_ENROLLMENT").expect("explicit enrollment");
    let authority = inspect_enrollment(std::path::Path::new(&path)).unwrap();
    authority.check_current().unwrap();
    authority.verify_service_process().unwrap();
    assert_eq!(unsafe { libc::getuid() }, authority.service_uid());
    assert_ne!(authority.service_uid(), authority.worker_uid());
    assert_ne!(authority.service_uid(), authority.client_uid());
    assert_eq!(authority.read_service_key().unwrap().len(), 32);
    assert!(matches!(
        authority.root_identity(),
        PhysicalIdentity::Linux { .. }
    ));
}

#[cfg(target_os = "linux")]
#[test]
#[ignore = "negative deployment control: actual enrolled service UID with explicitly unconfined exec privilege"]
fn service_process_with_exec_privilege_gain_is_rejected() {
    let path = std::env::var_os("WEFTEXT_LINUX_TEST_ENROLLMENT").expect("explicit enrollment");
    let authority = inspect_enrollment(std::path::Path::new(&path)).unwrap();
    assert_eq!(unsafe { libc::getuid() }, authority.service_uid());
    assert_ne!(unsafe { libc::getuid() }, 0);
    assert_eq!(unsafe { libc::getgroups(0, std::ptr::null_mut()) }, 0);
    let status = std::fs::read_to_string("/proc/self/status").unwrap();
    let value = |key| {
        status
            .lines()
            .find_map(|line| line.strip_prefix(key))
            .unwrap()
            .trim()
    };
    match std::env::var("WEFTEXT_LINUX_TEST_PRIVILEGE_CASE")
        .unwrap()
        .as_str()
    {
        "noNewPrivs" => {
            assert_eq!(value("NoNewPrivs:"), "0");
            assert_eq!(u64::from_str_radix(value("CapBnd:"), 16).unwrap(), 0);
        }
        "capabilityBounding" => {
            assert_eq!(value("NoNewPrivs:"), "1");
            assert_ne!(u64::from_str_radix(value("CapBnd:"), 16).unwrap(), 0);
        }
        _ => panic!("explicit negative case required"),
    }
    for key in ["CapInh:", "CapPrm:", "CapEff:", "CapAmb:"] {
        assert_eq!(u64::from_str_radix(value(key), 16).unwrap(), 0);
    }
    assert!(matches!(
        authority.verify_service_process(),
        Err(EnrollmentError::Rejected(
            EnrollmentRejection::PrivilegeGainAllowed
        ))
    ));
    assert!(matches!(
        authority.read_service_key(),
        Err(EnrollmentError::Rejected(
            EnrollmentRejection::PrivilegeGainAllowed
        ))
    ));
}
