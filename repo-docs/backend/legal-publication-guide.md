# Terms of Service and Privacy Policy

The `home-legal` module publishes the Terms of Service and Privacy Policy and collects versioned consent during registration and sign-in.

## Enable publication

The module is disabled by default in production. Development mode uses sample documents for testing the consent flow. To publish approved documents, set these values in Vona app configuration:

| Config key under `modules['home-legal']` | Value                                                                                             |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `enabled`                                | `true` to enable publication and interactive consent                                              |
| `publication.version`                    | The visible revision and acceptance version, up to 128 characters, without surrounding whitespace |

Supply and verify both approved documents before enabling publication.

## Translations and versioning

Supply the approved plain-text documents as `TermsService` and `PrivacyPolicy` in the `home-legal` locale scope. For example, add `localeModules.modules['home-legal'] = { TermsService: '…', PrivacyPolicy: '…' }` to `vona/src/backend/config/locale/en-us.ts`. Add equivalent translations in other locale files or through a [language provider](./i18n-guide.md#cross-module-language-providers). Development mode uses the separate `DevTermsService` and `DevPrivacyPolicy` keys. Each document uses [ordinary per-key locale fallback](./i18n-guide.md#active-selection-versus-message-fallback) for missing translations.

**Assign a new, unused version whenever you change published text. Keep a copy of both published documents and their translations for each version: versioned links do not serve archived content.** Reusing a version for different text leaves existing receipts and open forms valid for that version.

All translations share one version. Changing the display language does not clear the consent checkbox if the version stays the same. The server records only the user and the accepted version, not the language or document text. Publication and receipts are not split by SSR Site.

## Public pages and API

Login, registration, the standalone consent page, and the public `/home/legal` index fetch only the version. Opening a document fetches only that document in the current display language. The three endpoints are anonymous and use `Cache-Control: no-store`:

| Endpoint                                             | Successful response `data`                                 |
| ---------------------------------------------------- | ---------------------------------------------------------- |
| `GET /api/home/legal/publication`                    | `{ publication: { version } }`, or `{}` when disabled      |
| `GET /api/home/legal/termsService/:version/:locale`  | `{ document: { version, text } }` for the Terms of Service |
| `GET /api/home/legal/privacyPolicy/:version/:locale` | `{ document: { version, text } }` for the Privacy Policy   |

A document request with an obsolete version, or while publication is disabled, returns `404`. The page shows that the revision is unavailable and links back to the current index. Invalid enabled version configuration returns `503`. An invalid document returns `503` only for that document, without preventing version lookup or access to the other one.

## Consent during registration and sign-in

Password registration always requires a fresh checkbox selection and saves the acceptance with the account and credential. Email activation remains separate.

Password and GitHub sign-in can reuse the verified account's acceptance. If the version remembered in this browser matches the current publication, the login page checks the box by default. Unchecking it disables sign-in. The default selection lets the user attempt sign-in but does not submit consent on behalf of the account being signed into.

If sign-in is pending, `/home/legal/legalConsent` collects explicit consent before a normal session is issued. An old checkbox cannot authorize a newer publication. Existing sessions are not proactively interrupted. For how the OAuth callback handles pending consent, see the [Auth Guide](./auth-guide.md#oauth-credentials-and-callback-flow).
