# GitHub Setup Guide — First Time

No worries — GitHub is straightforward. You're just uploading your code to the cloud so Vercel can access it.

---

## Step 1: Create a GitHub Repository

### 1a. Go to GitHub

1. Open [https://github.com](https://github.com)
2. Sign in with your account
3. Click the **"+"** icon in the top-right corner
4. Select **"New repository"**

### 1b. Create the Repository

Fill in these details:

| Field | Value |
|-------|-------|
| **Repository name** | `firmly` |
| **Description** | (optional) `AI-powered client reply generator` |
| **Visibility** | **Public** (Vercel needs access) |
| **Initialize with README** | Leave unchecked |
| **Add .gitignore** | Leave unchecked (you already have one) |
| **.gitignore template** | Leave as None |
| **Add a license** | Leave unchecked (optional later) |

3. Click **"Create repository"**

GitHub shows you a page with instructions. **Copy the HTTPS URL** (looks like: `https://github.com/YOUR-USERNAME/firmly.git`)

---

## Step 2: Set Up Git Locally

### Check if Git is Installed

Open PowerShell and run:

```powershell
git --version
```

If you see a version (e.g., `git version 2.40.0`), skip to Step 2b.

If not, download from [https://git-scm.com/download/win](https://git-scm.com/download/win)

### 2b. Configure Git (First Time Only)

In PowerShell:

```powershell
git config --global user.name "Your Name"
git config --global user.email "your-email@example.com"
```

Use the **same email as your GitHub account**.

Verify:
```powershell
git config --global --list
```

---

## Step 3: Initialize Git in Your Project

Navigate to your project folder and initialize git:

```powershell
cd f:\firmly
git init
```

You should see: `Initialized empty Git repository in f:\firmly\.git`

---

## Step 4: Verify `.gitignore` Excludes Secrets

Your `.gitignore` must exclude sensitive files. Check it:

```powershell
cat .gitignore | Select-String "env"
```

You should see lines like:
```
.env.local
.env*.local
```

If these aren't there, add them:

```powershell
# Add to .gitignore
".env.local" | Add-Content f:\firmly\.gitignore
".env*.local" | Add-Content f:\firmly\.gitignore
```

**Important:** Never commit `.env.local` — it contains your secret API keys!

---

## Step 5: Stage Your Files

Tell Git which files to upload:

```powershell
cd f:\firmly
git add .
```

This stages all files (except those in `.gitignore`).

Check what will be uploaded:

```powershell
git status
```

You should see **green** files (staged). If you see `.env.local` in red with "modified" or "new file", **stop** — it shouldn't be there.

---

## Step 6: Create Your First Commit

A commit is a snapshot of your code. You're creating the first one:

```powershell
git commit -m "initial commit: firmly app scaffolding with phase B security"
```

The message describes what changed. Keep it short and clear.

You should see:
```
[main abc1234] initial commit: firmly app scaffolding with phase B security
 123 files changed, 45670 insertions(+)
```

---

## Step 7: Connect to GitHub

Tell Git where your GitHub repository is:

```powershell
git remote add origin https://github.com/YOUR-USERNAME/firmly.git
```

Replace `YOUR-USERNAME` with your actual GitHub username.

Verify:
```powershell
git remote -v
```

You should see:
```
origin  https://github.com/YOUR-USERNAME/firmly.git (fetch)
origin  https://github.com/YOUR-USERNAME/firmly.git (push)
```

---

## Step 8: Push to GitHub

Upload your code to GitHub:

```powershell
git branch -M main
git push -u origin main
```

The first command ensures your local branch is called `main` (GitHub's default).

The second command uploads everything to GitHub.

**First time?** GitHub may ask for authentication:
- Choose **"Authenticate with a token"** (not password)
- Go to [https://github.com/settings/tokens](https://github.com/settings/tokens)
- Click **"Generate new token (classic)"**
- Select scopes: `repo`, `workflow`
- Copy the token and paste it in PowerShell

After a moment, you should see:
```
Enumerating objects: 250, done.
...
To https://github.com/YOUR-USERNAME/firmly.git
 * [new branch]      main -> main
Branch 'main' set up to track remote branch 'main' from 'origin'.
```

---

## Step 9: Verify on GitHub

1. Go to [https://github.com/YOUR-USERNAME/firmly](https://github.com/YOUR-USERNAME/firmly)
2. You should see all your files (except `.env.local`)
3. Your commit message appears in the commit history

✓ You're on GitHub!

---

## Step 10: Connect Vercel

Now that your code is on GitHub, Vercel can access it:

1. Go to [https://vercel.com/new](https://vercel.com/new)
2. Click **"Import Git Repository"**
3. Paste your GitHub repo URL or search for `firmly`
4. Click **"Import"**
5. Vercel auto-detects Next.js settings
6. Click **"Deploy"**

Done! Your site is live.

---

## Daily Workflow (After Initial Setup)

Every time you make changes:

```powershell
# Check what changed
git status

# Stage your changes
git add .

# Create a commit
git commit -m "describe what you changed"

# Upload to GitHub
git push
```

Vercel automatically redeploys when you push to `main`.

---

## Common Issues

### Issue: "fatal: not a git repository"
**Fix:** You're not in the right folder. Make sure you're in `f:\firmly`:
```powershell
cd f:\firmly
git status
```

### Issue: ".env.local was accidentally committed"
**Fix:** Remove it from Git history (don't worry, the file stays locally):
```powershell
git rm --cached .env.local
git commit -m "remove: .env.local from version control"
git push
```

### Issue: "authentication failed"
**Fix:** 
1. Generate a personal access token: [https://github.com/settings/tokens](https://github.com/settings/tokens)
2. Use the token as your password when Git asks
3. Or use SSH keys (more secure, but more complex)

### Issue: "Permission denied (publickey)"
**Fix:** You're using SSH but haven't set up SSH keys. Either:
- Use HTTPS instead (easier for first time)
- Or set up SSH keys: [https://docs.github.com/en/authentication/connecting-to-github-with-ssh](https://docs.github.com/en/authentication/connecting-to-github-with-ssh)

---

## That's It!

Once your code is on GitHub, Vercel can deploy it. Push changes anytime, and they're live in minutes.

No more manual uploads. Just `git push` and done.

🚀 Ready to deploy to Vercel!
