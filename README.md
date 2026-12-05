# Abdelhamied Mohamed, Portfolio v2

**Live site: https://abdelhamied-mohamed.vercel.app**

Robotics, automation and AI portfolio with motion graphics: neural-network canvas, animated robot arm, automation-flow animation, scroll reveals. React + Vite, plain CSS and canvas, with Motion for springs and layout animations.

## Features
- **Project pages with their own link**: tap a project card to open it (`/projects/<name>`). Browse with the arrows, the ← → keys, or by swiping on a phone. Share or copy the link from there.
- **Made for phones**: the navbar sits at the bottom within thumb reach, project details open as a bottom sheet, category filters scroll sideways, the pipeline turns vertical, and there's a back-to-top button. It also respects notches and home bars (safe areas).
- **Installable**: "Add to Home Screen" on iPhone or "Install app" on Android/Chrome gives it its own icon and full-screen view.
- **Share**: "Share portfolio" opens the phone's share sheet (WhatsApp, LinkedIn...) and copies the link on desktop.
- **CV that passes ATS** at `/cv`: built from the portfolio content (admin edits update it), downloads as a real-text PDF (one column, standard headings, keywords in the file metadata), or prints.
- **ATS analyzer** on the CV page: checks the CV's format, and scores how well it matches a pasted job description (matched and missing keywords, years and degree requirements).
- **Pick-and-place simulation** in the hero: the robot arm follows the pointer inside the hero (inverse kinematics) and freezes when you leave it. Hold to close the gripper and pick up a ball, release to drop or throw it; balls have gravity, bounce and collide. Get all 5 into the basket. Works with touch too. Robot-style targeting cursor that locks onto buttons and cards.
- **Terminal**: press <kbd>`</kbd> (or the Terminal button) for a ROS-style shell: `help`, `projects`, `open 2`, `contact`, `cv`, `rosrun arm dance`...
- **System diagnostics** section: live sensor trace and real stats from the portfolio (most-used tech).
- **Contact form** with spam protection (hidden field + 5 messages per hour per IP). Messages go to the admin **Inbox** (admin bar or Ctrl K).
- **Arabic / English** with full right-to-left layout (ع button). Default content is translated; in admin mode every text field has an optional Arabic version.
- **Project images/GIFs/videos**: add a link in the project editor (https, or a file you put in `public/media/`).
- **Share previews per project**: `/projects/<name>` links show that project's title and description on WhatsApp, LinkedIn, etc.
- **Sound effects** (off by default) and a secret: type `robot`, or the Konami code.
- **Visitor stats** with Vercel Web Analytics (turn it on once in the Vercel dashboard: Project → Analytics → Enable).
- Light/dark mode, optional snow, a command palette (Ctrl/⌘ K), and admin mode (below).

## Run locally
Requires Node.js 18 or newer.

    npm install
    npm run dev        # opens http://localhost:5173
    npm run build      # production build into dist/
    npm test           # unit tests (password, tokens, saving, conflicts, helpers)
    npm run lint       # ESLint

## Put it on GitHub
1. On github.com click New repository, name it `portfolio-v2`, leave it empty, create it.
2. In this folder run:

       git init
       git add .
       git commit -m "Portfolio v2"
       git branch -M main
       git remote add origin https://github.com/3obad2004/portfolio-v2.git
       git push -u origin main

## Deploy on Vercel
1. Go to vercel.com/new and sign in with GitHub.
2. Import the `portfolio-v2` repository.
3. Settings are detected automatically: Framework Preset Vite, Build Command `npm run build`, Output Directory `dist`.
4. Click Deploy. Vercel gives you a `.vercel.app` link.

## Admin mode
Double-click the **AM** logo (top left, on any page) and enter the admin password.
In admin mode every section gets **+ Add** and **Edit / Delete** buttons. The
intro (name, status, typing roles, bio, graduation year, languages), the
automation loop and the contact info each get an **Edit** button. Changes are saved on the server, so every visitor
sees them right away. Click **Exit** in the bar at the bottom to leave.

The password itself is never stored, not in the repo and not on the server.
The server only has a one-way scrypt hash of it in the `ADMIN_PASSWORD_HASH`
environment variable. Logging in gives the browser a signed session token that
expires after 12 hours; the password is not kept in the browser.

### Set or change the password
    npm run hash-password

Type the new password; it prints an `ADMIN_PASSWORD_HASH=...` line. Changing it
logs out every existing session.

### Locally
Put that line in `.env.local` (not committed). `npm run dev` then runs the API
too, and saves edits to `content.local.json` (also not committed).

### On Vercel (one-time setup)
1. Project > Settings > Environment Variables: add `ADMIN_PASSWORD_HASH` with
   the value printed above.
2. Project > Storage (or Marketplace): add **Upstash for Redis** (free plan) and
   connect it to the project. That adds the `KV_REST_API_URL` and
   `KV_REST_API_TOKEN` variables the API needs.
3. Redeploy.

### Editing from two places
Every save carries the revision it started from. If the content was saved in
another tab or device in the meantime, the save is refused instead of
overwriting it, and the page reloads the latest version so you can redo the
change.

### SEO
The share image is `public/og.png`. On Vercel the site URL for share previews
and structured data is filled in automatically from the production domain; set
a `SITE_URL` environment variable to use a custom domain instead.

`data.js` holds the starting content. After the first save in admin mode the
site uses the saved content, so later edits to `data.js` won't show; use admin
mode instead. Colors are in `style.css` (variables at the top).
