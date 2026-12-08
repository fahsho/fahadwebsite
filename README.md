This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

![Deploy Status](https://github.com/fahadshoukat/fahadwebsite/actions/workflows/deploy.yml/badge.svg)

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deployment

The site is a static Next.js export, served by a Cloudflare Worker from `out/`.

**Live site:** [https://fahadshoukat.com](https://fahadshoukat.com)

**Worker URL:** [https://fahadwebsite.fahadshoukat.workers.dev](https://fahadwebsite.fahadshoukat.workers.dev)

Pushes to `main` deploy with GitHub Actions (`cloudflare/wrangler-action`). The workflow needs two repository secrets:

- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN` (Workers edit, scoped to this account)

Local deploy, after `npx wrangler login`:

```bash
npm run build
npx wrangler deploy
```
