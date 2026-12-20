# omnicore-mesh

## Architecture and flow

```mermaid
flowchart LR
N0["Gateway source"] --> N1["Security and AI modules"]
```

## Actual selected project structure

```text
omnicore-mesh/
backend/src/{aiOrchestrator.ts,gateway.ts,schema.sql,security.test.ts,security.ts,test-all.ts}
backend/{Dockerfile,package.json,package-lock.json,node_modules/}
frontend/
shared/
dist/
node_modules/
package.json
package-lock.json
tsconfig.json
README.md
```

Braces group actual siblings; unexpanded directories omitted.

## Engineering findings

Provisional module relationship from filenames, not verified runtime flow. Root scripts reference absent root src directory; inspect backend manifest before running. Tracked node_modules and dist.

## Local verification

Use compatible maintained Node.js and isolated test data.

```powershell
npm.cmd ci
npx.cmd tsc --noEmit
```

Review security findings before startup or deployment. No verified public URL. Genuine screenshots and runtime verification pending; no application changes made.
