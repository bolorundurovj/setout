# Changelog

The source licence changed from AGPL-3.0-or-later to PolyForm Shield 1.0.0
after v2.6.0. See the [licence transition notes](docs/licence-transition.md).

## [2.7.0](https://github.com/bolorundurovj/setout/compare/v2.6.0...v2.7.0) (2026-12-29)


### Features

* **web:** budget and commitments tabs ([d4aa81a](https://github.com/bolorundurovj/setout/commit/d4aa81a57d2d862be99f52caa58de1672d3e6bae))
* **web:** expenses list, New Expense drawer and phone sheet ([9f6d73e](https://github.com/bolorundurovj/setout/commit/9f6d73e9d8fa9a8957d1fb15b36384c89176c3b0))
* **web:** home with needs attention and latest expenses ([cc05be2](https://github.com/bolorundurovj/setout/commit/cc05be2a500cf8c49ed09f79f28de9b536e2201e))
* **web:** Inter and Space Grotesk, new colour tokens and shared styles ([45afce5](https://github.com/bolorundurovj/setout/commit/45afce53b818b6c9ce0c02f873b28d0a7ffb4956))
* **web:** project header with six tabs, overview, activity and settings ([282659f](https://github.com/bolorundurovj/setout/commit/282659f8edd1d898ffdd9ca68b71026017782e9c))
* **web:** projects list, import and land records ([516b2f5](https://github.com/bolorundurovj/setout/commit/516b2f554ff1ba22700bdd77ba4a34a36ba40e91))
* **web:** restyle shared components, toasts with Undo ([e8da2e8](https://github.com/bolorundurovj/setout/commit/e8da2e8e8a70b565dc0254b24ba457316df78de3))
* **web:** sidebar, tab bar, quick open, settings and sign in ([a1da93a](https://github.com/bolorundurovj/setout/commit/a1da93a50efafc4932bf356e1962764472b82306))
* **web:** vendor, person and item pages list each expense ([3594bc3](https://github.com/bolorundurovj/setout/commit/3594bc344f7f251581939951f94c29dda06ab171))


### Bug Fixes

* **web:** keep minor digits when amounts and numbers share a precision ([5d6b436](https://github.com/bolorundurovj/setout/commit/5d6b436691c395325e3ec6cd0fe2d61ebbdd3770))

## [2.6.0](https://github.com/bolorundurovj/setout/compare/v2.5.3...v2.6.0) (2026-11-26)


### Features

* **budget:** edit individual item amounts in expanded categories (SET-85) ([2e625da](https://github.com/bolorundurovj/setout/commit/2e625da20b071776b72093b923104a78ef95e296))
* multi-file expense attachments, Budget tab subcategories, record cross-links, and project list filters (SET-88) ([8b5673c](https://github.com/bolorundurovj/setout/commit/8b5673c29cfa3d6fcab398c57b100b682bfd95a0))
* **web:** add item and valuation edit UIs and show person phone (SET-86) ([1ca5f56](https://github.com/bolorundurovj/setout/commit/1ca5f56df66a5aa16692abd2de22d12bd0b6648c))
* **web:** separate loading, error and empty states (SET-73) ([9399b3d](https://github.com/bolorundurovj/setout/commit/9399b3d66b15fd4b54cc7fa397e5aaa9beb913d9))
* **web:** support archived attachments, documents, valuations and detail inspection (SET-87) ([fc05db2](https://github.com/bolorundurovj/setout/commit/fc05db23fd4119e7c6b61fc62afb0ff8af2cfb46))


### Bug Fixes

* **a11y:** announce and reveal the highlighted combobox option (SET-79) ([c854afc](https://github.com/bolorundurovj/setout/commit/c854afc0bb5ac06f89f83dafee63d741f0a9489a))
* **a11y:** label unlabelled inputs and scan them with axe (SET-82) ([b690ab9](https://github.com/bolorundurovj/setout/commit/b690ab90230766f10125ee934a133281b59d3c29))
* **a11y:** make the auth screens labelled forms (SET-80) ([deec7d9](https://github.com/bolorundurovj/setout/commit/deec7d908f870dd875b2dc8f6e142321d11539d6))
* **a11y:** trap drawer focus and add keyboard tabs and map placement (SET-81) ([a192ac8](https://github.com/bolorundurovj/setout/commit/a192ac8d609b6d6c48d33790ae920425ead60706))
* **api:** return archived records with archived_at on every GET /{id} endpoint (SET-89) ([2c95d09](https://github.com/bolorundurovj/setout/commit/2c95d098b0a8c095756650ff2fcfc004ab3ea27a))
* **copy:** readable sizes and counts, neutral defaults, consistent titles, complete change labels, and account wording (SET-90) ([f2dc130](https://github.com/bolorundurovj/setout/commit/f2dc130602a099e3d115a2c562304efe7bcd21ba))
* **docker:** drop base image pip and keep the uv cache out of the image ([bbafa47](https://github.com/bolorundurovj/setout/commit/bbafa4702d72ce3ced33344f34ffe03beeef31e9))
* **expenses:** reset the entry form and preserve payment context (SET-75) ([07f58be](https://github.com/bolorundurovj/setout/commit/07f58be87e2c2bd8a048f5291512fd45b0ccf304))
* **forms:** preserve input and reconcile restored and geocoded data (SET-76) ([6770c15](https://github.com/bolorundurovj/setout/commit/6770c15e3bdae8c4b66cab6567f8be71d9fd5236))
* **responsive:** align row grids at phone, tablet and laptop widths (SET-83) ([38f094f](https://github.com/bolorundurovj/setout/commit/38f094faf0a7855aaa64670b2100993ec949ad6d))
* **responsive:** use 100dvh drawers, scrollable tabs, wrapped actions, mobile pager gaps, and overdue border (SET-84) ([eb3fcdf](https://github.com/bolorundurovj/setout/commit/eb3fcdf044b0ca6ae34df665517744cd292385eb))
* **web:** confirm archives and uploads, keep picker escape local, and fix map and export UX (SET-77) ([5608a99](https://github.com/bolorundurovj/setout/commit/5608a99e0772b6216bb21a9dcc5481dd47aaaad2))
* **web:** read chart tints from theme variables and follow OS theme changes (SET-78) ([efea873](https://github.com/bolorundurovj/setout/commit/efea8730d1566bc9a980b9ebe9d74903e16653bc))


### Performance

* **web:** eliminate redundant refetching in agreements, valuations, expenses, and settings (SET-70) ([cc7e4b5](https://github.com/bolorundurovj/setout/commit/cc7e4b5f7bd8c715488470ea98a8600143912d99))
* **web:** memoise lookups and reversed series, debounce survey reprojection, and diff Leaflet layers (SET-71) ([8f620a8](https://github.com/bolorundurovj/setout/commit/8f620a80961d04afb222250755104c62d99417b7))


### Refactoring

* add export.xlsx and project-scoped attachment list aliases and readable tab keys (SET-93) ([1235953](https://github.com/bolorundurovj/setout/commit/12359533cbc5c335ac830df692aa64cf11969a4a))
* remove dead modules, deprecated aliases, and shadowing changes locals (SET-92) ([4d0650b](https://github.com/bolorundurovj/setout/commit/4d0650b8db5d5558a2cfa3d7867a62e352aad22d))


### Documentation

* fix quick start, permanent deletion, SDK, compose env vars, MinIO migration, and doc indexes (SET-94) ([0a11617](https://github.com/bolorundurovj/setout/commit/0a11617e44768667b13e6e7170e528879f49e233))

## [2.5.3](https://github.com/bolorundurovj/setout/compare/v2.5.2...v2.5.3) (2026-11-25)


### Bug Fixes

* **api:** report database outages and stabilize geocoding and delivery order (SET-54) ([2687768](https://github.com/bolorundurovj/setout/commit/2687768b63fabeb47474040881bc4d37645b8fc0))
* **audit:** resolve currency/valuation/o2o names, clean vendor files, log security events (SET-43) ([aa7cfed](https://github.com/bolorundurovj/setout/commit/aa7cfedd8f143d62c90c139f34c9059d2b46d38d))
* **backup:** export parent categories before their children (SET-12) ([f47924a](https://github.com/bolorundurovj/setout/commit/f47924aa8c83deec0d73541040f544c9358d7cea))
* **backup:** log successful export after streaming completes (SET-12) ([9d6d086](https://github.com/bolorundurovj/setout/commit/9d6d086482ff26d177157c2351356289d1af04d9))
* **cli:** resolve repo root recovery file, keep file on explicit flags, split first colon (SET-52) ([851cd9d](https://github.com/bolorundurovj/setout/commit/851cd9da49466cc44f4cd3032c527c0be46f65fd))
* **compare:** preserve the selected category after expense loads (SET-28) ([0877963](https://github.com/bolorundurovj/setout/commit/08779639e736cb6eddb0795144abbdc7e3744516))
* **docker:** harden compose ports, rustfs healthcheck, env files and DB URL (SET-48) ([37b7068](https://github.com/bolorundurovj/setout/commit/37b70689e58fa4736617e6563e256827cbc6e5bb))
* **export:** preserve currency precision, agreement notes and advance recipients (SET-61) ([1ca9657](https://github.com/bolorundurovj/setout/commit/1ca96572cd942d16a800e51f9ebaa2d111ed487b))
* **home:** route alerts to their own project and recent expenses to their drawer (SET-33) ([138ad72](https://github.com/bolorundurovj/setout/commit/138ad726948cc15b73ab754a87034a5485368df4))
* **import:** count participating people and distinguish duplicate sources (SET-59) ([c97a304](https://github.com/bolorundurovj/setout/commit/c97a30475c775ce1840e255c68adf0a36767c0a8))
* **import:** synchronize currency selection and expose expenses csv sample (SET-63) ([378b7f6](https://github.com/bolorundurovj/setout/commit/378b7f606206b70537c4d4c1ad80464af6ceff65))
* **land:** validate LandUpdate paired size and coordinate fields against merged state (SET-51) ([1bf1e0b](https://github.com/bolorundurovj/setout/commit/1bf1e0b029056b7a4aace35533657aa9062e68fc))
* **lint:** type delivery sorting and format import summary (SET-54, SET-59) ([ac51fd4](https://github.com/bolorundurovj/setout/commit/ac51fd4cb5a969c1102a375bc6429e4430974cc1))
* **search:** link lands and expenses, debounce queries, and drop stale results (SET-26) ([5520b73](https://github.com/bolorundurovj/setout/commit/5520b73c5a9851fc9fc5769cc734ae2e3252c3aa))
* **security:** harden CORS, cookies, actor context, file mode, storage enum and logging (SET-47) ([21c2e68](https://github.com/bolorundurovj/setout/commit/21c2e687ca103689a5b55c8a1b8ea5494c852f53))
* **storage:** pass S3 LocationConstraint, defer migration marker, use legacy source settings (SET-50) ([102ee59](https://github.com/bolorundurovj/setout/commit/102ee59d2b2a85255e725cfa62751405b33f7e16))
* **web:** scale over-budget bar segments against max(budget, spent) (SET-23) ([188a5c6](https://github.com/bolorundurovj/setout/commit/188a5c69a97a5f67cf670bd7e382e403177ba9ca))


### Performance

* **api:** offload blocking work and shorten authentication transactions (SET-66) ([441c08b](https://github.com/bolorundurovj/setout/commit/441c08b71aa416c87d77621875b21ad72d3cd86d))
* **backup:** stream paged export and close s3 reads (SET-12) ([f8c1d0c](https://github.com/bolorundurovj/setout/commit/f8c1d0c833965ae41410ab7f9edbfe4da491adec))
* **budget:** load expanded items and refresh only the edited category (SET-69) ([c958643](https://github.com/bolorundurovj/setout/commit/c958643df42b39ffb458ad1c92f7f0ad7aff21f9))
* **import:** batch expense and budget item inserts (SET-62) ([d0b1e34](https://github.com/bolorundurovj/setout/commit/d0b1e3428d9a2fa9b630608d63db90368708dddc))
* **web:** lazy-load route components and map styles (SET-68) ([5a973c6](https://github.com/bolorundurovj/setout/commit/5a973c6b8268e0ad7dfec56b4cb5c0a7debf8aea))

## [2.5.2](https://github.com/bolorundurovj/setout/compare/v2.5.1...v2.5.2) (2026-11-24)


### Bug Fixes

* **accounting:** reconcile active totals, signed balances and purchase counts (SET-42) ([7ab2d79](https://github.com/bolorundurovj/setout/commit/7ab2d7959c78e846b22a935711c9c94ee307b42c))
* **auth:** gate setup on confirmed status and handle expired sessions (SET-29) ([7785c6e](https://github.com/bolorundurovj/setout/commit/7785c6ee8940cb81334d190f99449b34a4746234))
* **changes:** parse zoned timestamps and render objects readably (SET-27) ([aa6eb32](https://github.com/bolorundurovj/setout/commit/aa6eb3259e1229dd34531675097e2a469e1f3da2))
* **expenses:** validate agreement vendors and category hierarchy (SET-40) ([e858d9b](https://github.com/bolorundurovj/setout/commit/e858d9bab0198943c06156bdeab029fbe6440877))
* **storage:** serialize blob writes and unreferenced file cleanup (SET-49) ([3f34f46](https://github.com/bolorundurovj/setout/commit/3f34f46e70ac32e727bf55d92eee71fbf4a59b9f))
* **web:** add server search and paging to pickers and capped lists (SET-72) ([07c3c60](https://github.com/bolorundurovj/setout/commit/07c3c60729ac0d0ba97e0c44ab1780096b1384af))
* **web:** show date-only values on their own day in one locale (SET-32) ([f93bbd8](https://github.com/bolorundurovj/setout/commit/f93bbd858bcc4012032bc46201fdade64836ee8b))


### Performance

* **api:** aggregate totals in SQL instead of Python (SET-65) ([4705bf1](https://github.com/bolorundurovj/setout/commit/4705bf1cafcec9a4bbc57fdc34dc1dbc410487b5))
* **api:** remove N+1 queries and paginate unbounded endpoints (SET-67) ([ed1f0aa](https://github.com/bolorundurovj/setout/commit/ed1f0aad35013ea483474c3c0488dae918688501))
* **db:** index foreign-key, filter and sort columns (SET-64) ([c0eb7be](https://github.com/bolorundurovj/setout/commit/c0eb7bef40494ec2083e2a67371a55a25bb8652a))

## [2.5.1](https://github.com/bolorundurovj/setout/compare/v2.5.0...v2.5.1) (2026-11-24)


### Bug Fixes

* **api:** make cascading database changes atomic (SET-35) ([620009a](https://github.com/bolorundurovj/setout/commit/620009aeaad86e9e04e374b2d3bbbbbab3451b8e))
* **api:** refuse null for required fields in PATCH bodies (SET-16) ([a754548](https://github.com/bolorundurovj/setout/commit/a7545482edbde7dba0d0aef520732be125de6eed))
* **api:** set browser security and private download headers (SET-44) ([b553761](https://github.com/bolorundurovj/setout/commit/b553761a5c4a9041c6652a3dc20440ce8110f9ea))
* **auth:** refuse passphrases over 72 bytes instead of failing (SET-14) ([4928f0a](https://github.com/bolorundurovj/setout/commit/4928f0ada077ab9ed8bf3a6d31ed3d7e5b38fee6))
* **backup:** ask for the passphrase again to export or restore (SET-11) ([1a691d7](https://github.com/bolorundurovj/setout/commit/1a691d77e3ac10438449578fb43b27b52bdb524a))
* **backup:** make restore work on postgres (SET-7) ([fbcb3af](https://github.com/bolorundurovj/setout/commit/fbcb3af7bc6fdde1101e438c14cf2c2e1187383e))
* **backup:** restore categories regardless of row order (SET-8) ([d5d8141](https://github.com/bolorundurovj/setout/commit/d5d8141c8e93cc3b56077d4b37b848493c2b007d))
* **categories:** archive and restore the entire category subtree (SET-37) ([97bff43](https://github.com/bolorundurovj/setout/commit/97bff4378ba17daecf8227e63f2627e8e65701e1))
* **categories:** block deletion when descendants are active (SET-38) ([24f7150](https://github.com/bolorundurovj/setout/commit/24f7150d3e99f0dbff3152372d18e98a5596f173))
* **categories:** reject cycles and invalid parent changes (SET-36) ([c7dc416](https://github.com/bolorundurovj/setout/commit/c7dc416567e0c86ca2006370f8c4c76bc9bf90a1))
* **deliveries:** ask to restore an archived delivery instead of failing (SET-17) ([a5e214f](https://github.com/bolorundurovj/setout/commit/a5e214ff80cce4a433d83687be43f04d1609a2c6))
* **docker:** keep local data out of images and cache the dependency install (SET-19) ([e4f43ce](https://github.com/bolorundurovj/setout/commit/e4f43ce387fe2fb8305407dac0e6855b84d85a49))
* **docker:** shut down cleanly, keep the container on port 8474 and add a healthcheck (SET-18) ([b549e93](https://github.com/bolorundurovj/setout/commit/b549e933468ad2afd312e17d75841fb5aa1fbb80))
* **export:** escape formula prefixes in CSV and XLSX cells (SET-46) ([5bfe454](https://github.com/bolorundurovj/setout/commit/5bfe4540948a8b0a042b777938c7b9731021b912))
* **export:** reserve category codes before assigning new ones (SET-58) ([f47ab40](https://github.com/bolorundurovj/setout/commit/f47ab40236279ce4c16c634fe129ecf97f398994))
* **files:** send non-Latin filenames safely in downloads (SET-15) ([ccce20d](https://github.com/bolorundurovj/setout/commit/ccce20d683e133d64f40f5b51c2b04e7d280def1))
* **files:** validate upload signatures and restrict inline downloads (SET-45) ([0935751](https://github.com/bolorundurovj/setout/commit/09357519ddbee07e834a11cf66eb3b9a24369ce3))
* **finance:** group outstanding deliveries and balances by currency (SET-41) ([41f467d](https://github.com/bolorundurovj/setout/commit/41f467df8aea85858c91abdc44efca045ca41116))
* **import:** reject spreadsheets exceeding row or sheet limits (SET-57) ([f5ecace](https://github.com/bolorundurovj/setout/commit/f5ecace9d5a0b8eb8473b2d5eb9fc7f0cf4d44af))
* **import:** report invalid numbers and dates with their sheet rows (SET-60) ([a54c474](https://github.com/bolorundurovj/setout/commit/a54c474cea0e6765e002e6862d3570604008951b))
* **import:** skip existing budget lines and preview the net addition (SET-56) ([c90280f](https://github.com/bolorundurovj/setout/commit/c90280f71bd4536ecba564083801c098ad80f611))
* **import:** use the same duplicate checks for preview and import (SET-55) ([8e5bde5](https://github.com/bolorundurovj/setout/commit/8e5bde5ed769035489f157028830c63f7ed6a2ba))
* **import:** validate numeric text before converting to minor units (SET-60) ([f98f4f3](https://github.com/bolorundurovj/setout/commit/f98f4f3254bfde9441b843045b6f3f7a7fc28606))
* **lands:** keep boundary points while drawing and after undo (SET-20) ([73df85e](https://github.com/bolorundurovj/setout/commit/73df85e93b5801e1bb1d57704d5bb19a81c93a06))
* **lands:** project survey legs in metres and preserve bearing inputs (SET-21) ([a90bf3e](https://github.com/bolorundurovj/setout/commit/a90bf3e200fcc9c62b471eeea82ea348418bae97))
* **migrations:** fail on plan errors and use applied history for downgrades (SET-53) ([228a991](https://github.com/bolorundurovj/setout/commit/228a991c3874f61c130cf9a0734b7537fe0ae84a))
* **restore:** add a restore lock, size limit and version confirmation (SET-10) ([e711143](https://github.com/bolorundurovj/setout/commit/e71114301118a396a3eef834889637dc767f03c6))
* **restore:** recheck active record constraints before restoring (SET-39) ([053078c](https://github.com/bolorundurovj/setout/commit/053078ca5a789df537404c50382314cc823b9024))
* **restore:** validate a backup before deleting data (SET-9) ([758cc49](https://github.com/bolorundurovj/setout/commit/758cc49b17a5bd069125e6198e026b20b473794c))
* **scripts:** make server backups consistent, private and replace-only (SET-13) ([18d7ca1](https://github.com/bolorundurovj/setout/commit/18d7ca15530ff7eba5ee3d25d3fd3f04bf4621ee))
* **web:** accept DELETE in any case and label the confirmation box (SET-24) ([8ebeeb2](https://github.com/bolorundurovj/setout/commit/8ebeeb2cea053264a2a396f6872b9a95136c2409))
* **web:** guard pending saves and keep pagination in sync (SET-74) ([7ab1a4c](https://github.com/bolorundurovj/setout/commit/7ab1a4cf1d66be94c87577254e13f76d4ee11f2d))
* **web:** preserve currency precision when displaying amounts (SET-31) ([36b8104](https://github.com/bolorundurovj/setout/commit/36b81041164dacf0bd9ad508ce1fcbfd46a30e15))
* **web:** refuse ambiguous money input and show the parsed amount (SET-30) ([fc59b7d](https://github.com/bolorundurovj/setout/commit/fc59b7d3d841fc167e857da489354c30e9943faf))
* **web:** reload project tabs when the route ID changes (SET-34) ([f0f2f3a](https://github.com/bolorundurovj/setout/commit/f0f2f3a13e3fccd5730da77e680469ba660c7589))
* **web:** scope expense caches to their project and refresh after changes (SET-22) ([be10c9e](https://github.com/bolorundurovj/setout/commit/be10c9ee8aca48ed09eed0e18bd8991a3b2a5c47))
* **web:** show toasts above open drawers and keep errors until dismissed (SET-25) ([a4c7045](https://github.com/bolorundurovj/setout/commit/a4c70455f388360c3e3b975e86a65d76e41ffdbc))


### Build and dependencies

* **deps:** bump dnspython ([#140](https://github.com/bolorundurovj/setout/issues/140)) ([a43fb10](https://github.com/bolorundurovj/setout/commit/a43fb10a87fea8b42ccd4d6ce5bf680241267fe7))

## [2.5.0](https://github.com/bolorundurovj/setout/compare/v2.4.1...v2.5.0) (2026-11-14)


### Features

* **attachments:** allow attachments on agreements, deliveries and projects ([92aadf5](https://github.com/bolorundurovj/setout/commit/92aadf5ecafeb25b07d5d6f9521a328718bbf5a4))
* **change-history:** add migration 0020 for the change table ([45be787](https://github.com/bolorundurovj/setout/commit/45be787ceac0bc2a0538120dec9cbc7327d3b486))
* **change-history:** add the Change model ([2f0e595](https://github.com/bolorundurovj/setout/commit/2f0e59533d6543a20be4d4c56ce74f3b03716550))
* **change-history:** add the panels and project tab to the web app ([0e21a2d](https://github.com/bolorundurovj/setout/commit/0e21a2d4e06e28bb83f4b70f1ed5f948644975d3))
* **change-history:** add the read API ([d5550b0](https://github.com/bolorundurovj/setout/commit/d5550b05f38e6335227ad4e6fb682f6947148014))
* **change-history:** record bulk updates, cascades and imports ([f6d288d](https://github.com/bolorundurovj/setout/commit/f6d288d36c9548ba31b0040d444c56963adca521))
* **change-history:** record saves and deletes of tracked records ([322c1fe](https://github.com/bolorundurovj/setout/commit/322c1fea6b2295ed41e7b44de0248b7c094a1df6))
* **docker:** support .env-driven and standalone embedded compose configurations ([15f591f](https://github.com/bolorundurovj/setout/commit/15f591f22a5ce39b199d1d0ee4a93095d3bd28ad))
* **export:** add CSV export and a PDF project report ([c3f616d](https://github.com/bolorundurovj/setout/commit/c3f616dd2dc933c422618d73e8f2ed851d3f0ba3))
* **export:** style the PDF report with the app theme, logo and page numbers ([6b6023e](https://github.com/bolorundurovj/setout/commit/6b6023e874e14510ca56a14e68762ddb938d17d7))
* **import:** read parent codes, cost types, quantities and items from exports ([7b51b1b](https://github.com/bolorundurovj/setout/commit/7b51b1be29c31835d0486adc9fe9ee202e33ae26))


### Bug Fixes

* **agreements:** use expense terminology and identify advances in navigation ([6b90561](https://github.com/bolorundurovj/setout/commit/6b9056132084676aa3ef3d4bf083580023b73d8f))
* **api:** use decimal megabytes for upload limits ([4e04f92](https://github.com/bolorundurovj/setout/commit/4e04f924ba13b45719bbda64ac4c352e5551ce12))
* **auth:** commit authentication transactions before responses ([f776e55](https://github.com/bolorundurovj/setout/commit/f776e551927439a71f3314b4a1c4fea601a4323f))
* **auth:** serialise authentication and offload passphrase hashing ([59e3996](https://github.com/bolorundurovj/setout/commit/59e399678207cecce23a72352ad48f96ce5a1f34))
* **expenses:** clarify entry copy and retain incomplete saves for retry ([7a65065](https://github.com/bolorundurovj/setout/commit/7a65065e91e09431d7c447d9495c2d7ff8e1550e))
* **expenses:** preserve category and recorded status on retry ([5993230](https://github.com/bolorundurovj/setout/commit/599323083f9245fc8d3ba4a145362090448e2f27))
* **import:** replace budget line with budget item in template and report text ([210ee23](https://github.com/bolorundurovj/setout/commit/210ee23a25703292dd8561f8f1404682e082afe9))
* **storage:** publish concurrent attachment writes without replacement ([27dfbdd](https://github.com/bolorundurovj/setout/commit/27dfbdd0ad84e2f56f9ff63b28b15291cfa5a222))
* **storage:** support filesystems without hard links ([a2ed34a](https://github.com/bolorundurovj/setout/commit/a2ed34a56accd5b9ffbabe5170d952840a66a183))
* **web:** clarify settings scope and shorten product guidance ([f8f636c](https://github.com/bolorundurovj/setout/commit/f8f636cef2e25e3090ea86c7f4d2b6dc1dfbea0c))
* **web:** close the expense drawer from its close controls ([cefbe0c](https://github.com/bolorundurovj/setout/commit/cefbe0c0fafc99d4d0c3531317c9ca513a4a9e3f))
* **web:** manage drawer focus with a native modal dialog ([28e90ea](https://github.com/bolorundurovj/setout/commit/28e90ea6d5534ad58cafdaa9f9d0a4b86f68bcd0))
* **web:** open the sign-in page after signing out ([a10e7d6](https://github.com/bolorundurovj/setout/commit/a10e7d6ca7de7fce0187c7b5f9e24cd260b00f14))
* **web:** sync drawer state with native dialog closure ([855a9ed](https://github.com/bolorundurovj/setout/commit/855a9ed8d039c2104d30ec28d5578eee890e1b6a))


### Documentation

* add MinIO to RustFS storage migration guide and troubleshooting ([1426724](https://github.com/bolorundurovj/setout/commit/1426724df0b62a7501226ded682125bd45a06170))
* describe PostgreSQL tests and implementation constraints ([e590866](https://github.com/bolorundurovj/setout/commit/e590866ace20d9bb42417fc3f3ab64720efcc541))
* update authentication and storage constraints ([4e29f63](https://github.com/bolorundurovj/setout/commit/4e29f63a497a46a911c105dfb0dbb1b54c27e4cf))


### Build and dependencies

* **api:** add DM Sans and DM Mono for the PDF report ([7dafc68](https://github.com/bolorundurovj/setout/commit/7dafc68d1ef6f655f52fccdf2fd92a5c70f7c407))
* **ci:** run the Playwright suite in Firefox ([1160d5a](https://github.com/bolorundurovj/setout/commit/1160d5aa5fcea106bac473dfcbf38189116e841a))
* **deps:** bump dnspython ([#129](https://github.com/bolorundurovj/setout/issues/129)) ([ae12411](https://github.com/bolorundurovj/setout/commit/ae124119178d8b73b79a9a5a0270fa749b052f9a))
* **web:** add Playwright and the make e2e target ([b2e5a81](https://github.com/bolorundurovj/setout/commit/b2e5a81c3fdd9421d0d6abb8535c3194bbb56bd5))

## [2.4.1](https://github.com/bolorundurovj/setout/compare/v2.4.0...v2.4.1) (2026-10-24)


### Build and dependencies

* **deps:** bump vite to 8.3.5 in root resolutions ([7819c89](https://github.com/bolorundurovj/setout/commit/7819c891f9d6de2d3f7c7458bef55c7b4084d358))
* **deps:** remediate security vulnerabilities across python and node workspaces ([1265d7a](https://github.com/bolorundurovj/setout/commit/1265d7a8e7b7d6cc22c4557641431490222e2575))

## [2.4.0](https://github.com/bolorundurovj/setout/compare/v2.3.0...v2.4.0) (2026-10-23)


### Features

* migrate default object storage from minio to rustfs with automatic migration ([a48a414](https://github.com/bolorundurovj/setout/commit/a48a414d1893be74890ee2fa80875466a53334c2))


### Documentation

* update guides and architecture diagrams for rustfs ([b1ad503](https://github.com/bolorundurovj/setout/commit/b1ad503900b9a0f797975d3c7804d987a1360afd))


### Build and dependencies

* **deps:** bump @angular/router ([#104](https://github.com/bolorundurovj/setout/issues/104)) ([7c1b497](https://github.com/bolorundurovj/setout/commit/7c1b497a168508df64c7de57ce9b027e2e59eefa))

## [2.3.0](https://github.com/bolorundurovj/setout/compare/v2.2.0...v2.3.0) (2026-10-23)


### Features

* add permanent deletion across all entities behind typed confirmation ([1e0ddcb](https://github.com/bolorundurovj/setout/commit/1e0ddcb3e8090284a57414e77b2dec5759d22a76))
* migrate delivery expected field to date with overdue detection ([392a218](https://github.com/bolorundurovj/setout/commit/392a218414d03b7f585eaaf399f572ab5800ae44))


### Bug Fixes

* update seed script delivery expected to date ([8f55168](https://github.com/bolorundurovj/setout/commit/8f551681486431117ed097f1f0b7ebca3aeb6e7a))


### Refactoring

* align terminology and standardise British English spelling ([3861dc3](https://github.com/bolorundurovj/setout/commit/3861dc35830ddf2b05dd7dfd89137c9e817f6ad9))


### Documentation

* add interactive architecture diagrams and update guides ([73037a3](https://github.com/bolorundurovj/setout/commit/73037a36e20ae436ff7279b516ee169d432b4242))


### Build and dependencies

* **deps:** bump @angular/router ([#91](https://github.com/bolorundurovj/setout/issues/91)) ([76d610b](https://github.com/bolorundurovj/setout/commit/76d610baf5678a78436d30a46845925582b59502))
* **deps:** bump hono from 4.13.2 to 4.13.13 ([#90](https://github.com/bolorundurovj/setout/issues/90)) ([900da89](https://github.com/bolorundurovj/setout/commit/900da893313bcfe7e1cb10d22b4c59715031a0d2))
* **deps:** bump ip-address from 10.5.0 to 10.7.3 ([#89](https://github.com/bolorundurovj/setout/issues/89)) ([43ebf52](https://github.com/bolorundurovj/setout/commit/43ebf522cfa67c39c3b640a334fdc207f3ce2ae4))
* **deps:** bump undici from 8.10.0 to 8.12.3 ([#100](https://github.com/bolorundurovj/setout/issues/100)) ([1eefcc9](https://github.com/bolorundurovj/setout/commit/1eefcc9c3ef9da3f7250b818237d2626186993f0))

## [2.2.0](https://github.com/bolorundurovj/setout/compare/v2.1.0...v2.2.0) (2026-09-17)


### Features

* add command-line interface for passphrase recovery and reset ([9e83a4c](https://github.com/bolorundurovj/setout/commit/9e83a4c62eeb61cac20eb1f2436b86a87e57ffe0))
* filter the project expense list ([#59](https://github.com/bolorundurovj/setout/issues/59)) ([f02dbd3](https://github.com/bolorundurovj/setout/commit/f02dbd3dd01184ee1c525a323a1d97959fc3a1db))
* tighten authentication ([#61](https://github.com/bolorundurovj/setout/issues/61)) ([a6e28d2](https://github.com/bolorundurovj/setout/commit/a6e28d20fe1d2889ae663c002b72525046395e23))


### Refactoring

* update terminology from "owed" to "outstanding" across components ([c85d39e](https://github.com/bolorundurovj/setout/commit/c85d39e4363672cdc7f0cdbbfc52d9f55f1886be))


### Build and dependencies

* **deps:** bump fast-uri from 3.1.5 to 3.1.8 ([#63](https://github.com/bolorundurovj/setout/issues/63)) ([cc30bff](https://github.com/bolorundurovj/setout/commit/cc30bff33924ffd97e312497300192fc26be5f92))

## [2.1.0](https://github.com/bolorundurovj/setout/compare/v2.0.1...v2.1.0) (2026-09-14)


### Features

* **land:** link geojson.io in the boundary hint ([2882d35](https://github.com/bolorundurovj/setout/commit/2882d3592c96bf2b292eb43f027f0e5160171f5a))
* **land:** link geojson.io in the boundary hint ([4eb9d4d](https://github.com/bolorundurovj/setout/commit/4eb9d4de8139530c8abb550db56c69ad714d6319))
* show and restore deleted rows ([#57](https://github.com/bolorundurovj/setout/issues/57)) ([e3f23ec](https://github.com/bolorundurovj/setout/commit/e3f23ecc02128173d98e7750fb80c824fbace99d))


### Bug Fixes

* **ci:** stop staging gitignored sdk path ([d0d8326](https://github.com/bolorundurovj/setout/commit/d0d832635860b8488161d5b58de9cf1f3e7ccd95))


### Refactoring

* use archive for restorable actions ([#58](https://github.com/bolorundurovj/setout/issues/58)) ([e5a7498](https://github.com/bolorundurovj/setout/commit/e5a7498374d79d29eb9e405ae437268b32181c60))


### Documentation

* add Setout system diagrams ([196d026](https://github.com/bolorundurovj/setout/commit/196d02679ff18edd799a7ab4dc9ad4342052f8de))
* note diagram regeneration and ignore agent skills ([3667213](https://github.com/bolorundurovj/setout/commit/3667213e90ddd417c5e23667df9114054ba44245))


### Build and dependencies

* **deps-dev:** bump ruff from 0.16.3 to 0.16.6 in /apps/api ([#46](https://github.com/bolorundurovj/setout/issues/46)) ([18ac9d1](https://github.com/bolorundurovj/setout/commit/18ac9d19d22c9ab057b4df75364a3283b7ad1ef5))
* **deps:** bump actions/attest-build-provenance from 2 to 4 ([#28](https://github.com/bolorundurovj/setout/issues/28)) ([e08e541](https://github.com/bolorundurovj/setout/commit/e08e541d026ad87f9ada5d1879af6eb655ea5eba))
* **deps:** bump actions/upload-artifact from 4 to 7 ([#30](https://github.com/bolorundurovj/setout/issues/30)) ([2def16a](https://github.com/bolorundurovj/setout/commit/2def16a4deca5fed6ae4a9ec92feb6758cf79cf4))
* **deps:** bump boto3 from 1.43.81 to 1.43.90 in /apps/api ([#47](https://github.com/bolorundurovj/setout/issues/47)) ([fa4024c](https://github.com/bolorundurovj/setout/commit/fa4024c2d2b7b8f6a5999c63de170a39db067e3f))
* **deps:** bump docker/build-push-action from 6 to 7 ([#24](https://github.com/bolorundurovj/setout/issues/24)) ([412e9ce](https://github.com/bolorundurovj/setout/commit/412e9cebf801df8a17821a006f93ee431f1c0916))
* **deps:** bump docker/login-action from 3 to 4 ([#26](https://github.com/bolorundurovj/setout/issues/26)) ([508fa5c](https://github.com/bolorundurovj/setout/commit/508fa5cc1db9ebb2e30de0e1e0be5e3b8dc1a465))
* **deps:** bump docker/metadata-action from 5 to 6 ([#23](https://github.com/bolorundurovj/setout/issues/23)) ([dd497e0](https://github.com/bolorundurovj/setout/commit/dd497e0e39d542ceb2534e7df8b2560067f9e736))
* **deps:** bump js-yaml from 4.3.1 to 4.3.2 ([#56](https://github.com/bolorundurovj/setout/issues/56)) ([fd1c440](https://github.com/bolorundurovj/setout/commit/fd1c440e62aa1173d8b94411cdb0b4b3da50da79))
* **deps:** bump qs from 6.15.3 to 6.16.0 ([#54](https://github.com/bolorundurovj/setout/issues/54)) ([a5c596a](https://github.com/bolorundurovj/setout/commit/a5c596a8f7647991e053361229f8b4f4a7466f02))
* **sdk:** clean SDK directory before generation ([fcdb1ca](https://github.com/bolorundurovj/setout/commit/fcdb1caad74fdaf0b2e93a33e34cc072fc71775b))

## [2.0.1](https://github.com/bolorundurovj/setout/compare/v2.0.0...v2.0.1) (2026-09-07)


### Bug Fixes

* **storage:** sign S3 presigned URLs with browser-facing host ([dc3fdce](https://github.com/bolorundurovj/setout/commit/dc3fdce98bfd5641e572c0985d5fa2c9634cfacf))

## [2.0.0](https://github.com/bolorundurovj/setout/compare/v1.4.2...v2.0.0) (2026-09-07)


### ⚠ BREAKING CHANGES

* **api:** /scopes becomes /categories, scope_id becomes category_id, planned_amount becomes budgeted_amount, unfiled_count becomes uncategorized_count, auto_scope becomes auto_categorize, and seven SDK methods are renamed. Backups written before this release still restore.

### Features

* **api:** rename scope to category ([#42](https://github.com/bolorundurovj/setout/issues/42)) ([91986db](https://github.com/bolorundurovj/setout/commit/91986db14e2ea20d9b26b73395521f9636cf336a))


### Bug Fixes

* **web:** format every number the same way ([074b3e5](https://github.com/bolorundurovj/setout/commit/074b3e59b8f247e49890928af4d70843a3f8d048))


### Refactoring

* **api:** plain wording in error and import messages ([cdb80be](https://github.com/bolorundurovj/setout/commit/cdb80befec713520175699b6479aaba1c2c31788))
* **api:** plain wording in the exported workbook ([c31dac2](https://github.com/bolorundurovj/setout/commit/c31dac25ba4831fca108414a626e3068e414ef9f))
* **api:** plain wording in the schema descriptions ([5aa9214](https://github.com/bolorundurovj/setout/commit/5aa9214aa8d99b618a41136fcf5e1d7a0d11dbb6))
* **web:** plain wording in the interface ([88efbb2](https://github.com/bolorundurovj/setout/commit/88efbb22404d811b9fb63a5a9188a24311c4b5ff))


### Documentation

* plain wording ([dc74d5c](https://github.com/bolorundurovj/setout/commit/dc74d5c9011945a27a5dcee7e0389e7d17ec3231))

## [1.4.2](https://github.com/bolorundurovj/setout/compare/v1.4.1...v1.4.2) (2026-09-06)


### Refactoring

* Refactor mobile web layout and fix responsive issues ([#38](https://github.com/bolorundurovj/setout/issues/38)) ([6905c98](https://github.com/bolorundurovj/setout/commit/6905c98489724059759b0115cc1883dc20d5773c))

## [1.4.1](https://github.com/bolorundurovj/setout/compare/v1.4.0...v1.4.1) (2026-09-05)


### Build and dependencies

* publish images to Docker Hub as well ([#36](https://github.com/bolorundurovj/setout/issues/36)) ([fd5efd2](https://github.com/bolorundurovj/setout/commit/fd5efd28d6ffebf39afa62c0304d359da4d9df28))

## [1.4.0](https://github.com/bolorundurovj/setout/compare/v1.3.0...v1.4.0) (2026-09-05)


### Features

* **land:** check the pin against the address it was given ([4f6cd2f](https://github.com/bolorundurovj/setout/commit/4f6cd2f9fe7c5d14429d312c487cb108dc58c942))
* **land:** keep what a plot is worth over time ([898b75e](https://github.com/bolorundurovj/setout/commit/898b75eec5e1af1e9d50069ec091f9fd6ab481ff))
* **land:** put a plot on a map ([a88c3c4](https://github.com/bolorundurovj/setout/commit/a88c3c4018de5007761ca1e0e39c0e326ede17b7))
* **land:** read a boundary from a survey traverse ([9fe9b3c](https://github.com/bolorundurovj/setout/commit/9fe9b3c0c2f47973704fee7b9eb5842344539de3))
* **land:** record the country a plot sits in ([177d721](https://github.com/bolorundurovj/setout/commit/177d7213f6158bb323d2f564471007e71a0ca2e6))
* **land:** say what an "other" paper actually is ([19159f3](https://github.com/bolorundurovj/setout/commit/19159f3eb39b5e872838345268021e55e547f6ca))
* **land:** show the pin and the boundary on their own maps ([9e2a645](https://github.com/bolorundurovj/setout/commit/9e2a6455905b5479ec23812a8be9d4b3ec4c0f34))
* **land:** type the corners off a plan ([0673c74](https://github.com/bolorundurovj/setout/commit/0673c7408ed8c9058b7b6665d00b31d7c7520b76))
* **land:** warn when the pin sits outside the edge ([dc45cb5](https://github.com/bolorundurovj/setout/commit/dc45cb58765952c8250619a10a016b57997f2b40))


### Build and dependencies

* free the dev ports with make kill ([4c88bc5](https://github.com/bolorundurovj/setout/commit/4c88bc56d0a31cf9bdd4a612e078909e8f0c2dd9))
* hold the working tree to LF ([4e6cf26](https://github.com/bolorundurovj/setout/commit/4e6cf26a26073dd0f31255c56c85681fafc2c6d3))
* run the backend suite across the cores ([c7e4ae2](https://github.com/bolorundurovj/setout/commit/c7e4ae2a3b0bc0055f8db3e057defab734ac3ed1))

## [1.3.0](https://github.com/bolorundurovj/setout/compare/v1.2.0...v1.3.0) (2026-08-31)


### Features

* auto-assign scope when history is unambiguous ([04f0e41](https://github.com/bolorundurovj/setout/commit/04f0e41062e55e3749fbe533178a6c63c5d218d5))
* bulk-file unfiled expenses to a scope ([9256f6a](https://github.com/bolorundurovj/setout/commit/9256f6af3ffe4e081d2881b25f15aea0632f61cf))
* suggest scope from item or vendor history ([99ade00](https://github.com/bolorundurovj/setout/commit/99ade0094e932e0179dce42d17751ca5e3762701))


### Bug Fixes

* **land:** style land name color ([5479b35](https://github.com/bolorundurovj/setout/commit/5479b35e47ba9b618ae0313f5a628405b7e4076a))

## [1.2.0](https://github.com/bolorundurovj/setout/compare/v1.1.1...v1.2.0) (2026-08-31)


### Features

* **land:** record a plot, its papers and what is built on it ([460be57](https://github.com/bolorundurovj/setout/commit/460be57c1ee27c3bef386f51650b27443f2b730b))


### Bug Fixes

* **api:** write decimals in plain notation, not scientific ([2a103d4](https://github.com/bolorundurovj/setout/commit/2a103d405170735386973a2e42b90bb94f75298f))

## [1.1.1](https://github.com/bolorundurovj/setout/compare/v1.1.0...v1.1.1) (2026-08-30)


### Build and dependencies

* **deps:** bump actions/checkout from 4 to 7 ([#5](https://github.com/bolorundurovj/setout/issues/5)) ([a7f3edd](https://github.com/bolorundurovj/setout/commit/a7f3edde34c62d03f7c60b4ca375a3d99f8a81a5))
* **deps:** resolve Dependabot alerts and bump API version to 1.1.0 ([#19](https://github.com/bolorundurovj/setout/issues/19)) ([90b92c1](https://github.com/bolorundurovj/setout/commit/90b92c167bbe315cc919b525172af49b9974c8bd))

## [1.1.0](https://github.com/bolorundurovj/setout/compare/v1.0.0...v1.1.0) (2026-08-30)


### Features

* **ui:** pick from long lists with a searchable picker ([e2dcefe](https://github.com/bolorundurovj/setout/commit/e2dcefeab355b403cec74de289217adac783b94a))


### Bug Fixes

* **docker:** serve index.html when a client route is refreshed ([3d67d6e](https://github.com/bolorundurovj/setout/commit/3d67d6e2590efeffab58e3bcac644343b9f8457c))
* **routing:** keep inputs a route never sets at their declared defaults ([bc90147](https://github.com/bolorundurovj/setout/commit/bc9014763d3751afbe757b4054e6385bf84fc585))


### Build and dependencies

* raise the web bundle budgets above the current size ([30f06f2](https://github.com/bolorundurovj/setout/commit/30f06f21473954e00b1ded209e5471d496ed18a8))

## [1.0.0](https://github.com/bolorundurovj/setout/compare/v0.1.0...v1.0.0) (2026-08-22)


### Features

* **agreements:** record contract prices, advances and deliveries ([6785f94](https://github.com/bolorundurovj/setout/commit/6785f9410414bea959984ad2ba797848c746e427))
* **attachments:** store receipts by content hash, local or s3 ([21371da](https://github.com/bolorundurovj/setout/commit/21371da0dbe3f4ca9d93d78732ad81b5d34e4d14))
* **auth:** single-user login with cookie sessions ([950bc22](https://github.com/bolorundurovj/setout/commit/950bc2242a934a625ed6efb2823f60e59f73874a))
* **dashboard:** budget versus spend, with pagination and counts ([0a884a4](https://github.com/bolorundurovj/setout/commit/0a884a40ca10f0075d9cd767e25faedcf5cd8ffc))
* **docker:** one compose stack for postgres and minio ([ef335ad](https://github.com/bolorundurovj/setout/commit/ef335ad4154087388be5d9e5bf42177b504c5846))
* **expenses:** record spend, and track items, vendors and people ([44adb3e](https://github.com/bolorundurovj/setout/commit/44adb3e638d28ccfece42a37367f8895f4b3ffbe))
* **import,export:** read a spreadsheet by its headings and write it back ([e179dac](https://github.com/bolorundurovj/setout/commit/e179dacb2c1106072eae2171426ca465ead336a5))
* **projects:** create projects with an immutable currency ([538dedd](https://github.com/bolorundurovj/setout/commit/538dedd3cf5dcda5bb2bee82c2b35c5e83497ed2))
* **scopes:** plan budgets by scope, keyed by short ids ([d1df508](https://github.com/bolorundurovj/setout/commit/d1df5088fc1ced97c24fce04bf667b761d14a4b3))
* **search:** search across the record ([6d4c758](https://github.com/bolorundurovj/setout/commit/6d4c758b9ca03af194faf343f9c894db6a9aa785))
* **settings:** manage scopes, account, backup and restore ([178fa48](https://github.com/bolorundurovj/setout/commit/178fa48a6ccdefe9aea111045c4a1d162b24a4c4))


### Bug Fixes

* **ci:** force the version through a Release-As footer and fix the digest upload ([c74e3f4](https://github.com/bolorundurovj/setout/commit/c74e3f4dae4ab1b771486142a986afb215e90622))
* **ci:** run the release with a token that can write to a protected branch ([1780c31](https://github.com/bolorundurovj/setout/commit/1780c316b60db996a951ca69ae4471554ee632f2))
* **ci:** say what to change when the Release-As push is blocked ([a7a7f7d](https://github.com/bolorundurovj/setout/commit/a7a7f7d36f4d7c91782316c1041efa7001975d43))


### Documentation

* add contributing, conduct and security policies ([8adae83](https://github.com/bolorundurovj/setout/commit/8adae8359ddefcbb035a9fa746f5897313a9da20))
* describe releasing, image tags and commit conventions ([8e34440](https://github.com/bolorundurovj/setout/commit/8e34440c5a7f66f05fda37f1fcc78e78e7634ec4))
* write guides for running and working on setout ([ed03239](https://github.com/bolorundurovj/setout/commit/ed03239712297a0b5d8b7a58d809d19a786bcbc0))


### Build and dependencies

* cut releases and publish the image from the commit history ([23ee07f](https://github.com/bolorundurovj/setout/commit/23ee07f43b5432542eca60d2268d26d9b8bcef5c))
* generate SDK during Docker builds ([5d02b8b](https://github.com/bolorundurovj/setout/commit/5d02b8bed796d1cd5ea859f6ca7c6539f72ac89c))


### Chores

* release 1.0.0 ([caf133f](https://github.com/bolorundurovj/setout/commit/caf133fbaf26094c2fbf12536b2c2dd38c09cb49))
