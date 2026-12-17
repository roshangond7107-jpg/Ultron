# Private phone access to the Windows-hosted ULTRON PWA

This is a **private remote dashboard preview**, not a completed cross-device companion or full laptop-control pairing. It lets your phone browser reach the ULTRON web app running on your Windows PC without opening a router port or exposing the app to the public internet.

## Requirements

- Windows PC with the ULTRON repository installed and Node.js 22 LTS or newer.
- Android phone.
- Tailscale installed on both devices and both signed into the same personal tailnet.
- The PC must remain powered on, connected to the internet, and running ULTRON while you use it remotely.

Tailscale Serve proxies the local loopback app over HTTPS to devices allowed on your private tailnet. Do not use Tailscale Funnel, public port forwarding, or change ULTRON's server bind address to `0.0.0.0` for this setup.

## Windows PC setup

1. Install Tailscale from its official site and sign in. Keep the device private; do not invite unknown people into your tailnet.
2. Open the ULTRON repository folder in Windows Terminal.
3. Start the local app with the existing launcher or run:

   ```powershell
   npm.cmd ci
   npm.cmd start
   ```

   Keep the terminal/server window running. ULTRON listens on `127.0.0.1:3000` by default.
4. In a second Windows Terminal window, run:

   ```powershell
   tailscale serve 3000
   ```

5. Tailscale prints a private HTTPS address similar to `https://pc-name.tailnet-name.ts.net`. Use the exact URL it prints; do not guess it or post it publicly. If Tailscale prompts to enable HTTPS certificates, follow its own consent flow.

## Android phone setup

1. Install Tailscale from the official Google Play listing and sign in to the same tailnet account.
2. Connect Tailscale on the phone.
3. Open the exact private HTTPS address printed by the Windows `tailscale serve 3000` command in Chrome.
4. If the PC is running and both devices are connected to the tailnet, the ULTRON web interface should load.

## Stop sharing

On the PC, run:

```powershell
tailscale serve off
```

Then disconnect Tailscale on either device or shut down the ULTRON server. Check the current Serve configuration with `tailscale serve status`.

## Current limitations — do not mistake this for full phone pairing

- The phone opens a remote copy of the PWA; browser-local Study Hub, settings, chat history and memory remain separate from the PC's browser profile unless a specific sync feature is implemented.
- This does not yet pair the Android phone to the Windows helper or enable remote laptop actions from the phone. The current device panel explicitly reports remote devices as not paired.
- AI chat through the laptop server still requires a provider configured and explicitly consented to on the PC; no provider is enabled by default.
- Remote access depends on the PC, ULTRON server and Tailscale all being online.
- Do not use this as a public hosting method or expose the local server to unknown devices. Future real companion pairing must add authenticated, scoped device identity, revocation, and explicit permission checks before remote control actions.

Official Tailscale documentation: [Tailscale Serve](https://tailscale.com/docs/features/tailscale-serve) and [Serve CLI](https://tailscale.com/docs/reference/tailscale-cli/serve).
