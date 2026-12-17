# How NEXUS updates itself

NEXUS checks **GitHub Releases** a few seconds after it starts, then every 6 hours (and when you press
**Settings > Updates > Check now**). When a newer version exists, an **Update x.y.z** button appears in the top bar.
Click it to download, then **Restart to update**. Nothing downloads or restarts without your click.
If you ignore it, a downloaded update installs the next time you close NEXUS.

Updates only work in the installed app, not in `npm run dev`.

## Shipping an update (every time): one command

After you change the code and it works in `npm run dev`:

```powershell
npm run ship
```

That is all. No token, no uploading. It checks the code (typecheck and tests), raises the version, commits,
tags and pushes. GitHub then builds the Windows installer by itself (about 5 minutes) and publishes it.
Watch progress on your repo's **Actions** tab. Your installed NEXUS shows the update button soon after.

Bigger changes: `npm run ship -- minor` (0.1.5 to 0.2.0), `npm run ship -- major` (to 1.0.0),
or an exact version: `npm run ship -- 1.4.2`.

## One-time setup (about 10 minutes)

1. Install **Git for Windows** from git-scm.com (keep the default options).
2. Create a free account at github.com. Click **New repository**, name it `nexus-browser`, choose **Public**,
   and leave every "add a README / .gitignore" box unticked. Public is required: installed copies of NEXUS
   have no login, so they can only read public releases. This also makes your code public, so never put
   passwords or API keys in it (NEXUS keeps none in the code).
3. In PowerShell, in the NEXUS folder (replace `YOUR_NAME` with your GitHub username):

```powershell
git init -b main
git add -A
git commit -m "First version"
git remote add origin https://github.com/YOUR_NAME/nexus-browser.git
git push -u origin main
```

   The first push opens a browser window to sign in to GitHub once. Windows remembers it afterwards.
4. Run `npm run ship`. When the **Actions** tab shows the run finished (green tick), open **Releases** on the repo,
   download `NEXUS-Setup-....exe` and install it. This first install is done by hand. After that it updates itself.

## If something goes wrong

- **Actions run fails with a "403" or "permission" message:** repo **Settings > Actions > General > Workflow permissions**,
  choose **Read and write permissions**, save, then re-run the failed job.
- **`npm run ship` says checks failed:** it found a type error or failing test. Nothing was released. Fix it and run again.
- **No update button appears:** the installed version must be lower than the release. Press Settings > Updates > Check now.
  A "No published release was found yet" message means the Actions run has not finished or failed.
- Windows SmartScreen warns on the first install because the installer is not code-signed ("More info" > "Run anyway").
- Manual route if you ever prefer it: `npm run release` with a `GH_TOKEN` environment variable (a GitHub personal access token).
