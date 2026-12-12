<div align="center">

<img src="icon128.png" alt="Price Vault icon" width="96" height="96">

# Price Vault

**Search Shopee, Lazada, Carousell and Facebook Marketplace at once, compare the listings, and keep an eye on prices.**

![Version](https://img.shields.io/badge/version-0.2.20-blue)
![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4)
![Brave on Windows](https://img.shields.io/badge/tested_on-Brave_(Windows)-FB542B)
![Status](https://img.shields.io/badge/status-prototype-orange)
![Made in the Philippines](https://img.shields.io/badge/made_for-Philippine_shoppers-0038A8)

### [⬇️ Download the latest release](https://github.com/Marc-Dumagpi/price-vault/releases/latest)

</div>

---

> Have you ever wished online shopping were easier if you could search several marketplaces at once?
>
> Instead of opening Shopee, Lazada, Carousell, and Facebook Marketplace one by one, scrolling through endless listings, and comparing prices by hand, imagine seeing everything in one place.
>
> That's why I built Price Vault.

Price Vault started with an everyday annoyance: hunting for a good price meant juggling four tabs, four search bars and a lot of mental math. It is an independently developed browser-extension **prototype** and a personal portfolio project, built mainly for Philippine online shoppers. It reads the marketplaces in your own browser, lines the listings up, and lets you save products so it can check their prices again later.

<div align="center">
  <a href="docs/screenshots/01-search-results.png"><img src="docs/screenshots/01-search-results.png" alt="Price Vault in dark mode showing marketplace search status, filters and the cheapest listing for the AULA Hero 68XS" width="429"></a>
  <p><em>One search, multiple marketplaces, with filters and prices in a single view.</em></p>
</div>

> **Unofficial project.** Price Vault is not affiliated with, endorsed by, or connected to Shopee, Lazada, Carousell, Meta/Facebook, or TikTok. Always confirm product details and the final price on the original marketplace before buying.

## Contents

[Features](#features) · [Screenshots](#screenshots) · [Download](#download) · [Installation](#installation) · [Important Browser Setup: Shopee Background Loading](#important-browser-setup-shopee-background-loading) · [How to use](#how-to-use) · [Technical architecture](#technical-architecture) · [Technologies used](#technologies-used) · [Engineering challenges and solutions](#engineering-challenges-and-solutions) · [Privacy and permissions](#privacy-and-permissions) · [Known limitations](#known-limitations) · [Roadmap](#future-roadmap) · [About the developer](#about-the-developer)

## Features

Every item below was checked against the source code of version 0.2.20.

| Area | What it does |
| --- | --- |
| **Multi-marketplace search** | One search runs across Shopee, Lazada, Carousell and Facebook Marketplace. |
| **Relevance and model matching** | Titles are compared to your search word by word, tolerating merged or split spellings (for example "Hero68XS" vs "Hero 68 XS"). Loosely related results are held back. |
| **Cross-platform price comparison** | Listings from every shop appear in one list. The cheapest is highlighted, and sorting by price is built in. |
| **Thumbnails** | Product images are loaded lazily, only as needed. Some listings will not have one. |
| **Side-by-side comparison** | Pick up to three listings and compare them in a table, including the price difference. |
| **Vault with folders** | Save listings into your own folders. Create, rename, delete and move items between folders. |
| **Price checking** | Saved items are re-checked automatically every 6 hours, or manually per folder or for everything. |
| **Price history and alerts** | Each detected price change is recorded. Set a target price and get a browser notification on a price drop or when your target is reached. |
| **Filters** | Platform, new or secondhand condition, price sort, minimum rating and minimum sold count. Filters are remembered, and there is a **Reset filters** button. |
| **Accessory filter** | Hides accessories such as cases and covers so they do not bury the product you want. Switch it off any time. |
| **Partial matches** | Optionally include results that match only some of your search words. |
| **Saved indicators** | Listings already in your Vault show a ✓ Saved mark, and duplicates are prevented. |
| **Search control** | Cancel a running search with one click. |
| **Themes** | Dark and light mode. |
| **Remembers your place** | Reopens on the tab you last used, with open folders and scroll position restored. |
| **Housekeeping** | Marketplace work happens in temporary, unfocused browser windows that are closed automatically. |

**About thumbnails:** the extension stores only the image *URL* of each listing, not copies of the pictures. Images are fetched from the marketplace's own servers when they are about to be shown, so some thumbnails may be missing or fail to load.

## Screenshots

Explore Price Vault's comparison tools, personal Vault, and light theme. Click any screenshot to view it at full size.

<table>
  <tr>
    <td align="center" width="50%">
      <a href="docs/screenshots/02-compare.png"><img src="docs/screenshots/02-compare.png" alt="Three keyboard listings compared by price, condition, rating and sold count" width="400"></a><br>
      <strong>Compare listings</strong><br>
      Compare up to three products side by side, with the lowest price and price difference highlighted.
    </td>
    <td align="center" width="50%">
      <a href="docs/screenshots/03-vault-folders.png"><img src="docs/screenshots/03-vault-folders.png" alt="Vault folder checking saved keyboard prices and showing a price decrease" width="400"></a><br>
      <strong>Personal Vault</strong><br>
      Organize saved listings into folders, check prices and track changes since saving.
    </td>
  </tr>
  <tr>
    <td align="center" colspan="2">
      <a href="docs/screenshots/04-light-theme.png"><img src="docs/screenshots/04-light-theme.png" alt="Price Vault light theme showing search filters and three listings selected for comparison" width="400"></a><br>
      <strong>Light theme</strong><br>
      The same search and comparison controls in a brighter interface.
    </td>
  </tr>
</table>

## Download

1. Go to the **[Releases page](https://github.com/Marc-Dumagpi/price-vault/releases/latest)**.
2. Under **Assets**, download **`Price Vault.zip`**. GitHub may show the name as `Price.Vault.zip` because it replaces spaces with dots in file names. It is the same file.
3. **Do not** use the "Source code (zip)" or "Source code (tar.gz)" links. Those are automatically generated and are not the installable package.

You do not need Node.js, npm, Python or any other software. There is nothing to build or compile.

## Installation

These steps assume **Brave on Windows**, the only environment I have confirmed. No programming knowledge is needed.

1. **Download** `Price Vault.zip` from the [Releases page](https://github.com/Marc-Dumagpi/price-vault/releases/latest) (see above).
2. **Extract it into a permanent folder.** Right-click the ZIP, choose **Extract All…**, and pick somewhere you will not delete later, for example `Documents\Price Vault`. Browsers load the extension *from this folder*, so if you move or delete it, the extension stops working. After extracting, open the folder and make sure you can see a file named `manifest.json` directly inside it.
3. **Open Brave.**
4. In the address bar, type `brave://extensions` and press Enter.
5. Turn on **Developer mode** (toggle at the top right).
6. Click **Load unpacked**.
7. **Select the extracted folder that contains `manifest.json`** and confirm. (If you extracted into a folder that contains another folder, pick the inner one with `manifest.json` in it.)
8. **Pin it:** click the puzzle-piece (Extensions) icon in the toolbar and click the pin next to **Price Vault**.
9. **Sign in to the marketplaces normally** in Brave, especially **Facebook** (for Marketplace) and **Shopee**. They often restrict or interrupt searches when you are signed out.
10. **Do your first search:** click the Price Vault icon, type a product such as `iPhone 13`, and press **Search**. Marketplace windows will open and close by themselves. Let them finish.

Brave may show a notice that developer-mode extensions are not from the store. That is expected for this install method.

> Before relying on Shopee results, read [Important Browser Setup: Shopee Background Loading](#important-browser-setup-shopee-background-loading).

### Updating without losing your data

You do not need to remove the extension to update it, and you will normally keep your saved products, folders, settings and price history.

1. Download the latest `Price Vault.zip` from the Releases page.
2. Extract it, then **copy the new files over the files in your existing extension folder** (replace when asked).
3. Open `brave://extensions` and click the **Reload** (circular arrow) button on Price Vault.

Do not remove the extension and re-add it from a different folder unless you want a fresh start. Removing it deletes its saved data.

## Important Browser Setup: Shopee Background Loading

> **Please read this section.** During development, **Shopee sometimes failed to load correctly when its browser window was covered or unfocused.** Without the workaround, Shopee could return incomplete results, stay stuck loading, or show **"Couldn't load."**
>
> This was resolved on my **Windows + Brave** development setup by combining the extension's temporary unfocused browser window with one Chromium launch flag: `--disable-backgrounding-occluded-windows`.
>
> This is a **confirmed workaround on my development environment**, not necessarily a requirement for every user or every browser. If Shopee already works well for you, you may not need it.

### 1. Configure the Brave taskbar shortcut

1. Pin Brave to the Windows taskbar if it is not already pinned.
2. Right-click the Brave icon on the taskbar.
3. In the menu that appears, right-click **Brave** (the application name) again.
4. Select **Properties**.
5. Open the **Shortcut** tab.
6. Find the **Target** field.
7. **Keep the existing executable path and any existing launch arguments.** Do not delete anything.
8. Click at the very end of the Target text and add **a space followed by** `--disable-backgrounding-occluded-windows`. It must go **after the closing quotation mark** that surrounds the executable path, not inside the quotes.
9. Click **Apply**.
10. Click **OK**.

Generic example:

```text
"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe" --disable-backgrounding-occluded-windows
```

> **Your path may be different.** Brave can be installed in other locations. Do **not** replace your existing Target with the example above. Only add the flag to the end of what is already there.

If the Target already contains an argument, such as `--source-shortcut-location=taskbar`, add the new flag after it:

```text
"C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe" --source-shortcut-location=taskbar --disable-backgrounding-occluded-windows
```

### 2. Restart Brave completely

Closing one browser window is **not always enough**, because Brave can keep running in the background. Brave only picks up the new flag when it starts from scratch.

1. Save your work.
2. Close **all** Brave windows.
3. Open **Task Manager** (`Ctrl + Shift + Esc`) and check for any remaining **Brave** processes. End them if present.
4. *(Optional)* If Brave still will not fully close, you can force it with PowerShell:

   ```powershell
   Stop-Process -Name brave -Force -ErrorAction SilentlyContinue
   ```

   > ⚠️ This **forcibly closes Brave**. It can interrupt unsaved work or downloads. Use it only if you have saved everything.

5. Reopen Brave **using the exact shortcut you modified**.

### 3. Verify the configuration

1. Open a new Brave tab.
2. Go to `brave://version`.
3. Find the **Command Line** section.
4. Confirm that `--disable-backgrounding-occluded-windows` appears in it.
5. Open Price Vault and search for a product. You do not need to look at the temporary marketplace window.

If the flag is **missing**, you probably launched Brave through a different shortcut, or an existing Brave process was still running when you opened it. Close everything, check Task Manager again, and relaunch from the modified shortcut.

### Why the shortcut matters

Starting Brave once from PowerShell with the flag is only **temporary**. It does not persist after you shut down or restart the PC. I ran into exactly this during development. To make the setting stick, modify the shortcut you **normally use to launch Brave**, and keep launching from it.

### Resource usage and reverting

The flag applies to the **whole browser session**, so Brave may use more background resources than it otherwise would. I do not recommend disabling browser security features, CAPTCHA protections, or other performance restrictions to make Price Vault work.

**To revert:** remove ` --disable-backgrounding-occluded-windows` from the shortcut's Target field, restart Brave completely (as above), and confirm at `brave://version` that the flag is gone.

## How to use

**Searching.** Click the Price Vault icon, type a specific product (the more exact, the better, for example `Aula Hero 68 XS`), and press **Search**. Price Vault opens temporary marketplace windows, reads the listings and closes the windows by itself. That is intentional, so please let the extension manage them rather than closing them yourself.

**Search status chips.** Each marketplace shows a small chip, for example *Searching…*, *42 found*, *No results*, *No exact matches* or *Couldn't load*. Hover a chip for more detail. *Couldn't load* usually means a login, verification check, slow page or site change. Sign in to that marketplace in Brave and try again.

**Filtering.** Use the dropdowns for platform, condition (new or secondhand), price sort, rating and sold count. Tick or untick **Hide accessories** and **Include partial matches** as needed. Your choices are remembered. Press **Reset filters** to clear them.

**Comparing.** Tick the compare box on up to **three** listings, then open the comparison to see them side by side, including the price difference.

**Saving to the Vault.** Press **Save** on a listing. Saved items show **✓ Saved** in future searches, and the same listing is not saved twice.

**Folders.** In the **Vault** tab you can create folders, rename or delete them, and move items between them. Deleting a folder does not delete its items; they move to **Unsorted**.

**Target prices.** Enter a target price on a saved item. You will get a notification when the price drops, or when it reaches your target.

**Checking prices.** Saved items are checked automatically every 6 hours (while the browser is running). To check manually, use **✓ Check prices** inside a folder, or **Check all** at the top of the Vault.

**Price history.** When a check finds a different price, it is recorded. Each saved item shows how much it has changed since you saved it.

**Opening the original listing.** Press **Open** on any result or saved item to go to the marketplace page.

**Cancelling a search.** While a search runs, the **Search** button turns into **Cancel**. Press it to stop.

**Light and dark mode.** Use the **Dark / Light** switch at the top of the popup.

## Technical architecture

```mermaid
flowchart LR
  P["Popup UI<br/>popup.html + popup.js"] -- "search / check requests" --> B["Background service worker<br/>background.js (Manifest V3)"]
  B -- "chrome.windows / chrome.tabs" --> W["Temporary unfocused window<br/>Shopee · Lazada · Carousell · Marketplace tabs"]
  B -- "chrome.scripting.executeScript" --> W
  F["shopee-feed.js<br/>(page-level observer)"] -. "structured search results" .-> W
  W -- "extracted listings" --> B
  B -- "matching · dedup · results" --> S[("chrome.storage.local")]
  S --> P
  A["chrome.alarms<br/>every 6 hours"] --> B
  B -- "price drop / target reached" --> N["Browser notification"]
```

- **Manifest V3 extension** with a background **service worker** (`background.js`) and a popup UI (`popup.html`, `popup.js`).
- **Chrome extension APIs:** `tabs`, `windows`, `scripting`, `storage`, `alarms` and `notifications`.
- **Tab and window management.** Each search creates a temporary, **unfocused** browser window. Marketplace tabs live inside it, and the window is closed when the work finishes or is cancelled.
- **Concurrent operations.** The four marketplaces are searched with asynchronous tasks running together, with timeouts and polling so one slow site does not block the rest.
- **DOM-based extraction.** A function injected with `chrome.scripting.executeScript` reads product links, titles, prices, ratings, sold counts and image URLs from the rendered page, checking that the page really is the expected search page first.
- **Structured response reading (Shopee).** `shopee-feed.js` runs in the page and observes Shopee's own successful search responses, with no extra requests from Price Vault. Those records are validated field by field. If they are incomplete, the DOM reader is used instead.
- **Matching and deduplication.** Search words and titles are tokenised and normalised. The same listing is recognised by a stable key even when a marketplace changes the URL slug or tracking parameters, so duplicates are removed.
- **Local storage.** Vault items, folders, price history, theme and filter preferences are stored in the browser (`chrome.storage.local`, and `localStorage` for popup UI state).
- **Price tracking.** `chrome.alarms` triggers a check every 6 hours. A check reads the saved listing's price, appends to history when it changed, notes sold-out listings, and fires a notification on a drop or when a target is reached.
- **Lazy thumbnails.** Image URLs are validated (HTTPS only) and loaded lazily, with a placeholder, and a failed image is removed rather than breaking the layout.
- **Error handling and cleanup.** Timeouts, cancellation handling, status reporting per marketplace, and a shared cleanup path that closes the temporary window whether a run finishes, fails, or is cancelled.

Not used: no AI or machine learning, no cloud database, no backend server of mine, and no official marketplace APIs.

## Technologies used

JavaScript (ES2020+), HTML5, CSS3, Chrome Extensions Manifest V3, Chromium extension APIs. No framework, no build step, and no third-party libraries.

## Engineering challenges and solutions

**Browsers pause pages that are hidden.** Chromium can throttle or suspend windows that are covered by other windows, and marketplaces like Shopee load their results with JavaScript. A hidden tab can therefore stall, return only part of the data, or never finish. I found that a covered or unfocused Shopee window could end with incomplete results or "Couldn't load."

**What helped.** Price Vault runs marketplace work in a *temporary, unfocused* window that is visible to the browser rather than in a tab buried behind others. On my Windows + Brave setup, the launch flag `--disable-backgrounding-occluded-windows` was also needed. Together they made Shopee load reliably. The details are in [Important Browser Setup](#important-browser-setup-shopee-background-loading).

**Reading data reliably.** Instead of relying only on page layout, which marketplaces change, the Shopee reader prefers the site's own structured search response and falls back to the page. Every page is checked to confirm it is the expected search results page before anything is read, which guards against login walls, verification pages and unrelated redirects.

**Redirects.** Lazada can redirect a search to a differently shaped address. The page check accepts both the catalog and tag forms, and reports Lazada's slider check clearly when it appears.

**Cleanup.** Windows created for a search must be closed even if the search is cancelled or fails, so cleanup is shared and idempotent.

## Privacy and permissions

**Where data lives.** Everything Price Vault remembers (saved items, folders, price history, preferences) stays in your own browser's extension storage. There is no Price Vault server, account, analytics or tracking, and the code does not send your data to me or to any third party.

**What it contacts.** Only the marketplaces you search. It opens their pages in your browser, using your normal logged-in session, and price checks load the saved product's page on that same marketplace. Thumbnails are fetched by your browser from the marketplaces' image servers when they are displayed. Marketplaces can see this activity the way they see any normal visit.

**Permissions requested** (see `manifest.json`):

| Permission | Why |
| --- | --- |
| `tabs` | Create, read the address of, and close the temporary marketplace tabs. |
| `scripting` | Inject the reader that extracts listings from marketplace pages. |
| `storage` | Save your Vault, folders, history and settings locally. |
| `alarms` | Schedule the automatic 6-hourly price check. |
| `notifications` | Show price-drop and target-price alerts. |
| Host access to `shopee.ph`, `lazada.com.ph`, `carousell.ph`, `facebook.com` | Read search results and saved listings on those sites. |
| Host access to `tiktok.com` | Declared in the manifest from earlier TikTok Shop exploration. TikTok Shop is **not** currently searched (see limitations). |
| Content script on `shopee.ph/search*` | `shopee-feed.js` observes Shopee's own search responses on Price Vault's temporary search page. |

The code does not read or store passwords or login credentials. It does not read marketplace messages.

## Known limitations

- **Unofficial prototype.** It reads public marketplace pages. It does not use official marketplace APIs.
- **Sites change.** Marketplace layouts and loading behaviour can change without notice and may break a reader until it is updated.
- **Restrictions.** Login requirements, verification checks (CAPTCHA or slider checks), rate limits or connectivity problems can cause missing or partial results.
- **Prices may differ.** Listed prices may be *starting prices* or belong to one variant. Shipping fees, vouchers and the final checkout price can be different.
- **Matching is imperfect.** Relevance matching and new-versus-secondhand classification are heuristics and will sometimes be wrong.
- **Thumbnails** may be missing for some listings.
- **Environment.** **Brave on Windows** is the only confirmed development environment. Other Chromium browsers may work but have not been fully tested.
- **TikTok Shop** was explored but is **not part of the active marketplace search** in this version.
- **Browser must be running** for automatic price checks to happen.
- **Please verify** product details and the final price on the original marketplace before purchasing.

## Future roadmap

Ideas I would like to explore, with no promised dates:

- Add a short demo recording.
- Price-history charts for saved items.
- Export and import of the Vault.
- More marketplaces, if they can be supported reliably.
- Automated tests for the matching logic.
- Wider browser testing, and a browser-store listing once it is more mature.

## About the developer

Price Vault was created by **Marc Josef Dumagpi** as his first software development portfolio project. Questions and feedback are welcome through [GitHub Issues](https://github.com/Marc-Dumagpi/price-vault/issues).

## License

No license has been chosen yet. Until one is added, the default copyright rules apply, which means others do not have permission to reuse or redistribute the code.
