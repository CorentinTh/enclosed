# NPM Package

The Enclosed library (`@enclosed/lib`) lets you create, encrypt, and manage Enclosed notes programmatically from Node.js or browser applications.

## Installation

You can install `@enclosed/lib` using npm, yarn, or pnpm:

### Using npm

```bash
npm install @enclosed/lib
```

### Using yarn

```bash
yarn add @enclosed/lib
```

### Using pnpm

```bash
pnpm add @enclosed/lib
```

## Usage

Use `createNote` to encrypt and store a note on an Enclosed instance (defaults to `https://enclosed.cc`):

```ts
import { createNote } from '@enclosed/lib';

const { noteUrl, noteId, encryptionKey } = await createNote({
  content: 'Hello from Enclosed!',
  password: 'optional-password',
  ttlInSeconds: 3600,
  deleteAfterReading: true,
});

console.log(noteUrl);
```

### `createNote` Options

| Option | Type | Default | Description |
| --- | --- | --- | --- |
| `content` | `string` | *(required)* | Plaintext note content to encrypt and store. |
| `password` | `string` | `undefined` | Optional password required to decrypt the note. |
| `ttlInSeconds` | `number` | `undefined` | Optional time-to-live in seconds before the note expires. |
| `deleteAfterReading` | `boolean` | `false` | Delete the note from the server after it is read once. |
| `clientBaseUrl` | `string` | `'https://enclosed.cc'` | Base URL used when building the returned `noteUrl`. |
| `apiBaseUrl` | `string` | `clientBaseUrl` | Base URL used for API requests when storing the note. |
| `assets` | `NoteAsset[]` | `[]` | Optional file assets attached to the note (see `filesToNoteAssets` / `fileToNoteAsset`). |
| `encryptionAlgorithm` | `EncryptionAlgorithm` | `'aes-256-gcm'` | Symmetric encryption algorithm to use. |
| `serializationFormat` | `SerializationFormat` | `'cbor-array'` | Payload serialization format. |
| `isPublic` | `boolean` | `true` | Whether the note can be opened without authentication on private instances. |
| `pathPrefix` | `string` | `undefined` | Optional URL path prefix for `noteUrl`. |
| `storeNote` | `(params) => Promise<{ noteId: string }>` | built-in API client | Custom storage handler for persisting the encrypted payload. |

### Return Value

`createNote` resolves to `{ encryptedPayload, encryptionKey, noteId, noteUrl }`.
