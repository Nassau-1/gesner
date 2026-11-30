<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/logo-dark.svg">
  <img src="docs/brand/logo-light.svg" width="340" alt="Gesner">
</picture>

### Web pages to spreadsheets.

Extract tables and lists from any supported page. Export to Excel or CSV.

**Free. Runs in your browser. No telemetry.**

[Download for Vivaldi or Chrome](https://github.com/Nassau-1/gesner/releases/latest) · [Getting started](#getting-started) · [Contribute](CONTRIBUTING.md)

</div>

![Gesner](docs/images/workspace.png)

## Collect

Find tables and repeated lists automatically. Follow pagination or infinite scroll to collect more rows.

## Organize

Rename columns, hide what you don't need, and filter your results before exporting.

![Column editing](docs/images/columns.png)

## Export

Save an Excel file, download a CSV, or copy the rows to your clipboard.

In Vivaldi, select DocSend document tabs with Ctrl-click. With a selected DocSend tab active, open Gesner. Enable DocSend PDF export on first use, then choose a folder once. Gesner saves one native-resolution PDF per document and reports any failed pages.

Everything runs locally. No account, API key, or upload.

## Getting started

### Install in Vivaldi or Chrome

1. Open the [latest release](https://github.com/Nassau-1/gesner/releases/latest). Under **Assets**, download the extension ZIP named for the release, currently [gesner-1.0.4.zip](https://github.com/Nassau-1/gesner/releases/download/v1.0.4/gesner-1.0.4.zip).
2. Extract the ZIP to a folder you can keep. Open `vivaldi://extensions` in Vivaldi or `chrome://extensions` in Chrome and enable **Developer mode**.
3. Click **Load unpacked** and select the folder containing `manifest.json`. The Gesner extension card shows the installed version.

### Update an existing unpacked copy

Close the Gesner workspace. Extract the new ZIP into the same extension folder, replacing its files. Click **Reload** on the Gesner card and check that it shows **1.0.4**.

To export DocSend PDFs, Ctrl-click the document tabs in Vivaldi, then open Gesner with one of those tabs active. On first use, click **Enable DocSend PDF export**. Click **Choose folder and export PDFs** and select a folder for the batch.

For managed MCI Windows computers, see [internal browser deployment](deployment/mci/README.md). This separate signed channel targets Vivaldi, Chrome, Brave and Chromium; support must be verified on the target device.

[Usage guide](docs/usage.md) · [Supported pages and limits](docs/usage.md#limits)

## Contributing

Bug reports, feature ideas, and pull requests are welcome.

~~~sh
npm ci --ignore-scripts
npm run check
~~~

Load `dist/` into Chrome to try your changes. See the [contributing guide](CONTRIBUTING.md) for browser tests and development setup.

---

By **[Enzo Terrier](https://github.com/Nassau-1)**.

[License](LICENSE) · [Privacy](PRIVACY.md) · [Security](SECURITY.md) · [Changelog](CHANGELOG.md)
