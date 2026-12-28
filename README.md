# n8n-nodes-datagleaner

This is an n8n community node. It lets you use [Data Gleaner](https://apify.com/datagleaner) scrapers in your n8n workflows: find contact details on company websites, turn company names into websites and find named team members on company team pages.

Each operation runs a Data Gleaner Actor on [Apify](https://apify.com) with your own Apify account and returns the scraped records as n8n items, one item per record. The node also works as a tool for the n8n AI Agent.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/sustainable-use-license/) workflow automation platform.

[Installation](#installation) | [Operations](#operations) | [Credentials](#credentials) | [Compatibility](#compatibility) | [Usage](#usage) | [Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation. In a self-hosted n8n, open **Settings > Community Nodes > Install** and enter `n8n-nodes-datagleaner`.

## Operations

| Operation | Apify Actor | What you get |
|---|---|---|
| Get Contact Details | [datagleaner/website-contact-details-scraper](https://apify.com/datagleaner/website-contact-details-scraper) | Emails, phone numbers, social profiles and company name for each website |
| Find Company Website | [datagleaner/company-domain-finder](https://apify.com/datagleaner/company-domain-finder) | The official website of each company name, with a confidence score and alternatives; optional emails and phones |
| Find Team Members | [datagleaner/team-page-contacts](https://apify.com/datagleaner/team-page-contacts) | Named people with job title and seniority from a company's own team, about or leadership pages |

### Find Company Website

Put one company per line in **Company Names** (add a location after a comma to tell same-named companies apart, e.g. `Bosch, Germany`). Example input: `Stripe` and `Gogoro, Taiwan`. Each result row has the company, the website found and a confidence; a website is returned (and billed) only at or above **Minimum Confidence** (default 0.5), and companies not found are free. Turn on **Add Emails and Phones** under Options to chain the contact scraper in the same run.

### Find Team Members

Put company domains in **Company Websites** (`acme.com`, `https://acme.com/team`). Example: `stripe.com` with **Max People Per Domain** 5 returns the five most senior people the site names, each with `personName`, `jobTitle` and seniority. Use Options to filter **Seniority** (founders and C-level only, for instance) or to pass **Company Names** instead of websites, which finds each website first. Only the company's own public pages are read, and the Actor obeys robots.txt. Use the data under the privacy and marketing law that applies to you.

Pricing is pay per event on your Apify account and can change, so the current price for each operation is on its Apify page linked in the table. The **Max Charge (USD)** run setting caps a run.

Fields that take several values (websites, keywords, users, URLs) accept a comma or newline separated list. Any other input field an Actor supports, such as `proxyConfiguration`, can be passed under **Run Settings > Extra Input (JSON)**.

## Credentials

You need an Apify account (the free plan works) and its API token.

1. Sign up at [apify.com](https://apify.com).
2. Open **Apify Console > Settings > API & Integrations** and copy your personal API token.
3. In n8n, create a **Data Gleaner (Apify) API** credential and paste the token.

Runs are billed to your Apify account at each Actor's Store price. The "Max ... per ..." field on each operation caps how many records, and so how much cost, a run can produce.

## Compatibility

Built with `@n8n/node-cli` and tested against n8n-workflow 2.x (n8n 1.x and 2.x). It has no runtime dependencies.

## Usage

Each operation calls Apify's synchronous endpoint `POST /v2/acts/datagleaner~<actor>/run-sync-get-dataset-items`, which waits for the run to finish and returns its records. Apify allows a synchronous run at most 300 seconds, so keep inputs small per node execution (a few websites, keywords or users) and loop over larger lists with n8n's **Loop Over Items** node. In testing, each operation returned 3 records in under 10 seconds.

If an input item fails, the node stops the workflow with Apify's error message, or returns `{ "error": "..." }` for that item when **Settings > On Error** is set to continue.

## Templates

Two importable workflows are in [`templates/`](templates). In n8n, choose **Workflows > Import from File** (or paste the JSON onto the canvas), then pick your credentials and fill in the highlighted nodes.

* [`enrich-company-websites.json`](templates/enrich-company-websites.json): Manual Trigger, read a Google Sheet with a `website` column, Get Contact Details, then write emails, phones and social profiles back to a sheet (each website sent once and joined on `website`, every row updated by row number, capped at US$1 per 200 websites).
* [`company-names-to-team-contacts.json`](templates/company-names-to-team-contacts.json): Manual Trigger, Google Sheet with a `company` column, Find Company Website, Find Team Members for the websites found, then append name, title, seniority and company to a Google Sheet.

**Acceptable use:** do not use the results to send unsolicited commercial messages where the law forbids it; see [Responsible use](https://apify.com/datagleaner/website-contact-details-scraper#responsible-use).

## Need it set up for you?

We offer a paid, fixed-price setup of these workflows in your own n8n: [details](https://keencrest-guides.web.app/n8n-contact-details-workflow-setup.html). The node and templates stay free.

## Resources

* [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
* [Data Gleaner on the Apify Store](https://apify.com/datagleaner)
* [Guide: find emails from a list of websites in n8n](https://keencrest-guides.web.app/find-emails-from-website-list-in-n8n.html)
* [Apify API: run Actor synchronously and get dataset items](https://docs.apify.com/api/v2/act-run-sync-get-dataset-items-post)

## Version history

### 0.1.0

First release: five operations, one per Data Gleaner Actor.

### 0.2.0

Added one more operation (retired on 27 November 2026, see 0.4.0). (Find Company Websites was removed on 2 November 2026 when its Actor was discontinued.)

### 0.2.1

Adds **Max Charge (USD)** under Run Settings (sent as `maxTotalChargeUsd` on every Actor run; empty keeps your Apify account default) and **Skip Social-Network URLs** under Get Contact Details options (on by default: Facebook, Instagram, LinkedIn, X/Twitter, TikTok, YouTube and Linktree URLs are dropped before the run). Self-hosters installing by hand into the nodes folder may need `npm install --ignore-scripts --legacy-peer-deps`.

### 0.2.2

Template update (the templates concerned were removed in 0.4.0).

### 0.3.0

Adds **Find Company Website** (company-domain-finder) and **Find Team Members** (team-page-contacts), so company names can flow to websites and on to named people inside n8n. New template: company-names-to-team-contacts.json.

### 0.3.2

README only: adds a link to an optional paid setup service. No code changes.

### 0.4.0

Removed the Find Local Business Leads operation and its fields; its Actor was retired on 27 November 2026 for legal reasons. A saved workflow that still uses it now stops with "This operation was retired on 2026-11-27; use Find Company Website then Website Contact Details" and sends no request. The two Maps templates were removed. See CHANGELOG.md.
