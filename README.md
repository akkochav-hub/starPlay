# starPlay
A games website - a hobby project (JavaScript + DOM).

**Play online: [akkochav-hub.github.io/starPlay](https://akkochav-hub.github.io/starPlay/)**

[עברית](docs/README.he.md) | [Notes and ideas (Hebrew)](docs/IDEAS.he.md)

## Author
- Akiva Kochav

## How to run
Open `index.html` with Live Server in VS Code, or double-click it (Chrome / Edge, no server needed).
Or play online, with the link above, also on a phone. Each way keeps its own users and scores.

## The online site (GitHub Pages)
The site is published from the `main` branch: every push updates it within a few minutes.
Opening and closing it is done by the repository owner, in [Settings > Pages](https://github.com/akkochav-hub/starPlay/settings/pages):
- **Close:** under **Branch** choose **None**, and click **Save**.
- **Open:** under **Branch** choose `main` and `/ (root)`, and click **Save**.

Closing the site does not change the repository. Each visitor's users and scores stay in their own browser.

## Pages
- `index.html` - login (and guest mode)
- `html/register.html` - registration
- `html/apps.html` - games list and user stats
- `html/catch-stars.html` - Catch Stars (motion game, with a settings window: level, objects, price of a miss, board background and basket control)
- `html/slide-puzzle.html` - Slide Puzzle (logic game, with a settings window: level, picture and numbers)
- `html/minesweeper.html` - Minesweeper (logic game, with a settings window: level, mine, flag and board color)
- `html/tower.html` - Tower (motion game, with a settings window: level, block colors and board background)
- `html/account.html` - account details: username, name, email and password

## Data
- **localStorage** - key `users`: an object of all users, by a permanent `id`.
  Each user: id, username, fullName, email, password, failedLogins, blockedUntil,
  loginCount, lastLogin, games: { catchStars: { best, plays }, slidePuzzle: { best, plays }, minesweeper: { best, plays }, tower: { best, plays } }.
  settings: { catchStars: { level, good, bad, miss, background, control }, slidePuzzle: { level, picture, showNumbers }, minesweeper: { level, mine, flag, background }, tower: { level, color, background } } - saved from each game's settings window.
  The `id` is not shown to users. It never changes and is never reused, so each user is
  identified forever, even after changing the username.
  Key `nextUserId`: the id for the next new user.
  Key `guestUser`: temporary user object for guest mode (id `"guest"`, deleted on logout or regular login).
  Key `soundSettings`: { volume, muted }, one choice for the whole site (see `js/common/sounds.js`).
  All access to user data goes through the helper functions in `js/common/storage.js`.
- **cookie** - `currentUserId`: the logged-in user's id, for one hour.
  Opened directly from a file: key `currentUserSession` in localStorage instead (id and end time).

## For developers: export the users
Open the site, press `F12`, and paste this in the **Console** tab. It downloads the users as a JSON file:

```js
let users = JSON.parse(localStorage.getItem("users"));
let link = document.createElement("a");
link.href = URL.createObjectURL(new Blob([JSON.stringify(users, null, 2)]));
link.download = "starPlay-users.json";
link.click();
```

- Live Server and opening from a file keep separate lists - run it in the one you need.
- The file includes passwords in plain text: don't share it or save it in the project folder.

## Structure
- `css/` - `main.css` (shared) + one file per page
- `js/common/` - shared code (storage, session, layout, game-settings, games-list, sounds)
- `js/pages/` - page logic
- `js/games/` - game logic
- `media/` - images and sounds
- `media/manifest.json` - name, colors and icons for installing the online site as an app (needs internet)
- `docs/` - the Hebrew README, notes and ideas
- `starPlay-offline/` - builds `starPlay.zip`, a copy to send that runs without a server (double-click `CLICK-ME.bat`, Windows)

No libraries - plain HTML, CSS and JavaScript only.

## Known issues and solutions
All fixed (22.12.2026), after the project review.
- **Back button after logout** - the browser can show a protected page from its cache.
  Solution: log out with `location.replace`, and check the login again on `pageshow`.
- **Storage access order** - some pages read users before cheap local checks.
  Solution: validate input first (format, length, match), then access storage.
- **Naming** - some names are too general (`game-motion`, `createItem`, `item`).
  Solution: descriptive names (`catch-stars`, `createFallingObject`).
- **User identity** - the username is the storage key, so it can't change safely.
  Solution: a permanent `id` for each user as the key, so the username can change (from the account page).
- **Game structure** - the motion game keeps its state in the DOM.
  Solution: keep the state in an array, and separate the game logic from drawing.
- **Storage helpers** - pages update user fields and save by themselves.
  Solution: helper functions in `storage.js` (`createUser`, `recordLogin`, `recordGameResult`).
