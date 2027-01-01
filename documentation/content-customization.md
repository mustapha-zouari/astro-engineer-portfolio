# Content Customization

This template keeps portfolio content in typed TypeScript files with an optional reviewed CV in JSON. Blog article bodies use Markdown because they are long-form content.

## Import a CV

### Prepare a private draft

Install Poppler with `brew install poppler` on macOS or `sudo apt install poppler-utils` on Debian/Ubuntu. On Windows, use WSL with the Ubuntu package or put a compatible Poppler `pdftotext.exe` on PATH. Check that `pdftotext -h` lists `-tsv` for word and line coordinates. After setup, extraction and validation run offline.

Keep the PDF in a private folder outside the repository. Files in `public/` ship with the site. Use a trusted, selectable-text PDF up to 15 MiB. For a safe trial, run the following commands from the repository root in a fresh checkout.

```bash
cp tests/fixtures/sample.pdf ../sample.pdf
npm run cv -- ../sample.pdf
```

The sample represents Morgan Vale, a fictional platform engineer. Expect two roles, one degree, four skills and one certification. To try the two-column fixture, replace `sample` with `columns` in both the copy and import commands. The command writes only `../sample.portfolio.json` next to the PDF and reports gaps. It refuses to overwrite an existing draft. Rename the draft to keep it before repeating the import.

### Review before applying

Open the draft in your editor. Compare it against the PDF, including employer and title order. Correct any omissions, move misplaced lines and remove anything you would not publish. The filter skips common contact and address patterns but cannot recognize every format. Never commit the source PDF or an unreviewed draft. Extraction keeps no separate raw text file.

- Check `name`, `headline` and `summary`. All three are required.
- Include at least one complete experience or education entry. Use four-digit years and `Present` for ongoing entries. Set unused lists to `[]`. Leave `team` empty if unknown.
- Keep `skills` and `certifications` as lists of verified labels. The site displays these without scores.
- Review `languages` and `interests` as lists of strings. Keep only explicitly stated levels, for example `["Spanish – native", "French"]`. The second entry displays without a level. Set `showExistingExtras` to true to use the existing TypeScript lists instead.
- Leave `showExistingContacts` and `showExistingResume` false until you have reviewed the existing contact links and public resume. These switches display existing content. Enter any public contact methods yourself in `src/data/contact.ts`. Hiding a link does not remove the linked file from `public/`.

For example, a single entry inside `experience` looks like this.

```json
{
    "fromYear": "2019",
    "toYear": "2022",
    "title": "Developer",
    "enterprise": "Sample Studio",
    "team": "",
    "tasks": ["Created internal tools for the customer support team."]
}
```

### Preview and undo

```bash
npm run cv -- --apply ../sample.portfolio.json
git diff -- src/data/cv.json
npm run dev
```

Check the home page, biography tabs and blog. Review your production URL, profile picture and assets separately. Stop the dev server and run `npm test`, `npm run format:check` and `npm run build` before committing. Applying neither commits nor deploys. Once committed, the entire JSON is visible to anyone with repository access.

Applying changes only `src/data/cv.json`. A populated file takes precedence over the default identity, metadata, home copy, experience, education and expertise. To update an existing import, merge reviewed changes into the JSON manually. To restore the TypeScript values, keep a private copy of your work and set the entire file to `null`.

### Difficult layouts

The importer assumes a name and headline on separate lines, then English or French section headings such as `Summary`, `Expérience professionnelle`, `Education`, `Skills` and `Certifications`. It recognizes `Developer | Sample Studio | 2019 - 2022` and stacked title, organization and date lines. The importer uses line coordinates to separate two columns when it finds a consistent gap. Right-aligned dates stay with the corresponding entry. Month ranges such as `04/2022 – Present` and `May 2018 - March 2022` become years. Check that each title, employer, team and date range belongs together.

Indented continuations can extend a bullet point. Inline `Technologies:` lists under a role populate its optional `keyWords`. The main skills list handles commas, semicolons, pipes, bullets and middle dots. Check acronyms, wrapped labels and qualifiers carefully. Suspected headings, dates and job titles may be omitted.

Irregular columns, page breaks, repeated headers, wrapped descriptions, unconventional headings and date formats can produce omissions or wrong associations. Review even when there are no warnings. Scans need local OCR first. For a manual start without Poppler, run `npm run cv -- --blank` to create `../blank.portfolio.json`. Remove unused example rows. An optional offline assistant can map redacted facts into this structure. Ask it to leave unknown fields empty, preserve exact wording and flag uncertainty. Keep the same human review and apply step.

## 🧭 Content Model

