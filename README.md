# HealthSend for iPhone

HealthSend reads the health data you choose from the Apple Health app and saves it as a plain text report in your own Google Drive or Gmail. It keeps the report up to date by itself.

- **Website:** https://by19941204.github.io/health-relay/ ([中文](https://by19941204.github.io/health-relay/zh/) · [日本語](https://by19941204.github.io/health-relay/ja/) · [Deutsch](https://by19941204.github.io/health-relay/de/) · [Français](https://by19941204.github.io/health-relay/fr/) · [Español](https://by19941204.github.io/health-relay/es/) · [Italiano](https://by19941204.github.io/health-relay/it/) · [Português](https://by19941204.github.io/health-relay/pt-br/) · [한국어](https://by19941204.github.io/health-relay/ko/) · [Nederlands](https://by19941204.github.io/health-relay/nl/) · [Polski](https://by19941204.github.io/health-relay/pl/) · [Svenska](https://by19941204.github.io/health-relay/sv/) · [Dansk](https://by19941204.github.io/health-relay/da/) · [Norsk](https://by19941204.github.io/health-relay/no/) · [Suomi](https://by19941204.github.io/health-relay/fi/))
- **App Store:** [UK](https://apps.apple.com/gb/app/id6853099729) · [Canada](https://apps.apple.com/ca/app/id6853099729) · [Australia](https://apps.apple.com/au/app/id6853099729) · [Germany](https://apps.apple.com/de/app/id6853099729) · [France](https://apps.apple.com/fr/app/id6853099729) · [Japan](https://apps.apple.com/jp/app/id6853099729)

## What you get

You pick one of three:

| | Where | What is in it |
|---|---|---|
| Folder with every month | Google Drive | An overview and one text file for every month, up to 10 years back |
| One file | Google Drive | The last 7 days in plain words, then 30 days and 12 months as JSON |
| Daily email | Gmail | The same report as the single file, about once a day |

The report updates when you open the app, and in the background after you unlock your iPhone and there is new data. iOS decides the exact time.

## Free tool: open an Apple Health export

[Open export.zip or export.xml in your browser and save it as CSV](https://by19941204.github.io/health-relay/open-apple-health-export.html). It works without the app, reads files of several gigabytes, and uploads nothing. The code is in [export-tool.js](export-tool.js). The page is in 11 languages.

More guides: [moving from iPhone to Android](https://by19941204.github.io/health-relay/iphone-to-android-health-data.html) · [health data for your doctor, outside the US](https://by19941204.github.io/health-relay/health-data-for-your-doctor.html)

## What it doesn't do

- No CSV, GPX or Google Sheets, and no sending at a fixed time.
- No AI in the app, and nothing is sent to an AI service. You can give the report to an assistant you already use: [how that works outside the US](https://by19941204.github.io/health-relay/read-apple-health-with-ai.html).
- No developer server, no ads, no analytics. The app only reads from Health and never writes to it. In Google Drive it can reach only the files and the folder it made itself.
- It isn't medical advice.

## Price and countries

Saving and sending is free for 30 days, then US$0.99 or your local price, once. No subscription. It needs iOS 18 or later and a Google account. It is sold in 168 countries and regions, but not in the US, mainland China, Hong Kong, Macau, Taiwan, Russia or Turkey.

## About this repository

It holds the website: home pages, guides, [support](https://by19941204.github.io/health-relay/support.html), [privacy policy](https://by19941204.github.io/health-relay/privacy.html) and [terms](https://by19941204.github.io/health-relay/terms.html). The app's source code is not here. Found a mistake in a guide? Open an issue, but please don't post health data.

Apple Health and iPhone are trademarks of Apple Inc. Google Drive and Gmail are trademarks of Google LLC. HealthSend is not affiliated with or endorsed by either.
