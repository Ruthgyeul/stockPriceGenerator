---
name: Bug report
about: Report a problem with the generated prices or the API
title: 'Bug: {title}'
labels: bug
assignees: Ruthgyeul
---

**Describe the bug**
A clear and concise description of what the bug is.

**To reproduce**
A minimal snippet that shows the problem. Include a `seed` when possible so the output is reproducible.

```javascript
import { getStockPrices } from 'stockprice-generator';

const result = getStockPrices({ startPrice: 10000, length: 10, seed: 1 });
console.log(result.data);
```

**Expected behavior**
What you expected to happen, and what happened instead (output, error message, or stack trace).

**Environment**

- OS: [e.g. macOS 15, Ubuntu 24.04, Windows 11]
- Node.js version: [e.g. 24.11.0]
- Package version: [e.g. 1.0.1]
- Module format: [ES modules, CommonJS, or TypeScript]

**Additional context**
Add any other context about the problem here.
