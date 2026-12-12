# Troubleshooting AEM Edge Delivery Services

Use this guide when the Eaton page opens in Universal Editor but [Preview](https://main--adobe-rnd--piyush-mishra.aem.page/) or [Live](https://main--adobe-rnd--piyush-mishra.aem.live/) returns a 404, displays stale content or appears blank.

**Start with the HTML.** If the response says `failed to load /index.md from content-bus: 404`, EDS could not find the homepage at that destination. Creating an `index.md` file in GitHub will not publish your AEM page.

[Quick checks](#quick-checks) · [Workflow](#workflow) · [Configuration](#configuration) · [Publication](#publication) · [Incident notes](#incident-notes)

## Quick checks

Run this read-only check in Git Bash, macOS or Linux. It sends GET requests and prints the HTTP status, last modification time and any EDS error for each resource.

```bash
for env in page live; do
  base="https://main--adobe-rnd--piyush-mishra.aem.$env"
  for path in / /index.plain.html /nav.plain.html /footer.plain.html /scripts/scripts.js /styles/styles.css /paths.json; do
    printf '\n%s%s\n' "$base" "$path"
    curl -sS --max-time 20 -D - -o /dev/null "$base$path" |
      grep -Ei '^(HTTP/|x-error:|last-modified:)'
  done
done
```

In a browser, open **DevTools → Network**, reload, select the document and inspect **Headers → Response Headers** and **Response**. Confirm the HTML contains the latest authored heading. An HTTP 200 alone cannot tell you whether the correct page arrived.

| Observation | Next action |
|---|---|
| Script and stylesheet both fail | Check the branch, GitHub repository access, AEM Code Sync and the latest code job. A green GitHub build alone does not verify delivery. |
| Static files return 200 but homepage and plain HTML return 404 | Check the AEM site association, mapping mode and Preview publication below. |
| Preview works but Live returns 404 | Select Live and verify the page is included in the publication. |
| Homepage works but header or footer is missing | Check the navigation and footer URLs separately. Publish the corresponding pages to the same destination. |
| HTML contains the expected heading but the browser is blank | Check Console errors and failed JS, CSS or block requests. Disable browser cache while DevTools is open and reload. |
| Only the homepage fails | Preview a text-only test page under Eaton. If it works, inspect the index page, its references, asset sizes and publication errors. |
| Request times out | Retry from another connection before treating it as an EDS status code. |

## Workflow

GitHub supplies code. AEM Author supplies page content. Test the two paths independently.

```mermaid
flowchart TD
    G["GitHub main"] --> S["AEM Code Sync"]
    S --> C["Code Bus"]
    A["AEM Author /content/Eaton"] --> M["Site configuration and path mapping"]
    M --> P["Publish to Preview"]
    M --> L["Publish to Live"]
    P --> B["Preview content"]
    L --> D["Live content"]
    C --> V["Preview · aem.page"]
    B --> V
    C --> W["Live · aem.live"]
    D --> W
```

### How to isolate a 404

```mermaid
flowchart TD
    A{"Does scripts.js load?"} -->|No| B["Check branch and Code Sync"]
    A -->|Yes| C{"Does Preview HTML contain the expected heading?"}
    C -->|No| D{"Successful preview entry for the expected path?"}
    D -->|No| E["Check publication response and permissions"]
    D -->|Yes| F["Compare published path, site and destination"]
    C -->|Yes| G{"Does Live HTML contain the same heading?"}
    G -->|No| H["Verify Live selection and publish"]
    G -->|Yes| I["Check rendering, navigation and footer"]
```

## Configuration

Check these values before changing anything. The AEM content folder and the GitHub repository have different names in this project.

| Setting | Eaton project |
|---|---|
| GitHub organization and repository | [piyush-mishra/adobe-rnd](https://github.com/piyush-mishra/adobe-rnd) |
| Code branch | `main` |
| AEM site root and homepage | `/content/Eaton` and `/content/Eaton/index` |
| Site association | `/content/Eaton/jcr:content` has `cq:conf = /conf/Eaton` |
| Cloud configuration | `/conf/Eaton/settings/cloudconfigs/edge-delivery-service-configuration` |
| Site fields | Organization `piyush-mishra`, Site Name `adobe-rnd` |
| Expected public paths | `index → /`, `nav → /nav`, `footer → /footer`, `cards → /cards` |

### 1. Check the source

Open [EDS Site Admin](https://tools.aem.live/tools/site-admin/index.html?org=piyush-mishra&site=adobe-rnd). Compare the saved Git repository and Content Source URL with [fstab.yaml](../fstab.yaml). Replace the placeholder below with the actual Author hostname. Do not copy the boilerplate project's Author environment.

```yaml
mountpoints:
  /:
    url: "https://<author-host>/bin/franklin.delivery/piyush-mishra/adobe-rnd/main"
    type: "markup"
    suffix: ".html"
```

Code Sync can initialize the Configuration Service from the file during registration. Verify the saved source in Site Admin after later changes.

### 2. Identify the mapping mode

In AEM Author, open **Tools → Cloud Services → Edge Delivery Services Configuration → Eaton → Properties → Site**. Read **Path Mapping** first.

- **File-based configuration** was selected during this incident. Compare the repository's [paths.json](../paths.json) with the [served file](https://main--adobe-rnd--piyush-mishra.aem.page/paths.json). Preserve the exact case of `Eaton`. A 200 confirms delivery of the file, not that every rule was applied.
- **Configuration Service** uses the site's public configuration. Inspect [Admin Edit](https://tools.aem.live/tools/admin-edit/index.html) and [public config.json](https://main--adobe-rnd--piyush-mishra.aem.page/config.json). Preserve unrelated settings. In this mode Adobe documents a top-level `paths` object containing `mappings`, `includes` and `excludes`.
- Adobe's file-based examples use top-level `mappings`. The repository had a nested `paths` object when Preview recovered. That observation does not prove the parser used those rules. Standard root mapping can work by default. Verify the effective URL before changing formats. A missing `config.json` alone does not diagnose a file-based setup.

For a new file-based setup, this is a minimal example of the Eaton folder rule. Keep existing project-specific rules when editing a working site.

```json
{
  "mappings": [
    "/content/Eaton/:/"
  ]
}
```

Avoid copying another site's root, such as `/content/pk-xwalk-eds/`. Check individual image references if an asset comes from another folder. The incident's hero referenced `/content/dam/pk-demo/headless-is-here.png`. Confirm intended use and permissions before publishing shared assets. Referenced images normally travel with the page. Only expose DAM folders directly when required.

### 3. Check the publishing account

Under **Authentication**, compare the full Technical Account ID with the site user in [EDS User Admin](https://tools.aem.live/tools/user-admin/index.html?org=piyush-mishra&site=adobe-rnd). Use the ID belonging to the current Author environment. Preserve your own administrator access. Adobe's setup guide specifies **Config Admin** for the technical account. Ask the site administrator to correct missing access for this specific site.

| Error | Interpretation and action |
|---|---|
| AEM replication 400 mentioning missing permissions | Verify the technical account and target site. Record the missing actions, path and request ID. This incident listed delete, delete-forced, list, read and write. |
| Admin API 401 | The request lacked accepted authentication. Use signed-in Admin Tools. This alone does not explain a public homepage 404. |
| Admin Tools 403 | Identify the failed operation, account and site or organization scope before changing access. |
| Content Bus 404 | Check the destination and public path in the audit log. Admin API access and page delivery are separate checks. |

## Publication

1. Open `/content/Eaton/index` in Universal Editor. Verify the expected heading. Publishing the cloud configuration does not establish that this page reached EDS.
2. Select **Publish → Preview → View → All**. Verify the index page is selected. If the dialog shows **0 items**, no items are selected for that action. Check the list or use **AEM Sites → Manage Publication** to select the page explicitly.
3. Confirm publication. Check the [Preview HTML](https://main--adobe-rnd--piyush-mishra.aem.page/index.plain.html) and [rendered homepage](https://main--adobe-rnd--piyush-mishra.aem.page/). Verify the actual text, images and links. Include `nav` and `footer` separately if missing.
4. Once approved for release, select **Live** and verify the selected items. Check the [Live homepage](https://main--adobe-rnd--piyush-mishra.aem.live/) independently.
5. Open [EDS Log Viewer](https://tools.aem.live/tools/log-viewer/index.html?org=piyush-mishra&site=adobe-rnd). Select the time window around publication. Compare UTC timestamps with local time. IST is UTC plus 5 hours 30 minutes.

| Audit route | What it establishes |
|---|---|
| `config` | A configuration operation occurred. Check the exact changed setting. |
| `code` or `job` | Code synchronization or a related job ran. A 202 means accepted. |
| `preview` or `live` | Check the method, timestamp and target path. Distinguish publication from removal. |

The audit log records successful operations. If an expected entry is missing, confirm the time range and site, then inspect the Author publication response in DevTools. Filter for `replicate` if present. Record the status, error, request ID, path and UTC time. For escalation, include the destination, expected heading and last successful publication. Redact cookies, tokens, emails, IP addresses and account identifiers before sharing logs.

## Incident notes

On 12 December 2026, code loaded while the homepage returned a Content Bus 404. An earlier replication request had reported missing technical-account permissions. After the account, source and mappings were reviewed and content was published, Preview returned 200 for both the homepage and plain HTML. The heading was **Welcome to AEM Authoring Test with Edge Delivery Services**.

At that check, Live and the Preview navigation and footer still returned 404. The exact change that restored Preview was never isolated. Keep the working configuration and test one change at a time. These are historical observations, not a current uptime report.

## Adobe references

- [AEM Author as a content source and technical account setup](https://www.aem.live/developer/ue-tutorial)
- [File-based paths.json examples](https://www.aem.live/docs/authoring-tabular-data)
- [Path mapping and Configuration Service](https://www.aem.live/developer/authoring-path-mapping)
- [Universal Editor publication and item selection](https://experienceleague.adobe.com/en/docs/experience-manager-cloud-service/content/sites/authoring/universal-editor/publishing)
- [Audit log operations](https://www.aem.live/docs/auditlog)
- [Technical account publication errors](https://experienceleague.adobe.com/en/docs/experience-cloud-kcs/kbarticles/ka-45310)
