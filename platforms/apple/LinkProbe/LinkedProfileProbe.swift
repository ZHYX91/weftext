import CWeftextAppleLocalHost
import Darwin
import Foundation

enum LinkedProfileProbeFailure: Error {
    case differentOriginalABI
    case unexpectedRustOutcome(UInt32)
    case issuedUnownedSurface
    case unentitledProfileRoot
    case sandboxDidNotDenyExternalCanary
    case testCouldNotReadExternalCanary
}

@main
struct LinkedProfileProbe {
    @MainActor
    static func main() throws {
        if CommandLine.arguments.count == 3, CommandLine.arguments[1] == "--external-canary-control" {
            let external = Darwin.open(CommandLine.arguments[2], O_RDONLY | O_CLOEXEC | O_NOFOLLOW)
            guard external >= 0 else { throw LinkedProfileProbeFailure.testCouldNotReadExternalCanary }
            Darwin.close(external)
            print("Weftext unentitled control opened the exact external canary")
            return
        }
        if CommandLine.arguments.count == 3, CommandLine.arguments[1] == "--sandbox-profile" {
            let external = Darwin.open(CommandLine.arguments[2], O_RDONLY | O_CLOEXEC | O_NOFOLLOW)
            let reason = errno
            if external >= 0 {
                Darwin.close(external)
                throw LinkedProfileProbeFailure.sandboxDidNotDenyExternalCanary
            }
            guard reason == EACCES || reason == EPERM else {
                throw LinkedProfileProbeFailure.sandboxDidNotDenyExternalCanary
            }
            // Only this signed probe asks the OS to initialize Application Support.
            _ = try FileManager.default.url(for: .applicationSupportDirectory, in: .userDomainMask,
                                            appropriateFor: nil, create: true)
            let anchor = try AppleApplicationSupportRoot.currentApplication()
            try anchor.withDescriptor { descriptor in
                let flags = fcntl(descriptor, F_GETFL)
                guard flags >= 0, flags & O_ACCMODE == O_RDONLY else {
                    throw AppleHostFailure.fileAccessDenied
                }
                print("Weftext App Sandbox denied external canary and opened OS Application Support read descriptor")
            }
            return
        }
        #if os(macOS)
        do {
            _ = try AppleApplicationSupportRoot.currentApplication()
            throw LinkedProfileProbeFailure.unentitledProfileRoot
        } catch AppleHostFailure.fileAccessDenied {
            print("Weftext unentitled Swift fixture refused an Application Support descriptor")
        }
        #endif
        let evidence = weftext_apple_linked_profile_probe_v1()
        guard evidence.binding_bytes == MemoryLayout<WeftextAppleLocalHostBindingV1>.size else {
            throw LinkedProfileProbeFailure.differentOriginalABI
        }
        guard evidence.outcome == UInt32(WEFTEXT_APPLE_LINK_PROBE_ORIGINAL_BACKEND_REFUSAL) else {
            throw LinkedProfileProbeFailure.unexpectedRustOutcome(evidence.outcome)
        }
        do {
            _ = try RustAppleHostPort(borrowing: WeftextAppleLocalHostBindingV1())
            throw LinkedProfileProbeFailure.issuedUnownedSurface
        } catch AppleHostFailure.invalidEnvelope {
            print("Weftext linked Swift and Rust observed controlledRootRequired before profile mutation")
        }
    }
}
