# HomeFix Backend

The JavaScript backend is in [node-server](./node-server/README.md) and uses Node.js, Express, and MongoDB. It shares the current `homefix` Atlas database collections and API response format. The Java Spring Boot backend remains in [java-server](./java-server/README.md) as a fallback during the switch. The TypeScript admin-profile module in `src/admin-profile` is an older isolated module; it is not the active REST API.

## Switching to Node.js

Install dependencies and run `node-server/run-node-backend.ps1`. It starts on port 8081 by default so Java can stay running for comparison. After verification, stop Java and run `node-server/run-node-backend.ps1 -Port 8080`; Vite already proxies `/api` to port 8080.
