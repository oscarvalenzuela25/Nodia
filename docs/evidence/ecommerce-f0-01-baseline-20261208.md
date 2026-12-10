# EC-F0-01 — Base y laboratorio aislado

Verificación local del 2026-12-08 para la rama
`codex/nodia-ecommerce-f0-implementation`. El checkout limpio, el
ancestro común con `origin/development` y la revisión de integración
consultada coincidieron en `7d3be2501f635ee1715f2297108a9923755b5708`
(PR 198). Esta base incluye el discovery del PR 197. Desde ese PR,
Negocios ajustó la revisión OCR y el stock inicial, y retiró las rutas
nativas de reportes de ventas. La compilación y las regresiones toman
el comportamiento vigente de la nueva base.
[EC-F0-01](../features/nodia-ecommerce/implementation/feasibility.md#ec-f0-01--fijar-baseline-y-laboratorio).

## Versiones y aislamiento

| Pieza | Versión o identidad observada |
| --- | --- |
| Compilación en Windows y ejecución en contenedores Linux amd64 de Docker Desktop | Node 24.22.2 y npm 11.19.1. Node coincide con CI. Antes de seleccionar el runtime local, Windows estaba en Node 24.20.0. |
| Client | React y React DOM 19.2.8, Vite 8.2.1, React Router 8.3.0, TypeScript 6.0.3, Vitest 4.1.11, MUI 9.3.1 y Emotion 11.14.0. |
| Persistencia, validación e interacción en Client | TanStack Query 5.101.4, Axios 1.20.0, React Hook Form 7.86.0, Zod 4.4.3, i18next 26.3.6, Sileo 0.1.5 y boneyard-js 1.9.0. |
| Server | NestJS 12.0.1, TypeORM 1.1.1, pg 8.23.0, ioredis 5.11.1, TypeScript 6.0.3 y Vitest 4.1.11. |
| Servicios locales | PostgreSQL 16.15 y Redis 7.4.11 bajo Docker Engine 29.8.0. Red bridge dedicada a EC-F0-01. Sólo Server publicó un puerto asignado en `127.0.0.1`. |
| Base de arranque | `ecommerce_f0`, rol `ecommerce_lab` sin superusuario y marca SQL `nodia-disposable:ecommerce-f0-01`. Server y worker montaron los artefactos del mismo build en modo de sólo lectura. |

[Versiones de CI](../../.github/workflows/ci.yml) ·
[Lockfile de Client](../../nodia-client/package-lock.json) ·
[Lockfile de Server](../../nodia-server/package-lock.json) ·
[DataSource de Server](../../nodia-server/src/config/data-source.ts).

La referencia versionada del entorno objetivo registra PostgreSQL
16.14. El ensayo usó el mismo major y una revisión menor distinta.
[Baseline del proveedor PostgreSQL](../../ops/production/postgres-provider-baseline.json).

Se seleccionó Docker Desktop local para este laboratorio. Se comprobó el
SHA-256 de la distribución Windows de Node contra su manifiesto oficial.
La imagen de runtime se construyó con `node:24.22.2-bookworm` y las
dependencias de producción bloqueadas de Server.
[Manifiesto oficial de Node 24.22.2](https://nodejs.org/dist/v24.22.2/SHASUMS256.txt).

| Artefacto | SHA-256 observado |
| --- | --- |
| ZIP de Node en Windows | `ca1bff5d8ead13c9f2ea404a176db46bd430704d5b5113734049fa365e7799e2` |
| Lockfile de Client | `db472b655b2c40bc047ce84aa597e47cb5e0e415468f3375f5fa75bcfa8c7029` |
| Lockfile de Server | `09c3b42fde8832c64696f9f931988444bce27f18768adf76adbcbbfb3ed7ef72` |
| Imagen local de runtime de Server | `sha256:b93bd66f10fe187d9f8dacc344dd76ad64a542f8b391adad697886aa0d174eaf` |
| `dist/main.js` | `97c03bc771e149886dd22076f1f824f28149b6b4328a235ba956023fc087216d` |
| `dist/nodia-ai-worker.js` | `f56eaec6d6224378a270b8e36c9735397531a2a70c8a85c7cde11e6c95246c28` |
| Lista de migraciones con LF | `53c56d475403f5760152b6cc195052f5292602158f17b34470ebfecc98ebb385` |

## Resultados ejecutados

| Comprobación | Resultado y alcance |
| --- | --- |
| Instalar dependencias con `npm ci` | Client y Server instalaron sus lockfiles con Node de CI. Se ejecutó `npm run typecheck` de Client y `npm run build` de Server. Ambos terminaron correctamente. |
| Instalación y migraciones de Core | `database-setup.integration.mjs` pasó 47 comprobaciones. Cubrió instalación limpia, actualización de Listas, bootstrap repetible, rollback y concurrencia. |
| POS, catálogo y publicación existentes | `business-sales.integration.mjs` pasó 49 comprobaciones en PostgreSQL 16 descartable. Incluyó publicación desde el contrato HTTP existente, recuperación por recibo, concurrencia y reemplazo de stock desde OCR. Los medios fueron sintéticos. |
| Contratos vigentes de OCR y precios | `business-pricing-ocr.integration.mjs` pasó 11 comprobaciones con actores y PostgreSQL sintéticos. Cubrió preservación de registros legados, conversión de stock, precio, filtro y autoridad en el alcance del fixture. |
| Instalación y arranque del entorno de Ecommerce | `seed-core.mjs --migrate` aplicó las 100 migraciones en la base del laboratorio. Server respondió `200` en `/api/v1` y `/api/documentation`. Chromium mostró **Documentation API 1.0 OAS 3.0**. |
| Worker del mismo build | Se inició con `dist/nodia-ai-worker.js`, sin puerto publicado. Su diagnóstico registró `database_observed: true` y sin alertas observadas en el arranque aislado. |
| Recreación y retiro | Después de cerrar Chromium se reinició el entorno desde una base vacía. Se repitieron las 100 migraciones, los dos HTTP `200` y el arranque del worker. Se verificó el retiro de sus contenedores, su red y sus dos volúmenes. |

[Instalación de Core](../../nodia-server/test/database-setup.integration.mjs) ·
[POS y catálogo](../../nodia-server/test/business-sales.integration.mjs) ·
[Publicación de Productos](../../nodia-server/test/business-product-publication.integration.mjs) ·
[OCR y precios](../../nodia-server/test/business-pricing-ocr.integration.mjs).

El primer arranque de Server en una imagen Node mínima requirió
`/etc/machine-id`. El ensayo montó un identificador Linux sintético
y repitió el arranque. La red bridge etiquetada permitió comprobar
el puerto local del navegador con curl y Chromium. La verificación
usa datos y secretos generados para la prueba. EC-F0-02 continúa
con autoridad y ámbitos A/B. EC-F0-03 califica hosts, TLS, caché y
render del storefront. [Orden de los ensayos](../features/nodia-ecommerce/implementation/feasibility.md#orden-de-los-ensayos).

## Reproducir la base

1. Usar el commit registrado o comprobar la nueva base según EC-F0-01.
   Seleccionar Node 24.22.2 para la sesión y verificar `node --version`
   y `npm --version`. Instalar en Client y Server desde sus locks.
2. Usar Docker Desktop en contexto `desktop-linux`. Asegurar
   `postgres:16-alpine` para los arneses. Los identificadores
   observados de los manifiestos base fueron los siguientes.

   | Imagen | Digest de la imagen de origen |
   | --- | --- |
   | `postgres:16-alpine` | `sha256:cf78e76683b9ca8c5733cbbdce6c9262b45b6767934dd0a95e671f9a0fc20685` |
   | `redis:7-alpine` | `sha256:ff02b58f971e7d7d156a1267e283fcbbeee91773b6aa36c49dac28ecfe28eadf` |
   | `node:24.22.2-bookworm` | `sha256:8fa96264f302f58bbb13aa7339c541547b56975766ce956c875da149452a3e40` |

3. Desde `nodia-client`, ejecutar `npm ci --no-audit --no-fund`
   y `npm run typecheck`. Desde `nodia-server` ejecutar los
   comandos siguientes en PowerShell. Cada arnés crea su propio
   PostgreSQL con puerto de loopback asignado, fixtures y cierre.

   ```powershell
   npm ci --include=optional --no-audit --no-fund
   npm run build
   $env:DOTENV_CONFIG_PATH = 'NUL'
   Remove-Item Env:BUSINESS_SALES_TEST_PORT,Env:BUSINESS_PRICING_OCR_TEST_PORT -ErrorAction SilentlyContinue
   node test/database-setup.integration.mjs
   node test/business-sales.integration.mjs
   node test/business-pricing-ocr.integration.mjs
   ```

4. Para el arranque, crear una red bridge con etiqueta de ensayo
   propia y contenedores PostgreSQL y Redis sin puertos publicados.
   Crear `ecommerce_f0` y cargar el marcador SQL indicado arriba.
   Dar la propiedad de esa base a un rol con login sin superusuario.
   Verificar `current_database()`, `current_user`, la versión y la
   marca antes de migrar.
5. Construir la imagen local empleando el lockfile de Server y
   `npm ci --omit=dev --include=optional --no-audit --no-fund`.
   En esa imagen, montar `dist/` y `scripts/` de Server en
   `/app/dist` y `/app/scripts` de sólo lectura para correr
   `node scripts/seed-core.mjs --migrate`. Pasar los valores de
   `POSTGRES_*` y `REDIS_*` de la red del ensayo, un correo
   `example.invalid` para `BOOTSTRAP_SUPER_ADMIN_EMAIL`,
   `NODE_ENV=test` y `DOTENV_CONFIG_PATH=/dev/null`. Usar el nombre de
   cada contenedor como host, con los puertos internos 5432 y 6379.
6. Arrancar `node dist/main.js` y `node dist/nodia-ai-worker.js`
   en contenedores distintos con el mismo `dist/` y los valores
   sintéticos del paso anterior. Montar un archivo de 32 caracteres
   hexadecimales terminado en LF en `/etc/machine-id`. La API
   requiere también `AUTH_JWT_SECRET` sintético de al menos
   32 bytes, `GOOGLE_CLIENT_ID` sintético con el formato válido y
   un origen local exacto en `AUTH_ALLOWED_ORIGINS`. El ensayo usó
   `RATE_LIMIT_STORAGE=memory` y un destino de loopback sin servicio
   para `GEMINI_MICROSERVICE_URL`. Fijar `PORT=3000` y publicar sólo
   Server con `127.0.0.1::3000`. Consultar su puerto con `docker port`.
7. Pedir `/api/v1` y `/api/documentation` con curl por loopback
   y abrir Swagger en Chromium. Consultar los logs del worker para
   comprobar la observación de base. Retirar contenedores y
   volúmenes anónimos por la identidad del ensayo y borrar su red.
   Conservar las herramientas, los logs y la receta de prueba bajo
   `.tmp/ec-f0-01/`. Retirar el archivo de variables sintéticas.
8. En este worktree, el script de ensayo
   `.tmp/ec-f0-01/laboratory.ps1` materializa el arranque. Usar
   `-Action Start` para recrear el entorno y `-Action Stop` para
   retirar sus contenedores y volúmenes. La raíz de fixtures y medios
   locales es `.tmp/ec-f0-01/media/`. La receta anterior permite
   reconstruir el entorno desde otra copia del repositorio.

## Migraciones observadas

Consulta de la base recién instalada con
`SELECT name FROM migrations ORDER BY id`.

<details>
<summary>100 migraciones aplicadas en el laboratorio</summary>

```text
InitialCoreSchema1789257400000
InitialBusinessAiSchema1789257500000
AuthSessions1789257600000
AddIconToModulesAndModuleGroups1789257700000
CreateAiProviderCatalogAndRefactorAiProviders1789257800000
SeedSecurityActions1790553500000
HardenAiApiKeyEncryption1790553600000
AddTokenPlanFlagsToCatalogAndProviders1790553700000
AddIsDefaultToAiProviders1790553800000
CreatePersonalFinance1791085000000
CreateRentalReservations1791146000000
CreateProviderContacts1791220000000
RestoreAiApiCatalog1791320000000
SelectSoleAiApiKey1791330000000
EnableCodexAgenticCatalog1791450000000
OptionalRentalPropertyTimes1791540000000
CreateInvoiceUploads1791630000000
CompleteAiProviderCatalog1791640000000
RegisterNodiaAiNavigation1792100000000
CreateNodiaAiConversationPersistence1792200000000
IndexNodiaAiRunEvents1792300000000
CreateNodiaAiProposalPersistence1792400000000
CreateNodiaAiConfirmationPersistence1792500000000
FreezeNodiaAiFinancialWitness1792600000000
AddNodiaAiWorkflowBindings1792700000000
CreateNodiaAiAttachments1792800000000
CreateNodiaAiPreferences1792900000000
CreateNodiaAiContextSnapshots1793000000000
AddNodiaAiTextSearchIndex1793100000000
AddModuleSortOrder1793200000000
RetireWebAiModes1793300000000
AddNodiaAiApiChatRuntime1793310000000
AddProductPosCatalog1793400000000
CreateBusinessSales1793410000000
AddDirectSaleCheckout1793420000000
AddProductMeasurementUnits1793430000000
AddFractionalSaleQuantities1793440000000
AddManualSaleLinePrices1793450000000
CanonicalModuleLinks1793560000000
CreateTeacherDomain1793570000000
SharedAiGenerationOwnership1793580000000
PreserveTeacherArchivedPauseState1793590000000
TeacherAgenticTextOwnership1793600000000
PersistTeacherSetupDraft1793610000000
RemoveProductProfitPercentage1793620000000
TeacherLearningEvidence1793630000000
TeacherLearningEnrichment1793640000000
TeacherPurposeQualification1793650000000
AddProductAlias1793660000000
PublicNewsCache1793670000000
NewsNodeSource1793670001000
ProviderOcrAndOptionalInvoiceCode1793680000000
CreateBusinessCashCategories1793690000000
CreateBusinessCashMovements1793700000000
LinkBusinessCashInvoiceExpenses1793710000000
LinkInvoiceUploadsToCashAttempts1793720000000
CreateBusinessShoppingLists1793730000000
AllowOptionalBusinessCashDescriptions1793740000000
PersonalNewsConnections1793760000000
AllowDailyDevPersonalPilot1793770000000
AddProviderVisitAlarmTime1793840000000
CreateVisitNotificationSettings1793850000000
PlanProviderVisits1793860000000
CreateProviderVisitDeliveries1793870000000
CreateTeacherStudyCalendar1793880000000
ManageTeacherStudyCalendars1793890000000
CreateTeacherFlashcards1793900000000
ImportTeacherFlashcards1793910000000
TeacherFlashcardText1793920000000
TeacherFlashcardLibraryGeneration1793930000000
QualifyTeacherFlashcardImages1793940000000
CreateTeacherFlashcardSets1793950000000
CreateNodiaCvProfiles1793960000000
CreateNodiaCvGenerations1793970000000
AttachNodiaCvGenerationLedger1793980000000
AddNodiaCvDraftReviews1793990000000
CreateNodiaCvPdfVersions1794000000000
CurateExistingAgenticModelCatalogs1794010000000
ExpandGeminiAgenticModelCatalog1794020000000
TrackProductStock1794030000000
AttachNodiaCvAgenticCustody1794041000000
AttachNodiaCvGeminiCustody1794042000000
AddCombinedSalePayments1794050000000
SaveNodiaCvVersionAnalysis1794060000000
AddNodiaCvAiEdits1794070000000
AllowEditingSavedNodiaCvVersions1794090000000
ExpandNodiaCvPdfTemplates1794110000000
ImportTeacherFlashcardSets1794120000000
RequireTeacherFlashcardDeckSet1794130000000
AllowStandaloneTeacherFlashcardDeck1794140000000
AddNodiaCvProfessionalTemplate1794150000000
AllowZeroStockProductSales1794160000000
LinkProductPriceUpdateRules1794170000000
RememberProductOcrPriceDivision1794180000000
AllowNodiaCvProfileDrafts1794190000000
ExpandNodiaCvPdfPageCapacity1794200000000
AddProductPublication1794210000000
AddProductImageGallery1794220000000
AddProductDetailMutationRequests1794230000000
RememberProductOcrStockMultiplier1794240000000
```

</details>
