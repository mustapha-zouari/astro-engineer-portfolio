# Roadmap

This roadmap lists useful contribution directions for the template. Items are intentionally high-level so contributors can propose focused pull requests.

## 🔎 Improve SEO

Make the template easier to discover and share.

- Add structured data where it helps portfolio and article pages.

## CV import

The [local PDF importer](content-customization.md#import-a-cv) supports reviewed, text-based resumes.

- Improve reading order for multi-column layouts using synthetic fixtures.
- Add a side-by-side editor for comparing a new draft with existing data.
- Explore optional offline OCR and additional languages while preserving explicit review.

## 🌍 Internationalization

Support multilingual portfolios without complicating the default template.

- Define a lightweight locale structure for page labels and portfolio data.
- Document how to add a second language.
- Keep routing clear for localized pages.
- Make language switching optional.

## 🧭 Contribution Notes

- Keep each roadmap item small enough for review.
- Update documentation with every user-facing change.
- Run `npm run format:check` and `npm run build` before opening a pull request.
