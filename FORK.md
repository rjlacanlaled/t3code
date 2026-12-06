# Fork handover

A fork of [pingdotgg/t3code](https://github.com/pingdotgg/t3code), based on tag `v0.1.13`.
Branch: `sidebar-nested-children`.

## What the fork changes

One thing: delegated tasks and subagents show as nested rows under their parent thread in the
sidebar while they are running or waiting on you, and disappear when they finish.

| File | Change |
| --- | --- |
| `apps/web/src/components/Sidebar.logic.ts` | `groupSidebarChildThreads` groups children under parents, optionally keeping only live ones |
| `apps/web/src/components/sidebar/SidebarChildThreads.tsx` | New. Draws the nested rows (arrow, status dot, title) |
| `apps/web/src/components/Sidebar.tsx` | Renders the nested rows under each thread row |
| `apps/web/src/components/Sidebar.logic.test.ts` | Tests for the grouping |

The change is in the app's interface only. The server is unmodified, so **a host running stock
T3 Code 0.1.13 works with this fork's desktop app**. Only the machine you look at needs the fork.

`fork-tools/` holds the account-pool helpers described under "Separate Claude accounts". They
are not part of the app build.

## Build and install the desktop app (macOS, Apple Silicon)

This is the only build that has been tested.

1. Install Node 26.13.1 and enable corepack (`corepack enable`); pnpm 12.14.0 comes from
   `package.json`.
2. Clone and install:

   ```sh
   git clone <this repo> ~/dev/t3code
   cd ~/dev/t3code
   git checkout sidebar-nested-children
   pnpm install
   ```

3. Build:

   ```sh
   export PATH="$PWD/node_modules/.bin:$PATH"
   unset GITHUB_REPOSITORY T3CODE_DESKTOP_UPDATE_REPOSITORY
   node scripts/build-desktop-artifact.ts --platform mac --target dmg --arch arm64 --output-dir ~/dev/t3code-release/out
   ```

   This produces `T3-Code-0.1.13-arm64.zip` and `.dmg`.

4. Check the build is complete before installing. Unzip it, then:

   ```sh
   node node_modules/.pnpm/@electron+asar@4.3.0/node_modules/@electron/asar/bin/asar.mjs \
     list "<unzipped>/T3 Code (Beta).app/Contents/Resources/app.asar" | grep dist-electron/main.cjs
   ```

   No output means the build is broken. Do not install it.

5. Install: quit T3 Code, back up `~/.t3/userdata`, replace `/Applications/T3 Code (Beta).app`
   with the new one, then run `xattr -dr com.apple.quarantine "/Applications/T3 Code (Beta).app"`.

Things that went wrong before:

- **Never build while the dev app (`vp run dev:desktop`) is running.** It rewrites
  `apps/desktop/dist-electron` and the package comes out without `main.cjs`. The app then stalls
  at startup with an error dialog.
- `spawn vp ENOENT` means `node_modules/.bin` is not on `PATH`.
- The build is ad hoc signed and has no auto-update. `brew upgrade` of the `t3-code` cask would
  overwrite it with the stock app.
- Quit the app only when no thread is mid-run.

### Other platforms

Not tested. The build script accepts `--platform win` (default target `nsis`, arch `x64` or
`arm64`) and `--platform linux`, and each must run on its own operating system. On Windows,
clone with `git clone -c core.longpaths=true`. The Windows package also needs a WSL runtime
archive that the script checks for; expect to work through that.

For a machine that only hosts agents, skip all of this and use stock T3 Code (next section).

## Drive another machine from this Mac

Agents run on the host. The Mac's desktop app is the screen. The Mac does not sign in to the
host's desktop, and nothing is streamed as video, so it is not laggy the way remote desktop is.

### On the host (Windows example)

1. Install the `t3` command, pinned to the fork's version. In PowerShell:

   ```powershell
   $env:T3CODE_VERSION = "0.1.13"
   irm https://t3.codes/install.ps1 | iex
   ```

   (macOS or Linux host: `T3CODE_VERSION=0.1.13 curl -fsSL https://t3.codes/install.sh | sh`.)

2. Install the Claude Code CLI on the host and sign in there, with the account that host should
   use. Agents use the host's own login, not the Mac's.
3. Start T3 as a background service that listens on the network: `t3 up --lan`
4. Print a pairing link: `t3 pair`

On Windows the service runs while you stay signed in. Lock the screen instead of signing out.

### On the Mac

Open **Settings → Environments → Add environment** and paste the pairing link or code from
`t3 pair`. A `t3code://pair` link opens the desktop app directly. The host then appears as a
second environment; pick it when you start a thread.

To use the Mac app only as a screen, switch off **Settings → Environments → Local environment**.

### When the two machines are not on the same network

`t3 up --lan` only works on one network. For a server elsewhere, use one of:

- **Tailscale** (recommended here): install it on both machines, sign both in to the same
  tailnet, then pair as above. T3 picks up the Tailscale address by itself.
- **T3 Connect**: T3's own relay, which needs a T3 account sign-in on both ends. Sign-in has not
  been tested in this fork's ad hoc signed build.
- **SSH** (Settings → Environments → Add environment → SSH): Linux and Apple Silicon macOS
  hosts only. Not available for a Windows host.

### If pairing fails

"Failed to fetch … well-known … transport error" means the client cannot reach the host. From
the client, open `http://<host address>:3773` in a browser. If that does not load, the two are
not on the same network, a VPN is in the way, the host's firewall is blocking port 3773
(Windows asks to allow it the first time), or the router isolates devices from each other.
Pairing links expire, so create a fresh one after fixing it.

## Separate Claude accounts

The Mac setup keeps T3's Claude accounts apart from the default Claude Code login:

- T3's Claude provider uses its own config folder, `~/.claude-t3`, not `~/.claude`.
- `pswap` (`fork-tools/pswap`, installed at `~/.local/bin/pswap`) is
  [claude-swap](https://github.com/realiti4/claude-swap) pointed at its own data folder. It
  holds the pool of accounts and rotates between them; a `com.pswap.auto` service does the
  rotation unattended.
- `pswap-usage-bridge` serves the pool's usage on `127.0.0.1:47411` so T3 shows it in
  **Usage → Limits**. Install: copy it to `~/.local/bin`, load the launchd template in
  `fork-tools/`, then add it under **Settings → Providers → Usage providers → Add HTTP source**
  with URL `http://127.0.0.1:47411/`.

All sign-ins are done by hand. Do not sign org MCP servers in from T3 threads.

This separate pool exists on the Mac only, because the Mac also has a default login that must
stay apart. A host with one set of accounts for everything does not need `pswap`; see below.

## Account rotation on a host with one set of accounts (plain cswap)

Use this on a machine, such as the Windows host, where every project shares the same accounts.
Stock claude-swap from PyPI is enough. Not tested on Windows; the commands are from
claude-swap's README, which lists Windows as supported.

1. Install it (needs Python; `uv` or `pipx`):

   ```powershell
   uv tool install claude-swap
   ```

2. Sign in to Claude Code with the first account, then save it:

   ```powershell
   cswap add
   ```

3. Add each further account. This prints a sign-in link; open it in a private browser window,
   sign in to the other account and paste the code back:

   ```powershell
   cswap login
   ```

4. Check the pool: `cswap list`
5. Turn on rotation. This loop switches to the account with the most quota left when the active
   one nears its limit:

   ```powershell
   cswap auto --model Fable
   ```

   To keep it running unattended on Windows, register it to start at sign-in:

   ```powershell
   schtasks /Create /TN "cswap-auto" /SC ONLOGON /TR "\"$env:USERPROFILE\.local\bin\cswap.exe\" auto --model Fable"
   ```

**Pointing T3 at it: there is nothing to point.** cswap swaps the login in Claude Code's default
config folder, and T3's Claude provider uses that same folder unless told otherwise. So leave
**Settings → Providers → Claude → config folder** empty on that host. (The Mac sets it to
`~/.claude-t3` only to keep the two sets apart.) On Windows and Linux a running session picks
up the new account on its next message.

Optional, to see the pool in **Usage → Limits** on that host: run `fork-tools/pswap-usage-bridge`
there with `PSWAP_BRIDGE_COMMAND` set to the full path of `cswap`, and add
`http://127.0.0.1:47411/` as an HTTP usage source in that host's settings.

## Updating from upstream

```sh
git remote add upstream https://github.com/pingdotgg/t3code.git   # once
git fetch upstream --tags
git rebase <new tag>
```

Then run the checks and rebuild. The sidebar files change often upstream, so expect conflicts
in `Sidebar.tsx`.

Checks (from `apps/web`): `vp fmt`, `vp lint`, `vp run typecheck`,
`vp test run --project unit src/components/Sidebar.logic.test.ts`.

## Known limits and open items

- Nested rows are plain: no agent logo, pull request status or row menu.
- A child disappears the moment it finishes. There is no grace period and no close button.
- Not tested in the installed fork: T3 account sign-in, clicking a nested row (works in the dev
  build), pull request status.
- No connectors panel. MCP servers are managed in the Claude config folder.
- An idle pool account's usage can be stale; the label shows "as of Nm ago".
