# Configurazione variabili d'ambiente

Copia `.env.example` in `.env` o `.env.local` (entrambi gitignored).

## Ambiente

```env
APP_ENV=PROD
NEXT_PUBLIC_APP_ENV=PROD
```

`APP_ENV=TEST` usa `POSTGRES_TEST_*` o `DATABASE_URL_TEST` se impostati.

## Database PostgreSQL

**Opzione A — variabili separate (consigliata):**

```env
POSTGRES_HOST=db.example.com
POSTGRES_PORT=5432
POSTGRES_USER=postgres
POSTGRES_PASSWORD=
POSTGRES_DB=rapportini_eva
POSTGRES_SCHEMA=public
POSTGRES_SSLMODE=prefer
```

Se la connessione fallisce, prova `POSTGRES_SSLMODE=disable` o `require`.

**Opzione B — URL esplicito:**

```env
DATABASE_URL=postgresql://postgres:PASSWORD@host:port/rapportini_eva?schema=public
```

## Auth

```env
JWT_SECRET=   # minimo 32 caratteri — openssl rand -base64 32
DEFAULT_ORG_ID=default
NEXT_PUBLIC_DEFAULT_ORG_ID=default
```

## App

```env
NEXT_PUBLIC_APP_URL=http://localhost:3000
FORCE_SECURE_COOKIES=true   # solo produzione HTTPS
```

## Seed admin (primo setup)

```env
SEED_ADMIN_USERNAME=admin
SEED_ADMIN_PASSWORD=
SEED_ORG_NAME=Bitora
```

Poi: `npm run db:seed`

## Email (opzionale)

Le email (reset password, report cliente, promemoria scadenze) passano da [Resend](https://resend.com):

- `RESEND_API_KEY` — chiave API
- `EMAIL_FROM` — mittente su un dominio verificato in Resend (es. `Eva Calor <noreply@tuodominio.it>`)
- `EMAIL_REPLY_TO` — opzionale, indirizzo per le risposte dei clienti

In produzione `NEXT_PUBLIC_APP_URL` è obbligatorio: il link di reset password viene costruito da lì.

## Sicurezza

- Non committare `.env` con segreti reali
- Ruota `JWT_SECRET` in produzione
- Usa password forti per Postgres e admin
