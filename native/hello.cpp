// Windows Hello helper: a TPM key that signs only after the user passes Windows Hello.
//   available        exit 0 when Windows Hello is set up
//   create           (re)creates the key; Windows Hello asks the user
//   sign             challenge on stdin, SHA-256 of its signature on stdout; Windows Hello asks the user
// Exit codes: 0 done, 1 failed, 3 cancelled by the user, 4 no key.
#include <winrt/Windows.Foundation.h>
#include <winrt/Windows.Security.Credentials.h>
#include <winrt/Windows.Security.Cryptography.Core.h>
#include <winrt/Windows.Security.Cryptography.h>
#include <winrt/Windows.Storage.Streams.h>

#include <fcntl.h>
#include <io.h>

#include <cstdint>
#include <cstdio>
#include <string>
#include <vector>

using namespace winrt;
using namespace winrt::Windows::Security::Credentials;
using namespace winrt::Windows::Security::Cryptography;
using namespace winrt::Windows::Security::Cryptography::Core;

constexpr wchar_t KEY_NAME[] = L"Zarubka";
constexpr size_t CHALLENGE_BYTES = 32;
constexpr int OK = 0, FAILED = 1, CANCELLED = 3, NO_KEY = 4;

int exitCode(KeyCredentialStatus status) {
  switch (status) {
    case KeyCredentialStatus::Success:
      return OK;
    case KeyCredentialStatus::UserCanceled:
    case KeyCredentialStatus::UserPrefersPassword:
      return CANCELLED;
    case KeyCredentialStatus::NotFound:
      return NO_KEY;
    default:
      return FAILED;
  }
}

std::vector<uint8_t> readStdin() {
  std::vector<uint8_t> data;
  uint8_t chunk[256];
  size_t n;
  while ((n = fread(chunk, 1, sizeof chunk, stdin)) > 0) data.insert(data.end(), chunk, chunk + n);
  return data;
}

int sign() {
  std::vector<uint8_t> challenge = readStdin();
  if (challenge.size() != CHALLENGE_BYTES) return FAILED;
  KeyCredentialRetrievalResult opened = KeyCredentialManager::OpenAsync(KEY_NAME).get();
  if (opened.Status() != KeyCredentialStatus::Success) return exitCode(opened.Status());
  // RSA PKCS#1 v1.5 is deterministic: the same challenge gives the same signature, so the same secret
  KeyCredentialOperationResult signature =
      opened.Credential().RequestSignAsync(CryptographicBuffer::CreateFromByteArray(challenge)).get();
  if (signature.Status() != KeyCredentialStatus::Success) return exitCode(signature.Status());
  auto digest = HashAlgorithmProvider::OpenAlgorithm(HashAlgorithmNames::Sha256()).HashData(signature.Result());
  com_array<uint8_t> bytes;
  CryptographicBuffer::CopyToByteArray(digest, bytes);
  fwrite(bytes.data(), 1, bytes.size(), stdout);
  return fflush(stdout) == 0 ? OK : FAILED;
}

int wmain(int argc, wchar_t** argv) {
  _setmode(_fileno(stdin), _O_BINARY);
  _setmode(_fileno(stdout), _O_BINARY);
  if (argc != 2) return FAILED;
  const std::wstring command = argv[1];
  try {
    init_apartment();
    if (command == L"available") return KeyCredentialManager::IsSupportedAsync().get() ? OK : FAILED;
    if (command == L"create")
      return exitCode(
          KeyCredentialManager::RequestCreateAsync(KEY_NAME, KeyCredentialCreationOption::ReplaceExisting).get().Status());
    if (command == L"sign") return sign();
  } catch (...) {
  }
  return FAILED;
}
