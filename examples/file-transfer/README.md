# File Transfer

With Cofound installed in the repository root, run `npm install` once in
this folder, then `npm start`. In another terminal run
`ngrok http http://127.0.0.1:1443 --inspect=false`.

Open the public HTTPS URL, choose a file up to 64 MiB and paste the upload
code printed by npm start. Keep that code private. Share the entire generated
link privately, including the # fragment. Anyone with the link can claim the
file. The recipient may need to click Visit Site, then Download file.

Keep the Mac awake and both processes running. Links expire after one hour
or when the first download starts. An interrupted transfer needs a new link.
Stop both commands with Ctrl-C when finished. Restarting clears all links.

The browser encrypts the filename and contents together using AES-256-GCM
with a fresh key and IV per upload. The URL fragment holds the key. The
server indexes ciphertext by the SHA-256 digest of the key. The browser
and server buffer whole files. One server process holds up to 128 MiB of
encrypted uploads. Use a trusted tunnel and server because they deliver
the browser code and handle the upload code.
