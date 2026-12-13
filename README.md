# Smart Home Store demo

Hackathon demo storefront styled after amazon.in, selling Alexa-compatible home appliances. Product images are hotlinked from the public product listings. Buy Now uploads each product's PDF documents (manual, warranty, installation) and each document has a Download link that serves the same bytes. Document sources are listed in `docs/SOURCES.md`; the PDFs are third-party files kept for demo purposes.

## Run

Needs git and Node 18 or later (`engines` in `package.json`; the server and uploader use the global `fetch`, `FormData` and `Blob`, which Node 18 provides).

    git clone https://github.com/shivamsingh124/amazon_mock
    cd amazon_mock
    npm install
    npm start

For the storefront branch, clone with `git clone -b amazon-in-storefront https://github.com/HarshidhaVenkatesan/amazon_mock` instead.

Open http://localhost:10000 (`PORT=8080 npm start` changes the port). Buy Now uploads to the built-in mock by default, so no credentials are needed; each document shows an upload name, node id (fake in mock mode) and a Download link. `npm test` runs the unit tests.

## Upload

`cam-uploader.js` exposes `uploadToCam(doc)`, a thin adapter over one swappable function, `uploadFile(fields)`. `UPLOAD_MODE` selects the implementation (default `mock`).

**By default (`mock`) the adapter posts to the local `POST /mock/uploadFile` endpoint, which returns made-up node ids that exist only on this machine.** `UPLOAD_MODE=gamma` calls the real gamma upload API (see Gamma mode below). Any other `UPLOAD_MODE` fails with an error.

The mock takes a JSON body with `name`, `fileSizeInBytes`, `fileMd5` (hex), `principalId`, `rootPrincipalId`, `processingConfigKey`, `conflictResolution` and `file` (base64). It:

- allows only these extensions: pdf txt doc png jpeg jpg docx ics html md (else 400), and files up to 30 MB (else 413)
- verifies size and md5 (else 400 `FileSizeMismatch` / `Md5Mismatch`)
- returns 409 `NameAlreadyExists` when the name exists, unless `conflictResolution` is `RENAME`, which stores `name (1).ext`
- stores bytes under `./uploads` (gitignored) and returns `{ nodeId, name }`

Buy Now sends `conflictResolution=RENAME`, so repeat purchases succeed.

## Gamma mode

`UPLOAD_MODE=gamma` uploads each document to a real test environment instead of the mock. It needs the corporate network or VPN, a test account, and does not work on Render, which stays on `mock` (the default).

Put the settings in `$HOME/.amazon_mock_gamma.env` (read at startup, never committed, never logged):

    CAM_TEST_EMAIL=...
    CAM_TEST_PASSWORD=...
    CAM_TEST_PERSON_ID=...
    CAM_UPLOAD_BASE_URL=https://<upload host>

Start it with `UPLOAD_MODE=gamma npm start`. The server signs in once, keeps the access token in memory, refreshes it 5 minutes before expiry, and retries once on a 401. Each document shows its returned node id, or its error, in the UI; one failed upload does not fail the order.

`npm test` runs the unit tests for this client against a stubbed HTTP layer.