- Edit portfolio text and structured data in `src/data`.
- Group data by page/domain, not by component implementation detail.
- Edit blog article bodies in `src/content/blog/*.md`.
- Keep images, logos, PDFs, and other static files in `public`.
- Do not hard-code personal portfolio content inside `.astro` components. Components should render values imported from `src/data`.

## 🗂️ Data Domains

- `src/data/site.ts`: global identity, metadata, navigation, asset paths, and shared accessibility labels.
- `src/data/home.ts`: welcome page hero text, biography preview text, and rotating career highlight groups.
- `src/data/contact.ts`: contact footer heading, rights label, and contact links.
- `src/data/blog.ts`: blog index labels, locked-post labels, and article UI labels.
- `src/data/biography`: biography/CV package split across smaller files because it contains more data.

Use a single `.ts` file for compact domains. Use a directory package when a domain becomes large.

## 🌐 Global Site Data

Edit `src/data/site.ts` for cross-site values:

- `firstName`, `lastName`, `fullName`, `role`, `title`, `description`, `author`, and `keywords`
- `siteUrl` for your production URL, used by `astro.config.mjs` as the canonical site URL
- `profileImage`, `profileImageAlt`, `resumePath`, and `resumeDownloadName`
- `navigation` labels and links
- `openToWork` and `openToWorkLabel` for the optional profile badge
- shared accessibility labels such as theme toggle, menu toggle, and back-to-top labels

Keep page-specific copy out of `site.ts`.

`openToWork` is `false` by default. Set it to `true` only when you want the badge to appear on the profile image.

## 🏠 Home Page Data

Edit `src/data/home.ts` for the welcome page:

- `hero.heading`
- `hero.tagline`
- `biographyPreview.heading`
- `biographyPreview.resume`
- `biographyPreview.ctaLabel`
- `careerHighlights` group labels and icons

Use this file for content rendered on `/`. The default highlight entries are derived from biography education and experience data so the sample timeline stays consistent.

## 📬 Contact Data

Edit `src/data/contact.ts` for the contact footer:

- `heading`
- `rightsLabel`
- `links`

Each contact link has:

- `label`: visible label
- `uri`: link target, such as `mailto:hello@example.com` or a social profile URL
- `icon`: short icon text shown in the card
- `value`: visible contact value

Add or remove entries from `contactData.links`.

The sample includes common contact types: email, phone, LinkedIn, GitHub, and Calendly. Keep only the links that make sense for your portfolio.

## 👤 Biography Data

Biography data is larger, so it lives in `src/data/biography`.

- `profile.ts`: page title suffix, description prefix and role, CV header role, tab labels, section headings, and resume download labels
- `experience.ts`: work history
- `education.ts`: education and certifications
- `expertise.ts`: skill groups and proficiency levels
- `extras.ts`: languages and interests
- `types.ts`: shared TypeScript interfaces
- `index.ts`: package entry point used by pages and components

Logo fields reference files in `public`. For example, `icon: 'company-placeholder.svg'` resolves to `public/company-placeholder.svg`.

## ✍️ Blog Data

Edit `src/data/blog.ts` for blog UI labels:

- blog page title suffix
- blog page description prefix
- locked-post label and aria text
- article table-of-contents and image-preview labels

Blog articles live in `src/content/blog`. See `documentation/blog-authoring.md` for the full article workflow.

Published article example:

```md
---
id: '3'
title: 'My Article Title'
description: 'Short article summary.'
tags:
    - Engineering
publishedAt: 2026-03-01
locked: false
---

Article body goes here.
```

Set `locked: true` for a draft or teaser. Locked posts can appear in the blog list but do not generate public article pages.

The blog schema is defined in `src/content.config.ts`.

## 🧩 Static Assets

Static files live in `public` and are referenced with root-relative URLs or filenames.

Default assets:

- `public/profile.svg`
- `public/resume.pdf`
- `public/company-placeholder.svg`
- `public/education-placeholder.svg`
- `public/favicon.svg`

You can replace these files directly and keep the same config paths. If you rename files, update the matching path in `src/data/site.ts` or icon filename in the biography domain files.

## Search and sharing

Set `siteUrl` to the production HTTPS origin. Canonicals, Open Graph URLs and the sitemap use it even on previews. Set `profileImage` and `profileImageAlt` for sharing. Prefer a PNG or JPEG for social clients that skip SVG. Check the page title and description in the generated head and the publication time on dated articles.

`/robots.txt` allows crawling and links to `/sitemap.xml`. Keep the static paths in `src/pages/sitemap.xml.ts` current when adding pages. Published article paths are derived automatically. Locked entries and the noindex `404.html` are excluded. Test a missing URL for HTTP 404 on your host.
