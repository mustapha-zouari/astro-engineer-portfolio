# Cloudflare Pages Deployment

The template includes `.github/workflows/deploy.yml`. On every push to `main`, it builds the site and deploys `dist/` to a Cloudflare Pages project. It can also be started manually from the Actions tab.

The workflow skips deployment with an Actions notice until the Cloudflare secrets and project variable are configured. This keeps the template buildable before deployment is set up.

## One-Time Setup

### 1. Create The Pages Project

Create a Cloudflare Pages project once. Use the Cloudflare dashboard or Wrangler:

```bash
npx wrangler pages project create <project-name> --production-branch=main
```

Record the project name. It is used by the workflow.

### 2. Create An API Token

Create a Cloudflare API token with:

- Account permission: **Cloudflare Pages: Edit**
- Account resources: the account that owns the Pages project

Copy the token value. It is shown only once.

### 3. Add GitHub Configuration

In the repository, open **Settings → Secrets and variables → Actions**.

Add these repository secrets:

| Name                    | Type   | Value                                |
| ----------------------- | ------ | ------------------------------------ |
| `CLOUDFLARE_API_TOKEN`  | Secret | API token with Cloudflare Pages edit |
| `CLOUDFLARE_ACCOUNT_ID` | Secret | Cloudflare account ID                |

Add this repository variable:

| Name                       | Type     | Value                    |
| -------------------------- | -------- | ------------------------ |
| `CLOUDFLARE_PAGES_PROJECT` | Variable | Cloudflare Pages project |

The account ID is available in the Cloudflare dashboard URL or from:

```bash
npx wrangler whoami
```

### 4. Deploy

Push a commit to `main`, or run **Deploy → Run workflow** from GitHub Actions. The workflow:

1. Checks that the Cloudflare configuration exists.
2. Installs dependencies with `npm ci`.
3. Builds the site with `npm run build`.
4. Deploys `dist/` with `wrangler pages deploy`.
5. Writes the deployment URL to the job summary.

## Custom Domains

Add the custom domain in the Cloudflare Pages project settings. The workflow only uploads the build; it does not manage DNS or domain configuration.

Keep `siteUrl` in `src/data/site.ts` aligned with the production domain.

## Avoid Duplicate Deployments

Do not enable both the Cloudflare Git integration and this GitHub Action for the same Pages project. They would deploy the same branch twice. Choose one deployment path.

The workflow deploys production only. Preview deployments for pull requests are not included.

## Troubleshooting

| Symptom                              | Cause                                       | Fix                                                  |
| ------------------------------------ | ------------------------------------------- | ---------------------------------------------------- |
| Deployment skipped with a notice     | Secrets or project variable are missing     | Add the three values in GitHub Actions settings      |
| `Project not found`                  | Wrong project name or account               | Check `CLOUDFLARE_PAGES_PROJECT` and account ID      |
| Authentication error                 | Token lacks Cloudflare Pages edit access    | Create a new token with the required permission      |
| Build succeeds but page is unchanged | Deployment used the wrong branch or project | Check the workflow summary and Cloudflare deployment |
