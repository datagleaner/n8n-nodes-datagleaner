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

### Simplify

**Simplify** is on by default and returns at most 10 fields per record, which keeps items small, also when an AI Agent uses the node. Turn it off to get every field the Actor returns. Nodes saved with an earlier version of this package keep returning every field.

### Cost and input lists

Pricing is pay per event on your Apify account and can change, so the current price for each operation is on its Apify page linked in the table. The **Max Charge (USD)** run setting caps a run.

**Websites** and **Company Websites** accept a comma or newline separated list. Any other input field an Actor supports, such as `proxyConfiguration`, can be passed under **Run Settings > Extra Input (JSON)**.

## Credentials

You need an Apify account (the free plan works) and its API token.

1. Sign up at [apify.com](https://apify.com).
2. Open **Apify Console > Settings > API & Integrations** and copy your personal API token.
3. In n8n, create a **Data Gleaner (Apify) API** credential and paste the token.

Runs are billed to your Apify account at each Actor's Store price. **Max People Per Domain** caps the records of Find Team Members, and **Max Charge (USD)** caps the cost of any run.

## Compatibility

Built with `@n8n/node-cli` and tested against n8n-workflow 2.x (n8n 1.x and 2.x). It has no runtime dependencies.

## Usage

Each operation starts the Actor run, waits for it to finish and returns all its records. Put the whole list in one execution: hundreds of websites in one run is fine, and it is faster than looping over them one by one. Join the values into one field first, for example `{{ $input.all().map(i => i.json.website).join('\n') }}` with **Execute Once** switched on in the node's settings.

A run may take up to an hour by default (**Run Settings > Timeout**, at most 6 hours). Set **Max Charge (USD)** to cap what a run can cost. If either limit ends a run before the list is done, the node returns the records found so far and writes the reason and a link to the run to the n8n log; switch on **Fail When the List Is Not Finished** to stop the workflow instead. n8n's own execution timeout still applies.

If an input item fails, the node stops the workflow with Apify's error message, or returns `{ "error": "..." }` for that item when **Settings > On Error** is set to continue.

## Templates

Two example workflows are in [`templates/`](https://github.com/datagleaner/n8n-nodes-datagleaner/tree/main/templates). In n8n, choose **Workflows > Import from File** (or paste the JSON onto the canvas), then pick your credentials and fill in the highlighted nodes.

* [`enrich-company-websites.json`](https://github.com/datagleaner/n8n-nodes-datagleaner/blob/main/templates/enrich-company-websites.json): Manual Trigger, read a Google Sheet with a `website` column, Get Contact Details, then write emails, phones and social profiles back to a sheet (each website sent once and joined on `website`, every row updated by row number, capped at US$1 per 200 websites).
* [`company-names-to-team-contacts.json`](https://github.com/datagleaner/n8n-nodes-datagleaner/blob/main/templates/company-names-to-team-contacts.json): Manual Trigger, Google Sheet with a `company` column, Find Company Website, Find Team Members for the websites found, then append name, title, seniority and company to a Google Sheet.

**Acceptable use:** do not use the results to send unsolicited commercial messages where the law forbids it; see [Responsible use](https://apify.com/datagleaner/website-contact-details-scraper#responsible-use).

## Resources

* [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
* [Data Gleaner on the Apify Store](https://apify.com/datagleaner)
* [Apify API: run Actor](https://docs.apify.com/api/v2/act-runs-post)

## Version history

See [CHANGELOG.md](https://github.com/datagleaner/n8n-nodes-datagleaner/blob/main/CHANGELOG.md).
