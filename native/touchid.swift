// Wraps a secret with a Secure Enclave key that macOS only lets us use after Touch ID.
// The SE key blob lives in a file: the data-protection keychain needs a provisioning profile.
//   seal          stdin: secret        stdout: JSON blob
//   open <reason> stdin: JSON blob     stdout: secret    exit 3 = cancelled
import CryptoKit
import Foundation
import LocalAuthentication

struct Blob: Codable {
  let key: Data
  let ephemeral: Data
  let box: Data
}

func fail(_ message: String, _ code: Int32 = 1) -> Never {
  FileHandle.standardError.write(Data(message.utf8))
  exit(code)
}

func wrapKey(_ shared: SharedSecret) -> SymmetricKey {
  shared.hkdfDerivedSymmetricKey(
    using: SHA256.self, salt: Data(), sharedInfo: Data("zarubka-touchid".utf8), outputByteCount: 32)
}

func seal(_ secret: Data) throws -> Blob {
  guard SecureEnclave.isAvailable else { fail("Secure Enclave is not available") }
  // biometryCurrentSet: adding or removing a fingerprint makes the key unusable for good
  guard
    let access = SecAccessControlCreateWithFlags(
      nil, kSecAttrAccessibleWhenUnlockedThisDeviceOnly, [.privateKeyUsage, .biometryCurrentSet],
      nil)
  else { fail("Cannot create access control") }
  let key = try SecureEnclave.P256.KeyAgreement.PrivateKey(accessControl: access)
  let ephemeral = P256.KeyAgreement.PrivateKey()
  let shared = try ephemeral.sharedSecretFromKeyAgreement(with: key.publicKey)
  let box = try AES.GCM.seal(secret, using: wrapKey(shared)).combined!
  return Blob(key: key.dataRepresentation, ephemeral: ephemeral.publicKey.rawRepresentation, box: box)
}

func authenticate(_ context: LAContext, _ reason: String) {
  let done = DispatchSemaphore(value: 0)
  var failure: Error?
  context.evaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, localizedReason: reason) {
    _, error in
    failure = error
    done.signal()
  }
  done.wait()
  guard let error = failure else { return }
  let cancelled: [LAError.Code] = [.userCancel, .appCancel, .systemCancel, .userFallback]
  if let la = error as? LAError, cancelled.contains(la.code) { fail("cancelled", 3) }
  fail("\(error)")
}

func open(_ blob: Blob, _ reason: String) throws -> Data {
  let context = LAContext()
  authenticate(context, reason)
  let key = try SecureEnclave.P256.KeyAgreement.PrivateKey(
    dataRepresentation: blob.key, authenticationContext: context)
  let ephemeral = try P256.KeyAgreement.PublicKey(rawRepresentation: blob.ephemeral)
  let shared = try key.sharedSecretFromKeyAgreement(with: ephemeral)
  return try AES.GCM.open(AES.GCM.SealedBox(combined: blob.box), using: wrapKey(shared))
}

let args = CommandLine.arguments
let input = FileHandle.standardInput.readDataToEndOfFile()
do {
  switch args.count > 1 ? args[1] : "" {
  case "seal":
    FileHandle.standardOutput.write(try JSONEncoder().encode(seal(input)))
  case "open":
    let blob = try JSONDecoder().decode(Blob.self, from: input)
    FileHandle.standardOutput.write(try open(blob, args.count > 2 ? args[2] : "Zarubka"))
  default:
    fail("usage: zarubka-touchid seal | open <reason>", 2)
  }
} catch {
  fail("\(error)")
}
