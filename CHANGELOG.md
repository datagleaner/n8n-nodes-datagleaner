# Changelog

## 0.5.1 (2026-12-29)

- A refused token or an account without credit now does name the Apify page to open. In 0.5.0 n8n's own error replaced that text. It is also in the `error` field when the workflow continues on fail.
- Reading a run or its results is tried again after a network error, 408, 429, 5xx or an unreadable answer (6 tries). A run is started again only after a 429. If reading still fails, the error links the run so you do not pay for it twice.
- A **Timeout** of 0 or less set by an expression now means the default of 1 hour, not a run without a time limit.

## 0.5.0 (2026-12-29)

- Long lists finish in one execution. The node now starts the run and waits for it (default limit 1 hour, at most 6) instead of using Apify's 300-second synchronous call, which returned a partial list without saying so.
- When a time or charge limit ends a run early, the reason is written to the n8n log, or stops the workflow with the new **Fail When the List Is Not Finished** setting. A run that ends early with no records is an error. A charge limit reached exactly on the last item is not reported as an unfinished list.
- A refused token or an account without credit now names the Apify page to open.
- **Simplify** (on by default for new nodes): at most 10 fields per record. Nodes saved before 0.5.0 keep returning every field.
- Error messages name the field to change. Action names and placeholders follow the n8n UX guidelines.
- README: the paid setup service and the guide link are gone.

## 0.4.2 (2026-12-21)

- Published from GitHub Actions with an npm provenance statement. No behaviour change.

## 0.4.0 (2026-11-27)

- Removed the "Find Local Business Leads" operation, all its fields and the call to the retired Google Maps Actor. No request to that Actor can be built any more.
- A workflow saved with the old operation now fails with a NodeOperationError: "This operation was retired on 2026-11-27; use Find Company Website then Website Contact Details".
- Removed Google Maps wording from the package description, keywords, node description and README, and removed the two Maps templates.
- Reason: the Actor was retired for legal reasons (Google Maps Additional Terms s.2).

## 0.3.2

README only: link to an optional paid setup service.

## 0.3.0

Added Find Company Website and Find Team Members.
