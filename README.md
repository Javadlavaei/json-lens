# JSON Lens

Chrome extension (Manifest V3) that turns raw JSON API responses into an interactive tree with one-click JSONPath copying, inline color swatches, and TypeScript/Pydantic v2 schema generation.

## Features

- Detects raw JSON pages automatically with a dark/light toggle
- Click any key to copy its exact JSONPath (`$.users[0].email`)
- Inline hex color swatches, ISO-8601 date and Unix epoch annotations
- Live key filter and instant Raw/Tree toggle
- Pure ES module codegen engine producing **TypeScript interfaces** and **Pydantic v2 models** (including merged array shapes)

## Load Unpacked

1. Open `chrome://extensions` and enable **Developer mode**.
2. Click **Load unpacked** and select this folder.

## Tests

```bash
npm test
```

## License

MIT
