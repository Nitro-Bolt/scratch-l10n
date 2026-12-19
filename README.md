# @turbowarp/scratch-l10n

This is a modified version of scratch-l10n with translations that aren't used by TurboWarp removed.

## Scripts

This repository also contains scripts that we use to maintain TurboWarp's translations. They assume you have a directory laid out with `scratch-l10n`, `scratch-gui`, `turbowarp-desktop`, and `packager` in the same parent folder.

Download all translations from Transifex:

```bash
npm run tw:pull
```

Upload scratch-gui to Transifex:

```bash
npm run tw:push
```

Transifex API token can either be stored in the `TX_TOKEN` environment variable or the `.tx_token` file (ignored by git).
