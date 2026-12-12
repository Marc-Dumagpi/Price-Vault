<div align="center">
<img src="icon128.png" alt="Price Vault icon" width="80">

# Price Vault

**Search smarter. Compare better. Spend less.**

![Version](https://img.shields.io/badge/version-0.2.20-blue) ![Status](https://img.shields.io/badge/status-prototype-orange) ![Brave on Windows](https://img.shields.io/badge/browser-Brave%20(Windows)-FB542B)

### [Download Price Vault](https://github.com/Marc-Dumagpi/Price-Vault/releases/latest)
</div>

Have you ever wished you could search Shopee, Lazada, Carousell and Facebook Marketplace all at once? I got tired of opening different tabs just to find the best price, so I decided to build Price Vault.

This is my first portfolio project. It's a simple browser extension for searching, comparing and keeping track of prices across Philippine online marketplaces. It's still a prototype, but I wanted to make something I would actually use.

<div align="center">
  <a href="docs/screenshots/01-search-results.png"><img src="docs/screenshots/01-search-results.png" alt="Price Vault search results in dark mode" width="429"></a>
</div>

## What it can do

- Search all four marketplaces in one place and filter or sort the results.
- Compare up to three listings side by side.
- Save products in folders, check prices, view price changes and set target-price alerts.
- Switch between light and dark mode.

## Screenshots

<table>
  <tr>
    <td align="center" width="50%"><a href="docs/screenshots/02-compare.png"><img src="docs/screenshots/02-compare.png" alt="Compare three listings" width="400"></a><br><strong>Compare listings</strong></td>
    <td align="center" width="50%"><a href="docs/screenshots/03-vault-folders.png"><img src="docs/screenshots/03-vault-folders.png" alt="Saved products and price checks" width="400"></a><br><strong>My Vault</strong></td>
  </tr>
  <tr><td align="center" colspan="2"><a href="docs/screenshots/04-light-theme.png"><img src="docs/screenshots/04-light-theme.png" alt="Light theme" width="400"></a><br><strong>Light mode</strong></td></tr>
</table>

## How to install

Price Vault is not on the browser store yet. I developed it using Brave on Windows.

1. Go to [Releases](https://github.com/Marc-Dumagpi/Price-Vault/releases/latest) and download the **Price.Vault.V0.2.20.zip** under Assets (not the automatic Source code ZIP).
2. Extract it to a permanent folder, such as `Documents\Price Vault`. Make sure you can see `manifest.json` inside the folder.
3. Open Brave and go to `brave://extensions`.
4. Turn on **Developer mode**, click **Load unpacked**, then choose the folder containing `manifest.json`.
5. Pin Price Vault to your toolbar, sign in to the marketplaces normally (especially Shopee and Facebook), and try a search.

## Important: Brave setup for Shopee

Shopee may get stuck loading when its window is in the background. This is the fix that worked on my Windows setup. If Shopee already works for you, you might not need it.

1. Right-click your pinned Brave icon on the Windows taskbar. Right-click **Brave** again in the menu and choose **Properties**.
2. Open the **Shortcut** tab and find **Target**.
3. Keep everything already there. At the very end, outside the closing quotes, add a space and this flag:

   ```text
   --disable-backgrounding-occluded-windows
   ```

   For example:

   ```text
   "C:\Program Files\BraveSoftware\Brave-Browser\Application\brave.exe" --disable-backgrounding-occluded-windows
   ```

   Your path may be different. If you already have a flag like `--source-shortcut-location=taskbar`, leave it in place and append the new flag.

4. Click **Apply**, then **OK**. Save your work and close every Brave window. Use Task Manager (`Ctrl + Shift + Esc`) to end any remaining Brave processes if needed.
5. Reopen Brave using the same shortcut. Visit `brave://version` and check that the flag appears under **Command Line**.

Launching Brave with the flag once in PowerShell does not keep it after a restart. Editing the shortcut does. If the flag is missing, fully close Brave again and use the modified shortcut. The flag may increase background resource usage. To undo it, remove the flag and restart Brave completely.

## Using Price Vault

Search for a product, filter the results, and tick listings to compare them. Save anything you like to your Vault. You can check prices manually or let the extension check every six hours while Brave is open.

You might see temporary browser windows during searches and price checks. This is normal; let Price Vault close them automatically.

**Updating:** Download the new release, extract it over your existing extension files, then click **Reload** in `brave://extensions`. Do not uninstall the extension or move its folder if you want to keep your saved data.

## A few things to know

Some results or thumbnails may be missing, and websites can change or ask you to sign in or verify your account. Always double-check the actual listing and checkout price before buying. Brave on Windows is the environment I have tested so far.

Your Vault and settings stay in your browser. The extension uses browser permissions to open marketplace pages, read listings, save prices and show alerts. It has no separate backend or account system. This is an unofficial project, not affiliated with any of the marketplaces.

Built with JavaScript, HTML, CSS and Manifest V3. No installation of development tools or build step needed.

## About me

I'm Marc Josef Dumagpi, and this is my first software development portfolio project. I'm still learning and improving it. If you find a bug or have an idea, feel free to [open an issue](https://github.com/Marc-Dumagpi/Price-Vault/issues).

No software license has been chosen yet.
