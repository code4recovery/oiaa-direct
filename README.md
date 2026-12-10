# OIAA Direct (oiaa-direct)

Version of OIAA's Online Meeting List that queries meeting data from the data source through `central-query`.

---

## Project Overview

OIAA Direct is a React + TypeScript + Vite application for browsing and searching online meetings. It fetches meeting data from a central-query API and provides filtering, search, and group information features.

---

## Quick Start

```bash
git clone https://github.com/your-org/oiaa-direct.git
cd oiaa-direct
npm install
Configure `.env`
npm run dev
```

---

## Setup

1. Clone the repo to a folder of your choice.
2. Run `npm install` from that folder.
3. Update `.env` environment variables as needed.

### Required Environment Variable

```env
VITE_CQ_URL="https://central-query.apps.code4recovery.org/api/v1/meetings"
```

### Optional: Look

`VITE_LOOK` picks the look of the list and meeting pages for `npm run dev`: `classic` (the default), `full-cards`, `join-panel` or `reading`. Set it in `.env.local`. In WordPress the plugin's "Look" setting picks it.

### Optional: Sentry Error Tracking

Set `VITE_SENTRY_DSN` to enable error reporting. The app builds and runs without it. Sentry only activates in production builds, not during `npm run dev`.

To enable locally, create a `.env.local` file (gitignored via `*.local`):

```env
VITE_SENTRY_DSN=your_sentry_dsn_here
```

For CI/CD, add `VITE_SENTRY_DSN` as a repository secret in GitHub (*Settings → Secrets and variables → Actions*). The WordPress plugin build workflow reads it automatically.

---

## WordPress Plugin Development

To test the WordPress plugin locally in an environment that matches production:

```bash
# Start WordPress + MySQL
docker-compose up -d

# Clone the JointsWP theme (same theme used on aa-intergroup.org)
git clone https://github.com/JeremyEnglert/JointsWP.git
```

Then:
1. Visit http://localhost:8080/wp-admin (user: auto-created on first visit)
2. Activate the JointsWP theme under Appearance → Themes
3. The oiaa-meetings plugin is auto-mounted — activate it under Plugins

After making changes to the plugin, rebuild with:
```bash
npm run build:wordpress-plugin
```

---

## Recommended VS Code Extensions

- [Prettier - Code formatter](https://marketplace.visualstudio.com/items?itemName=esbenp.prettier-vscode)
- [ESLint](https://marketplace.visualstudio.com/items?itemName=dbaeumer.vscode-eslint)
- [JS/TS Import/Export Sorter](https://marketplace.visualstudio.com/items?itemName=amatiasq.sort-imports)

The repo includes config files for each of these plugins.

---

## React Router

This project relies heavily on the [React Router](https://reactrouter.com/) framework (currently **version 7.x**).

- **Route Types:**  
  Always use the types and utilities provided by React Router v7 for generating and maintaining route types.  
  Avoid hardcoding route paths or types—leverage the framework’s helpers and conventions for consistency and type safety.

- **Upgrading:**  
  If upgrading React Router, review the [migration guides](https://reactrouter.com/en/main/upgrading/v6) and update route types, navigation, and related logic accordingly.

Refer to the [official React Router documentation](https://reactrouter.com/en/main) for version-specific APIs and best practices.

---

---

## Folder Structure

```bash
src/
  components/      # React components
  utils/           # Utility functions
  meetingTypes.ts  # TypeScript types
  getData.ts       # Data fetching logic
public/
.env
package.json
```

---

## WordPress Plugin

OIAA Direct includes a WordPress plugin that renders the app at a configurable base path (for example, `/meetings`) and can load assets from jsDelivr CDN or local plugin files. See **[WORDPRESS.md](WORDPRESS.md)** for full documentation — installation, settings, updating, troubleshooting, and developer build/release workflow.

---

## Testing

To run tests (if available):

```bash
npm test
```

---

## Contributions

Please follow the [Udacity Guide](https://udacity.github.io/git-styleguide/) for commit messages.  
If committing code for a feature that is not complete, add `(wip)` to the title.  
Example: `feat: (wip) Add React Router to fetch meeting data.`

---

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## License

This project is licensed under the [MIT License](LICENSE).

Code for Recovery encourages MIT licensing across its repositories to maximize adoption and reduce legal friction.

Note: the TSML WP plugin project is a GNU-license outlier because GPL compatibility is required for inclusion in the WordPress plugin ecosystem.

---

## Support

For questions or support, please open an issue or contact the maintainers.
