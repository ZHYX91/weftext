import CoreFoundation
import Darwin
import Foundation
#if os(macOS)
import Security
#endif

/// A read-only descriptor from the current application's OS-selected support
/// directory. Core must independently qualify the profile inside it.
public final class AppleApplicationSupportRoot {
    private let descriptor: Int32

    private init(descriptor: Int32) {
        self.descriptor = descriptor
    }

    deinit { Darwin.close(descriptor) }

    /// Uses the OS directory for the current application, with no caller path.
    /// The macOS caller must carry the actual App Sandbox signing entitlement.
    public static func currentApplication() throws -> AppleApplicationSupportRoot {
        guard Bundle.main.bundleURL.pathExtension == "app",
              Bundle.main.bundleIdentifier != nil else { throw AppleHostFailure.fileAccessDenied }
        #if os(macOS)
        guard let task = SecTaskCreateFromSelf(nil),
              let sandbox = SecTaskCopyValueForEntitlement(task, "com.apple.security.app-sandbox" as CFString, nil),
              CFGetTypeID(sandbox) == CFBooleanGetTypeID(),
              CFEqual(sandbox, kCFBooleanTrue) else { throw AppleHostFailure.fileAccessDenied }
        #endif
        guard let support = try? FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                                         appropriateFor: nil, create: false) else {
            throw AppleHostFailure.fileAccessDenied
        }
        let descriptor = support.withUnsafeFileSystemRepresentation { path in
            guard let path else { return Int32(-1) }
            return Darwin.open(path, O_RDONLY | O_CLOEXEC | O_DIRECTORY | O_NOFOLLOW)
        }
        guard descriptor >= 0 else { throw AppleHostFailure.fileAccessDenied }
        var facts = stat()
        guard fstat(descriptor, &facts) == 0, facts.st_uid == geteuid(),
              facts.st_mode & mode_t(S_IFMT) == mode_t(S_IFDIR) else {
            Darwin.close(descriptor)
            throw AppleHostFailure.fileAccessDenied
        }
        return AppleApplicationSupportRoot(descriptor: descriptor)
    }

    /// The descriptor remains borrowed and must stay within the native call.
    func withDescriptor<T>(_ body: (Int32) throws -> T) rethrows -> T {
        try withExtendedLifetime(self) { try body(descriptor) }
    }
}
